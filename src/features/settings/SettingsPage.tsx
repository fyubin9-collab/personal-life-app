import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Dialog } from '@radix-ui/themes';
import { ArrowCounterClockwise, Database, DownloadSimple, ShieldCheck, Trash, UploadSimple } from '@phosphor-icons/react';
import { apiRequest } from '../../lib/api';
import type { Settings } from '../../app/App';

type DataStatus = {
  databasePath: string;
  databaseExists: boolean;
  lastSavedAt: string;
  lastBackupAt: string | null;
  counts: Record<string, number>;
};
type BackupPreview = { version: number; createdAt: string; counts: Record<string, number> };
type BackupFile = Record<string, unknown>;

const countLabels: Record<string, string> = {
  tasks: '计划事项', memos: '备忘', workoutTemplates: '训练方案', workoutSessions: '训练记录',
  meals: '饮食记录', dishes: '常用菜品', shoppingItems: '购物项', games: '游戏', developmentProjects: '开发项目', goals: '目标',
};

export function SettingsPage() {
  const client = useQueryClient();
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => apiRequest<Settings>('/api/data/settings') });
  const status = useQuery({ queryKey: ['data-status'], queryFn: () => apiRequest<DataStatus>('/api/data/status') });
  const [backup, setBackup] = useState<BackupFile | null>(null);
  const [preview, setPreview] = useState<BackupPreview | null>(null);
  const [restoreConfirm, setRestoreConfirm] = useState('');
  const [clearOpen, setClearOpen] = useState(false);
  const [clearConfirm, setClearConfirm] = useState('');
  const [fileError, setFileError] = useState('');

  const updateSettings = useMutation({
    mutationFn: (change: Partial<Settings>) => apiRequest<Settings>('/api/data/settings', { method: 'PATCH', body: JSON.stringify(change) }),
    onSuccess: (data) => { client.setQueryData(['settings'], data); client.invalidateQueries({ queryKey: ['data-status'] }); },
  });
  const previewRestore = useMutation({
    mutationFn: (file: BackupFile) => apiRequest<BackupPreview>('/api/data/restore/preview', { method: 'POST', body: JSON.stringify(file) }),
    onSuccess: setPreview,
    onError: (error) => { setBackup(null); setPreview(null); setFileError(error.message); },
  });
  const restore = useMutation({
    mutationFn: () => apiRequest('/api/data/restore/commit', { method: 'POST', body: JSON.stringify(backup) }),
    onSuccess: () => { setBackup(null); setPreview(null); setRestoreConfirm(''); client.invalidateQueries(); },
  });
  const clear = useMutation({
    mutationFn: () => apiRequest('/api/data/all', { method: 'DELETE', body: JSON.stringify({ confirmation: clearConfirm }) }),
    onSuccess: () => { setClearOpen(false); setClearConfirm(''); client.invalidateQueries(); },
  });

  async function downloadBackup() {
    const response = await fetch('/api/data/backup');
    if (!response.ok) throw new Error('备份导出失败。');
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `personal-life-backup-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    await client.invalidateQueries({ queryKey: ['data-status'] });
    await client.invalidateQueries({ queryKey: ['settings'] });
  }

  async function chooseBackup(file?: File) {
    if (!file) return;
    setFileError(''); setPreview(null); setRestoreConfirm('');
    try {
      const parsed = JSON.parse(await file.text()) as BackupFile;
      setBackup(parsed);
      previewRestore.mutate(parsed);
    } catch {
      setBackup(null);
      setFileError('无法读取这个文件，请选择由本 APP 导出的 JSON 备份。');
    }
  }

  const preference = settings.data;
  const dataStatus = status.data;
  return (
    <section className="settings-page">
      <div className="module-hero"><div><span className="section-index">本地控制中心</span><h2>数据与设置</h2><p>偏好和生活数据都保存在这台电脑。</p></div><ShieldCheck size={30} /></div>

      <div className="settings-grid">
        <section className="module-section settings-panel">
          <div className="module-section-head"><div><h3>使用偏好</h3><p>修改后立即保存到本地数据库。</p></div></div>
          {preference && <div className="settings-fields">
            <label><span>主题</span><select aria-label="主题设置" value={preference.theme} onChange={(event) => updateSettings.mutate({ theme: event.target.value as Settings['theme'] })}><option value="system">跟随系统</option><option value="light">浅色</option><option value="dark">深色</option></select></label>
            <label><span>一周开始日</span><select aria-label="一周开始日" value={preference.weekStartsOn} onChange={(event) => updateSettings.mutate({ weekStartsOn: Number(event.target.value) as 0 | 1 })}><option value={1}>星期一</option><option value={0}>星期日</option></select></label>
            <label><span>默认计划时长</span><select aria-label="默认计划时长" value={preference.defaultTaskDuration} onChange={(event) => updateSettings.mutate({ defaultTaskDuration: Number(event.target.value) })}><option value={15}>15 分钟</option><option value={30}>30 分钟</option><option value={45}>45 分钟</option><option value={60}>60 分钟</option><option value={90}>90 分钟</option></select></label>
          </div>}
          <span className="save-hint">{updateSettings.isPending ? '正在保存…' : updateSettings.isError ? '设置保存失败，请重试' : '设置已保存'}</span>
        </section>

        <section className="module-section data-panel">
          <div className="module-section-head"><div><h3>主数据文件</h3><p>SQLite 数据库，不依赖浏览器缓存。</p></div><Database size={23} /></div>
          {dataStatus && <><div className="database-path"><span>{dataStatus.databaseExists ? '状态正常' : '文件异常'}</span><code>{dataStatus.databasePath}</code></div><dl className="data-times"><div><dt>最近保存</dt><dd>{new Date(dataStatus.lastSavedAt).toLocaleString('zh-CN')}</dd></div><div><dt>最近备份</dt><dd>{dataStatus.lastBackupAt ? new Date(dataStatus.lastBackupAt).toLocaleString('zh-CN') : '尚未导出'}</dd></div></dl></>}
        </section>
      </div>

      <section className="module-section backup-panel">
        <div className="module-section-head"><div><h3>备份与恢复</h3><p>导出完整副本，恢复前先校验和预览。</p></div></div>
        <div className="backup-actions">
          <button className="primary-button" onClick={() => void downloadBackup()}><DownloadSimple />导出完整备份</button>
          <label className="secondary-button file-button"><UploadSimple />选择备份文件<input aria-label="选择备份文件" type="file" accept="application/json,.json" onChange={(event) => void chooseBackup(event.target.files?.[0])} /></label>
        </div>
        {fileError && <p className="error-text">{fileError}</p>}
        {preview && <div className="restore-preview"><div><ArrowCounterClockwise /><strong>备份可恢复</strong><span>创建于 {new Date(preview.createdAt).toLocaleString('zh-CN')} · 格式版本 {preview.version}</span></div><div className="preview-counts">{Object.entries(preview.counts).filter(([, count]) => count > 0).slice(0, 8).map(([name, count]) => <span key={name}>{name} {count}</span>)}</div><label>恢复会覆盖当前数据，请输入“覆盖当前数据”<input aria-label="恢复确认" value={restoreConfirm} onChange={(event) => setRestoreConfirm(event.target.value)} /></label><button className="danger-button" disabled={restoreConfirm !== '覆盖当前数据' || restore.isPending} onClick={() => restore.mutate()}>确认覆盖并恢复</button>{restore.isError && <p className="error-text">恢复失败，当前数据保持不变。</p>}</div>}
      </section>

      <section className="module-section counts-panel">
        <div className="module-section-head"><div><h3>数据概况</h3><p>当前未删除数据的数量。</p></div></div>
        <div className="count-grid">{Object.entries(dataStatus?.counts || {}).map(([name, count]) => <div key={name}><strong>{count}</strong><span>{countLabels[name] || name}</span></div>)}</div>
      </section>

      <section className="danger-zone"><div><strong>清空全部数据</strong><p>删除所有生活记录并恢复默认设置，此操作不可撤销。</p></div><button className="danger-button" onClick={() => setClearOpen(true)}><Trash />清空数据</button></section>
      <Dialog.Root open={clearOpen} onOpenChange={setClearOpen}><Dialog.Content className="dialog-content"><Dialog.Title>确定清空全部数据？</Dialog.Title><Dialog.Description>这会永久删除计划、训练、饮食、游戏、目标和备忘。建议先导出备份。</Dialog.Description><label className="field-label top-gap" htmlFor="clear-confirm">请输入“清空全部数据”</label><input id="clear-confirm" className="text-input" value={clearConfirm} onChange={(event) => setClearConfirm(event.target.value)} /><div className="dialog-actions"><button className="secondary-button" onClick={() => setClearOpen(false)}>取消</button><button className="danger-button" disabled={clearConfirm !== '清空全部数据' || clear.isPending} onClick={() => clear.mutate()}>永久清空</button></div></Dialog.Content></Dialog.Root>
    </section>
  );
}
