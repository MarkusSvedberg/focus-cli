import { resolve, extname } from 'node:path';
import { readData, writeData } from './storage.js';
import { notify } from './notify.js';

const [, , sessionId, storagePath, durationMsStr] = process.argv;

if (!sessionId || !storagePath || !durationMsStr) {
  process.exit(1);
}

const resolvedPath = resolve(storagePath);
if (extname(resolvedPath) !== '.json') {
  process.exit(1);
}

const durationMs = Number(durationMsStr);
if (!Number.isFinite(durationMs) || durationMs <= 0) {
  process.exit(1);
}

process.title = 'focus-daemon';

setTimeout(() => {
  try {
    const data = readData(resolvedPath);
    const session = data.sessions.find((s) => s.id === sessionId);

    if (!session || session.stoppedAt) return;

    notify('Focus session ended', `${session.minutes} min session complete.`);

    const updated = {
      ...data,
      sessions: data.sessions.map((s) =>
        s.id === sessionId ? { ...s, daemonPid: undefined } : s,
      ),
    };
    writeData(resolvedPath, updated);
  } catch (err) {
    process.stderr.write(`focus-daemon: ${err instanceof Error ? err.message : err}\n`);
  }
}, durationMs);
