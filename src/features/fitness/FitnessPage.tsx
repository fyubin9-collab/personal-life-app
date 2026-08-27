import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Dialog } from '@radix-ui/themes';
import { Barbell, Check, Plus, Trash } from '@phosphor-icons/react';
import { endOfMonth, format, parseISO, startOfMonth } from 'date-fns';
import { apiRequest } from '../../lib/api';
import { MonthCalendar } from '../../components/MonthCalendar/MonthCalendar';

type Exercise = { id?: string; name: string; plannedSets: number; plannedReps: number | null; plannedWeight: number | null };
type Template = { id: string; name: string; notes: string | null; exercises: Exercise[] };
type Schedule = { id: string; templateId: string; templateName: string; scheduledDate: string; status: string };
type SessionSet = { id: string; exerciseName: string; exercisePosition: number; setNumber: number; weight: number | null; reps: number | null; isCompleted: boolean };
type Session = { id: string; status: string; startedAt: string; endedAt: string | null; sets: SessionSet[] };

const today = format(new Date(), 'yyyy-MM-dd');

function TemplateDialog({ template, onClose, onSaved }: { template?: Template | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(template?.name || '');
  const [notes, setNotes] = useState(template?.notes || '');
  const [exercises, setExercises] = useState<Exercise[]>(template?.exercises || [{ name: '', plannedSets: 4, plannedReps: 8, plannedWeight: null }]);
  const save = useMutation({
    mutationFn: () => apiRequest(template ? `/api/fitness/templates/${template.id}` : '/api/fitness/templates', {
      method: template ? 'PUT' : 'POST',
      body: JSON.stringify({ name, notes: notes || null, exercises }),
    }),
    onSuccess: onSaved,
  });
  const updateExercise = (index: number, patch: Partial<Exercise>) => setExercises((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item));

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Content className="dialog-content wide-dialog">
        <Dialog.Title>{template ? '编辑训练方案' : '创建训练方案'}</Dialog.Title>
        <Dialog.Description>动作、组数、次数和重量都属于这套方案。</Dialog.Description>
        <label className="field-label" htmlFor="template-name">方案名称</label>
        <input id="template-name" className="text-input" value={name} onChange={(event) => setName(event.target.value)} autoFocus />
        <div className="exercise-editor">
          {exercises.map((exercise, index) => (
            <div className="exercise-edit-row" key={index}>
              <label>动作<input aria-label={`动作 ${index + 1}`} value={exercise.name} onChange={(event) => updateExercise(index, { name: event.target.value })} /></label>
              <label>组数<input aria-label={`组数 ${index + 1}`} type="number" min="1" value={exercise.plannedSets} onChange={(event) => updateExercise(index, { plannedSets: Number(event.target.value) })} /></label>
              <label>次数<input aria-label={`次数 ${index + 1}`} type="number" min="1" value={exercise.plannedReps || ''} onChange={(event) => updateExercise(index, { plannedReps: Number(event.target.value) || null })} /></label>
              <label>重量<input aria-label={`重量 ${index + 1}`} type="number" min="0" value={exercise.plannedWeight ?? ''} onChange={(event) => updateExercise(index, { plannedWeight: event.target.value === '' ? null : Number(event.target.value) })} /></label>
              <button aria-label={`删除动作 ${index + 1}`} onClick={() => setExercises((items) => items.filter((_, itemIndex) => itemIndex !== index))}><Trash /></button>
            </div>
          ))}
        </div>
        <button className="text-button" onClick={() => setExercises((items) => [...items, { name: '', plannedSets: 3, plannedReps: 10, plannedWeight: null }])}><Plus />添加动作</button>
        <label className="field-label top-gap" htmlFor="template-notes">训练备注</label>
        <textarea id="template-notes" className="textarea-input" value={notes} onChange={(event) => setNotes(event.target.value)} />
        {save.isError && <p className="error-text">方案保存失败，请检查动作内容。</p>}
        <div className="dialog-actions"><button className="secondary-button" onClick={onClose}>取消</button><button className="primary-button" disabled={!name.trim() || exercises.length === 0 || exercises.some((item) => !item.name.trim()) || save.isPending} onClick={() => save.mutate()}>保存方案</button></div>
      </Dialog.Content>
    </Dialog.Root>
  );
}

