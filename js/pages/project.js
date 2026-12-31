import { ready } from '../app.js';
import { showTotals } from '../lib/totals.js';
import { playWhenSeen } from '../lib/video.js';

await ready;
playWhenSeen(document.querySelector('.project-pair video'), 'video/alive/m27');
showTotals();
