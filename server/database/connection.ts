import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { getDataDirectory } from '../config';
import { migrate } from './migrations';

export type DatabaseContext = {
  database: Database.Database;
  databasePath: string;
};

export function createDatabase(databasePath = path.join(getDataDirectory(), 'life.sqlite')): DatabaseContext {
  if (databasePath !== ':memory:') fs.mkdirSync(path.dirname(databasePath), { recursive: true });
  const database = new Database(databasePath);
  database.pragma('foreign_keys = ON');
  if (databasePath !== ':memory:') database.pragma('journal_mode = WAL');
  migrate(database);
  return { database, databasePath };
}
