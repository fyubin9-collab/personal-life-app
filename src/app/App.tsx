import { useEffect, useMemo, useState } from 'react';
import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Theme } from '@radix-ui/themes';
import { BrowserRouter } from 'react-router-dom';
import { AppRouter } from './router';
import { AppShell } from '../components/AppShell/AppShell';
import { QuickCreateDialog } from '../components/QuickCreateDialog/QuickCreateDialog';
import { isEditableTarget } from '../lib/keyboard';
import '@radix-ui/themes/styles.css';
import { apiRequest } from '../lib/api';

export type ThemeMode = 'light' | 'dark' | 'system';
export type Settings = { theme: ThemeMode; weekStartsOn: 0 | 1; defaultTaskDuration: number; lastBackupAt: string | null };
type DeletedItem = { entity: 'task' | 'memo' | 'workout-template' | 'meal-entry' | 'dish' | 'shopping-item' | 'game' | 'development-project' | 'development-step' | 'goal' | 'milestone' | 'goal-action'; id: string };

function deletedItemFromUrl(url: string): DeletedItem | null {
  const parts = url.split('/').filter(Boolean);
  if (parts[0] !== 'api') return null;
  if (parts[1] === 'tasks' && parts.length === 3) return { entity: 'task', id: parts[2] };
  if (parts[1] === 'memos' && parts.length === 3) return { entity: 'memo', id: parts[2] };
  if (parts[1] === 'fitness' && parts[2] === 'templates' && parts.length === 4) return { entity: 'workout-template', id: parts[3] };
  if (parts[1] === 'meals' && parts[2] === 'entries' && parts.length === 4) return { entity: 'meal-entry', id: parts[3] };
  if (parts[1] === 'meals' && parts[2] === 'dishes' && parts.length === 4) return { entity: 'dish', id: parts[3] };
  if (parts[1] === 'meals' && parts[2] === 'shopping' && parts.length === 4) return { entity: 'shopping-item', id: parts[3] };
  if (parts[1] === 'games' && parts.length === 3) return { entity: 'game', id: parts[2] };
  if (parts[1] === 'development' && parts.length === 3) return { entity: 'development-project', id: parts[2] };
  if (parts[1] === 'development' && parts[3] === 'steps' && parts.length === 5) return { entity: 'development-step', id: parts[4] };
  if (parts[1] === 'goals' && parts.length === 3) return { entity: 'goal', id: parts[2] };
  if (parts[1] === 'goals' && parts[3] === 'milestones' && parts.length === 5) return { entity: 'milestone', id: parts[4] };
  if (parts[1] === 'goals' && parts[3] === 'actions' && parts.length === 5) return { entity: 'goal-action', id: parts[4] };
  return null;
}

export function App() {
  const queryClient = useMemo(() => new QueryClient(), []);
  return <QueryClientProvider client={queryClient}><AppContent /></QueryClientProvider>;
}

function AppContent() {
  const queryClient = useQueryClient();
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [apiError, setApiError] = useState('');
  const [deletedItem, setDeletedItem] = useState<DeletedItem | null>(null);
  const [manualSaveState, setManualSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => apiRequest<Settings>('/api/data/settings') });
  const themeMode = settings.data?.theme || 'system';
  const updateTheme = useMutation({
    mutationFn: (theme: ThemeMode) => apiRequest<Settings>('/api/data/settings', { method: 'PATCH', body: JSON.stringify({ theme }) }),
    onMutate: (theme) => queryClient.setQueryData<Settings>(['settings'], (current) => current ? { ...current, theme } : { theme, weekStartsOn: 1, defaultTaskDuration: 30, lastBackupAt: null }),
    onSuccess: (data) => queryClient.setQueryData(['settings'], data),
  });
  const resolvedTheme = themeMode === 'system'
    ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : themeMode;

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
  }, [resolvedTheme]);

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'n' && !event.metaKey && !event.ctrlKey && !event.altKey && !isEditableTarget(event.target)) {
        event.preventDefault();
        setQuickCreateOpen(true);
      }
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  async function saveToComputer() {
    if (manualSaveState === 'saving') return;
    setManualSaveState('saving');
    window.dispatchEvent(new Event('life-app-manual-save'));
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    await new Promise((resolve) => window.setTimeout(resolve, 0));
    const deadline = Date.now() + 10_000;
    try {
      while (queryClient.isMutating() > 0) {
        if (Date.now() > deadline) throw new Error('仍有内容正在保存，请稍后重试。');
        await new Promise((resolve) => window.setTimeout(resolve, 40));
      }
      await apiRequest('/api/data/save', { method: 'POST' });
      await queryClient.invalidateQueries({ queryKey: ['data-status'] });
      setManualSaveState('saved');
      window.setTimeout(() => setManualSaveState('idle'), 1800);
    } catch {
      setManualSaveState('error');
    }
  }

  useEffect(() => {
    const listener = (event: Event) => setDeletedItem(deletedItemFromUrl((event as CustomEvent<{ url: string }>).detail.url));
    window.addEventListener('life-app-delete', listener);
    return () => window.removeEventListener('life-app-delete', listener);
  }, []);

  useEffect(() => {
    const listener = (event: Event) => setApiError((event as CustomEvent<string>).detail);
    window.addEventListener('life-app-api-error', listener);
    return () => window.removeEventListener('life-app-api-error', listener);
  }, []);

  return (
    <Theme appearance={resolvedTheme} accentColor="blue" grayColor="slate" radius="medium" scaling="100%">
      <BrowserRouter>
          <AppShell
            themeMode={themeMode}
            onThemeModeChange={(theme) => updateTheme.mutate(theme)}
            onQuickCreate={() => setQuickCreateOpen(true)}
            manualSaveState={manualSaveState}
            onManualSave={() => void saveToComputer()}
          >
            <AppRouter />
          </AppShell>
          <QuickCreateDialog open={quickCreateOpen} onOpenChange={setQuickCreateOpen} />
          {apiError && <div className="error-toast" role="alert"><span>{apiError}</span><button onClick={() => setApiError('')}>关闭</button></div>}
          {deletedItem && <div className="undo-toast">已删除。<button onClick={async () => { await apiRequest('/api/data/undo-delete', { method: 'POST', body: JSON.stringify(deletedItem) }); setDeletedItem(null); queryClient.invalidateQueries(); }}>撤销删除</button></div>}
      </BrowserRouter>
    </Theme>
  );
}
