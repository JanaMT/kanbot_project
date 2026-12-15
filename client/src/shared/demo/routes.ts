/**
 * The demo API: every endpoint of the Kanbot server, answered in the browser.
 * Ports of server/src/routes/*.routes.ts, one handler per endpoint.
 * Handlers return `[status, body]`; thrown DemoErrors become `{ error: {...} }`.
 */
import { z } from 'zod';
import { TODO_STATUSES } from '../types/api';
import type { SprintBoardResponse, Todo, TodoStatus } from '../types/api';
import { mockChat, mockGenerateTodos, mockPlanSprint, mockSummarizeSprint } from './ai';
import { db } from './db';
import type { ProjectRecord, SprintRecord, TodoRecord } from './db';
import { badRequest, conflict, DemoError } from './errors';
import {
  createTodoSchema,
  dateOnly,
  parse,
  priority,
  status as statusSchema,
  todoType,
  updateTodoSchema,
} from './schemas';
import {
  activeSprintOf,
  addDays,
  applyStatus,
  assertMovable,
  assertOpenSprint,
  byOrder,
  getProject,
  getSprint,
  getTodo,
  listOf,
  moveTodo,
  nextOrder,
  now,
  renumber,
  sortSprints,
  statsFor,
  toProjectWithStats,
  today,
  todosOfSprint,
  toSprint,
  toTodo,
  toUser,
} from './service';

export interface Req {
  userId: string | null;
  params: Record<string, string>;
  query: Record<string, unknown>;
  body: unknown;
}
type Res = [status: number, body?: unknown];
type Handler = (req: Req) => Res | Promise<Res>;

const uuid = () => crypto.randomUUID();

/** The fake "JWT": `demo.<userId>`. */
const signToken = (userId: string) => `demo.${userId}`;

async function sha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function requireUser(req: Req) {
  const user = req.userId ? db.data.users.find((u) => u.id === req.userId) : undefined;
  if (!user) throw new DemoError(401, 'UNAUTHORIZED', 'Your session has expired. Please log in again.');
  return user;
}

// ───────────────────────────── Auth ─────────────────────────────

const email = z.email('Enter a valid email address').trim().toLowerCase();

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  email,
  password: z.string().min(8, 'Password must be at least 8 characters').max(200),
});
const loginSchema = z.object({ email, password: z.string().min(1, 'Password is required') });

const register: Handler = async ({ body }) => {
  const input = parse(registerSchema, body);
  if (db.data.users.some((u) => u.email === input.email)) {
    throw new DemoError(409, 'CONFLICT', 'An account with this email already exists.', [
      { path: 'email', message: 'An account with this email already exists.' },
    ]);
  }
  const user = {
    id: uuid(),
    name: input.name,
    email: input.email,
    passwordHash: await sha256(input.password),
    createdAt: now(),
  };
  db.write((d) => d.users.push(user));
  return [201, { token: signToken(user.id), user: toUser(user) }];
};

const login: Handler = async ({ body }) => {
  const input = parse(loginSchema, body);
  const user = db.data.users.find((u) => u.email === input.email);
  if (!user || user.passwordHash !== (await sha256(input.password))) {
    throw new DemoError(401, 'UNAUTHORIZED', 'Incorrect email or password.');
  }
  return [200, { token: signToken(user.id), user: toUser(user) }];
};

const me: Handler = (req) => [200, { user: toUser(requireUser(req)) }];

// ───────────────────────────── Projects ─────────────────────────────

const keySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{2,6}$/, 'Key must be 2–6 letters');

const createProjectSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  key: keySchema.optional(),
  description: z.string().trim().max(500).default(''),
});
const updateProjectSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(80),
    key: keySchema,
    description: z.string().trim().max(500),
  })
  .partial();

/** "Mobile App Redesign" → "MAR", "Kanbot" → "KAN". */
function keyFromName(name: string): string {
  const words = name.toUpperCase().replace(/[^A-Z ]/g, ' ').split(/\s+/).filter(Boolean);
  const key = words.length > 1 ? words.map((w) => w[0]).join('').slice(0, 4) : (words[0] ?? '').slice(0, 3);
  return key.length >= 2 ? key : 'PRJ';
}

