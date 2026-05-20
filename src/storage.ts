import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';
import { randomBytes } from 'node:crypto';
import type { AppData } from './types.js';
import { CURRENT_VERSION, runMigrations } from './storage/migrations/index.js';

export function defaultStoragePath(): string {
  return join(homedir(), '.focus-cli', 'data.json');
}

export function readData(storagePath: string): AppData {
  if (!existsSync(storagePath)) {
    return { schemaVersion: CURRENT_VERSION, tasks: [], sessions: [] };
  }

  let raw: string;
  try {
    raw = readFileSync(storagePath, 'utf-8');
  } catch (err) {
    throw new Error(`Failed to read storage file: ${err instanceof Error ? err.message : err}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(`Storage file contains invalid JSON: ${storagePath}`);
  }

  const record = parsed as Record<string, unknown>;
  const storedVersion = typeof record.schemaVersion === 'number' ? record.schemaVersion : 0;

  if (storedVersion === CURRENT_VERSION) {
    return parsed as AppData;
  }

  return runMigrations(parsed, storedVersion);
}

export function writeData(storagePath: string, data: AppData): void {
  const dir = dirname(storagePath);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }

  const tmpPath = `${storagePath}.${randomBytes(4).toString('hex')}.tmp`;
  try {
    writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
    renameSync(tmpPath, storagePath);
  } catch (err) {
    try { renameSync(tmpPath, tmpPath + '.dead'); } catch { /* best effort cleanup */ }
    throw new Error(`Failed to write storage file: ${err instanceof Error ? err.message : err}`);
  }
}
