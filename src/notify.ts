import { execFileSync } from 'node:child_process';

export function notify(title: string, body: string): void {
  switch (process.platform) {
    case 'darwin':
      try {
        const script = [
          `set theTitle to ${JSON.stringify(title)}`,
          `set theBody to ${JSON.stringify(body)}`,
          `display notification theBody with title theTitle`,
        ].join('\n');
        execFileSync('osascript', ['-e', script]);
      } catch (err) {
        console.error('focus-cli: notification failed:', err instanceof Error ? err.message : err);
      }
      break;

    case 'linux':
      try {
        execFileSync('notify-send', ['--app-name=focus-cli', '--markup-enable=false', title, body]);
      } catch {
        // notify-send not available or failed — silent degradation
      }
      break;

    case 'win32':
      // Best-effort tier — no-op on Windows
      break;

    default:
      console.error(`focus-cli: notifications not supported on platform ${process.platform}`);
  }
}
