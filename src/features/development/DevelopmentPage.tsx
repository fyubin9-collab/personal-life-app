import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Dialog } from '@radix-ui/themes';
import { Check, Code, NotePencil, Plus, Trash } from '@phosphor-icons/react';
import { apiRequest } from '../../lib/api';

type DevelopmentStatus = 'idea' | 'active' | 'blocked' | 'completed';
type DevelopmentStep = { id: string; title: string; position: number; isCompleted: boolean };
type DevelopmentProject = {
  id: string;
  name: string;
  description: string | null;
  currentFocus: string | null;
  targetDate: string | null;
  status: DevelopmentStatus;
  progress: number;
  steps: DevelopmentStep[];
};

const statusLabels: Record<DevelopmentStatus, string> = {
  idea: '构思中',
  active: '开发中',
  blocked: '遇到阻塞',
  completed: '已完成',
};

function DevelopmentDialog({ project, onClose, onSaved }: { project?: DevelopmentProject | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(project?.name || '');
  const [description, setDescription] = useState(project?.description || '');
  const [currentFocus, setCurrentFocus] = useState(project?.currentFocus || '');
  const [targetDate, setTargetDate] = useState(project?.targetDate || '');
  const [status, setStatus] = useState<DevelopmentStatus>(project?.status || 'idea');
  const save = useMutation({
    mutationFn: () => apiRequest(project ? `/api/development/${project.id}` : '/api/development', {
      method: project ? 'PUT' : 'POST',
      body: JSON.stringify({ name, description, currentFocus, targetDate: targetDate || null, status }),
    }),
    onSuccess: onSaved,
  });

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Content className="dialog-content">
        <Dialog.Title>{project ? '编辑开发项目' : '创建开发项目'}</Dialog.Title>
        <Dialog.Description>先明确项目价值和眼下焦点，再沿路线图逐步推进。</Dialog.Description>
        <label className="field-label" htmlFor="development-name">项目名称</label>
        <input id="development-name" className="text-input" value={name} onChange={(event) => setName(event.target.value)} autoFocus />
        <label className="field-label top-gap" htmlFor="development-description">项目说明</label>
        <textarea id="development-description" className="textarea-input" value={description} onChange={(event) => setDescription(event.target.value)} />
        <label className="field-label" htmlFor="development-focus">当前开发焦点</label>
        <input id="development-focus" className="text-input" value={currentFocus} onChange={(event) => setCurrentFocus(event.target.value)} placeholder="例如：完成日历交互" />
        <div className="form-grid three">
          <label>目标日期<input aria-label="开发目标日期" type="date" value={targetDate} onChange={(event) => setTargetDate(event.target.value)} /></label>
          <label>项目状态<select aria-label="开发项目状态" value={status} onChange={(event) => setStatus(event.target.value as DevelopmentStatus)}><option value="idea">构思中</option><option value="active">开发中</option><option value="blocked">遇到阻塞</option><option value="completed">已完成</option></select></label>
        </div>
        <div className="dialog-actions"><button className="secondary-button" onClick={onClose}>取消</button><button className="primary-button" disabled={!name.trim() || save.isPending} onClick={() => save.mutate()}>保存开发项目</button></div>
      </Dialog.Content>
    </Dialog.Root>
  );
}

