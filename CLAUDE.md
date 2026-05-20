# CLAUDE.md - Focus-CLI

## Project

A command-line tool for developers that minimizes context switching. It lets the user manage daily tasks and run Pomodoro timers directly in the terminal — no browser, no separate app, no leaving the keyboard. Built for developers who already live in the terminal and want their todo list and focus timer to live there too.

**Problem it solves:** Most task managers and Pomodoro apps pull you out of your editor and into a browser tab or GUI. That context switch is exactly what kills focus. Focus-CLI keeps both in the terminal where work already happens.

## Tech stack

- TypeScript on Node.js (>= 20)
- `commander` for argument parsing
- `picocolors` for terminal colors
- `vitest` for tests
- Local JSON file in the user's home directory (`~/.focus-cli/data.json`) for storage

**Why:** TypeScript gives type safety for the data model without heavy tooling. A local JSON file is enough for single-user, single-machine state — no server, no database, no auth.

## Code conventions

- Type all public functions and all data structures (`Task`, `Session`, etc.) with explicit interfaces.
- `camelCase` for functions and variables, `PascalCase` for types and interfaces.
- One thing per function. If a function needs a comment to explain what it does, split it.
- No comments that restate the code. Comments are for non-obvious *why*.
- Tests live next to implementation (`storage.ts` → `storage.test.ts`).

## Architecture

- **Separation of concerns:** All filesystem I/O lives in `storage.ts`. Commands never read or write the JSON file directly — they go through storage functions.
- **Pure logic is testable:** Helpers that manipulate data (filtering tasks, computing timer state) take inputs and return outputs. No I/O, no globals.
- **Fail gracefully:** Unknown commands or bad arguments show the help menu, not a stack trace. Wrap top-level errors and print a clean message.
- **No global state:** Pass config and dependencies as arguments. The storage path is configurable so tests can use a temp file.
- **Timer state is derived, not polled.** `focus pomodoro status` reads `startedAt` and `minutes` from storage and computes remaining time as `(startedAt + minutes*60s) - now()`. No polling, no `setInterval`, no persistent server. Every status query is a one-shot read/compute/exit.
- **Daemon for end-of-session notification only.** `focus pomodoro start` spawns a detached `daemon.js` process via `child_process.spawn` with `detached: true, stdio: 'ignore'` and immediately unrefs it. The daemon receives the session id, storage path, and duration as argv, sleeps for the session duration via `setTimeout`, then fires the OS notification and clears `daemonPid` from storage. The daemon pid is stored on the `Session` object so `focus pomodoro stop` can send it `SIGTERM`. This is the only background process in the project; all other commands remain one-shot read/compute/write/exit.
- **Time is injected, not called.** Pure logic in `core/` takes a `now: Date` parameter (or a `() => Date` clock) instead of calling `new Date()` or `Date.now()` internally. Only the outermost command layer reads the real clock and passes it down. This makes timer logic deterministically testable without monkey-patching globals.
- **Layering: commands → core → storage. Never upward.** `core/` must not import from `commands/` or `storage.ts`. `storage.ts` must not import from `core/` or `commands/`. Imports flow one direction; violations break testability and the pure-logic guarantee.
- **Schema versioning for `data.json`.** The root JSON object carries a `schemaVersion: number`. On read, if the stored version is older than the current code's version, `storage.ts` runs migrations in order before returning the data. Migrations are append-only and live in `src/storage/migrations/`. This is non-negotiable once published to npm — users upgrading must never lose tasks or sessions.

## Definition of done

A change is not "done" until all of the following hold:

- `npm run build` passes with no TypeScript errors.
- `npm test` passes — all existing tests still green, new tests added for new logic (see "Testing expectations" below).
- For changes that add or modify a CLI command, the command has been run manually at least once on the golden path. State this explicitly in the summary; if it can't be tested (e.g. needs a Teams webhook URL), say so rather than claiming success.
- No new runtime dependency added without explicit user approval (see Rules).
- Behavior on unsupported / missing-tool platforms degrades with a warning, never a crash (see Cross-platform requirement).

**Agent instruction:** Always run `npm run build` and `npm test` yourself before reporting a task complete. Do not ask the user to run them. If either fails, fix it first.

If any of these can't be satisfied, surface it to the user instead of marking the work complete.

## Testing expectations

The bar is intentionally uneven — match the test to where the bug would actually live.

