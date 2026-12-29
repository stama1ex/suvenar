// Озвучка рассказов. Телефон разрешает звук только после нажатия, поэтому <audio> один на весь экран AR:
// его «разблокировали» нажатием, а дальше у него меняется только адрес файла.
import { lang } from '../lib/i18n.js';

const SILENCE = 'data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA==';
const DRIFT = 0.3; // на столько секунд голос может разойтись с картинкой

/** onBlocked вызывается, если браузер не дал включить звук. */
export function createVoice(onBlocked) {
  const player = new Audio();
  const voice = { isOn: false, language: lang, unlock, follow, pause: () => player.pause() };
  let file = '';

  /** Вызывать только из обработчика нажатия. */
  function unlock() {
    if (file) return;
    player.src = SILENCE;
    player.play().catch(() => {});
  }

  /** Подгоняет голос под клип. Вызывается несколько раз в секунду, пока сувенир на экране. */
  function follow(item, content) {
    if (!voice.isOn || !item.voice || content.ended) {
      player.pause();
      return;
    }
    const next = item.voice[voice.language] ?? item.voice.ro;
    if (next !== file) {
      file = next;
      player.src = new URL(`../../${file}`, import.meta.url).href;
    }
    if (content.time >= player.duration || player.seeking) return; // голос уже кончился или перематывается
    if (Math.abs(player.currentTime - content.time) > DRIFT) player.currentTime = content.time;
    if (player.paused) player.play().catch(blocked);
  }

  function blocked(error) {
    if (error.name !== 'NotAllowedError') return; // прервали паузой, это не запрет
    voice.isOn = false;
    onBlocked();
  }

  return voice;
}