function assertUniqueKey(userId: string, key: string, exceptId?: string) {
  if (db.data.projects.some((p) => p.userId === userId && p.key === key && p.id !== exceptId)) {
    throw Object.assign(conflict(`You already have a project with the key "${key}".`), {
      details: [{ path: 'key', message: 'This key is already used by another project' }],
    });
  }
}

const listProjects: Handler = (req) => {
  const user = requireUser(req);
  const projects = db.data.projects
    .filter((p) => p.userId === user.id)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map(toProjectWithStats);
  return [200, { projects }];
};

const createProject: Handler = (req) => {
  const user = requireUser(req);
  const input = parse(createProjectSchema, req.body);
  let key = input.key ?? keyFromName(input.name);
  if (!input.key) {
    // If the generated key is taken, try KANA, KANB, ...
    const base = key;
    for (let i = 0; db.data.projects.some((p) => p.userId === user.id && p.key === key); i++) {
      key = (base + String.fromCharCode(65 + i)).slice(0, 6);
    }
  }
  assertUniqueKey(user.id, key);
  const project: ProjectRecord = {
    id: uuid(),
    userId: user.id,
    name: input.name,
    key,
    description: input.description,
    nextTodoNumber: 1,
    nextSprintNumber: 1,
    createdAt: now(),
    updatedAt: now(),
  };
  db.write((d) => d.projects.push(project));
  return [201, { project: toProjectWithStats(project) }];
};

const getProjectH: Handler = (req) => {
  const project = getProject(requireUser(req).id, req.params.projectId!);
  return [200, { project: toProjectWithStats(project) }];
};

const updateProject: Handler = (req) => {
  const user = requireUser(req);
  const project = getProject(user.id, req.params.projectId!);
  const input = parse(updateProjectSchema, req.body);
  if (input.key) assertUniqueKey(user.id, input.key, project.id);
  db.write(() => {
    Object.assign(project, input, { updatedAt: now() });
    // Existing todo keys keep their old prefix: keys never change.
  });
  return [200, { project: toProjectWithStats(project) }];
};

const deleteProject: Handler = (req) => {
  const project = getProject(requireUser(req).id, req.params.projectId!);
  db.write((d) => {
    d.projects = d.projects.filter((p) => p.id !== project.id);
    d.sprints = d.sprints.filter((s) => s.projectId !== project.id);
    d.todos = d.todos.filter((t) => t.projectId !== project.id);
  });
  return [204];
};

// ───────────────────────────── Todos ─────────────────────────────

type CreateInput = z.infer<typeof createTodoSchema>;

/** Builds a record appended at the end of its list. Call inside db.write. */
function buildTodo(project: ProjectRecord, input: CreateInput): TodoRecord {
  const todo: TodoRecord = {
    id: uuid(),
    projectId: project.id,
    sprintId: input.sprintId,
    key: `${project.key}-${project.nextTodoNumber++}`,
    title: input.title,
    description: input.description,
    type: input.type,
    status: 'todo',
    priority: input.priority,
    storyPoints: input.storyPoints as TodoRecord['storyPoints'],
    labels: input.labels,
    dueDate: input.dueDate,
    order: 0,
    createdAt: now(),
    updatedAt: now(),
    completedAt: null,
  };
  applyStatus(todo, input.status);
  todo.order = nextOrder(todo);
  return todo;
}

const STATUS_RANK = Object.fromEntries(TODO_STATUSES.map((s, i) => [s, i])) as Record<string, number>;

const listQuery = z.object({
  sprintId: z.string().optional(),
  status: statusSchema.optional(),
  priority: priority.optional(),
  type: todoType.optional(),
  search: z.string().trim().max(100).optional(),
});

