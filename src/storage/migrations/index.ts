import type { AppData } from '../../types.js';

export const CURRENT_VERSION = 1;

interface Migration {
  fromVersion: number;
  migrate: (data: unknown) => unknown;
}

const migrations: Migration[] = [
  // Future migrations added here, e.g.:
  // { fromVersion: 1, migrate: v1_to_v2 },
];

export function runMigrations(data: unknown, fromVersion: number): AppData {
  let current = data;
  let version = fromVersion;
  while (version < CURRENT_VERSION) {
    const migration = migrations.find((m) => m.fromVersion === version);
    if (!migration) break;
    current = migration.migrate(current);
    version++;
  }
  return current as AppData;
}
