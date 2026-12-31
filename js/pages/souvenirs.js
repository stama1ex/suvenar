import { ready } from '../app.js';
import { souvenirTiles } from '../layout/souvenir-tiles.js';

await ready;
document.querySelector('.tab-page__tiles').replaceChildren(souvenirTiles());
