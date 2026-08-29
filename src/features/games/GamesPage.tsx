import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Dialog } from '@radix-ui/themes';
import { CalendarPlus, GameController, ImageSquare, NotePencil, Plus, Star, Trash } from '@phosphor-icons/react';
import { format } from 'date-fns';
import { apiRequest } from '../../lib/api';

type GameStatus = 'wishlist' | 'playing' | 'completed' | 'paused';
type Game = { id: string; name: string; status: GameStatus; platform: string | null; progress: string | null; rating: number | null; notes: string | null; lastPlayedAt: string | null; coverMimeType: string | null; coverBase64: string | null };
const statuses: Array<{ value: GameStatus; label: string }> = [{ value: 'wishlist', label: '想玩' }, { value: 'playing', label: '正在玩' }, { value: 'completed', label: '已完成' }, { value: 'paused', label: '暂时搁置' }];

function GameDialog({ game, onClose, onSaved }: { game?: Game | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(game?.name || ''); const [status, setStatus] = useState<GameStatus>(game?.status || 'wishlist'); const [platform, setPlatform] = useState(game?.platform || ''); const [progress, setProgress] = useState(game?.progress || ''); const [rating, setRating] = useState(game?.rating === null || game?.rating === undefined ? '' : String(game.rating)); const [notes, setNotes] = useState(game?.notes || ''); const [lastPlayedAt, setLastPlayedAt] = useState(game?.lastPlayedAt?.slice(0, 10) || ''); const [cover, setCover] = useState<{ mime: string; base64: string } | null>(null);
  const save = useMutation({ mutationFn: () => apiRequest(game ? `/api/games/${game.id}` : '/api/games', { method: game ? 'PUT' : 'POST', body: JSON.stringify({ name, status, platform, progress, rating: rating === '' ? null : Number(rating), notes, lastPlayedAt: lastPlayedAt || null, coverMimeType: cover?.mime || null, coverBase64: cover?.base64 || null }) }), onSuccess: onSaved });
  async function selectCover(file?: File) { if (!file) return; const data = await file.arrayBuffer(); const bytes = new Uint8Array(data); let binary = ''; bytes.forEach((byte) => { binary += String.fromCharCode(byte); }); setCover({ mime: file.type, base64: btoa(binary) }); }
  return <Dialog.Root open onOpenChange={(open) => !open && onClose()}><Dialog.Content className="dialog-content wide-dialog"><Dialog.Title>{game ? '编辑游戏' : '添加游戏'}</Dialog.Title><Dialog.Description>这里只记录你的游玩状态和个人感受。</Dialog.Description><div className="game-form-grid"><label>游戏名称<input aria-label="游戏名称" value={name} onChange={(event) => setName(event.target.value)} autoFocus /></label><label>状态<select aria-label="游戏状态" value={status} onChange={(event) => setStatus(event.target.value as GameStatus)}>{statuses.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}</select></label><label>平台<input aria-label="游戏平台" value={platform} onChange={(event) => setPlatform(event.target.value)} /></label><label>当前进度<input aria-label="游戏进度" value={progress} onChange={(event) => setProgress(event.target.value)} /></label><label>个人评分<input aria-label="游戏评分" type="number" min="0" max="10" step="0.5" value={rating} onChange={(event) => setRating(event.target.value)} /></label><label>最近游玩<input aria-label="最近游玩" type="date" value={lastPlayedAt} onChange={(event) => setLastPlayedAt(event.target.value)} /></label></div><label className="field-label top-gap" htmlFor="game-notes">个人笔记</label><textarea id="game-notes" className="textarea-input" value={notes} onChange={(event) => setNotes(event.target.value)} /><label className="cover-upload"><ImageSquare size={20} /><span>{cover ? '已选择新封面' : game?.coverBase64 ? '保留现有封面，也可以替换' : '选择本地封面，可留空'}</span><input aria-label="游戏封面" type="file" accept="image/*" onChange={(event) => selectCover(event.target.files?.[0])} /></label><div className="dialog-actions"><button className="secondary-button" onClick={onClose}>取消</button><button className="primary-button" disabled={!name.trim() || save.isPending} onClick={() => save.mutate()}>保存游戏</button></div></Dialog.Content></Dialog.Root>;
}

function ScheduleDialog({ game, onClose, onSaved }: { game: Game; onClose: () => void; onSaved: () => void }) {
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd')); const [time, setTime] = useState('19:30'); const [duration, setDuration] = useState('60');
  const save = useMutation({ mutationFn: () => apiRequest('/api/games/schedules', { method: 'POST', body: JSON.stringify({ gameId: game.id, scheduledDate: date, startTime: time || null, durationMinutes: duration ? Number(duration) : null }) }), onSuccess: onSaved });
  return <Dialog.Root open onOpenChange={(open) => !open && onClose()}><Dialog.Content className="dialog-content"><Dialog.Title>安排娱乐时间</Dialog.Title><Dialog.Description>为《{game.name}》留出一段明确的时间。</Dialog.Description><div className="form-grid three"><label>日期<input aria-label="娱乐日期" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label><label>开始时间<input aria-label="娱乐开始时间" type="time" value={time} onChange={(event) => setTime(event.target.value)} /></label><label>时长（分钟）<input aria-label="娱乐时长" type="number" value={duration} onChange={(event) => setDuration(event.target.value)} /></label></div><div className="dialog-actions"><button className="secondary-button" onClick={onClose}>取消</button><button className="primary-button" onClick={() => save.mutate()}>加入今日计划</button></div></Dialog.Content></Dialog.Root>;
}

export function GamesPage() {
  const client = useQueryClient(); const [status, setStatus] = useState<GameStatus>('playing'); const [editor, setEditor] = useState<Game | 'new' | null>(null); const [scheduleGame, setScheduleGame] = useState<Game | null>(null);
  const games = useQuery({ queryKey: ['games', status], queryFn: () => apiRequest<Game[]>(`/api/games?status=${status}`) });
  const allGames = useQuery({ queryKey: ['games', 'all'], queryFn: () => apiRequest<Game[]>('/api/games') });
  const remove = useMutation({ mutationFn: (id: string) => apiRequest(`/api/games/${id}`, { method: 'DELETE' }), onSuccess: () => client.invalidateQueries({ queryKey: ['games'] }) });
  const refresh = () => client.invalidateQueries({ queryKey: ['games'] });
  const items = games.data || [];
  const libraryIsEmpty = !allGames.isLoading && (allGames.data || []).length === 0;
  const selectedStatusLabel = statuses.find((item) => item.value === status)?.label;

  return (
    <section className="games-page">
      <div className="module-hero games-hero">
        <div>
          <span className="section-index">娱乐资料库</span>
          <h2>下一段好时间</h2>
          <p>游戏不只是清单，也包含进度、评价和回忆。</p>
        </div>
        {!allGames.isLoading && !libraryIsEmpty && <button className="primary-button" onClick={() => setEditor('new')}><Plus />添加游戏</button>}
      </div>

      <div className="status-tabs" role="tablist" aria-label="游戏状态">
        {statuses.map((item) => <button role="tab" aria-selected={status === item.value} key={item.value} onClick={() => setStatus(item.value)}>{item.label}</button>)}
      </div>

      <div className="game-library">
        {games.isLoading && <p className="state-text">正在读取游戏资料库…</p>}
        {!games.isLoading && !allGames.isLoading && items.length === 0 && (
          <div className={`library-empty ${libraryIsEmpty ? '' : 'filtered-empty'}`}>
            <span className="library-empty-icon"><GameController size={38} weight="thin" /></span>
            <strong>{libraryIsEmpty ? '这里还没有游戏' : `“${selectedStatusLabel}”里还没有游戏`}</strong>
            <p>{libraryIsEmpty ? '添加一款，开始记录自己的娱乐轨迹。' : '可以切换状态查看资料库中的其他游戏。'}</p>
            {libraryIsEmpty && <button className="primary-button" onClick={() => setEditor('new')}><Plus />添加第一款游戏</button>}
          </div>
        )}
        {items.map((game) => (
          <article className="game-card" key={game.id}>
            <div className="game-cover">
              {game.coverBase64 && game.coverMimeType ? <img src={`data:${game.coverMimeType};base64,${game.coverBase64}`} alt={`${game.name}封面`} /> : <GameController size={38} weight="thin" />}
            </div>
            <div className="game-card-copy">
              <header>
                <div><strong>{game.name}</strong><span>{game.platform || '未填写平台'}</span></div>
                <span className="game-status">{statuses.find((item) => item.value === game.status)?.label}</span>
              </header>
              <div className="game-progress"><span>当前进度</span><strong>{game.progress || '还没有记录进度'}</strong></div>
              <p className="game-notes">{game.notes || '还没有留下游玩记录。'}</p>
              <div className="game-meta"><span><Star weight="fill" />{game.rating ?? '未评分'}</span><span>{game.lastPlayedAt ? `最近 ${game.lastPlayedAt.slice(0, 10)}` : '尚未记录游玩'}</span></div>
              <div className="game-actions"><button onClick={() => setScheduleGame(game)}><CalendarPlus />安排时间</button><button onClick={() => setEditor(game)}><NotePencil />编辑</button><button onClick={() => remove.mutate(game.id)}><Trash />删除</button></div>
            </div>
          </article>
        ))}
      </div>

      {editor && <GameDialog game={editor === 'new' ? null : editor} onClose={() => setEditor(null)} onSaved={() => { setEditor(null); refresh(); }} />}
      {scheduleGame && <ScheduleDialog game={scheduleGame} onClose={() => setScheduleGame(null)} onSaved={() => { setScheduleGame(null); client.invalidateQueries({ queryKey: ['tasks'] }); }} />}
    </section>
  );
}
