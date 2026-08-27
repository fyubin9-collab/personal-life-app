import type Database from 'better-sqlite3';

const migrations = [
  {
    version: 1,
    name: 'initial-schema',
    sql: `
      CREATE TABLE settings (
        id TEXT PRIMARY KEY CHECK (id = 'default'),
        theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('light', 'dark', 'system')),
        week_starts_on INTEGER NOT NULL DEFAULT 1 CHECK (week_starts_on IN (0, 1)),
        default_task_duration INTEGER NOT NULL DEFAULT 30 CHECK (default_task_duration > 0),
        last_backup_at TEXT,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      INSERT INTO settings (id) VALUES ('default');

      CREATE TABLE memos (
        id TEXT PRIMARY KEY,
        content TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE TABLE daily_tasks (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        task_date TEXT NOT NULL,
        start_time TEXT,
        duration_minutes INTEGER CHECK (duration_minutes IS NULL OR duration_minutes > 0),
        priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
        source_type TEXT NOT NULL DEFAULT 'manual' CHECK (source_type IN ('manual', 'memo', 'workout_schedule', 'game_schedule', 'goal_action')),
        source_id TEXT,
        is_completed INTEGER NOT NULL DEFAULT 0 CHECK (is_completed IN (0, 1)),
        completed_at TEXT,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE INDEX idx_daily_tasks_date ON daily_tasks(task_date, deleted_at);
      CREATE UNIQUE INDEX idx_daily_tasks_source ON daily_tasks(source_type, source_id) WHERE source_id IS NOT NULL AND deleted_at IS NULL;

      CREATE TABLE workout_templates (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE TABLE workout_template_exercises (
        id TEXT PRIMARY KEY,
        template_id TEXT NOT NULL REFERENCES workout_templates(id),
        name TEXT NOT NULL,
        position INTEGER NOT NULL DEFAULT 0,
        planned_sets INTEGER NOT NULL CHECK (planned_sets > 0),
        planned_reps INTEGER CHECK (planned_reps IS NULL OR planned_reps > 0),
        planned_weight REAL CHECK (planned_weight IS NULL OR planned_weight >= 0),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE TABLE workout_schedules (
        id TEXT PRIMARY KEY,
        template_id TEXT NOT NULL REFERENCES workout_templates(id),
        scheduled_date TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'completed', 'skipped')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE TABLE workout_sessions (
        id TEXT PRIMARY KEY,
        schedule_id TEXT REFERENCES workout_schedules(id),
        template_id TEXT REFERENCES workout_templates(id),
        started_at TEXT NOT NULL,
        ended_at TEXT,
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'cancelled')),
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE TABLE workout_session_sets (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL REFERENCES workout_sessions(id),
        exercise_name TEXT NOT NULL,
        exercise_position INTEGER NOT NULL DEFAULT 0,
        set_number INTEGER NOT NULL CHECK (set_number > 0),
        weight REAL CHECK (weight IS NULL OR weight >= 0),
        reps INTEGER CHECK (reps IS NULL OR reps >= 0),
        is_completed INTEGER NOT NULL DEFAULT 0 CHECK (is_completed IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE TABLE meal_entries (
        id TEXT PRIMARY KEY,
        meal_date TEXT NOT NULL,
        meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
        planned_content TEXT,
        actual_content TEXT,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE INDEX idx_meal_entries_date ON meal_entries(meal_date, deleted_at);

      CREATE TABLE favorite_dishes (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE TABLE dish_ingredients (
        id TEXT PRIMARY KEY,
        dish_id TEXT NOT NULL REFERENCES favorite_dishes(id),
        name TEXT NOT NULL,
        quantity TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE TABLE shopping_items (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        quantity TEXT,
        is_purchased INTEGER NOT NULL DEFAULT 0 CHECK (is_purchased IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE TABLE games (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        cover_mime_type TEXT,
        cover_data BLOB,
        status TEXT NOT NULL DEFAULT 'wishlist' CHECK (status IN ('wishlist', 'playing', 'completed', 'paused')),
        platform TEXT,
        progress TEXT,
        rating REAL CHECK (rating IS NULL OR (rating >= 0 AND rating <= 10)),
        notes TEXT,
        last_played_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE TABLE game_schedules (
        id TEXT PRIMARY KEY,
        game_id TEXT NOT NULL REFERENCES games(id),
        scheduled_date TEXT NOT NULL,
        start_time TEXT,
        duration_minutes INTEGER CHECK (duration_minutes IS NULL OR duration_minutes > 0),
        status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'completed', 'cancelled')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE TABLE goals (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        horizon TEXT NOT NULL CHECK (horizon IN ('short', 'medium', 'long')),
        target_date TEXT,
        status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed', 'paused')),
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE TABLE milestones (
        id TEXT PRIMARY KEY,
        goal_id TEXT NOT NULL REFERENCES goals(id),
        name TEXT NOT NULL,
        position INTEGER NOT NULL DEFAULT 0,
        is_completed INTEGER NOT NULL DEFAULT 0 CHECK (is_completed IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE TABLE goal_actions (
        id TEXT PRIMARY KEY,
        goal_id TEXT NOT NULL REFERENCES goals(id),
        title TEXT NOT NULL,
        is_completed INTEGER NOT NULL DEFAULT 0 CHECK (is_completed IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );
    `,
  },
  {
    version: 2,
    name: 'development-plans',
    sql: `
      CREATE TABLE development_projects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        current_focus TEXT,
        target_date TEXT,
        status TEXT NOT NULL DEFAULT 'idea' CHECK (status IN ('idea', 'active', 'blocked', 'completed')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE TABLE development_steps (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES development_projects(id),
        title TEXT NOT NULL,
        position INTEGER NOT NULL DEFAULT 0,
        is_completed INTEGER NOT NULL DEFAULT 0 CHECK (is_completed IN (0, 1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE INDEX idx_development_steps_project ON development_steps(project_id, position, deleted_at);
    `,
  },
];

export function migrate(database: Database.Database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const applied = database.prepare('SELECT version FROM schema_migrations').all() as Array<{ version: number }>;
  const appliedVersions = new Set(applied.map((item) => item.version));

  for (const migration of migrations) {
    if (appliedVersions.has(migration.version)) continue;
    database.transaction(() => {
      database.exec(migration.sql);
      database.prepare('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)')
        .run(migration.version, migration.name, new Date().toISOString());
    })();
  }
}
