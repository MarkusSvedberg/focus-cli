import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { rmSync, existsSync } from 'node:fs';
import { Command } from 'commander';
import { writeData, readData } from '../storage.js';
import { registerPomodoroCommands } from './pomodoro.js';
import type { AppData } from '../types.js';

function tempPath(): string {
  return join(tmpdir(), `focus-pom-test-${randomBytes(8).toString('hex')}.json`);
}

const empty: AppData = { schemaVersion: 1, tasks: [], sessions: [] };

describe('pomodoro commands (smoke)', () => {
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
    registerPomodoroCommands(program, storagePath);
    program.parse(['node', 'focus', ...args]);
  }

  it('start writes a session to storage and prints end time', () => {
    runCommand('pomodoro', 'start', '--minutes', '10');
    const data = readData(storagePath);
    expect(data.sessions).toHaveLength(1);
    expect(data.sessions[0].minutes).toBe(10);
    expect(output.some((l) => l.includes('Focusing'))).toBe(true);
  });

  it('start uses 25 minutes by default', () => {
    runCommand('pomodoro', 'start');
    const data = readData(storagePath);
    expect(data.sessions[0].minutes).toBe(25);
  });

  it('stop sets stoppedAt on the active session', () => {
    const session = {
      id: 'sess1234',
      kind: 'focus' as const,
      startedAt: new Date(Date.now() - 5000).toISOString(),
      minutes: 25,
    };
    writeData(storagePath, { ...empty, sessions: [session] });
    vi.spyOn(process, 'kill').mockReturnValue(true);
    runCommand('pomodoro', 'stop');
    const data = readData(storagePath);
    expect(data.sessions[0].stoppedAt).toBeDefined();
  });

  it('status shows no active sessions on empty storage', () => {
    runCommand('pomodoro', 'status');
    expect(output.some((l) => l.includes('No active sessions'))).toBe(true);
  });

  it('status shows remaining time for a running session', () => {
    const session = {
      id: 'sess1234',
      kind: 'focus' as const,
      startedAt: new Date(Date.now() - 60000).toISOString(),
      minutes: 25,
    };
    writeData(storagePath, { ...empty, sessions: [session] });
    runCommand('pomodoro', 'status');
    expect(output.some((l) => l.includes('remaining'))).toBe(true);
  });
});
