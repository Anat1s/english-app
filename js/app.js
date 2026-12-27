import { startOffline } from './offline.js';
import { showUpdate, start } from './shell.js';
import { load, update } from './store.js';
import startScreen from './screens/start.js';
import check from './screens/check.js';
import home from './screens/home.js';
import settings from './screens/settings.js';
import lesson from './screens/lesson.js';
import end from './screens/end.js';

update(() => {}); // 옛 기록이면 새 모양으로 저장하고, 저장이 되는 브라우저인지도 알아봄
start({ start: startScreen, check, home, settings, lesson, end }, () => {
  const { ready, level } = load();
  return !ready ? 'start' : !level ? 'check' : 'home';
});
startOffline({ onUpdate: showUpdate });
