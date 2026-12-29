import * as THREE from 'three';
import { loadEngine, loadTargets } from './engine.js';
import { buildContent } from './content.js';

const KEEP_LOADED = 2; // сколько собранных сувениров держим в памяти телефона

/**
 * Запускает камеру и распознавание. onEvent получает:
 * camera (requesting | hasStream | hasVideo | failed), started, found, loading, shown, lost, error.
 */
export async function startStage({ canvas, items, onEvent }) {
  const [XR8, targets] = await Promise.all([loadEngine(), loadTargets(items)]);
  const slots = new Map(targets.map(({ item, layout }) => [item.id, { item, layout, anchor: new THREE.Group(), content: null }]));
  let recent = [];
  const clock = new THREE.Clock();
  let active = null;

  const place = (anchor, { position, rotation, scale }) => {
    anchor.position.copy(position);
    anchor.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
    anchor.scale.setScalar(scale);
  };

  const hide = (slot) => {
    slot.anchor.visible = false;
    slot.content?.pause();
  };

  const remember = (slot) => {
    // Тот, что сейчас на экране, всегда первый: поздняя загрузка соседа его не вытеснит.
    recent = [...new Set([active, slot, ...recent].filter(Boolean))];
    for (const old of recent.splice(KEEP_LOADED)) {
      old.anchor.clear();
      old.content?.dispose();
      old.content = null;
    }
  };

  const show = async (slot) => {
    if (!slot.content) {
      onEvent('loading', slot.item);
      try {
        slot.loading ??= buildContent(slot.item, slot.layout);
        const content = await slot.loading;
        if (!slot.content) {
          slot.content = content;
          slot.anchor.add(content.group);
        }
      } catch (error) {
        onEvent('error', { item: slot.item, error });
        return;
      } finally {
        slot.loading = null;
      }
    }
    remember(slot);
    if (active !== slot) return; // пока грузилось, навели на другой
    slot.anchor.visible = true;
    slot.content.play();
    onEvent('shown', slot.item);
  };

  const pipeline = {
    name: 'suvenar',
    onStart() {
      const { scene, renderer } = XR8.Threejs.xrScene();
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      const sky = new THREE.HemisphereLight(0xffffff, 0xbbc4d4, 2.3);
      const key = new THREE.DirectionalLight(0xffffff, 3);
      key.position.set(0.6, 1.2, 1.4);
      const fill = new THREE.DirectionalLight(0xffffff, 1.2);
      fill.position.set(-0.8, -0.4, 0.9);
      scene.add(sky, key, fill);
      for (const slot of slots.values()) {
        slot.anchor.visible = false;
        scene.add(slot.anchor);
      }
      onEvent('started');
    },
    onUpdate() {
      const delta = Math.min(clock.getDelta(), 0.1); // после паузы вкладки клип не должен прыгать
      active?.content?.update(delta);
    },
    onCameraStatusChange: ({ status }) => onEvent('camera', status),
    onException: (error) => onEvent('error', { error }),
    listeners: [
      {
        event: 'reality.imagefound',
        process({ detail }) {
          const slot = slots.get(detail.name);
          if (!slot) return;
          if (active && active !== slot) hide(active);
          active = slot;
          place(slot.anchor, detail);
          onEvent('found', slot.item);
          show(slot);
        },
      },
      {
        event: 'reality.imageupdated',
        process({ detail }) {
          if (active?.item.id === detail.name) place(active.anchor, detail);
        },
      },
      {
        event: 'reality.imagelost',
        process({ detail }) {
          if (active?.item.id !== detail.name) return;
          hide(active);
          onEvent('lost', active.item);
          active = null;
        },
      },
    ],
  };

  const density = Math.min(devicePixelRatio, 2); // плотность задаётся до run
  canvas.width = Math.round(canvas.clientWidth * density);
  canvas.height = Math.round(canvas.clientHeight * density);
  XR8.XrController.configure({ imageTargetData: targets.map(({ target }) => target), disableWorldTracking: true });
  XR8.addCameraPipelineModules([
    XR8.GlTextureRenderer.pipelineModule(),
    XR8.Threejs.pipelineModule(),
    XR8.XrController.pipelineModule(),
    pipeline,
  ]);
  XR8.run({ canvas, allowedDevices: XR8.XrConfig.device().ANY });

  return () => {
    XR8.stop();
    XR8.clearCameraPipelineModules();
    for (const slot of slots.values()) slot.content?.dispose();
  };
}
