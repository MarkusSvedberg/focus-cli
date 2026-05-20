import { readData, writeData } from './storage.js';
import { notify } from './notify.js';

const [, , sessionId, storagePath, durationMsStr] = process.argv;

if (!sessionId || !storagePath || !durationMsStr) {
  process.exit(1);
}

process.title = 'focus-daemon';

const durationMs = parseInt(durationMsStr, 10);

setTimeout(() => {
  try {
    const data = readData(storagePath);
    const session = data.sessions.find((s) => s.id === sessionId);

    if (!session || session.stoppedAt) return;

    notify('Focus session ended', `${session.minutes} min session complete.`);

    const updated = {
      ...data,
      sessions: data.sessions.map((s) =>
        s.id === sessionId ? { ...s, daemonPid: undefined } : s,
      ),
    };
    writeData(storagePath, updated);
  } catch {
    // Daemon errors are silent — never surface to the user
  }
}, durationMs);
