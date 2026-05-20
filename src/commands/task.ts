import type { Command } from 'commander';
import pc from 'picocolors';
import { readData, writeData, defaultStoragePath } from '../storage.js';
import { addTask, listTasks, completeTask, removeTask, resolveTaskId } from '../core/tasks.js';
import type { Task } from '../types.js';

export function registerTaskCommands(program: Command, storagePath?: string): void {
  const getPath = (): string => storagePath ?? defaultStoragePath();
  const task = program.command('task').alias('t').description('Manage tasks');

  task
    .command('add <title>').alias('a')
    .description('Add a new task')
    .action((title: string) => {
      const path = getPath();
      const data = readData(path);
      const tasks = addTask(data.tasks, title, new Date());
      writeData(path, { ...data, tasks });
      const added = tasks[tasks.length - 1];
      console.log(`Added: ${pc.dim(`[${added.id}]`)} ${added.title}`);
    });

  task
    .command('list').alias('l')
    .description('List open tasks (use --all for all tasks)')
    .option('-a, --all', 'Show all tasks including done')
    .action((opts: { all?: boolean }) => {
      const data = readData(getPath());
      const tasks = listTasks(data.tasks, opts.all ? 'all' : 'open');
      if (tasks.length === 0) {
        console.log(opts.all ? 'No tasks.' : 'No open tasks.');
        return;
      }
      for (const t of tasks) {
        const check = t.status === 'done' ? pc.green('✓') : ' ';
        console.log(`${check} ${pc.dim(`[${t.id}]`)} ${t.title}`);
      }
    });

  task
    .command('done <id>').alias('d')
    .description('Mark a task as done')
    .action((prefix: string) => {
      const path = getPath();
      const data = readData(path);
      let id: string;
      let tasks: Task[];
      try {
        id = resolveTaskId(data.tasks, prefix);
        tasks = completeTask(data.tasks, id, new Date());
      } catch (err) {
        console.error(err instanceof Error ? err.message : err);
        process.exit(1);
      }
      writeData(path, { ...data, tasks });
      console.log(`Done: ${tasks.find((t) => t.id === id)!.title}`);
    });

  task
    .command('remove <id>').alias('r')
    .description('Remove a task')
    .action((prefix: string) => {
      const path = getPath();
      const data = readData(path);
      let tasks: Task[];
      let removed: Task;
      try {
        const id = resolveTaskId(data.tasks, prefix);
        removed = data.tasks.find((t) => t.id === id)!;
        tasks = removeTask(data.tasks, id);
      } catch (err) {
        console.error(err instanceof Error ? err.message : err);
        process.exit(1);
      }
      writeData(path, { ...data, tasks });
      console.log(`Removed: ${removed.title}`);
    });
}
