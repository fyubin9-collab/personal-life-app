import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Dialog } from '@radix-ui/themes';
import { BowlFood, Check, ForkKnife, NotePencil, Plus, ShoppingCart, Trash } from '@phosphor-icons/react';
import { endOfMonth, format, parseISO, startOfMonth } from 'date-fns';
import { apiRequest } from '../../lib/api';
import { MonthCalendar } from '../../components/MonthCalendar/MonthCalendar';

type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
type Meal = { id: string; mealDate: string; mealType: MealType; plannedContent: string | null; actualContent: string | null; notes: string | null };
type Dish = { id: string; name: string; ingredients: Array<{ id: string; name: string; quantity: string | null }> };
type ShoppingItem = { id: string; name: string; quantity: string | null; isPurchased: boolean };
const types: Array<{ value: MealType; label: string; hint: string }> = [
  { value: 'breakfast', label: '早餐', hint: '从第一餐开始稳住节奏' },
  { value: 'lunch', label: '午餐', hint: '给下午留足能量' },
  { value: 'dinner', label: '晚餐', hint: '简单、明确、好准备' },
  { value: 'snack', label: '加餐', hint: '只记录真正需要的' },
];

function MealCard({ date, type, label, hint, meal, onSaved }: { date: string; type: MealType; label: string; hint: string; meal?: Meal; onSaved: () => void }) {
  const form = useRef<HTMLFormElement>(null);
  const save = useMutation({
    mutationFn: () => {
      const data = new FormData(form.current!);
      return apiRequest('/api/meals/entries', { method: 'PUT', body: JSON.stringify({ mealDate: date, mealType: type, plannedContent: String(data.get('planned') || ''), actualContent: String(data.get('actual') || ''), notes: String(data.get('notes') || '') }) });
    },
    onSuccess: onSaved,
  });
  const remove = useMutation({ mutationFn: () => apiRequest(`/api/meals/entries/${meal!.id}`, { method: 'DELETE' }), onSuccess: onSaved });
  return (
    <form ref={form} className="meal-card" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) save.mutate(); }}>
      <div className="meal-card-head"><div><span>{label}</span><small>{hint}</small></div><BowlFood size={23} /></div>
      <label>计划吃什么<textarea name="planned" aria-label={`${label}计划`} defaultValue={meal?.plannedContent || ''} /></label>
      <label>实际吃了什么<textarea name="actual" aria-label={`${label}实际`} defaultValue={meal?.actualContent || ''} /></label>
      <label>备注<input name="notes" aria-label={`${label}备注`} defaultValue={meal?.notes || ''} /></label>
      <span className="save-hint">{save.isPending ? '保存中…' : save.isError ? '保存失败，请重新聚焦后修改' : '离开输入区域后自动保存'}</span>
      {meal && <button type="button" className="meal-clear" onClick={() => remove.mutate()}><Trash />清空本餐</button>}
    </form>
  );
}

function DishDialog({ dish, onClose, onSaved }: { dish?: Dish | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(dish?.name || ''); const [ingredients, setIngredients] = useState(dish?.ingredients.map((item) => `${item.name}${item.quantity ? `|${item.quantity}` : ''}`).join('\n') || '');
  const save = useMutation({
    mutationFn: () => apiRequest(dish ? `/api/meals/dishes/${dish.id}` : '/api/meals/dishes', { method: dish ? 'PUT' : 'POST', body: JSON.stringify({ name, ingredients: ingredients.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => { const [ingredientName, quantity] = line.split('|'); return { name: ingredientName.trim(), quantity: quantity?.trim() || null }; }) }) }),
    onSuccess: onSaved,
  });
  return <Dialog.Root open onOpenChange={(open) => !open && onClose()}><Dialog.Content className="dialog-content"><Dialog.Title>{dish ? '编辑常用菜品' : '添加常用菜品'}</Dialog.Title><Dialog.Description>每行一种食材，可用“食材|数量”记录数量。</Dialog.Description><label className="field-label" htmlFor="dish-name">菜品名称</label><input id="dish-name" className="text-input" value={name} onChange={(event) => setName(event.target.value)} autoFocus /><label className="field-label top-gap" htmlFor="dish-ingredients">默认食材</label><textarea id="dish-ingredients" className="textarea-input" value={ingredients} onChange={(event) => setIngredients(event.target.value)} placeholder={'鸡蛋|2个\n番茄|2个'} /><div className="dialog-actions"><button className="secondary-button" onClick={onClose}>取消</button><button className="primary-button" disabled={!name.trim() || save.isPending} onClick={() => save.mutate()}>保存菜品</button></div></Dialog.Content></Dialog.Root>;
}

