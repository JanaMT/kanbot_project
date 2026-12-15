/**
 * The demo assistant: the rule-based "mock" mode of server/src/ai/assistant.service.ts.
 * No network, no API key. Same shapes as the real endpoints.
 */
import { STORY_POINTS, TODO_PRIORITIES } from '../types/api';
import type { DraftTodo, TodoPriority } from '../types/api';
import { db } from './db';
import type { ProjectRecord, SprintRecord, TodoRecord } from './db';
import { activeSprintOf, byOrder, statsFor, todosOfSprint } from './service';

const PRIORITY_RANK: Record<TodoPriority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

const backlogOf = (projectId: string) =>
  db.data.todos.filter((t) => t.projectId === projectId && t.sprintId === null).sort(byOrder);

// ───────────── 1. Generate todos ─────────────

export function mockGenerateTodos(prompt: string, count: number): DraftTodo[] {
  // A list in the prompt ("- a\n- b" or "a, b, c") becomes one todo per item.
  const items = prompt
    .split(/\n|;|,(?=\s)/)
    .map((s) => s.replace(/^\s*([-*•]|\d+[.)])\s*/, '').trim())
    .filter((s) => s.length > 2);
  if (items.length > 1) {
    return items.slice(0, count).map((title, i) => ({
      title: title.charAt(0).toUpperCase() + title.slice(1),
      description: `Implement "${title}". Done when it works end to end and is reviewed.`,
      type: /bug|fix|error|crash/i.test(title) ? 'bug' : 'task',
      priority: i === 0 ? 'high' : 'medium',
      storyPoints: STORY_POINTS[(i % 3) + 1]!,
    }));
  }

  const topic = prompt.trim().replace(/[.!?]+$/, '').slice(0, 80);
  const all: DraftTodo[] = [
    { title: `Design the UI for ${topic}`, description: `Sketch the screens and states (empty, loading, error) for ${topic}.`, type: 'task', priority: 'high', storyPoints: 2 },
    { title: `Build the main ${topic} components`, description: `Create the components and layout for ${topic}. Done when it matches the agreed design.`, type: 'story', priority: 'high', storyPoints: 5 },
    { title: `Connect ${topic} to the API`, description: `Fetch and save data for ${topic}. Show a loader while waiting and an error message on failure.`, type: 'task', priority: 'high', storyPoints: 3 },
    { title: `Validate ${topic} forms`, description: 'Validate every input on the client and show the server validation errors under each field.', type: 'task', priority: 'medium', storyPoints: 2 },
    { title: `Handle edge cases for ${topic}`, description: 'Empty data, very long text, slow network and expired session.', type: 'bug', priority: 'medium', storyPoints: 2 },
    { title: `Make ${topic} responsive`, description: 'Works from 360px phones to wide desktop screens.', type: 'task', priority: 'medium', storyPoints: 3 },
    { title: `Write tests for ${topic}`, description: 'Cover the main happy path and one error path.', type: 'task', priority: 'low', storyPoints: 3 },
    { title: `Improve accessibility of ${topic}`, description: 'Keyboard navigation, focus states, labels and color contrast.', type: 'task', priority: 'low', storyPoints: 2 },
    { title: `Add analytics events for ${topic}`, description: 'Track the key user actions.', type: 'task', priority: 'low', storyPoints: 1 },
    { title: `Document ${topic}`, description: 'Short README section on how it works and how to test it.', type: 'task', priority: 'low', storyPoints: 1 },
  ];
  return all.slice(0, count);
}

// ───────────── 2. Plan sprint ─────────────

export interface SprintPlan {
  goal: string;
  todoIds: string[];
  totalPoints: number;
  reasoning: string;
}

export function mockPlanSprint(project: ProjectRecord, capacity: number, focus?: string): SprintPlan {
  const backlog = backlogOf(project.id);
  if (backlog.length === 0) {
    return { goal: focus ?? '', todoIds: [], totalPoints: 0, reasoning: 'The backlog is empty. Add some todos first.' };
  }
  const words = (focus ?? '').toLowerCase().split(/\W+/).filter((w) => w.length > 3);
  const matchesFocus = (t: TodoRecord) =>
    words.some((w) => `${t.title} ${t.description} ${t.labels.join(' ')}`.toLowerCase().includes(w));
  const ranked = backlog
    .filter((t) => t.storyPoints !== null)
    .sort(
      (a, b) =>
        Number(matchesFocus(b)) - Number(matchesFocus(a)) ||
        PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
        Number(b.type === 'bug') - Number(a.type === 'bug') ||
        byOrder(a, b),
    );
  const picked: TodoRecord[] = [];
  let total = 0;
  for (const t of ranked) {
    if (total + t.storyPoints! > capacity) continue;
    picked.push(t);
    total += t.storyPoints!;
  }
  const unestimated = backlog.length - ranked.length;
  const counts = TODO_PRIORITIES.map((p) => [p, picked.filter((t) => t.priority === p).length] as const)
    .filter(([, n]) => n > 0)
    .map(([p, n]) => `${n} ${p}`)
    .join(', ');
  return {
    goal: focus?.trim() || (picked[0] ? `Ship "${picked[0].title}" and the other top-priority items` : 'Clean up the backlog'),
    todoIds: picked.map((t) => t.id),
    totalPoints: total,
    reasoning:
      (picked.length
        ? `Picked ${picked.length} todos (${counts}) by priority${words.length ? ' and focus' : ''}, bugs first, for ${total} of ${capacity} points.`
        : `No estimated todo fits in ${capacity} points.`) +
      (unestimated ? ` ${unestimated} todo(s) without story points were skipped — estimate them to include them.` : ''),
  };
}

