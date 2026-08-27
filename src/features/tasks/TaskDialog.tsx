import { Dialog } from '@radix-ui/themes';
import type { Task } from './types';

export type TaskFormData = {
  title: string;
  taskDate: string;
  startTime: string | null;
  durationMinutes: number | null;
  priority: 'low' | 'medium' | 'high';
  notes: string | null;
};

export function TaskDialog({
  open,
  date,
  task,
  onOpenChange,
  onSave,
  saving,
}: {
  open: boolean;
  date: string;
  task?: Task | null;
  onOpenChange: (open: boolean) => void;
  onSave: (data: TaskFormData) => void;
  saving: boolean;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Content className="dialog-content task-dialog">
        <Dialog.Title>{task ? '编辑事项' : '添加今日事项'}</Dialog.Title>
        <Dialog.Description>{task ? '修改后会立即保存到本机。' : '给今天安排一个明确的行动。'}</Dialog.Description>
        <form onSubmit={(event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          const title = String(fields.get('title') || '').trim();
          if (!title) return;
          const duration = String(fields.get('duration') || '');
          onSave({
            title,
            taskDate: String(fields.get('taskDate')),
            startTime: String(fields.get('startTime') || '') || null,
            durationMinutes: duration ? Number(duration) : null,
            priority: String(fields.get('priority')) as TaskFormData['priority'],
            notes: String(fields.get('notes') || '').trim() || null,
          });
        }}>
          <label className="field-label" htmlFor="task-title">事项标题</label>
          <input id="task-title" name="title" className="text-input" defaultValue={task?.title || ''} required autoFocus />
          <div className="form-grid three">
            <label>日期<input name="taskDate" aria-label="日期" type="date" defaultValue={task?.taskDate || date} /></label>
            <label>开始时间<input name="startTime" aria-label="开始时间" type="time" defaultValue={task?.startTime || ''} /></label>
            <label>预计分钟<input name="duration" aria-label="预计分钟" type="number" min="1" defaultValue={task?.durationMinutes || 30} /></label>
          </div>
          <label className="field-label" htmlFor="task-priority">优先级</label>
          <select id="task-priority" name="priority" className="select-input" defaultValue={task?.priority || 'medium'}>
            <option value="high">高</option><option value="medium">中</option><option value="low">低</option>
          </select>
          <label className="field-label" htmlFor="task-notes">备注</label>
          <textarea id="task-notes" name="notes" className="textarea-input" defaultValue={task?.notes || ''} />
          <div className="dialog-actions">
            <Dialog.Close><button type="button" className="secondary-button">取消</button></Dialog.Close>
            <button className="primary-button" disabled={saving}>{saving ? '保存中' : '保存事项'}</button>
          </div>
        </form>
      </Dialog.Content>
    </Dialog.Root>
  );
}