const listTodos: Handler = (req) => {
  const project = getProject(requireUser(req).id, req.params.projectId!);
  const q = parse(listQuery, req.query);
  const search = q.search?.toLowerCase();
  const todos = db.data.todos
    .filter((t) => t.projectId === project.id)
    .filter((t) => q.sprintId === undefined || t.sprintId === (q.sprintId === 'backlog' ? null : q.sprintId))
    .filter((t) => !q.status || t.status === q.status)
    .filter((t) => !q.priority || t.priority === q.priority)
    .filter((t) => !q.type || t.type === q.type)
    .filter((t) => !search || [t.key, t.title, t.description, ...t.labels].some((f) => f.toLowerCase().includes(search)))
    .sort((a, b) =>
      a.sprintId === b.sprintId
        ? (a.sprintId === null ? 0 : STATUS_RANK[a.status]! - STATUS_RANK[b.status]!) || byOrder(a, b)
        : (a.sprintId ?? '').localeCompare(b.sprintId ?? ''),
    );
  return [200, { todos: todos.map(toTodo) }];
};

const createTodo: Handler = (req) => {
  const project = getProject(requireUser(req).id, req.params.projectId!);
  const input = parse(createTodoSchema, req.body);
  assertOpenSprint(project.id, input.sprintId);
  const todo = db.write((d) => {
    const t = buildTodo(project, input);
    d.todos.push(t);
    project.updatedAt = now();
    return t;
  });
  return [201, { todo: toTodo(todo) }];
};

const bulkCreateTodos: Handler = (req) => {
  const project = getProject(requireUser(req).id, req.params.projectId!);
  const input = parse(z.object({ todos: z.array(createTodoSchema).min(1).max(50) }), req.body);
  input.todos.forEach((t, i) => assertOpenSprint(project.id, t.sprintId, `todos.${i}.sprintId`));
  const todos = db.write((d) => {
    const created = input.todos.map((item) => {
      const t = buildTodo(project, item);
      d.todos.push(t); // push one by one so nextOrder sees the previous ones
      return t;
    });
    project.updatedAt = now();
    return created;
  });
  return [201, { todos: todos.map(toTodo) }];
};

const getTodoH: Handler = (req) => {
  const { todo } = getTodo(requireUser(req).id, req.params.todoId!);
  return [200, { todo: toTodo(todo) }];
};

const updateTodo: Handler = (req) => {
  const { todo, project } = getTodo(requireUser(req).id, req.params.todoId!);
  const { sprintId, status: newStatus, ...fields } = parse(updateTodoSchema, req.body);
  const sprintChanges = sprintId !== undefined && sprintId !== todo.sprintId;
  if (sprintChanges || (newStatus && newStatus !== todo.status)) assertMovable(todo);
  if (sprintChanges) assertOpenSprint(project.id, sprintId);

  db.write(() => {
    Object.assign(todo, fields, { updatedAt: now() });
    const targetSprint = sprintId === undefined ? todo.sprintId : sprintId;
    const targetStatus = newStatus ?? todo.status;
    const listChanges = targetSprint !== todo.sprintId || (targetSprint !== null && targetStatus !== todo.status);
    if (listChanges) {
      // Moving to another list: append at the end of it.
      moveTodo(todo, { sprintId: targetSprint, status: targetStatus, position: Number.MAX_SAFE_INTEGER });
    } else {
      applyStatus(todo, targetStatus); // backlog todos can change status without moving
    }
    project.updatedAt = now();
  });
  return [200, { todo: toTodo(todo) }];
};

const moveTodoH: Handler = (req) => {
  const { todo, project } = getTodo(requireUser(req).id, req.params.todoId!);
  const input = parse(
    z.object({
      sprintId: z.string().nullable().optional(),
      status: statusSchema.optional(),
      position: z.number().int().min(0, 'Position must be 0 or more'),
    }),
    req.body,
  );
  assertMovable(todo);
  const sprintId = input.sprintId === undefined ? todo.sprintId : input.sprintId;
  if (sprintId !== todo.sprintId) assertOpenSprint(project.id, sprintId);
  db.write(() => {
    moveTodo(todo, { sprintId, status: input.status ?? todo.status, position: input.position });
    project.updatedAt = now();
  });
  return [200, { todo: toTodo(todo) }];
};

