import { z } from 'zod';
import { STORY_POINTS, TODO_PRIORITIES, TODO_STATUSES, TODO_TYPES } from '../types/api';
import { DemoError } from './errors';

/** Parse a body/query with a zod schema, or throw a 400 with per-field details (same as the server). */
export function parse<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const details = result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
  const first = details[0];
  throw new DemoError(
    400,
    'VALIDATION_ERROR',
    first ? `${first.path ? `${first.path}: ` : ''}${first.message}` : 'Invalid request',
    details,
  );
}

export const dateOnly = z.iso.date('Use the format YYYY-MM-DD');
export const status = z.enum(TODO_STATUSES);
export const priority = z.enum(TODO_PRIORITIES);
export const todoType = z.enum(TODO_TYPES);
export const storyPoints = z
  .number()
  .refine((n) => (STORY_POINTS as readonly number[]).includes(n), {
    message: `Story points must be one of ${STORY_POINTS.join(', ')}`,
  });

export const createTodoSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().max(5000).default(''),
  type: todoType.default('task'),
  status: status.default('todo'),
  priority: priority.default('medium'),
  storyPoints: storyPoints.nullable().default(null),
  labels: z.array(z.string().trim().min(1).max(30)).max(10).default([]),
  dueDate: dateOnly.nullable().default(null),
  sprintId: z.string().nullable().default(null),
});

export const updateTodoSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(200),
    description: z.string().max(5000),
    type: todoType,
    status,
    priority,
    storyPoints: storyPoints.nullable(),
    labels: z.array(z.string().trim().min(1).max(30)).max(10),
    dueDate: dateOnly.nullable(),
    sprintId: z.string().nullable(),
  })
  .partial();