export function MealsPage() {
  const initialDate = format(new Date(), 'yyyy-MM-dd');
  const client = useQueryClient(); const [date, setDate] = useState(initialDate); const [month, setMonth] = useState(format(startOfMonth(parseISO(initialDate)), 'yyyy-MM-dd')); const [dishEditor, setDishEditor] = useState<Dish | 'new' | null>(null); const [dishTargets, setDishTargets] = useState<Record<string, MealType>>({}); const [shoppingName, setShoppingName] = useState(''); const [shoppingQuantity, setShoppingQuantity] = useState(''); const [editingShopping, setEditingShopping] = useState<ShoppingItem | null>(null);
  const monthEnd = format(endOfMonth(parseISO(month)), 'yyyy-MM-dd');
  const meals = useQuery({ queryKey: ['meals', date], queryFn: () => apiRequest<Meal[]>(`/api/meals/entries?date=${date}`) });
  const monthlyMeals = useQuery({ queryKey: ['meals', 'month', month, monthEnd], queryFn: () => apiRequest<Meal[]>(`/api/meals/entries?from=${month}&to=${monthEnd}`) });
  const plannedMealsByDate = useMemo(() => {
    const counts = new Map<string, number>();
    (monthlyMeals.data || []).forEach((meal) => {
      if (meal.plannedContent) counts.set(meal.mealDate, (counts.get(meal.mealDate) || 0) + 1);
    });
    return counts;
  }, [monthlyMeals.data]);
  const dishes = useQuery({ queryKey: ['dishes'], queryFn: () => apiRequest<Dish[]>('/api/meals/dishes') });
  const shopping = useQuery({ queryKey: ['shopping'], queryFn: () => apiRequest<ShoppingItem[]>('/api/meals/shopping') });
  const refreshMeals = () => client.invalidateQueries({ queryKey: ['meals'] }); const refreshShopping = () => client.invalidateQueries({ queryKey: ['shopping'] });
  const addShopping = useMutation({ mutationFn: () => apiRequest('/api/meals/shopping', { method: 'POST', body: JSON.stringify({ name: shoppingName, quantity: shoppingQuantity || null }) }), onSuccess: () => { setShoppingName(''); setShoppingQuantity(''); refreshShopping(); } });
  const updateShopping = useMutation({ mutationFn: ({ id, body }: { id: string; body: object }) => apiRequest(`/api/meals/shopping/${id}`, { method: 'PATCH', body: JSON.stringify(body) }), onSuccess: () => { setEditingShopping(null); refreshShopping(); } });
  const deleteShopping = useMutation({ mutationFn: (id: string) => apiRequest(`/api/meals/shopping/${id}`, { method: 'DELETE' }), onSuccess: refreshShopping });
  const clearPurchased = useMutation({ mutationFn: () => apiRequest('/api/meals/shopping/completed', { method: 'DELETE' }), onSuccess: refreshShopping });
  const dishToShopping = useMutation({ mutationFn: (id: string) => apiRequest(`/api/meals/dishes/${id}/add-to-shopping`, { method: 'POST' }), onSuccess: refreshShopping });
  const deleteDish = useMutation({ mutationFn: (id: string) => apiRequest(`/api/meals/dishes/${id}`, { method: 'DELETE' }), onSuccess: () => client.invalidateQueries({ queryKey: ['dishes'] }) });
  const useDish = useMutation({ mutationFn: (dish: Dish) => { const mealType = dishTargets[dish.id] || 'lunch'; const existing = meals.data?.find((meal) => meal.mealType === mealType); return apiRequest('/api/meals/entries', { method: 'PUT', body: JSON.stringify({ mealDate: date, mealType, plannedContent: dish.name, actualContent: existing?.actualContent || null, notes: existing?.notes || null }) }); }, onSuccess: refreshMeals });

  useEffect(() => {
    const saveDraft = () => {
      if (editingShopping?.name.trim() && !updateShopping.isPending) updateShopping.mutate({ id: editingShopping.id, body: { name: editingShopping.name, quantity: editingShopping.quantity } });
    };
    window.addEventListener('life-app-manual-save', saveDraft);
    return () => window.removeEventListener('life-app-manual-save', saveDraft);
  }, [editingShopping, updateShopping]);

  return <section className="meals-page">
    <div className="module-hero meals-hero"><div><span className="section-index">每日饮食</span><h2>每一天吃什么</h2><p>计划和实际分开，吃过什么也能留下。</p></div><button className="primary-button" onClick={() => setDishEditor('new')}><Plus />常用菜品</button></div>
    <MonthCalendar month={month} selectedDate={date} onMonthChange={(nextMonth) => { setMonth(nextMonth); setDate(nextMonth); }} onSelectDate={(nextDate) => { setDate(nextDate); setMonth(format(startOfMonth(parseISO(nextDate)), 'yyyy-MM-dd')); }} renderDay={(day) => { const planned = plannedMealsByDate.get(day) || 0; return planned ? <small className="calendar-meal-count">计划 {planned}/4</small> : null; }} />
    <div className="selected-day-heading"><div><span className="section-index">所选日期</span><h3>{format(parseISO(date), 'M月d日')}吃什么</h3></div><span className="selected-date-code">{date}</span></div>
    <div className="meal-grid">{types.map((item) => { const meal = meals.data?.find((entry) => entry.mealType === item.value); return <MealCard key={`${date}-${item.value}-${meal?.id || 'new'}-${meal?.plannedContent || ''}-${meal?.actualContent || ''}-${meal?.notes || ''}`} date={date} type={item.value} label={item.label} hint={item.hint} meal={meal} onSaved={refreshMeals} />; })}</div>
    <div className="meal-lower-grid">
      <section className="module-section dish-library"><div className="module-section-head"><div><h3>常用菜品</h3><p>复用经常吃的组合和食材。</p></div><ForkKnife size={22} /></div>{(dishes.data || []).length === 0 ? <p className="state-text">还没有常用菜品。</p> : <div className="dish-grid">{(dishes.data || []).map((dish) => <article key={dish.id}><strong>{dish.name}</strong><span>{dish.ingredients.length} 种食材</span><ul>{dish.ingredients.map((ingredient) => <li key={ingredient.id}>{ingredient.name}<small>{ingredient.quantity}</small></li>)}</ul><div className="dish-use"><select aria-label={`选择 ${dish.name} 的餐次`} value={dishTargets[dish.id] || 'lunch'} onChange={(event) => setDishTargets((current) => ({ ...current, [dish.id]: event.target.value as MealType }))}>{types.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select><button onClick={() => useDish.mutate(dish)}>用于当天</button></div><div className="dish-actions"><button onClick={() => dishToShopping.mutate(dish.id)}><ShoppingCart />加入购物清单</button><button aria-label={`编辑菜品 ${dish.name}`} onClick={() => setDishEditor(dish)}><NotePencil />编辑</button><button aria-label={`删除菜品 ${dish.name}`} onClick={() => deleteDish.mutate(dish.id)}><Trash />删除</button></div></article>)}</div>}</section>
      <aside className="module-section shopping-panel"><div className="module-section-head"><div><h3>购物清单</h3><p>{(shopping.data || []).filter((item) => !item.isPurchased).length} 项还没买</p></div><button className="text-button" onClick={() => clearPurchased.mutate()}>清除已购买</button></div><form className="shopping-add" onSubmit={(event) => { event.preventDefault(); if (shoppingName.trim()) addShopping.mutate(); }}><input aria-label="购物项" value={shoppingName} onChange={(event) => setShoppingName(event.target.value)} placeholder="需要买什么" /><input aria-label="购物数量" value={shoppingQuantity} onChange={(event) => setShoppingQuantity(event.target.value)} placeholder="数量" /><button aria-label="添加购物项"><Plus /></button></form><div className="shopping-list">{(shopping.data || []).map((item) => <article className={item.isPurchased ? 'purchased' : ''} key={item.id}><button aria-label={`${item.isPurchased ? '取消购买' : '已购买'} ${item.name}`} onClick={() => updateShopping.mutate({ id: item.id, body: { isPurchased: !item.isPurchased } })}><Check /></button>{editingShopping?.id === item.id ? <div className="shopping-edit"><input aria-label={`编辑购物项 ${item.name}`} value={editingShopping.name} onChange={(event) => setEditingShopping({ ...editingShopping, name: event.target.value })} /><input aria-label={`编辑数量 ${item.name}`} value={editingShopping.quantity || ''} onChange={(event) => setEditingShopping({ ...editingShopping, quantity: event.target.value })} /><span><button disabled={!editingShopping.name.trim()} onClick={() => updateShopping.mutate({ id: item.id, body: { name: editingShopping.name, quantity: editingShopping.quantity } })}>保存</button><button onClick={() => setEditingShopping(null)}>取消</button></span></div> : <div><strong>{item.name}</strong><span>{item.quantity || '未填写数量'}</span></div>}<button aria-label={`编辑购物项按钮 ${item.name}`} onClick={() => setEditingShopping(item)}><NotePencil /></button><button aria-label={`删除购物项 ${item.name}`} onClick={() => deleteShopping.mutate(item.id)}><Trash /></button></article>)}</div></aside>
    </div>
    {dishEditor && <DishDialog dish={dishEditor === 'new' ? null : dishEditor} onClose={() => setDishEditor(null)} onSaved={() => { setDishEditor(null); client.invalidateQueries({ queryKey: ['dishes'] }); }} />}
  </section>;
}
