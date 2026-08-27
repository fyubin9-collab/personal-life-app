import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addDays, format } from 'date-fns';
import { ArrowCounterClockwise, CaretLeft, CaretRight, Check, NotePencil, Plus, Trash } from '@phosphor-icons/react';
import { apiRequest } from '../../lib/api';
import { TaskDialog, type TaskFormData } from './TaskDialog';
import type { Memo, Task } from './types';

const today = () => format(new Date(), 'yyyy-MM-dd');
const sourceLabels: Record<Task['sourceType'], string> = { manual: '手动添加', memo: '来自备忘', workout_schedule: '来自健身', game_schedule: '来自游戏', goal_action: '来自目标' };

export function TodayPage() {
  const queryClient = useQueryClient();
  const [date, setDate] = useState(today());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [memoDraft, setMemoDraft] = useState('');
  const [showCompleted, setShowCompleted] = useState(false);
  const [editingMemo, setEditingMemo] = useState<{ id: string; content: string } | null>(null);

  const tasksQuery = useQuery({
    queryKey: ['tasks', date],
    queryFn: () => apiRequest<Task[]>(`/api/tasks?date=${date}`),
  });
  const memosQuery = useQuery({ queryKey: ['memos'], queryFn: () => apiRequest<Memo[]>('/api/memos') });
  const refreshTasks = () => queryClient.invalidateQueries({ queryKey: ['tasks'] });
  const refreshMemos = () => queryClient.invalidateQueries({ queryKey: ['memos'] });

  const saveTask = useMutation({
    mutationFn: (data: TaskFormData) => apiRequest<Task>(editingTask ? `/api/tasks/${editingTask.id}` : '/api/tasks', {
      method: editingTask ? 'PATCH' : 'POST',
      body: JSON.stringify(data),
    }),
    onSuccess: () => { refreshTasks(); setDialogOpen(false); setEditingTask(null); },
  });
  const updateTask = useMutation({
    mutationFn: ({ id, body }: { id: string; body: object }) => apiRequest<Task>(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    onSuccess: refreshTasks,
  });
  const deleteTask = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/tasks/${id}`, { method: 'DELETE' }),
    onSuccess: refreshTasks,
  });
  const rollover = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/tasks/${id}/rollover`, { method: 'POST' }),
    onSuccess: refreshTasks,
  });
  const { mutate: createMemo, mutateAsync: createMemoAsync, isPending: memoSaving } = useMutation({
    mutationFn: (content: string) => apiRequest<Memo>('/api/memos', { method: 'POST', body: JSON.stringify({ content }) }),
    onSuccess: () => { setMemoDraft(''); refreshMemos(); },
  });
  const deleteMemo = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/memos/${id}`, { method: 'DELETE' }),
    onSuccess: refreshMemos,
  });
  const convertMemo = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/memos/${id}/convert-to-task`, { method: 'POST', body: JSON.stringify({ taskDate: date }) }),
    onSuccess: refreshTasks,
  });
  const updateMemo = useMutation({
    mutationFn: ({ id, content }: { id: string; content: string }) => apiRequest(`/api/memos/${id}`, { method: 'PATCH', body: JSON.stringify({ content }) }),
    onSuccess: () => { setEditingMemo(null); refreshMemos(); },
  });

  useEffect(() => {
    if (!memoDraft.trim() || memoSaving) return;
    const timer = window.setTimeout(() => createMemo(memoDraft.trim()), 700);
    return () => window.clearTimeout(timer);
  }, [memoDraft, memoSaving, createMemo]);

  useEffect(() => {
    const saveDrafts = () => {
      if (memoDraft.trim() && !memoSaving) void createMemoAsync(memoDraft.trim()).catch(() => undefined);
      if (editingMemo?.content.trim() && !updateMemo.isPending) void updateMemo.mutateAsync(editingMemo).catch(() => undefined);
    };
    window.addEventListener('life-app-manual-save', saveDrafts);
    return () => window.removeEventListener('life-app-manual-save', saveDrafts);
  }, [createMemoAsync, editingMemo, memoDraft, memoSaving, updateMemo]);

  const tasks = useMemo(() => tasksQuery.data || [], [tasksQuery.data]);
  const active = useMemo(() => tasks.filter((task) => !task.isCompleted), [tasks]);
  const completed = useMemo(() => tasks.filter((task) => task.isCompleted), [tasks]);

  return (
    <section className="today-page">
      <div className="date-toolbar">
        <div>
          <span className="section-index">行动中心</span>
          <h2>{date === today() ? '今天' : date}</h2>
          <p>{completed.length} 项已完成，共 {tasks.length} 项</p>
        </div>
        <div className="date-actions">
          <button className="icon-button bordered" aria-label="前一天" onClick={() => setDate(format(addDays(new Date(`${date}T12:00:00`), -1), 'yyyy-MM-dd'))}><CaretLeft /></button>
          <input aria-label="计划日期" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          <button className="icon-button bordered" aria-label="后一天" onClick={() => setDate(format(addDays(new Date(`${date}T12:00:00`), 1), 'yyyy-MM-dd'))}><CaretRight /></button>
          <button className="primary-button" onClick={() => { setEditingTask(null); setDialogOpen(true); }}><Plus />添加事项</button>
        </div>
      </div>

      <div className="today-grid">
        <div className="task-panel">
          {tasksQuery.isLoading && <p className="state-text">正在读取本地计划…</p>}
          {tasksQuery.isError && <p className="error-text">计划读取失败，请刷新重试。</p>}
          {!tasksQuery.isLoading && active.length === 0 && <div className="compact-empty"><strong>这一天还没有待办</strong><p>添加一个明确、可执行的事项。</p></div>}
          <div className="task-list">
            {active.map((task) => (
              <article className="task-row" key={task.id}>
                <button className="task-check" aria-label={`完成 ${task.title}`} onClick={() => updateTask.mutate({ id: task.id, body: { isCompleted: true } })}><Check /></button>
                <time>{task.startTime || '待安排'}</time>
                <div className="task-copy"><strong>{task.title}</strong><span>{task.durationMinutes ? `${task.durationMinutes} 分钟` : '未设置时长'} · {task.priority === 'high' ? '高优先级' : task.priority === 'low' ? '低优先级' : '普通优先级'} · {sourceLabels[task.sourceType]}</span></div>
                <div className="row-actions">
                  <button aria-label={`编辑 ${task.title}`} onClick={() => { setEditingTask(task); setDialogOpen(true); }}><NotePencil /></button>
                  <button aria-label={`顺延 ${task.title}`} onClick={() => rollover.mutate(task.id)}><ArrowCounterClockwise /></button>
                  <button aria-label={`删除 ${task.title}`} onClick={() => deleteTask.mutate(task.id)}><Trash /></button>
                </div>
              </article>
            ))}
          </div>
          {completed.length > 0 && (
            <div className="completed-block">
              <button className="completed-toggle" onClick={() => setShowCompleted(!showCompleted)}>已完成 {completed.length} 项</button>
              {showCompleted && completed.map((task) => (
                <article className="task-row completed" key={task.id}>
                  <button className="task-check checked" aria-label={`恢复 ${task.title}`} onClick={() => updateTask.mutate({ id: task.id, body: { isCompleted: false } })}><Check /></button>
                  <time>{task.startTime || '待安排'}</time><div className="task-copy"><strong>{task.title}</strong></div>
                </article>
              ))}
            </div>
          )}
        </div>

        <aside className="memo-panel">
          <div><span className="section-index">快速备忘</span><h3>随手记下来</h3><p>停止输入后自动保存。</p></div>
          <textarea aria-label="快速备忘" value={memoDraft} onChange={(event) => setMemoDraft(event.target.value)} placeholder="买牛奶、查一个日期、突然想到的事……" />
          <span className="save-hint">{memoSaving ? '保存中…' : memoDraft ? '即将自动保存' : '已保存到本机'}</span>
          <div className="memo-list">
            {(memosQuery.data || []).slice(0, 8).map((memo) => (
              <article key={memo.id}>{editingMemo?.id === memo.id ? <><input aria-label={`编辑备忘 ${memo.content}`} value={editingMemo.content} onChange={(event) => setEditingMemo({ id: memo.id, content: event.target.value })} /><div><button disabled={!editingMemo.content.trim()} onClick={() => updateMemo.mutate(editingMemo)}>保存</button><button onClick={() => setEditingMemo(null)}>取消</button></div></> : <><p>{memo.content}</p><div><button onClick={() => setEditingMemo({ id: memo.id, content: memo.content })}>编辑</button><button onClick={() => convertMemo.mutate(memo.id)}>转为事项</button><button aria-label={`删除备忘 ${memo.content}`} onClick={() => deleteMemo.mutate(memo.id)}>删除</button></div></>}</article>
            ))}
          </div>
        </aside>
      </div>

      {dialogOpen && <TaskDialog open date={date} task={editingTask} onOpenChange={setDialogOpen} onSave={(data) => saveTask.mutate(data)} saving={saveTask.isPending} />}
    </section>
  );
}
