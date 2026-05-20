import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync, unlinkSync } from 'node:fs';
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
    throw new Error(`Storage file contains invalid JSON`);
  }

  const record = parsed as Record<string, unknown>;
  const storedVersion = typeof record.schemaVersion === 'number' ? record.schemaVersion : 0;

  if (storedVersion === CURRENT_VERSION) {
    return parsed as AppData;
  }

  return runMigrations(parsed, storedVersion);
}

function ensureDir(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

function atomicWrite(filePath: string, content: string): void {
  const tmpPath = `${filePath}.${randomBytes(4).toString('hex')}.tmp`;
  try {
    writeFileSync(tmpPath, content, 'utf-8');
    renameSync(tmpPath, filePath);
  } catch (err) {
    try { unlinkSync(tmpPath); } catch { /* best effort cleanup */ }
    throw err;
  }
}

export function writeData(storagePath: string, data: AppData): void {
  ensureDir(dirname(storagePath));
  try {
    atomicWrite(storagePath, JSON.stringify(data, null, 2));
  } catch (err) {
    throw new Error(`Failed to write storage file: ${err instanceof Error ? err.message : err}`);
  }
}
