#!/usr/bin/env node
import { Command } from 'commander';
import { registerTaskCommands } from './commands/task.js';
import { registerPomodoroCommands } from './commands/pomodoro.js';

const program = new Command();

program
  .name('focus')
  .version('0.1.0')
  .description('Terminal focus and task manager');

registerTaskCommands(program);
registerPomodoroCommands(program);

try {
  program.parse();
} catch (err) {
  console.error('Error:', err instanceof Error ? err.message : err);
  process.exit(1);
}
