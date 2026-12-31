import { ready } from '../app.js';
import { t } from '../lib/i18n.js';
import { startScene } from '../services/alive-scene.js';

await ready;
const [first, ...examples] = document.querySelectorAll('.alive');
startScene(first, t('Services.hint'));
for (const scene of examples) startScene(scene);