- **`src/core/*` — required.** Every exported function needs unit tests covering the golden path and at least one edge case. Pure logic is cheap to test and is where most real bugs hide.
- **`src/storage.ts` — required.** Round-trip tests against a temp file (use the configurable storage path). Cover: missing file, malformed JSON, concurrent-safe overwrite.
- **`src/commands/*` — smoke only.** One test per command that asserts it wires storage + core correctly and prints something sensible. Don't re-test core logic here.
- **`src/integrations/*` — mock the boundary.** Tests assert the right command/payload is produced, not that the external system received it. Network calls and `child_process` calls are stubbed.
- **`src/notify.ts`, platform shell-outs — not unit tested.** Manually verified per platform; covered by the CI matrix at the build/typecheck level only.

Rules of thumb:
- A bug found in `core/` means a missing test there — add it as part of the fix.
- Don't write tests that just restate the implementation. If a test would only fail when the code is deleted, it's not pulling its weight.
- Tests must not depend on the user's real `~/.focus-cli/` directory. Always use a temp path.

## Cross-platform requirement

focus-cli must run on macOS, Linux, and Windows. The cost of this is mostly discipline, not code — follow these rules:

- **Paths:** always use `path.join()` and `path.sep`. Never hard-code `/` or `\`. Never assume forward slashes in user-provided paths.
- **Home and config dirs:** `os.homedir()` for the user's home; `~/.focus-cli/` resolves via `path.join(os.homedir(), '.focus-cli')`.
- **Line endings:** read and write text with default Node encoding; don't normalize. Tests must not assert on `\n` vs `\r\n`.
- **Shell-outs are per-OS branched:** any `child_process` call must `switch (process.platform)` and have an explicit branch for `darwin`, `linux`, `win32`. Unknown platforms log a warning and no-op.
- **Best-effort tier:** Windows is a supported but best-effort platform. Features that depend on OS conventions (notifications, media control) may degrade — log a warning, never crash. Don't build elaborate Windows-specific fallbacks; if it doesn't work, it doesn't work.
- **Graceful degradation:** any external tool dependency (`git`, `gh`, `playerctl`, `notify-send`) is detected at runtime. Missing tool = feature disabled with a one-line warning, never an error.
- **CI:** GitHub Actions matrix runs `npm test` on `ubuntu-latest`, `macos-latest`, and `windows-latest` for every PR. A platform-specific test failure blocks merge.
- **`bin` and `npm link`:** rely on npm's default `.cmd` shim generation on Windows. Don't write custom launcher scripts.

## Rules — what the agent should NOT do

- Do not introduce a database (SQLite, MongoDB, etc.). Local JSON only.
- Do not add dependencies without asking first. Keep the install footprint small.
- Do not suggest TUI/GUI libraries (blessed, ink, etc.) — plain stdout is enough.
- Do not change the CLI command names or flags once they are in the README — it breaks users' muscle memory.
- Do not write directly to the JSON file from a command file. Always go through `storage.ts`.
- Do not add logging frameworks. `console.log` / `console.error` is fine.

## Project structure

```
/
├── CLAUDE.md
├── README.md
├── package.json
├── tsconfig.json
├── src/
│   ├── cli.ts              # Entry point, commander setup
│   ├── commands/
│   │   ├── task.ts         # add / list / done / remove / log
│   │   ├── pomodoro.ts     # start / stop / status / break
│   │   ├── standup.ts      # standup summary
│   │   └── calendar.ts     # today's meetings from .ics
│   ├── core/
│   │   ├── tasks.ts        # Pure task logic
│   │   ├── timer.ts        # Pure timer logic
│   │   ├── standup.ts      # Pure standup formatting
│   │   └── ical.ts         # Pure .ics parsing
│   ├── integrations/
│   │   ├── webhook.ts      # Outgoing HTTP POST for pomodoro events
│   │   ├── git.ts          # Scan configured repos for commits / PRs
│   │   └── media.ts        # OS-level play/pause for music players
│   ├── notify.ts           # Terminal bell + OS notification
│   ├── storage.ts          # JSON file I/O + schema migration entry point
│   ├── storage/
│   │   └── migrations/     # Versioned, append-only data.json migrations
│   └── types.ts            # Task, Session, Config, LogEntry, CalendarEvent
└── tests/
    ├── tasks.test.ts
    ├── timer.test.ts
    ├── standup.test.ts
    ├── ical.test.ts
    └── storage.test.ts