function DevelopmentCard({ project, onEdit, onDelete, onRefresh }: { project: DevelopmentProject; onEdit: () => void; onDelete: () => void; onRefresh: () => void }) {
  const [stepTitle, setStepTitle] = useState('');
  const mutate = useMutation({
    mutationFn: ({ url, method, body }: { url: string; method: string; body?: object }) => apiRequest(url, { method, body: body ? JSON.stringify(body) : undefined }),
    onSuccess: onRefresh,
  });
  const nextStep = project.steps.find((step) => !step.isCompleted);

  return (
    <article className="development-card">
      <header>
        <div><span className={`development-status ${project.status}`}>{statusLabels[project.status]}</span><h3>{project.name}</h3><p>{project.description || '还没有填写项目说明。'}</p></div>
        <div className="development-progress"><strong>{project.progress}%</strong><span>路线完成度</span></div>
      </header>
      <div className="development-focus"><span>当前焦点</span><strong>{project.currentFocus || nextStep?.title || '先添加第一个开发步骤'}</strong></div>
      <div className="development-meta"><span>{project.targetDate ? `目标 ${project.targetDate}` : '未设置目标日期'}</span><button onClick={onEdit}><NotePencil />编辑项目</button><button onClick={onDelete}><Trash />删除项目</button></div>
      <section className="roadmap-panel" aria-label={`${project.name}开发路线图`}>
        <div className="roadmap-head"><strong>开发路线图</strong><span>{project.steps.filter((step) => step.isCompleted).length}/{project.steps.length} 个阶段完成</span></div>
        <div className="roadmap-track">
          {project.steps.map((step, index) => (
            <article className={step.isCompleted ? 'complete' : index === project.steps.findIndex((item) => !item.isCompleted) ? 'current' : ''} key={step.id}>
              <button className="roadmap-toggle" aria-label={`${step.isCompleted ? '取消完成' : '完成'}开发步骤 ${step.title}`} onClick={() => mutate.mutate({ url: `/api/development/${project.id}/steps/${step.id}`, method: 'PATCH', body: { isCompleted: !step.isCompleted } })}>{step.isCompleted && <Check />}</button>
              <div><span>阶段 {String(index + 1).padStart(2, '0')}</span><strong>{step.title}</strong></div>
              <button className="roadmap-delete" aria-label={`删除开发步骤 ${step.title}`} onClick={() => mutate.mutate({ url: `/api/development/${project.id}/steps/${step.id}`, method: 'DELETE' })}><Trash /></button>
            </article>
          ))}
          {project.steps.length === 0 && <p className="roadmap-empty">从一个能判断是否完成的阶段开始。</p>}
        </div>
        <form className="roadmap-add" onSubmit={(event) => { event.preventDefault(); if (!stepTitle.trim()) return; mutate.mutate({ url: `/api/development/${project.id}/steps`, method: 'POST', body: { title: stepTitle } }); setStepTitle(''); }}>
          <input aria-label={`${project.name}新开发步骤`} value={stepTitle} onChange={(event) => setStepTitle(event.target.value)} placeholder="添加下一个开发阶段" />
          <button aria-label="添加开发步骤"><Plus />加入路线图</button>
        </form>
      </section>
    </article>
  );
}

export function DevelopmentPage() {
  const client = useQueryClient();
  const [editor, setEditor] = useState<DevelopmentProject | 'new' | null>(null);
  const projects = useQuery({ queryKey: ['development-projects'], queryFn: () => apiRequest<DevelopmentProject[]>('/api/development') });
  const refresh = () => client.invalidateQueries({ queryKey: ['development-projects'] });
  const remove = useMutation({ mutationFn: (id: string) => apiRequest(`/api/development/${id}`, { method: 'DELETE' }), onSuccess: refresh });

  return (
    <section className="development-page">
      <div className="module-hero development-hero"><div><span className="section-index">开发计划</span><h2>让项目沿路线前进</h2><p>记录现在做什么、下一关是什么，以及离完成还有多远。</p></div><button className="primary-button" onClick={() => setEditor('new')}><Plus />创建开发项目</button></div>
      <div className="development-list">
        {!projects.isLoading && (projects.data || []).length === 0 && <div className="library-empty"><Code size={42} /><strong>还没有开发项目</strong><p>从一个正在打磨的小项目开始。</p></div>}
        {(projects.data || []).map((project) => <DevelopmentCard key={project.id} project={project} onEdit={() => setEditor(project)} onDelete={() => remove.mutate(project.id)} onRefresh={refresh} />)}
      </div>
      {editor && <DevelopmentDialog project={editor === 'new' ? null : editor} onClose={() => setEditor(null)} onSaved={() => { setEditor(null); refresh(); }} />}
    </section>
  );
}
