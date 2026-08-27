import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog } from '@radix-ui/themes';
import { X } from '@phosphor-icons/react';
import { format } from 'date-fns';
import { useLocation } from 'react-router-dom';
import { apiRequest } from '../../lib/api';

const definitions: Record<string, { title: string; description: string; placeholder: string; create: (value: string) => { url: string; body: object } }> = {
  '/': { title: '快速添加今日事项', description: '直接进入今天的行动列表。', placeholder: '今天要完成什么', create: (title) => ({ url: '/api/tasks', body: { title, taskDate: format(new Date(), 'yyyy-MM-dd'), priority: 'medium' } }) },
  '/today': { title: '快速添加今日事项', description: '直接进入今天的行动列表。', placeholder: '今天要完成什么', create: (title) => ({ url: '/api/tasks', body: { title, taskDate: format(new Date(), 'yyyy-MM-dd'), priority: 'medium' } }) },
  '/fitness': { title: '快速创建训练方案', description: '先建立含一个基础动作的方案，再在页面中细化。', placeholder: '方案名称', create: (name) => ({ url: '/api/fitness/templates', body: { name, exercises: [{ name: '第一个动作', plannedSets: 3, plannedReps: 10, plannedWeight: null }] } }) },
  '/meals': { title: '快速添加购物项', description: '把临时想到的食材放进购物清单。', placeholder: '需要购买什么', create: (name) => ({ url: '/api/meals/shopping', body: { name, quantity: null } }) },
  '/games': { title: '快速添加正在玩的游戏', description: '先加入当前游玩列表，再补充进度和评价。', placeholder: '游戏名称', create: (name) => ({ url: '/api/games', body: { name, status: 'playing' } }) },
  '/future': { title: '快速创建近期目标', description: '先记下方向，再补充里程碑和行动。', placeholder: '目标名称', create: (name) => ({ url: '/api/goals', body: { name, horizon: 'short', status: 'not_started' } }) },
};

export function QuickCreateDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const location = useLocation();
  const client = useQueryClient();
  const [value, setValue] = useState('');
  const definition = definitions[location.pathname] || definitions['/'];
  const save = useMutation({
    mutationFn: () => {
      const request = definition.create(value.trim());
      return apiRequest(request.url, { method: 'POST', body: JSON.stringify(request.body) });
    },
    onSuccess: () => { setValue(''); onOpenChange(false); client.invalidateQueries(); },
  });
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Content className="dialog-content" aria-describedby="quick-create-description">
        <div className="dialog-head">
          <div>
            <Dialog.Title>快速新增</Dialog.Title>
            <Dialog.Description id="quick-create-description"><strong>{definition.title}</strong> · {definition.description}</Dialog.Description>
          </div>
          <Dialog.Close><button className="icon-button" aria-label="关闭"><X size={19} /></button></Dialog.Close>
        </div>
        <label className="field-label" htmlFor="quick-title">内容</label>
        <input id="quick-title" className="text-input" value={value} onChange={(event) => setValue(event.target.value)} placeholder={definition.placeholder} autoFocus onKeyDown={(event) => { if (event.key === 'Enter' && value.trim()) save.mutate(); }} />
        {save.isError && <p className="error-text">保存失败，请检查内容后重试。</p>}
        <div className="dialog-actions">
          <Dialog.Close><button className="secondary-button">取消</button></Dialog.Close>
          <button className="primary-button" disabled={!value.trim() || save.isPending} onClick={() => save.mutate()}>保存</button>
        </div>
      </Dialog.Content>
    </Dialog.Root>
  );
}