```

## Setup

```
npm install
npm run build
npm link            # makes `focus` available globally
```

## Run

```
focus task add "Write course assignment"
focus task list
focus pomodoro start --minutes 25
```

## Test

```
npm test
```

## Feature spec — post-MVP additions

All features below extend the MVP without changing existing command names or flags. They share the same JSON file and go through `storage.ts`.

### 1. Terminal bell + OS notification on pomodoro end

- **Command:** none — fires automatically when a pomodoro session reaches zero.
- **Behavior:** writes `\x07` (BEL) to stdout and shows a desktop notification.
- **Implementation:** `src/notify.ts` exports `notify(title, body)`. On macOS shells out to `osascript -e 'display notification ...'`; on Linux uses `notify-send` if present; on Windows falls back to bell only. No new dependency.
- **Config:** `notifications.bell` (boolean, default `true`), `notifications.desktop` (boolean, default `true`).

### 2. `focus task log <message>`

- **Command:** `focus task log "stuck on auth bug"` — appends a free-form note to the currently active task. If no task is active, attaches to the most recently active one and prints which.
- **Optional flag:** `--task <id>` to log against a specific task without making it active.
- **Data model:** add `LogEntry { id: string; taskId: string; at: string; message: string }`. Stored as `logs: LogEntry[]` in the root JSON.
- **Read side:** `focus task list --logs` shows recent log entries under each task. `focus standup` consumes log entries from today.

### 3. `focus pomodoro break [--minutes N]`

- **Command:** `focus pomodoro break --minutes 5` — starts a break timer. Default 5 minutes; long break default 15 with `--long`.
- **Behavior:** identical timer state machine to a pomodoro session, but `Session.kind = "break"`. Break sessions are excluded from focus stats.
- **Data model:** extend `Session` with `kind: "focus" | "break"`.
- **End-of-break:** same notification path as a focus session.

### 4. `focus standup`

- **Command:** `focus standup` — prints a Slack/Teams-pasteable summary.
- **Output sections:**
  - **Yesterday:** tasks marked done since yesterday 00:00, plus log entries from yesterday, plus auto-collected git activity (see below).
  - **Today:** open tasks, with the active task marked.
  - **Blockers:** log entries containing the word `blocker` or `blocked` (case-insensitive) from the last 24h.
- **Flags:** `--since <date>` to override the window, `--format markdown|plain` (default `markdown`), `--no-git` to skip git scanning.
- **Implementation:** `src/core/standup.ts` is pure — takes tasks, sessions, logs, git activity, and a window; returns a string. The command file does the data loading + git shelling out and passes results in.

#### Automatic git activity (Option A — pull model)

- **What it collects, per configured repo, within the standup window:**
  - Commits authored by the user — `git log --author=<git config user.email> --since=<window> --pretty=...`
  - Branches created by the user — derived from reflog / `for-each-ref` filtered by author.
  - *(Optional)* PRs opened or merged via `gh pr list --author "@me" --search "updated:>=<window>"`. Skipped silently if `gh` is not on `PATH` or not authenticated.
- **Config:** `git.repos` (array of absolute paths, required to enable), `git.includePRs` (boolean, default `true` — only takes effect if `gh` is available).
- **Implementation:** `src/integrations/git.ts` shells out to `git` and `gh` via `child_process`. Each repo is scanned independently; failures in one repo log a warning and don't abort the standup. No new dependency.
- **Output shape:** git activity is rendered under "Yesterday" as a sub-list grouped by repo, e.g.:
  ```
  - focus-cli: 3 commits (added standup, fixed timer reset, …), opened PR #12
  ```
- **Privacy:** only commit subjects are read, never diffs. Repos not listed in config are never touched.

### 5. `focus calendar`

- **Command:** `focus calendar` — prints today's meetings.
- **Source:** a remote `webcal://` / `https://` subscription URL configured as `calendar.url`. Outlook's "Publish a calendar" link works directly.
- **Caching:** the fetched `.ics` is cached at `~/.focus-cli/calendar.ics` with a configurable TTL (default 15 min).
- **Implementation:** `src/core/ical.ts` parses a minimal subset of RFC 5545 (`VEVENT`, `SUMMARY`, `DTSTART`, `DTEND`, recurring `RRULE` is out of scope for v1 — log a warning and skip recurring events). No new dependency; small hand-rolled parser.
- **Flags:** `--tomorrow`, `--week`.
- **Out of scope:** writing events, OAuth, Microsoft Graph. Read-only via published `.ics` only.

### 6. Pomodoro webhook

