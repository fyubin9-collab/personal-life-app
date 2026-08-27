import { z } from 'zod';

const optionalText = z.string().trim().optional().nullable().transform((value) => value || null);

export const taskInputSchema = z.object({
  title: z.string().trim().min(1, '请输入事项标题。').max(160),
  taskDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式不正确。'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional().nullable().transform((value) => value || null),
  durationMinutes: z.number().int().positive().optional().nullable(),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  sourceType: z.enum(['manual', 'memo', 'workout_schedule', 'game_schedule', 'goal_action']).default('manual'),
  sourceId: optionalText,
  notes: optionalText,
});

export const taskUpdateSchema = taskInputSchema.partial().extend({ isCompleted: z.boolean().optional() });
