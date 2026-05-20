import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import type { Command } from 'commander';
import pc from 'picocolors';
import { readData, writeData, defaultStoragePath } from '../storage.js';
import { startSession, stopSession, getTimerStates } from '../core/timer.js';

function isDaemonAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function formatRemaining(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function registerPomodoroCommands(program: Command, storagePath?: string): void {
  const getPath = (): string => storagePath ?? defaultStoragePath();
  const pom = program.command('pomodoro').alias('p').description('Manage focus sessions');

  pom
    .command('start')
    .description('Start a focus session')
    .option('-m, --minutes <n>', 'Duration in minutes', '25')
    .action((opts: { minutes: string }) => {
      const minutes = parseInt(opts.minutes, 10);
      if (isNaN(minutes) || minutes <= 0) {
        console.error('Invalid minutes value. Must be a positive integer.');
        process.exit(1);
      }

      const path = getPath();
      const data = readData(path);
      const now = new Date();

      const { sessions, newSession } = startSession(data.sessions, minutes, now);
      writeData(path, { ...data, sessions });

      const durationMs = minutes * 60 * 1000;
      const daemonScript = join(dirname(fileURLToPath(import.meta.url)), '..', 'daemon.js');
      const child = spawn(
        process.execPath,
        [daemonScript, newSession.id, path, String(durationMs)],
        { detached: true, stdio: 'ignore' },
      );
      child.unref();

      const sessionsWithPid = sessions.map((s) =>
        s.id === newSession.id ? { ...s, daemonPid: child.pid } : s,
      );
      writeData(path, { ...data, sessions: sessionsWithPid });

      const endTime = new Date(now.getTime() + durationMs);
      const endStr = endTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      console.log(
        `${pc.green('●')} Focusing for ${minutes} min. Ends at ${endStr} ${pc.dim(`[${newSession.id}]`)}`,
      );
    });

  pom
    .command('stop')
    .description('Stop the most recent active session (or specify --id)')
    .option('--id <id>', 'Stop a specific session by id')
    .action((opts: { id?: string }) => {
      const path = getPath();
      const data = readData(path);
      const now = new Date();

      const active = data.sessions.filter((s) => !s.stoppedAt);
      if (active.length === 0) {
        console.log('No active sessions.');
        return;
      }

      let target;
      if (opts.id) {
        const matches = active.filter((s) => s.id.startsWith(opts.id!));
        if (matches.length === 0) {
          console.error(`No session matches: ${opts.id}`);
          process.exit(1);
        }
        if (matches.length > 1) {
          console.error(`Ambiguous id '${opts.id}' matches ${matches.length} sessions: ${matches.map((s) => s.id).join(', ')}`);
          process.exit(1);
        }
        target = matches[0];
      } else {
        target = active[active.length - 1];
      }

      if (target.daemonPid && isDaemonAlive(target.daemonPid)) {
        try {
          process.kill(target.daemonPid, 'SIGTERM');
        } catch { /* already gone */ }
      }

      let sessions;
      try {
        sessions = stopSession(data.sessions, now, target.id);
      } catch (err) {
        console.error(err instanceof Error ? err.message : err);
        process.exit(1);
      }
      writeData(path, { ...data, sessions });
      console.log(`Stopped ${pc.dim(`[${target.id}]`)} (${target.minutes} min session)`);
    });

  pom
    .command('status')
    .description('Show active sessions (--all to include finished and cancelled)')
    .option('-a, --all', 'Show all sessions including finished and cancelled')
    .action((opts: { all?: boolean }) => {
      const data = readData(getPath());
      const now = new Date();
      const allStates = getTimerStates(data.sessions, now);
      const states = opts.all ? allStates : allStates.filter((s) => s.status === 'running');

      if (states.length === 0) {
        const hint = !opts.all && allStates.length > 0 ? ' (use --all to see finished and cancelled)' : '';
        console.log(`No active sessions.${hint}`);
        return;
      }

      for (const state of states) {
        const id = pc.dim(`[${state.session!.id}]`);
        if (state.status === 'running') {
          console.log(`${pc.green('●')} ${id} ${formatRemaining(state.remainingSeconds)} remaining`);
        } else if (state.status === 'finished') {
          console.log(`${pc.yellow('○')} ${id} Timer finished`);
        } else if (state.status === 'stopped') {
          console.log(`${pc.dim('✕')} ${id} Cancelled`);
        }
      }
    });

  pom
    .command('clear').alias('c')
    .description('Clear all sessions from the list')
    .action(() => {
      const path = getPath();
      const data = readData(path);
      writeData(path, { ...data, sessions: [] });
      console.log('Cleared all sessions.');
    });
}