- **Target:** Microsoft Teams Incoming Webhook only. No other providers — keeps the surface small.
- **Trigger:** fires on session start and session end (focus + break).
- **Config:** `webhook.url` (string — the Teams Incoming Webhook URL), `webhook.events` (array, default `["focus.start", "focus.end"]`).
- **Payload:** Teams `MessageCard` JSON. Example for `focus.start`:
  ```json
  {
    "@type": "MessageCard",
    "@context": "https://schema.org/extensions",
    "summary": "Focus started",
    "themeColor": "0078D4",
    "title": "Focusing until 14:25",
    "text": "**Write assignment** — 25 min"
  }
  ```
- **Implementation:** `src/integrations/webhook.ts` uses Node 20's built-in `fetch`. Failures log a warning but never block the timer.

### 7. Auto play/pause music on pomodoro start/end

- **Behavior:** when a focus session starts, send the OS "play" command to whatever media player is active. On session end (and on `focus pomodoro stop`), send "pause". Breaks do not trigger music.
- **No app selection, no playlists, no track info.** The user picks what to play before starting; focus-cli only toggles playback.
- **Implementation:** `src/integrations/media.ts` shells out per platform:
  - **macOS:** `osascript -e 'tell application "Spotify" to play'` and `... to pause`. Falls back to Apple Music (`tell application "Music"`) if Spotify isn't running. Detection via `pgrep`.
  - **Linux:** `playerctl play` / `playerctl pause`. Skipped silently if `playerctl` is not on `PATH`.
  - **Windows:** PowerShell `(New-Object -ComObject WScript.Shell).SendKeys([char]179)` style media-key simulation. Best-effort.
- **Config:** `media.autoPlay` (boolean, default `false` — opt-in), `media.player` (`"spotify" | "apple-music" | "auto"`, default `"auto"`, macOS only).
- **Failure mode:** any error logs a warning and is ignored. Music control must never block or delay the timer.

### Config file

`~/.focus-cli/config.json`, loaded once at startup. Schema:

```ts
interface Config {
  notifications: { bell: boolean; desktop: boolean };
  calendar?: { url: string; cacheTtlMinutes: number };
  webhook?: {
    url: string;
    events: Array<"focus.start" | "focus.end" | "break.start" | "break.end">;
  };
  git?: { repos: string[]; includePRs: boolean };
  media?: { autoPlay: boolean; player: "spotify" | "apple-music" | "auto" };
}
```

Missing config = feature disabled, never an error.

## Considered and rejected

Features that sound useful but were deliberately turned down. Recorded so future-me doesn't re-litigate the same ideas.

- **`focus check email` / `focus check messages` (Outlook + Teams unread counts).** Only viable path is Microsoft Graph, which requires OAuth, an Azure app registration shipped with the CLI, and tenant admin consent that many corporate tenants block by default. Violates the "no OAuth, no Graph" rule and the consent risk alone could burn a week with nothing to show. IMAP could cover Outlook only, but needs a new dep and Teams has no IMAP equivalent.
- **Slack integration (status updates, unread DMs).** Same OAuth + app-registration story as Graph, plus a separate one for Slack. Teams webhook already covers the "broadcast that I'm focusing" use case; anything richer is feature creep.
- **Jira / Linear / GitHub Issues sync.** Each is a separate OAuth flow and a separate data model to keep in sync. The local JSON store stops being the source of truth, which breaks the architecture. Use the existing tools' CLIs instead.
- **AI-generated standup summaries.** Pulls in an LLM SDK, an API key, network cost, and non-determinism. Rule-based formatting in `core/standup.ts` is good enough and stays testable.
- **Auto-detect the active task from IDE / window title.** Requires platform-specific permissions (macOS Accessibility, X11 hooks), is brittle, and the privacy story is bad. `focus task start <id>` is one keystroke away.
- **Cross-machine sync via Dropbox / iCloud / git.** Already in the original out-of-scope list, but worth restating: concurrent writes to the JSON file from two machines will corrupt state. Doing this safely means a server, which is a different project.
- **Web dashboard / TUI / mobile companion.** Each is a project of its own. Plain stdout is the whole point.
- **Spotify Web API integration (playlist selection, track info).** OAuth again, and the "what music" question is endless. OS-level media control (see feature 7) covers the useful 80% without any of that.

## Scope for the 6-week course

**MVP (must have):** task add/list/done/remove, pomodoro start/stop/status, persistent JSON storage, published to npm so others can `npm i -g focus-cli`.

**Planned post-MVP (this spec):** terminal bell + desktop notification, `task log`, `pomodoro break`, `standup` (with git activity), `calendar`, pomodoro webhook, auto play/pause music.

**Out of scope:** sync across machines, team features, web UI, mobile, calendar write access, OAuth-based integrations (Microsoft Graph, Google Calendar API), recurring-event expansion in `.ics` parsing.
