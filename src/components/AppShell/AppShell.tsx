import type { PropsWithChildren } from 'react';
import {
  CalendarCheck,
  ChartDonut,
  Code,
  ForkKnife,
  FloppyDisk,
  GameController,
  GearSix,
  HouseLine,
  MoonStars,
  Plus,
  Sun,
  Target,
  UserCircle,
} from '@phosphor-icons/react';
import { NavLink, useLocation } from 'react-router-dom';
import type { ThemeMode } from '../../app/App';
import { pageDefinitions } from '../../app/pages';

const icons = [HouseLine, CalendarCheck, ChartDonut, ForkKnife, GameController, Code, Target, GearSix];

type AppShellProps = PropsWithChildren<{
  themeMode: ThemeMode;
  onThemeModeChange: (mode: ThemeMode) => void;
  onQuickCreate: () => void;
  manualSaveState: 'idle' | 'saving' | 'saved' | 'error';
  onManualSave: () => void;
}>;

export function AppShell({ children, themeMode, onThemeModeChange, onQuickCreate, manualSaveState, onManualSave }: AppShellProps) {
  const location = useLocation();
  const page = pageDefinitions.find((item) => item.path === location.pathname) || pageDefinitions[0];
  const nextTheme: ThemeMode = themeMode === 'system' ? 'light' : themeMode === 'light' ? 'dark' : 'system';
  const themeLabel = themeMode === 'system' ? '跟随系统' : themeMode === 'light' ? '浅色模式' : '深色模式';

  return (
    <div className="app-shell" data-page={page.path === '/' ? 'dashboard' : page.path.slice(1)}>
      <aside className="sidebar">
        <div className="brand-block">
          <div className="brand-mark"><UserCircle weight="duotone" size={22} /></div>
          <div><strong>我的生活台</strong><span>只属于我的日常</span></div>
        </div>
        <nav className="primary-nav" aria-label="主导航">
          {pageDefinitions.map((item, index) => {
            const Icon = icons[index];
            return (
              <NavLink key={item.path} to={item.path} end={item.path === '/'} aria-label={item.title}>
                <Icon size={19} weight="regular" />
                <span>{item.title}</span>
              </NavLink>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          <button className="theme-button" onClick={() => onThemeModeChange(nextTheme)} aria-label={`当前${themeLabel}，切换主题`}>
            {themeMode === 'dark' ? <MoonStars size={18} /> : <Sun size={18} />}
            <span>{themeLabel}</span>
          </button>
          <p>数据只保存在这台电脑</p>
        </div>
      </aside>
      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="page-context">{new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' }).format(new Date())}</p>
            <h1>{page.title}</h1>
          </div>
          <div className="topbar-actions">
            <button className={`manual-save-button ${manualSaveState}`} disabled={manualSaveState === 'saving'} onClick={onManualSave}><FloppyDisk size={17} />{manualSaveState === 'saving' ? '保存中…' : manualSaveState === 'saved' ? '已保存' : manualSaveState === 'error' ? '保存失败，重试' : '保存到本机'}</button>
            {location.pathname !== '/settings' && <button className="primary-button" onClick={onQuickCreate}>
              <Plus size={18} weight="bold" />
              快速新增
              <kbd>N</kbd>
            </button>}
          </div>
        </header>
        <main className="page-content">{children}</main>
      </section>
    </div>
  );
}
