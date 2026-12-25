import { load } from './store.js';
import { startOffline } from './offline.js';

document.getElementById('app').textContent = load().test.step;
startOffline();