const deleteTodo: Handler = (req) => {
  const { todo } = getTodo(requireUser(req).id, req.params.todoId!);
  db.write((d) => {
    d.todos = d.todos.filter((t) => t.id !== todo.id);
    renumber(listOf(todo));
  });
  return [204];
};

// ───────────────────────────── Sprints ─────────────────────────────

const sprintFields = {
  name: z.string().trim().min(1, 'Name is required').max(80),
  goal: z.string().trim().max(300),
  startDate: dateOnly.nullable(),
  endDate: dateOnly.nullable(),
};

function assertDates(startDate: string | null | undefined, endDate: string | null | undefined) {
  if (startDate && endDate && endDate < startDate) throw badRequest('End date must be on or after the start date', 'endDate');
}

const listSprints: Handler = (req) => {
  const project = getProject(requireUser(req).id, req.params.projectId!);
  const sprints = sortSprints(db.data.sprints.filter((s) => s.projectId === project.id));
  return [200, { sprints: sprints.map(toSprint) }];
};

const createSprint: Handler = (req) => {
  const project = getProject(requireUser(req).id, req.params.projectId!);
  const input = parse(
    z.object({
      name: sprintFields.name.optional(),
      goal: sprintFields.goal.default(''),
      startDate: sprintFields.startDate.default(null),
      endDate: sprintFields.endDate.default(null),
      todoIds: z.array(z.string()).max(100).default([]),
    }),
    req.body,
  );
  assertDates(input.startDate, input.endDate);
  const todos = input.todoIds.map((id, i) => {
    const todo = db.data.todos.find((t) => t.id === id && t.projectId === project.id);
    if (!todo) throw badRequest('Todo not found', `todoIds.${i}`);
    if (todo.sprintId !== null) throw badRequest(`${todo.key} is not in the backlog`, `todoIds.${i}`);
    return todo;
  });

  const sprint = db.write((d) => {
    const s: SprintRecord = {
      id: uuid(),
      projectId: project.id,
      name: input.name ?? `Sprint ${project.nextSprintNumber}`,
      goal: input.goal,
      startDate: input.startDate,
      endDate: input.endDate,
      status: 'planned',
      startedAt: null,
      completedAt: null,
      completedStats: null,
      summary: null,
      createdAt: now(),
      updatedAt: now(),
    };
    project.nextSprintNumber++;
    d.sprints.push(s);
    for (const todo of todos) moveTodo(todo, { sprintId: s.id, status: todo.status, position: Number.MAX_SAFE_INTEGER });
    project.updatedAt = now();
    return s;
  });
  return [201, { sprint: toSprint(sprint) }];
};

const getSprintH: Handler = (req) => {
  const { sprint } = getSprint(requireUser(req).id, req.params.sprintId!);
  return [200, { sprint: toSprint(sprint) }];
};

/** The board: the sprint plus its todos grouped by status column. */
const sprintBoard: Handler = (req) => {
  const { sprint } = getSprint(requireUser(req).id, req.params.sprintId!);
  const columns = Object.fromEntries(TODO_STATUSES.map((s) => [s, [] as Todo[]])) as Record<TodoStatus, Todo[]>;
  for (const todo of todosOfSprint(sprint.id)) columns[todo.status].push(toTodo(todo));
  const response: SprintBoardResponse = { sprint: toSprint(sprint), columns };
  return [200, response];
};

const updateSprint: Handler = (req) => {
  const { sprint, project } = getSprint(requireUser(req).id, req.params.sprintId!);
  const input = parse(z.object(sprintFields).partial(), req.body);
  assertDates(
    input.startDate === undefined ? sprint.startDate : input.startDate,
    input.endDate === undefined ? sprint.endDate : input.endDate,
  );
  db.write(() => {
    Object.assign(sprint, input, { updatedAt: now() });
    project.updatedAt = now();
  });
  return [200, { sprint: toSprint(sprint) }];
};

