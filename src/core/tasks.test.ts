import { describe, it, expect } from 'vitest';
import { addTask, listTasks, completeTask, removeTask, resolveTaskId } from './tasks.js';
import type { Task } from '../types.js';

const NOW = new Date('2026-01-01T10:00:00.000Z');

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'test1234',
    title: 'Test task',
    status: 'open',
    createdAt: NOW.toISOString(),
    ...overrides,
  };
}

describe('addTask', () => {
  it('appends a new open task with injected timestamp', () => {
    const result = addTask([], 'Write tests', NOW);
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe('Write tests');
    expect(result[0].status).toBe('open');
    expect(result[0].createdAt).toBe(NOW.toISOString());
  });

  it('generates a unique id for each task', () => {
    const result = addTask(addTask([], 'Task A', NOW), 'Task B', NOW);
    expect(result[0].id).not.toBe(result[1].id);
  });

  it('does not mutate the original array', () => {
    const original: Task[] = [];
    addTask(original, 'Test', NOW);
    expect(original).toHaveLength(0);
  });
});

describe('listTasks', () => {
  const tasks: Task[] = [
    makeTask({ id: 'a', status: 'open' }),
    makeTask({ id: 'b', status: 'done' }),
    makeTask({ id: 'c', status: 'open' }),
  ];

  it('returns only open tasks by default', () => {
    const result = listTasks(tasks);
    expect(result.every((t) => t.status === 'open')).toBe(true);
    expect(result).toHaveLength(2);
  });

  it('returns only done tasks when filter is done', () => {
    const result = listTasks(tasks, 'done');
    expect(result.every((t) => t.status === 'done')).toBe(true);
    expect(result).toHaveLength(1);
  });

  it('returns all tasks when filter is all', () => {
    expect(listTasks(tasks, 'all')).toHaveLength(3);
  });
});

describe('completeTask', () => {
  it('marks a task as done and sets doneAt', () => {
    const tasks = [makeTask({ id: 'abc' })];
    const result = completeTask(tasks, 'abc', NOW);
    expect(result[0].status).toBe('done');
    expect(result[0].doneAt).toBe(NOW.toISOString());
  });

  it('throws if task id is not found', () => {
    expect(() => completeTask([], 'nonexistent', NOW)).toThrowError(/not found/i);
  });

  it('is idempotent — preserves original doneAt if already done', () => {
    const originalDoneAt = '2025-12-31T00:00:00.000Z';
    const tasks = [makeTask({ id: 'abc', status: 'done', doneAt: originalDoneAt })];
    const result = completeTask(tasks, 'abc', NOW);
    expect(result[0].doneAt).toBe(originalDoneAt);
  });

  it('does not mutate the original array', () => {
    const tasks = [makeTask({ id: 'abc' })];
    completeTask(tasks, 'abc', NOW);
    expect(tasks[0].status).toBe('open');
  });
});

describe('removeTask', () => {
  it('removes the task with the given id', () => {
    const tasks = [makeTask({ id: 'a' }), makeTask({ id: 'b' })];
    const result = removeTask(tasks, 'a');
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('b');
  });

  it('throws if task id is not found', () => {
    expect(() => removeTask([], 'ghost')).toThrowError(/not found/i);
  });

  it('does not mutate the original array', () => {
    const tasks = [makeTask({ id: 'a' })];
    removeTask(tasks, 'a');
    expect(tasks).toHaveLength(1);
  });
});

describe('resolveTaskId', () => {
  const tasks: Task[] = [
    makeTask({ id: 'abc12345' }),
    makeTask({ id: 'abc99999' }),
    makeTask({ id: 'def11111' }),
  ];

  it('resolves a unique prefix to the full id', () => {
    expect(resolveTaskId(tasks, 'def')).toBe('def11111');
  });

  it('resolves a full id exactly', () => {
    expect(resolveTaskId(tasks, 'abc12345')).toBe('abc12345');
  });

  it('throws when no task matches the prefix', () => {
    expect(() => resolveTaskId(tasks, 'zzz')).toThrowError(/no task matches/i);
  });

  it('throws when the prefix is ambiguous', () => {
    expect(() => resolveTaskId(tasks, 'abc')).toThrowError(/ambiguous/i);
  });
});
