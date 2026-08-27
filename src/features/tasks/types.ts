export type Task = {
  id: string;
  title: string;
  taskDate: string;
  startTime: string | null;
  durationMinutes: number | null;
  priority: 'low' | 'medium' | 'high';
  sourceType: 'manual' | 'memo' | 'workout_schedule' | 'game_schedule' | 'goal_action';
  sourceId: string | null;
  isCompleted: boolean;
  notes: string | null;
};

export type Memo = { id: string; content: string; createdAt: string; updatedAt: string };
