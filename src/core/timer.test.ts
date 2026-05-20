import { describe, it, expect } from 'vitest';
import {
  startSession,
  getTimerState,
  getTimerStates,
  activeSessions,
  stopSession,
  formatRemaining,
} from './timer.js';
import type { Session } from '../types.js';

const BASE = new Date('2026-01-01T10:00:00.000Z');
function minutesLater(n: number): Date {
  return new Date(BASE.getTime() + n * 60 * 1000);
}

function makeSession(overrides: Partial<Session> = {}): Session {
  return {
    id: 'sess1234',
    kind: 'focus',
    startedAt: BASE.toISOString(),
    minutes: 25,
    ...overrides,
  };
}

describe('startSession', () => {
  it('creates a new session with correct fields', () => {
    const { sessions, newSession } = startSession([], 25, BASE);
    expect(newSession.minutes).toBe(25);
    expect(newSession.kind).toBe('focus');
    expect(newSession.startedAt).toBe(BASE.toISOString());
    expect(newSession.stoppedAt).toBeUndefined();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toBe(newSession);
  });

  it('stores daemonPid when provided', () => {
    const { newSession } = startSession([], 25, BASE, 12345);
    expect(newSession.daemonPid).toBe(12345);
  });

  it('appends to existing sessions without mutating', () => {
    const existing = [makeSession({ id: 'old' })];
    const { sessions } = startSession(existing, 10, BASE);
    expect(sessions).toHaveLength(2);
    expect(existing).toHaveLength(1);
  });
});

describe('getTimerState', () => {
  it('returns running with correct remaining seconds', () => {
    const session = makeSession({ minutes: 25 });
    const now = minutesLater(10);
    const state = getTimerState(session, now);
    expect(state.status).toBe('running');
    expect(state.remainingSeconds).toBe(15 * 60);
  });

  it('returns finished when time has elapsed', () => {
    const session = makeSession({ minutes: 25 });
    const state = getTimerState(session, minutesLater(26));
    expect(state.status).toBe('finished');
    expect(state.remainingSeconds).toBe(0);
  });

  it('returns finished exactly at end time', () => {
    const session = makeSession({ minutes: 25 });
    const state = getTimerState(session, minutesLater(25));
    expect(state.status).toBe('finished');
  });

  it('returns stopped when stoppedAt is set', () => {
    const session = makeSession({ stoppedAt: minutesLater(5).toISOString() });
    const state = getTimerState(session, minutesLater(10));
    expect(state.status).toBe('stopped');
    expect(state.remainingSeconds).toBe(0);
  });

  it('includes the session in the returned state', () => {
    const session = makeSession();
    const state = getTimerState(session, minutesLater(1));
    expect(state.session).toBe(session);
  });
});

describe('getTimerStates', () => {
  it('returns state for each non-stopped session', () => {
    const sessions = [
      makeSession({ id: 'a', minutes: 25 }),
      makeSession({ id: 'b', minutes: 10, startedAt: minutesLater(5).toISOString() }),
    ];
    const states = getTimerStates(sessions, minutesLater(3));
    expect(states).toHaveLength(2);
  });

  it('includes stopped sessions with status stopped', () => {
    const sessions = [
      makeSession({ id: 'a' }),
      makeSession({ id: 'b', stoppedAt: minutesLater(2).toISOString() }),
    ];
    const states = getTimerStates(sessions, minutesLater(5));
    expect(states).toHaveLength(2);
    expect(states.find((s) => s.session?.id === 'b')?.status).toBe('stopped');
  });

  it('returns empty array when no sessions exist', () => {
    expect(getTimerStates([], BASE)).toEqual([]);
  });
});

describe('activeSessions', () => {
  it('returns only sessions without stoppedAt', () => {
    const sessions = [
      makeSession({ id: 'a' }),
      makeSession({ id: 'b', stoppedAt: minutesLater(5).toISOString() }),
    ];
    const active = activeSessions(sessions);
    expect(active).toHaveLength(1);
    expect(active[0].id).toBe('a');
  });

  it('includes finished sessions (no stoppedAt, just past end time)', () => {
    const session = makeSession({ minutes: 1 });
    expect(activeSessions([session])).toHaveLength(1);
  });
});

describe('formatRemaining', () => {
  it('formats whole minutes correctly', () => {
    expect(formatRemaining(15 * 60)).toBe('15:00');
  });

  it('zero-pads seconds below 10', () => {
    expect(formatRemaining(5 * 60 + 7)).toBe('5:07');
  });

  it('formats zero as 0:00', () => {
    expect(formatRemaining(0)).toBe('0:00');
  });
});

describe('stopSession', () => {
  it('stops the most recent active session when no id given', () => {
    const sessions = [makeSession({ id: 'first' }), makeSession({ id: 'second' })];
    const result = stopSession(sessions, minutesLater(5));
    expect(result.find((s) => s.id === 'second')?.stoppedAt).toBeDefined();
    expect(result.find((s) => s.id === 'first')?.stoppedAt).toBeUndefined();
  });

  it('stops a specific session by id', () => {
    const sessions = [makeSession({ id: 'first' }), makeSession({ id: 'second' })];
    const result = stopSession(sessions, minutesLater(5), 'first');
    expect(result.find((s) => s.id === 'first')?.stoppedAt).toBeDefined();
    expect(result.find((s) => s.id === 'second')?.stoppedAt).toBeUndefined();
  });

  it('throws when no active sessions exist', () => {
    const stopped = [makeSession({ stoppedAt: minutesLater(1).toISOString() })];
    expect(() => stopSession(stopped, minutesLater(5))).toThrowError(/no active session/i);
  });

  it('throws when specified id is not found', () => {
    expect(() => stopSession([], minutesLater(5), 'ghost')).toThrowError(/not found/i);
  });

  it('does not mutate the original array', () => {
    const sessions = [makeSession()];
    stopSession(sessions, minutesLater(5));
    expect(sessions[0].stoppedAt).toBeUndefined();
  });
});
