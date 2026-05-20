import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { rmSync, existsSync } from 'node:fs';
import { Command } from 'commander';
import { writeData, readData } from '../storage.js';
import { registerTaskCommands } from './task.js';
import type { AppData } from '../types.js';

function tempPath(): string {
  return join(tmpdir(), `focus-task-test-${randomBytes(8).toString('hex')}.json`);
}

const empty: AppData = { schemaVersion: 1, tasks: [], sessions: [] };

describe('task commands (smoke)', () => {
  let storagePath: string;
  let output: string[];

  beforeEach(() => {
    storagePath = tempPath();
    writeData(storagePath, empty);
    output = [];
    vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
      output.push(args.map(String).join(' '));
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    if (existsSync(storagePath)) rmSync(storagePath);
    vi.restoreAllMocks();
  });

  function runCommand(...args: string[]): void {
    const program = new Command();
    program.exitOverride();
    registerTaskCommands(program, storagePath);
    program.parse(['node', 'focus', ...args]);
  }

  it('add prints "Added" and writes to storage', () => {
    runCommand('task', 'add', 'Buy milk');
    expect(output.some((l) => l.includes('Added') && l.includes('Buy milk'))).toBe(true);
    const data = readData(storagePath);
    expect(data.tasks.some((t) => t.title === 'Buy milk')).toBe(true);
  });

  it('list shows open tasks', () => {
    writeData(storagePath, {
      ...empty,
      tasks: [{ id: 'abc1', title: 'Open task', status: 'open', createdAt: new Date().toISOString() }],
    });
    runCommand('task', 'list');
    expect(output.some((l) => l.includes('Open task'))).toBe(true);
  });

  it('done marks task as done in storage', () => {
    writeData(storagePath, {
      ...empty,
      tasks: [{ id: 'abc1', title: 'Finish me', status: 'open', createdAt: new Date().toISOString() }],
    });
    runCommand('task', 'done', 'abc1');
    const data = readData(storagePath);
    expect(data.tasks.find((t) => t.id === 'abc1')?.status).toBe('done');
  });

  it('remove deletes task from storage', () => {
    writeData(storagePath, {
      ...empty,
      tasks: [{ id: 'abc1', title: 'Remove me', status: 'open', createdAt: new Date().toISOString() }],
    });
    runCommand('task', 'remove', 'abc1');
    const data = readData(storagePath);
    expect(data.tasks.find((t) => t.id === 'abc1')).toBeUndefined();
  });
});
