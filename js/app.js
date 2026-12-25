import { startOffline } from './offline.js';
import { showUpdate, start } from './shell.js';
import startScreen from './screens/start.js';
import say from './screens/say.js';
import record from './screens/record.js';
import voice from './screens/voice.js';
import done from './screens/done.js';

start({ start: startScreen, say, record, voice, done });
startOffline({ onUpdate: showUpdate });
