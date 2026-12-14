import { registerRootComponent } from 'expo';
import { openDatabaseAsync } from 'expo-sqlite';

// On the web the database engine loads in the background; wait for it before the app starts.
export const start = () => {
  openDatabaseAsync('abeba.db')
    .then(() => import('../App'))
    .then((m) => registerRootComponent(m.default));
};
