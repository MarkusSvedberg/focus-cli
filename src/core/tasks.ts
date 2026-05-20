import { randomUUID } from 'node:crypto';
import type { Task } from '../types.js';

export function addTask(tasks: Task[], title: string, now: Date): Task[] {
  const task: Task = {
    id: randomUUID().slice(0, 8),
    title,
    status: 'open',
    createdAt: now.toISOString(),
  };
  return [...tasks, task];
}

export function listTasks(tasks: Task[], filter: 'open' | 'done' | 'all' = 'open'): Task[] {
  if (filter === 'all') return tasks;
  return tasks.filter((t) => t.status === filter);
}

export function completeTask(tasks: Task[], id: string, now: Date): Task[] {
  const task = tasks.find((t) => t.id === id);
  if (!task) throw new Error(`Task not found: ${id}`);
  return tasks.map((t) =>
    t.id === id ? { ...t, status: 'done' as const, doneAt: t.doneAt ?? now.toISOString() } : t,
  );
}

export function removeTask(tasks: Task[], id: string): Task[] {
  const task = tasks.find((t) => t.id === id);
  if (!task) throw new Error(`Task not found: ${id}`);
  return tasks.filter((t) => t.id !== id);
}

export function resolveTaskId(tasks: Task[], prefix: string): string {
  const matches = tasks.filter((t) => t.id.startsWith(prefix));
  if (matches.length === 0) throw new Error(`No task matches: ${prefix}`);
  if (matches.length > 1)
    throw new Error(
      `Ambiguous id '${prefix}' matches ${matches.length} tasks: ${matches.map((t) => t.id).join(', ')}`,
    );
  return matches[0].id;
}
