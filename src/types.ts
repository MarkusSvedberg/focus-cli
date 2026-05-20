export interface Task {
  id: string;
  title: string;
  status: 'open' | 'done';
  createdAt: string;
  doneAt?: string;
}

export interface Session {
  id: string;
  kind: 'focus' | 'break';
  startedAt: string;
  minutes: number;
  stoppedAt?: string;
  daemonPid?: number;
}

export interface AppData {
  schemaVersion: number;
  tasks: Task[];
  sessions: Session[];
}
