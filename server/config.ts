import path from 'node:path';
import os from 'node:os';

export function getDataDirectory() {
  if (process.env.LIFE_APP_DATA_DIR) return path.resolve(process.env.LIFE_APP_DATA_DIR);
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  return path.join(localAppData, 'PersonalLifeApp', 'data');
}

export const serverConfig = {
  host: '127.0.0.1',
  port: Number(process.env.PORT || (process.env.NODE_ENV === 'production' ? 3210 : 3211)),
};
