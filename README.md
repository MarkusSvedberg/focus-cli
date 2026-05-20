# focus-cli

Terminal task manager and Pomodoro timer. No browser, no GUI — stays in the terminal where work already happens.

## Install

```sh
npm install -g focus-cli
```

Or clone and link locally:

```sh
git clone <repo>
cd focus-cli
npm install && npm run build && npm link
```

## Tasks

```sh
focus task add "Write tests"       # Add a task
focus task list                    # List open tasks
focus task list --all              # List all tasks (including done)
focus task done <id>               # Mark a task done
focus task remove <id>             # Remove a task
```

## Pomodoro

```sh
focus pomodoro start               # Start a 25-minute session
focus pomodoro start --minutes 50  # Start a custom-length session
focus pomodoro list                # Show all running timers and time remaining
focus pomodoro stop                # Stop the most recent session
focus pomodoro stop --id <id>      # Stop a specific session
```

Multiple timers can run concurrently. When a session ends, a desktop notification fires automatically (macOS Notification Center or Linux `notify-send`).

## Shorthands

Most commands have single-letter aliases for faster typing:

```sh
focus t add "Write tests"   # focus task add
focus t l                   # focus task list
focus t d <id>              # focus task done
focus t r <id>              # focus task remove

focus p start               # focus pomodoro start
focus p l                   # focus pomodoro list
focus p stop                # focus pomodoro stop
focus p c                   # focus pomodoro clear
```

## Storage

All data is stored locally at `~/.focus-cli/data.json`. No account, no network, no sync.