export function FitnessPage() {
  const client = useQueryClient();
  const [date, setDate] = useState(today);
  const [month, setMonth] = useState(format(startOfMonth(parseISO(today)), 'yyyy-MM-dd'));
  const [templateDialog, setTemplateDialog] = useState<Template | 'new' | null>(null);
  const [activeSession, setActiveSession] = useState<Session | null>(null);
  const templates = useQuery({ queryKey: ['fitness-templates'], queryFn: () => apiRequest<Template[]>('/api/fitness/templates') });
  const monthEnd = format(endOfMonth(parseISO(month)), 'yyyy-MM-dd');
  const monthlySchedules = useQuery({ queryKey: ['fitness-schedules', month, monthEnd], queryFn: () => apiRequest<Schedule[]>(`/api/fitness/schedules?from=${month}&to=${monthEnd}`) });
  const schedulesByDate = useMemo(() => {
    const grouped = new Map<string, Schedule[]>();
    (monthlySchedules.data || []).forEach((item) => grouped.set(item.scheduledDate, [...(grouped.get(item.scheduledDate) || []), item]));
    return grouped;
  }, [monthlySchedules.data]);
  const schedules = schedulesByDate.get(date) || [];
  const history = useQuery({ queryKey: ['fitness-history'], queryFn: () => apiRequest<Session[]>('/api/fitness/sessions') });
  const refresh = () => { client.invalidateQueries({ queryKey: ['fitness-schedules'] }); client.invalidateQueries({ queryKey: ['fitness-history'] }); client.invalidateQueries({ queryKey: ['tasks'] }); };
  const schedule = useMutation({ mutationFn: (templateId: string) => apiRequest('/api/fitness/schedules', { method: 'POST', body: JSON.stringify({ templateId, scheduledDate: date }) }), onSuccess: refresh });
  const start = useMutation({ mutationFn: (scheduleId: string) => apiRequest<Session>('/api/fitness/sessions', { method: 'POST', body: JSON.stringify({ scheduleId }) }), onSuccess: setActiveSession });
  const updateSet = useMutation({ mutationFn: ({ sessionId, setId, body }: { sessionId: string; setId: string; body: object }) => apiRequest<Session>(`/api/fitness/sessions/${sessionId}/sets/${setId}`, { method: 'PATCH', body: JSON.stringify(body) }), onSuccess: setActiveSession });
  const addSet = useMutation({ mutationFn: ({ sessionId, exerciseName }: { sessionId: string; exerciseName: string }) => apiRequest<Session>(`/api/fitness/sessions/${sessionId}/sets`, { method: 'POST', body: JSON.stringify({ exerciseName }) }), onSuccess: setActiveSession });
  const finish = useMutation({ mutationFn: (id: string) => apiRequest<Session>(`/api/fitness/sessions/${id}/finish`, { method: 'POST' }), onSuccess: () => { setActiveSession(null); refresh(); } });
  const removeTemplate = useMutation({ mutationFn: (id: string) => apiRequest(`/api/fitness/templates/${id}`, { method: 'DELETE' }), onSuccess: () => client.invalidateQueries({ queryKey: ['fitness-templates'] }) });

  return (
    <section className="fitness-page">
      <div className="module-hero fitness-hero"><div><span className="section-index">训练系统</span><h2>本周训练</h2><p>方案负责重复，记录负责真实。</p></div><button className="primary-button" onClick={() => setTemplateDialog('new')}><Plus />新建训练方案</button></div>
      <MonthCalendar month={month} selectedDate={date} onMonthChange={(nextMonth) => { setMonth(nextMonth); setDate(nextMonth); }} onSelectDate={(nextDate) => { setDate(nextDate); setMonth(format(startOfMonth(parseISO(nextDate)), 'yyyy-MM-dd')); }} renderDay={(day) => (schedulesByDate.get(day) || []).slice(0, 2).map((item) => <small className={`calendar-workout ${item.status}`} key={item.id}>{item.templateName}</small>)} />
      <div className="fitness-layout">
        <section className="module-section schedule-section">
          <div className="module-section-head"><div><h3>{format(parseISO(date), 'M月d日')}训练安排</h3><p>安排后会同步到今日计划。</p></div><span className="selected-date-code">{date}</span></div>
          {schedules.length === 0 ? <div className="compact-empty small"><strong>这一天还没安排训练</strong><p>从右侧方案中选择一套。</p></div> : schedules.map((item) => <article className="schedule-card" key={item.id}><Barbell size={24} /><div><strong>{item.templateName}</strong><span>{item.status === 'completed' ? '已完成' : '待训练'}</span></div>{item.status === 'planned' && <button className="primary-button" onClick={() => start.mutate(item.id)}>开始训练</button>}</article>)}
          {activeSession && <div className="active-workout"><div className="active-workout-head"><div><span className="section-index">训练进行中</span><h3>逐组记录</h3></div><button className="primary-button" onClick={() => finish.mutate(activeSession.id)}>结束训练</button></div>{Array.from(new Set(activeSession.sets.map((set) => set.exerciseName))).map((exerciseName) => <div className="session-exercise" key={exerciseName}><div className="session-exercise-title"><strong>{exerciseName}</strong><button onClick={() => addSet.mutate({ sessionId: activeSession.id, exerciseName })}><Plus />增加一组</button></div>{activeSession.sets.filter((set) => set.exerciseName === exerciseName).map((set) => <div className="set-row" key={set.id}><span>第 {set.setNumber} 组</span><label>kg<input aria-label={`${exerciseName} 第${set.setNumber}组重量`} type="number" defaultValue={set.weight ?? ''} onBlur={(event) => updateSet.mutate({ sessionId: activeSession.id, setId: set.id, body: { weight: Number(event.target.value) || 0 } })} /></label><label>次数<input aria-label={`${exerciseName} 第${set.setNumber}组次数`} type="number" defaultValue={set.reps ?? ''} onBlur={(event) => updateSet.mutate({ sessionId: activeSession.id, setId: set.id, body: { reps: Number(event.target.value) || 0 } })} /></label><button aria-label={`完成 ${exerciseName} 第${set.setNumber}组`} className={set.isCompleted ? 'set-check complete' : 'set-check'} onClick={() => updateSet.mutate({ sessionId: activeSession.id, setId: set.id, body: { isCompleted: !set.isCompleted } })}><Check /></button></div>)}</div>)}</div>}
        </section>
        <aside className="module-section template-section"><div className="module-section-head"><div><h3>训练方案</h3><p>{templates.data?.length || 0} 套可用方案</p></div></div>{(templates.data || []).map((template) => <article className="template-card" key={template.id}><div><strong>{template.name}</strong><span>{template.exercises.length} 个动作</span></div><ul>{template.exercises.map((exercise) => <li key={exercise.id}>{exercise.name}<span>{exercise.plannedSets} × {exercise.plannedReps || '自定'}</span></li>)}</ul><div className="card-actions"><button onClick={() => schedule.mutate(template.id)}>安排到所选日期</button><button onClick={() => setTemplateDialog(template)}>编辑</button><button onClick={() => removeTemplate.mutate(template.id)}>删除</button></div></article>)}</aside>
      </div>
      <section className="module-section history-section"><div className="module-section-head"><div><h3>近期训练</h3><p>每一次结束的训练都会留在这里。</p></div></div><div className="history-strip">{(history.data || []).length === 0 ? <p className="state-text">还没有完成的训练。</p> : (history.data || []).map((session) => <article key={session.id}><strong>{new Date(session.endedAt || session.startedAt).toLocaleDateString('zh-CN')}</strong><span>{session.sets.filter((set) => set.isCompleted).length} 组完成</span></article>)}</div></section>
      {templateDialog && <TemplateDialog template={templateDialog === 'new' ? null : templateDialog} onClose={() => setTemplateDialog(null)} onSaved={() => { setTemplateDialog(null); client.invalidateQueries({ queryKey: ['fitness-templates'] }); }} />}
    </section>
  );
}
