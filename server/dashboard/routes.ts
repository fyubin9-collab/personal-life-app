import { Router } from 'express';
import { z } from 'zod';
import type { DatabaseContext } from '../database/connection';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

function mapTask(row: any) {
  return {
    id: row.id,
    title: row.title,
    taskDate: row.task_date,
    startTime: row.start_time,
    durationMinutes: row.duration_minutes,
    priority: row.priority,
    sourceType: row.source_type,
    sourceId: row.source_id,
    isCompleted: Boolean(row.is_completed),
    notes: row.notes,
  };
}

export function createDashboardRouter(context: DatabaseContext) {
  const router = Router();

  router.get('/', (request, response) => {
    const date = dateSchema.parse(request.query.date);
    const tasks = context.database.prepare(`SELECT * FROM daily_tasks
      WHERE task_date = ? AND deleted_at IS NULL
      ORDER BY is_completed, CASE WHEN start_time IS NULL THEN 1 ELSE 0 END, start_time, created_at`).all(date) as any[];
    const memos = context.database.prepare(`SELECT id, content, created_at, updated_at FROM memos
      WHERE deleted_at IS NULL ORDER BY updated_at DESC LIMIT 5`).all() as any[];
    const workout = context.database.prepare(`SELECT ws.id, ws.status, wt.name AS template_name
      FROM workout_schedules ws JOIN workout_templates wt ON wt.id = ws.template_id
      WHERE ws.scheduled_date = ? AND ws.deleted_at IS NULL ORDER BY ws.created_at LIMIT 1`).get(date) as any;
    const completedWorkouts = context.database.prepare(`SELECT COUNT(*) AS count FROM workout_sessions
      WHERE status = 'completed' AND deleted_at IS NULL AND date(ended_at) BETWEEN date(?, '-6 days') AND date(?)`).get(date, date) as { count: number };
    const meals = context.database.prepare(`SELECT meal_type, planned_content, actual_content FROM meal_entries
      WHERE meal_date = ? AND deleted_at IS NULL`).all(date) as any[];
    const shopping = context.database.prepare(`SELECT COUNT(*) AS count FROM shopping_items
      WHERE is_purchased = 0 AND deleted_at IS NULL`).get() as { count: number };
    const playingGames = context.database.prepare(`SELECT COUNT(*) AS count FROM games
      WHERE status = 'playing' AND deleted_at IS NULL`).get() as { count: number };
    const nextGame = context.database.prepare(`SELECT gs.scheduled_date, gs.start_time, g.name
      FROM game_schedules gs JOIN games g ON g.id = gs.game_id
      WHERE gs.scheduled_date >= ? AND gs.status = 'planned' AND gs.deleted_at IS NULL AND g.deleted_at IS NULL
      ORDER BY gs.scheduled_date, CASE WHEN gs.start_time IS NULL THEN 1 ELSE 0 END, gs.start_time LIMIT 1`).get(date) as any;
    const activeDevelopmentProjects = context.database.prepare(`SELECT COUNT(*) AS count FROM development_projects
      WHERE status IN ('idea', 'active', 'blocked') AND deleted_at IS NULL`).get() as { count: number };
    const developmentFocus = context.database.prepare(`SELECT name, current_focus FROM development_projects
      WHERE status = 'active' AND deleted_at IS NULL ORDER BY updated_at DESC LIMIT 1`).get() as any;
    const activeGoals = context.database.prepare(`SELECT COUNT(*) AS count FROM goals
      WHERE status IN ('not_started', 'in_progress') AND deleted_at IS NULL`).get() as { count: number };
    const nextAction = context.database.prepare(`SELECT ga.title, g.name AS goal_name FROM goal_actions ga
      JOIN goals g ON g.id = ga.goal_id
      WHERE ga.is_completed = 0 AND ga.deleted_at IS NULL AND g.deleted_at IS NULL
        AND g.status IN ('not_started', 'in_progress')
      ORDER BY CASE g.horizon WHEN 'short' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END, ga.created_at LIMIT 1`).get() as any;

    response.json({
      data: {
        date,
        tasks: tasks.map(mapTask),
        taskSummary: { total: tasks.length, completed: tasks.filter((task) => task.is_completed).length },
        memos: memos.map((memo) => ({ id: memo.id, content: memo.content, createdAt: memo.created_at, updatedAt: memo.updated_at })),
        fitness: { today: workout ? { id: workout.id, name: workout.template_name, status: workout.status } : null, completedLast7Days: completedWorkouts.count },
        meals: {
          plannedCount: meals.filter((meal) => meal.planned_content).length,
          actualCount: meals.filter((meal) => meal.actual_content).length,
          shoppingCount: shopping.count,
        },
        games: { playingCount: playingGames.count, nextSchedule: nextGame ? { name: nextGame.name, date: nextGame.scheduled_date, startTime: nextGame.start_time } : null },
        development: { activeCount: activeDevelopmentProjects.count, current: developmentFocus ? { name: developmentFocus.name, focus: developmentFocus.current_focus } : null },
        goals: { activeCount: activeGoals.count, nextAction: nextAction ? { goalName: nextAction.goal_name, title: nextAction.title } : null },
      },
      error: null,
    });
  });

  return router;
}