/** Only planned sprints can be deleted; their todos go back to the end of the backlog. */
const deleteSprint: Handler = (req) => {
  const { sprint } = getSprint(requireUser(req).id, req.params.sprintId!);
  if (sprint.status !== 'planned') throw conflict('Only planned sprints can be deleted.');
  db.write((d) => {
    for (const todo of todosOfSprint(sprint.id)) {
      moveTodo(todo, { sprintId: null, status: todo.status, position: Number.MAX_SAFE_INTEGER });
    }
    d.sprints = d.sprints.filter((s) => s.id !== sprint.id);
  });
  return [204];
};

const startSprint: Handler = (req) => {
  const { sprint, project } = getSprint(requireUser(req).id, req.params.sprintId!);
  const input = parse(z.object({ startDate: dateOnly.optional(), endDate: dateOnly.optional() }), req.body ?? {});
  if (sprint.status !== 'planned') throw conflict('Only planned sprints can be started.');
  const active = activeSprintOf(project.id);
  if (active) throw conflict(`"${active.name}" is still active. Complete it before starting another sprint.`);
  const startDate = input.startDate ?? sprint.startDate ?? today();
  const endDate = input.endDate ?? (sprint.endDate && sprint.endDate >= startDate ? sprint.endDate : addDays(startDate, 14));
  assertDates(startDate, endDate);
  db.write(() => {
    Object.assign(sprint, { status: 'active', startDate, endDate, startedAt: now(), updatedAt: now() });
    project.updatedAt = now();
  });
  return [200, { sprint: toSprint(sprint) }];
};

const completeSprint: Handler = (req) => {
  const { sprint, project } = getSprint(requireUser(req).id, req.params.sprintId!);
  const input = parse(z.object({ moveUnfinishedTo: z.string().min(1).default('backlog') }), req.body ?? {});
  if (sprint.status !== 'active') throw conflict('Only the active sprint can be completed.');

  let target: string | null = null;
  if (input.moveUnfinishedTo !== 'backlog') {
    const next = db.data.sprints.find((s) => s.id === input.moveUnfinishedTo && s.projectId === project.id);
    if (!next || next.status !== 'planned') throw badRequest('Choose the backlog or a planned sprint', 'moveUnfinishedTo');
    target = next.id;
  }

  const todos = todosOfSprint(sprint.id);
  const unfinished = todos.filter((t) => t.status !== 'done');
  db.write(() => {
    sprint.completedStats = { ...statsFor(todos), carriedOver: unfinished.length };
    for (const todo of unfinished) moveTodo(todo, { sprintId: target, status: todo.status, position: Number.MAX_SAFE_INTEGER });
    renumber(listOf({ projectId: project.id, sprintId: sprint.id, status: 'done' }));
    Object.assign(sprint, { status: 'completed', completedAt: now(), updatedAt: now() });
    project.updatedAt = now();
  });
  return [200, { sprint: toSprint(sprint) }];
};

// ───────────────────────────── AI (mock only) ─────────────────────────────

/** Feels like a real request, and keeps spinners honest. */
const thinking = (ms = 450) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const aiStatus: Handler = () => [200, { mode: 'mock', model: null }];

const generateTodos: Handler = async (req) => {
  getProject(requireUser(req).id, req.params.projectId!);
  const input = parse(
    z.object({
      prompt: z.string().trim().min(3, 'Describe what you want to build').max(2000),
      count: z.number().int().min(1).max(10).default(5),
    }),
    req.body,
  );
  await thinking();
  return [200, { todos: mockGenerateTodos(input.prompt, input.count), source: 'mock' }];
};

const planSprint: Handler = async (req) => {
  const project = getProject(requireUser(req).id, req.params.projectId!);
  const input = parse(
    z.object({
      capacity: z.number().int('Capacity must be a whole number').min(1).max(200),
      focus: z.string().trim().max(300).optional(),
    }),
    req.body,
  );
  await thinking();
  return [200, { ...mockPlanSprint(project, input.capacity, input.focus || undefined), source: 'mock' }];
};