// ───────────── 3. Summarize sprint ─────────────

export function mockSummarizeSprint(sprint: SprintRecord): string {
  const todos = todosOfSprint(sprint.id);
  const stats = sprint.completedStats ?? { ...statsFor(todos), carriedOver: 0 };
  const done = todos.filter((t) => t.status === 'done');
  const open = todos.filter((t) => t.status !== 'done');
  const pct = stats.totalPoints ? Math.round((stats.donePoints / stats.totalPoints) * 100) : 0;

  const list = (items: TodoRecord[], empty: string) =>
    items.length ? items.map((t) => `- **${t.key}** ${t.title}`).join('\n') : empty;
  const notFinished =
    sprint.status === 'completed'
      ? stats.carriedOver
        ? `${stats.carriedOver} todo(s) were not finished and were carried over.`
        : 'Everything planned was finished. 🎉'
      : list(open, 'Nothing left. 🎉');
  const suggestions = [
    pct < 70 && '- The sprint was over-committed. Plan fewer points next time.',
    pct >= 100 && '- You finished everything: try a slightly higher capacity next sprint.',
    open.some((t) => t.status === 'in_review') && '- Several todos are stuck in review. Review them earlier in the sprint.',
    todos.some((t) => t.storyPoints === null) && '- Some todos had no story points. Estimate everything during planning.',
    '- Keep todos small (≤ 5 points) so progress is visible every day.',
  ].filter(Boolean);
  return [
    `## ${sprint.name} summary`,
    sprint.goal && `**Goal:** ${sprint.goal}`,
    `**Progress:** ${stats.doneTodos}/${stats.totalTodos} todos, ${stats.donePoints}/${stats.totalPoints} points (${pct}%).`,
    '### Highlights',
    list(done.slice(0, 10), 'No todos were finished yet.'),
    '### Not finished',
    notFinished,
    '### Suggestions',
    ...suggestions,
  ]
    .filter(Boolean)
    .join('\n\n');
}

// ───────────── 4. Chat ─────────────

export function mockChat(project: ProjectRecord, question: string): string {
  const q = question.toLowerCase();
  const active = activeSprintOf(project.id);
  const backlog = backlogOf(project.id);

  if (/\b(create|add|generate|new)\b.*\b(todo|task|story|stories|tasks|todos)\b/.test(q)) {
    return 'I can draft todos for you! Click **Create todos**, describe the feature, and I will suggest a list you can review before saving.';
  }
  if (/\bplan|next sprint|capacity\b/.test(q)) {
    return `You have **${backlog.length} todos** in the backlog. Click **Plan sprint**, enter your capacity in story points, and I will pick the most important todos that fit.`;
  }
  if (/sprint|progress|status|how.*(going|doing)/.test(q)) {
    if (!active) return 'There is no active sprint right now. Plan one from the backlog and press **Start sprint**.';
    const s = statsFor(todosOfSprint(active.id));
    return [
      `**${active.name}** (${active.startDate} → ${active.endDate})${active.goal ? ` — goal: _${active.goal}_` : ''}`,
      '',
      `- Done: ${s.doneTodos}/${s.totalTodos} todos, ${s.donePoints}/${s.totalPoints} points`,
      `- In progress: ${s.byStatus.in_progress}, in review: ${s.byStatus.in_review}, to do: ${s.byStatus.todo}`,
    ].join('\n');
  }
  if (/backlog|priorit|important|urgent|what.*(next|first)/.test(q)) {
    const top = [...backlog]
      .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || byOrder(a, b))
      .slice(0, 5);
    if (!top.length) return 'Your backlog is empty. Try **Create todos** to fill it.';
    return [
      'Here are the most important todos in your backlog:',
      '',
      ...top.map((t) => `- **${t.key}** ${t.title} _(${t.priority}, ${t.storyPoints ?? '?'} pts)_`),
    ].join('\n');
  }
  return [
    "Hi! I'm Kanbot, your sprint assistant. _(Demo mode — answers are rule-based, no real AI.)_",
    '',
    'Try asking me:',
    '- "How is the sprint going?"',
    '- "What should I work on next?"',
    '- "Plan my next sprint"',
    '- "Create todos for a login page"',
  ].join('\n');
}
