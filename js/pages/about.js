import { ready } from '../app.js';
import { showTotals } from '../lib/totals.js';
import { playWhenSeen } from '../lib/video.js';

await ready;
playWhenSeen(document.querySelector('.about-alive video'), 'video/alive/m01');
showTotals();
