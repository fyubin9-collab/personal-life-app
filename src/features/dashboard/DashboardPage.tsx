import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ArrowRight, Barbell, Check, Code, ForkKnife, GameController, NotePencil, Target } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../lib/api';
import type { Memo, Task } from '../tasks/types';

type DashboardData = {
  date: string;
  tasks: Task[];
  taskSummary: { total: number; completed: number };
  memos: Memo[];
  fitness: { today: { id: string; name: string; status: string } | null; completedLast7Days: number };
  meals: { plannedCount: number; actualCount: number; shoppingCount: number };
  games: { playingCount: number; nextSchedule: { name: string; date: string; startTime: string | null } | null };
  development: { activeCount: number; current: { name: string; focus: string | null } | null };
  goals: { activeCount: number; nextAction: { goalName: string; title: string } | null };
};

const today = () => format(new Date(), 'yyyy-MM-dd');

export function DashboardPage() {
  const date = today();
  const queryClient = useQueryClient();
  const [memoDraft, setMemoDraft] = useState('');
  const [editingMemo, setEditingMemo] = useState<{ id: string; content: string } | null>(null);
  const dashboard = useQuery({ queryKey: ['dashboard', date], queryFn: () => apiRequest<DashboardData>(`/api/dashboard?date=${date}`) });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  const updateTask = useMutation({
    mutationFn: ({ id, isCompleted }: { id: string; isCompleted: boolean }) => apiRequest(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify({ isCompleted }) }),
    onSuccess: () => { refresh(); queryClient.invalidateQueries({ queryKey: ['tasks'] }); },
  });
  const { mutate: saveMemo, mutateAsync: saveMemoAsync, isPending: memoSaving } = useMutation({
    mutationFn: (content: string) => apiRequest('/api/memos', { method: 'POST', body: JSON.stringify({ content }) }),
    onSuccess: () => { setMemoDraft(''); refresh(); queryClient.invalidateQueries({ queryKey: ['memos'] }); },
  });
  const updateMemo = useMutation({ mutationFn: ({ id, content }: { id: string; content: string }) => apiRequest(`/api/memos/${id}`, { method: 'PATCH', body: JSON.stringify({ content }) }), onSuccess: () => { setEditingMemo(null); refresh(); } });
  const deleteMemo = useMutation({ mutationFn: (id: string) => apiRequest(`/api/memos/${id}`, { method: 'DELETE' }), onSuccess: refresh });
  const convertMemo = useMutation({ mutationFn: (id: string) => apiRequest(`/api/memos/${id}/convert-to-task`, { method: 'POST', body: JSON.stringify({ taskDate: date }) }), onSuccess: refresh });

  useEffect(() => {
    if (!memoDraft.trim() || memoSaving) return;
    const timer = window.setTimeout(() => saveMemo(memoDraft.trim()), 700);
    return () => window.clearTimeout(timer);
  }, [memoDraft, memoSaving, saveMemo]);

  useEffect(() => {
    const saveDrafts = () => {
      if (memoDraft.trim() && !memoSaving) void saveMemoAsync(memoDraft.trim()).catch(() => undefined);
      if (editingMemo?.content.trim() && !updateMemo.isPending) void updateMemo.mutateAsync(editingMemo).catch(() => undefined);
    };
    window.addEventListener('life-app-manual-save', saveDrafts);
    return () => window.removeEventListener('life-app-manual-save', saveDrafts);
  }, [editingMemo, memoDraft, memoSaving, saveMemoAsync, updateMemo]);

  const data = dashboard.data;
  const openTasks = useMemo(() => data?.tasks.filter((task) => !task.isCompleted) || [], [data?.tasks]);

  if (dashboard.isLoading) return <p className="state-text">正在整理今天的本地数据…</p>;
  if (dashboard.isError || !data) return <p className="error-text">首页数据读取失败，请刷新重试。</p>;

  return (
    <section className="dashboard-page">
      <div className="dashboard-lead">
        <div><span className="section-index">今日指挥台</span><h2>把注意力留给下一件事。</h2><p>{data.taskSummary.completed} 项已完成，{openTasks.length} 项还在等你。</p></div>
        <div className="completion-orbit" aria-label={`今日完成 ${data.taskSummary.completed} 项，共 ${data.taskSummary.total} 项`}>
          <strong>{data.taskSummary.total ? Math.round(data.taskSummary.completed / data.taskSummary.total * 100) : 0}%</strong><span>今日完成度</span>
        </div>
      </div>

      <div className="dashboard-primary-grid">
        <section className="focus-panel">
          <header><div><span className="section-index">今日计划</span><h3>接下来</h3></div><Link to="/today">查看全部 <ArrowRight /></Link></header>
          <div className="time-spine">
            {openTasks.slice(0, 6).map((task) => (
              <article key={task.id}>
                <time>{task.startTime || '待安排'}</time><i aria-hidden="true" />
                <div><strong>{task.title}</strong><span>{task.durationMinutes ? `${task.durationMinutes} 分钟` : '未设置时长'}</span></div>
                <button aria-label={`在首页完成 ${task.title}`} onClick={() => updateTask.mutate({ id: task.id, isCompleted: true })}><Check /></button>
              </article>
            ))}
            {openTasks.length === 0 && <div className="compact-empty small"><strong>今天已经清空</strong><p>可以休息，也可以安排一个小目标。</p></div>}
          </div>
        </section>

        <aside className="dashboard-memo">
          <NotePencil size={20} />
          <div><span className="section-index">快速备忘</span><h3>别让念头溜走</h3></div>
          <textarea aria-label="首页快速备忘" value={memoDraft} onChange={(event) => setMemoDraft(event.target.value)} placeholder="写下此刻想到的事……" />
          <span className="save-hint">{memoSaving ? '保存中…' : memoDraft ? '停止输入后自动保存' : '数据保存在本机'}</span>
          <div className="dashboard-memo-list">{data.memos.slice(0, 3).map((memo) => <article key={memo.id}>{editingMemo?.id === memo.id ? <><input aria-label={`编辑备忘 ${memo.content}`} value={editingMemo.content} onChange={(event) => setEditingMemo({ id: memo.id, content: event.target.value })} /><div><button disabled={!editingMemo.content.trim()} onClick={() => updateMemo.mutate(editingMemo)}>保存</button><button onClick={() => setEditingMemo(null)}>取消</button></div></> : <><p>{memo.content}</p><div><button onClick={() => setEditingMemo({ id: memo.id, content: memo.content })}>编辑</button><button onClick={() => convertMemo.mutate(memo.id)}>转为事项</button><button onClick={() => deleteMemo.mutate(memo.id)}>删除</button></div></>}</article>)}</div>
        </aside>
      </div>

      <div className="summary-grid">
        <Link className="summary-card" to="/fitness"><Barbell /><span>健身计划</span><strong>{data.fitness.today?.name || '今天未安排训练'}</strong><small>近 7 天完成 {data.fitness.completedLast7Days} 次</small><ArrowRight className="summary-arrow" /></Link>
        <Link className="summary-card" to="/meals"><ForkKnife /><span>饮食计划</span><strong>已计划 {data.meals.plannedCount} / 4 餐</strong><small>购物清单还有 {data.meals.shoppingCount} 项</small><ArrowRight className="summary-arrow" /></Link>
        <Link className="summary-card" to="/games"><GameController /><span>游戏娱乐</span><strong>{data.games.playingCount} 款正在游玩</strong><small>{data.games.nextSchedule ? `下次：${data.games.nextSchedule.name}` : '暂无娱乐安排'}</small><ArrowRight className="summary-arrow" /></Link>
        <Link className="summary-card" to="/development"><Code /><span>开发计划</span><strong>{data.development.activeCount} 个待推进项目</strong><small>{data.development.current ? `当前：${data.development.current.focus || data.development.current.name}` : '暂无开发焦点'}</small><ArrowRight className="summary-arrow" /></Link>
        <Link className="summary-card" to="/future"><Target /><span>未来规划</span><strong>{data.goals.activeCount} 个进行中目标</strong><small>{data.goals.nextAction ? `下一步：${data.goals.nextAction.title}` : '暂时没有下一步行动'}</small><ArrowRight className="summary-arrow" /></Link>
      </div>
    </section>
  );
}
