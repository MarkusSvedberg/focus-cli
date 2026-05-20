# Week 2 task
## Part A
### Agent plan
´´´
 Focus-CLI — Initial Implementation Overview

  A terminal-based task manager and Pomodoro timer for developers. Written in TypeScript (Node 20+), installed globally via npm, stores all state in ~/.focus-cli/data.json.

  MVP scope
  - focus task add/list/done/remove — local task management
  - focus pomodoro start/stop/status — focus timers with OS notifications (macOS Notification Center / Linux notify-send)

  Key architectural decisions
  - Background daemon per timer — focus pomodoro start spawns a detached background process that fires an OS notification when the timer expires. Multiple concurrent timers are supported;
  each tracks its own process PID in the session record. stop defaults to the most-recent session; stop --id <id> targets a specific one.
  - Timer state is derived — pomodoro status computes remaining time from stored startedAt + minutes (pure math, no IPC with the daemon). This keeps core logic fully unit-testable.
  - Strict layering — commands → core → storage, imports flow one direction only. All file I/O is isolated in storage.ts; core/ is pure functions with no side effects.
  - Schema-versioned storage — data.json carries a schemaVersion field with a migration framework in place from day one, so future changes never break existing user data.

  Layer breakdown

  ┌──────────┬────────────────────────────────────────────────┬─────────────────────────────────────────────────────────┐
  │  Layer   │                     Files                      │                     What lives here                     │
  ├──────────┼────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┤
  │ Types    │ src/types.ts                                   │ Task, Session, AppData interfaces                       │
  ├──────────┼────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┤
  │ Storage  │ src/storage.ts, src/storage/migrations/        │ JSON read/write (atomic), migration runner              │
  ├──────────┼────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┤
  │ Core     │ src/core/tasks.ts, src/core/timer.ts           │ Pure business logic, fully unit tested                  │
  ├──────────┼────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┤
  │ Daemon   │ src/daemon.ts                                  │ Detached timer process, fires OS notification on expiry │
  ├──────────┼────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┤
  │ Notify   │ src/notify.ts                                  │ OS notification shell-outs (osascript/notify-send)      │
  ├──────────┼────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┤
  │ Commands │ src/commands/task.ts, src/commands/pomodoro.ts │ Thin CLI wires — load, call core, save, print           │
  ├──────────┼────────────────────────────────────────────────┼─────────────────────────────────────────────────────────┤
  │ Entry    │ src/cli.ts                                     │ commander setup, top-level error handling               │
  └──────────┴────────────────────────────────────────────────┴─────────────────────────────────────────────────────────┘

  Testing strategy
  - core/ — full unit tests (all exported functions, edge cases)
  - storage.ts — round-trip, missing file, malformed JSON, migration framework
  - commands/ — one smoke test per subcommand (wire-up only, not re-testing core logic)
  - Daemon and notify — manual verification only (platform shell-outs)

  Stack: TypeScript, commander, picocolors, vitest. No database, no OAuth, no external services.
´´´

### What I changed
* The agent wanted to create the timer app not as a background task. The user would have to run the command again to check if the timer had expired. 
  I changed this to a background task which can create notifications. 

* The agent only thought one timer should be able to run at a time. I told it that it should be able to support multiple

* Added ability to cancel timers with shorthand

### What the agent missed
* The agent wrote code that did not satisfy the tests it wrote in the same pass
* The agent wrote some paths correctly which made the nofitications not work

### Does the project run after implementation?
* No, first try the agent missed ´#!/usr/bin/env node´


