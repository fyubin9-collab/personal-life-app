import express from 'express';
import { createDatabase, type DatabaseContext } from './database/connection';
import { errorHandler } from './errors';
import { createMemoRouter } from './memos/routes';
import { createTaskRouter } from './tasks/routes';
import { createFitnessRouter } from './fitness/routes';
import { createMealRouter } from './meals/routes';
import { createGameRouter } from './games/routes';
import { createGoalRouter } from './goals/routes';
import { createDashboardRouter } from './dashboard/routes';
import { createDataRouter } from './data/routes';
import { createDevelopmentRouter } from './development/routes';

export function createApp(context: DatabaseContext = createDatabase()) {
  const app = express();
  app.locals.databaseContext = context;
  app.use(express.json({ limit: '20mb' }));
  app.get('/api/health', (_request, response) => {
    const result = context.database.prepare('SELECT COUNT(*) AS count FROM schema_migrations').get() as { count: number };
    response.json({
      data: { status: 'ok', databasePath: context.databasePath, migrationCount: result.count },
      error: null,
    });
  });
  app.use('/api/tasks', createTaskRouter(context));
  app.use('/api/memos', createMemoRouter(context));
  app.use('/api/fitness', createFitnessRouter(context));
  app.use('/api/meals', createMealRouter(context));
  app.use('/api/games', createGameRouter(context));
  app.use('/api/goals', createGoalRouter(context));
  app.use('/api/development', createDevelopmentRouter(context));
  app.use('/api/dashboard', createDashboardRouter(context));
  app.use('/api/data', createDataRouter(context));
  app.use(errorHandler);
  return app;
}