const sprintSummary: Handler = async (req) => {
  const { sprint } = getSprint(requireUser(req).id, req.params.sprintId!);
  if (sprint.status === 'planned') throw conflict('A planned sprint has nothing to summarize yet. Start it first.');
  await thinking();
  const summary = { content: mockSummarizeSprint(sprint), source: 'mock' as const, generatedAt: now() };
  db.write(() => {
    sprint.summary = summary;
    sprint.updatedAt = now();
  });
  return [200, { sprint: toSprint(sprint), summary }];
};

const chat: Handler = async (req) => {
  const project = getProject(requireUser(req).id, req.params.projectId!);
  const { messages } = parse(
    z.object({
      messages: z
        .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().trim().min(1).max(4000) }))
        .min(1)
        .max(30)
        .refine((m) => m.at(-1)?.role === 'user', 'The last message must be from the user'),
    }),
    req.body,
  );
  await thinking(600);
  return [200, { message: { role: 'assistant', content: mockChat(project, messages.at(-1)!.content) }, source: 'mock' }];
};

// ───────────────────────────── Route table ─────────────────────────────

type Route = [method: string, pattern: string, handler: Handler];

const routes: Route[] = [
  ['POST', '/auth/register', register],
  ['POST', '/auth/login', login],
  ['GET', '/auth/me', me],

  ['GET', '/projects', listProjects],
  ['POST', '/projects', createProject],
  ['GET', '/projects/:projectId', getProjectH],
  ['PATCH', '/projects/:projectId', updateProject],
  ['DELETE', '/projects/:projectId', deleteProject],

  ['GET', '/projects/:projectId/todos', listTodos],
  ['POST', '/projects/:projectId/todos', createTodo],
  ['POST', '/projects/:projectId/todos/bulk', bulkCreateTodos],
  ['GET', '/todos/:todoId', getTodoH],
  ['PATCH', '/todos/:todoId', updateTodo],
  ['POST', '/todos/:todoId/move', moveTodoH],
  ['DELETE', '/todos/:todoId', deleteTodo],

  ['GET', '/projects/:projectId/sprints', listSprints],
  ['POST', '/projects/:projectId/sprints', createSprint],
  ['GET', '/sprints/:sprintId', getSprintH],
  ['GET', '/sprints/:sprintId/todos', sprintBoard],
  ['PATCH', '/sprints/:sprintId', updateSprint],
  ['DELETE', '/sprints/:sprintId', deleteSprint],
  ['POST', '/sprints/:sprintId/start', startSprint],
  ['POST', '/sprints/:sprintId/complete', completeSprint],

  ['GET', '/ai/status', aiStatus],
  ['POST', '/projects/:projectId/ai/generate-todos', generateTodos],
  ['POST', '/projects/:projectId/ai/plan-sprint', planSprint],
  ['POST', '/sprints/:sprintId/ai/summary', sprintSummary],
  ['POST', '/projects/:projectId/ai/chat', chat],
];

const compiled = routes.map(([method, pattern, handler]) => {
  const names: string[] = [];
  const regex = new RegExp(
    `^${pattern.replace(/:([A-Za-z]+)/g, (_m, name: string) => (names.push(name), '([^/]+)'))}$`,
  );
  return { method, regex, names, handler };
});

/** Finds the handler for a request, or null when the path is unknown. */
export function match(method: string, path: string) {
  for (const route of compiled) {
    if (route.method !== method) continue;
    const m = route.regex.exec(path);
    if (!m) continue;
    const params = Object.fromEntries(route.names.map((n, i) => [n, decodeURIComponent(m[i + 1]!)]));
    return { handler: route.handler, params };
  }
  return null;
}

/** The token the demo login hands out is `demo.<userId>`. */
export const userIdFromToken = (token: string | null): string | null =>
  token?.startsWith('demo.') ? token.slice(5) : null;
