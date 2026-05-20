import { describe, it, expect, afterEach } from 'vitest';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { writeFileSync, rmSync, existsSync } from 'node:fs';
import { readData, writeData } from './storage.js';
import type { AppData } from './types.js';

function tempPath(): string {
  return join(tmpdir(), `focus-test-${randomBytes(8).toString('hex')}.json`);
}

describe('storage', () => {
  const created: string[] = [];

  function mkPath(): string {
    const p = tempPath();
    created.push(p);
    return p;
  }

  afterEach(() => {
    for (const p of created) {
      if (existsSync(p)) rmSync(p);
    }
    created.length = 0;
  });

  it('round-trips data correctly', () => {
    const path = mkPath();
    const data: AppData = {
      schemaVersion: 1,
      tasks: [{ id: 'abc1', title: 'Test task', status: 'open', createdAt: '2026-01-01T00:00:00.000Z' }],
      sessions: [],
    };
    writeData(path, data);
    expect(readData(path)).toEqual(data);
  });

  it('returns empty AppData when file does not exist', () => {
    const path = mkPath();
    const data = readData(path);
    expect(data.tasks).toEqual([]);
    expect(data.sessions).toEqual([]);
    expect(data.schemaVersion).toBe(1);
  });

  it('throws a readable error on malformed JSON', () => {
    const path = mkPath();
    writeFileSync(path, 'not valid json {{ }}', 'utf-8');
    expect(() => readData(path)).toThrowError(/invalid json/i);
  });

  it('preserves all fields through round-trip', () => {
    const path = mkPath();
    const data: AppData = {
      schemaVersion: 1,
      tasks: [
        { id: 't1', title: 'Task one', status: 'done', createdAt: '2026-01-01T00:00:00.000Z', doneAt: '2026-01-02T00:00:00.000Z' },
      ],
      sessions: [
        { id: 's1', kind: 'focus', startedAt: '2026-01-01T10:00:00.000Z', minutes: 25 },
      ],
    };
    writeData(path, data);
    expect(readData(path)).toEqual(data);
  });

  it('overwrites existing file atomically', () => {
    const path = mkPath();
    const first: AppData = { schemaVersion: 1, tasks: [], sessions: [] };
    const second: AppData = {
      schemaVersion: 1,
      tasks: [{ id: 'x1', title: 'Updated', status: 'open', createdAt: '2026-01-01T00:00:00.000Z' }],
      sessions: [],
    };
    writeData(path, first);
    writeData(path, second);
    expect(readData(path)).toEqual(second);
  });
});
