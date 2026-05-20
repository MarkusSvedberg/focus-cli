import { randomUUID } from 'node:crypto';
import type { Session } from '../types.js';

export interface TimerState {
  status: 'running' | 'finished' | 'stopped' | 'idle';
  remainingSeconds: number;
  session?: Session;
}

export function startSession(
  sessions: Session[],
  minutes: number,
  now: Date,
  daemonPid?: number,
): { sessions: Session[]; newSession: Session } {
  const newSession: Session = {
    id: randomUUID().slice(0, 8),
    kind: 'focus',
    startedAt: now.toISOString(),
    minutes,
    daemonPid,
  };
  return { sessions: [...sessions, newSession], newSession };
}

export function getTimerState(session: Session, now: Date): TimerState {
  if (session.stoppedAt) {
    return { status: 'stopped', remainingSeconds: 0, session };
  }
  const endMs = new Date(session.startedAt).getTime() + session.minutes * 60 * 1000;
  const remainingMs = endMs - now.getTime();
  if (remainingMs <= 0) {
    return { status: 'finished', remainingSeconds: 0, session };
  }
  return { status: 'running', remainingSeconds: Math.ceil(remainingMs / 1000), session };
}

export function getTimerStates(sessions: Session[], now: Date): TimerState[] {
  return sessions.map((s) => getTimerState(s, now));
}

export function activeSessions(sessions: Session[]): Session[] {
  return sessions.filter((s) => !s.stoppedAt);
}

export function formatRemaining(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function stopSession(sessions: Session[], now: Date, id?: string): Session[] {
  if (id) {
    const session = sessions.find((s) => s.id === id);
    if (!session) throw new Error(`Session not found: ${id}`);
    return sessions.map((s) => (s.id === id ? { ...s, stoppedAt: now.toISOString() } : s));
  }
  const active = sessions.filter((s) => !s.stoppedAt);
  if (active.length === 0) throw new Error('No active session to stop');
  const mostRecent = active[active.length - 1];
  return sessions.map((s) =>
    s.id === mostRecent.id ? { ...s, stoppedAt: now.toISOString() } : s,
  );
}
