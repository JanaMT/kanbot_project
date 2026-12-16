import type {
  SprintStats,
  SprintStatus,
  SprintSummary,
  StoryPoints,
  TodoPriority,
  TodoStatus,
  TodoType,
} from '../types/api';
import { DEMO_STORAGE_KEY } from './demoMode';
import { createSeed } from './seed';

// Record shapes: the same as the server's internal ones (minus passwords).

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  /** SHA-256 hex. Demo accounts only live in this browser; this is not real security. */
  passwordHash: string;
  createdAt: string;
}

export interface ProjectRecord {
  id: string;
  userId: string;
  name: string;
  key: string;
  description: string;
  nextTodoNumber: number;
  nextSprintNumber: number;
  createdAt: string;
  updatedAt: string;
}

export interface SprintRecord {
  id: string;
  projectId: string;
  name: string;
  goal: string;
  startDate: string | null;
  endDate: string | null;
  status: SprintStatus;
  startedAt: string | null;
  completedAt: string | null;
  completedStats: (SprintStats & { carriedOver: number }) | null;
  summary: SprintSummary | null;
  createdAt: string;
  updatedAt: string;
}

export interface TodoRecord {
  id: string;
  projectId: string;
  sprintId: string | null;
  key: string;
  title: string;
  description: string;
  type: TodoType;
  status: TodoStatus;
  priority: TodoPriority;
  storyPoints: StoryPoints | null;
  labels: string[];
  dueDate: string | null;
  order: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface Data {
  users: UserRecord[];
  projects: ProjectRecord[];
  sprints: SprintRecord[];
  todos: TodoRecord[];
}

const VERSION = 1;

function load(): Data {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { version?: number; data?: Data };
      if (parsed.version === VERSION && parsed.data?.users && parsed.data.todos) return parsed.data;
    }
  } catch {
    // Corrupt or blocked storage: fall through to a fresh seed.
  }
  return createSeed();
}

/** The in-browser database: everything in memory, saved to localStorage after each write. */
class DemoStore {
  data: Data = load();

  constructor() {
    this.save();
  }

  write<T>(mutate: (data: Data) => T): T {
    const result = mutate(this.data);
    this.save();
    return result;
  }

  private save() {
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify({ version: VERSION, data: this.data }));
    } catch {
      // Storage full or blocked: keep working in memory.
    }
  }
}

export const db = new DemoStore();
