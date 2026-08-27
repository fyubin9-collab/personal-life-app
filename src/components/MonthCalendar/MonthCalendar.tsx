import type { ReactNode } from 'react';
import { CaretLeft, CaretRight } from '@phosphor-icons/react';
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, parseISO, startOfMonth, startOfWeek, subMonths } from 'date-fns';

type MonthCalendarProps = {
  month: string;
  selectedDate: string;
  onMonthChange: (month: string) => void;
  onSelectDate: (date: string) => void;
  renderDay?: (date: string) => ReactNode;
};

const weekdays = ['一', '二', '三', '四', '五', '六', '日'];

export function MonthCalendar({ month, selectedDate, onMonthChange, onSelectDate, renderDay }: MonthCalendarProps) {
  const monthDate = startOfMonth(parseISO(month));
  const selected = parseISO(selectedDate);
  const days = eachDayOfInterval({
    start: startOfWeek(monthDate, { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(monthDate), { weekStartsOn: 1 }),
  });
  const moveMonth = (next: Date) => onMonthChange(format(startOfMonth(next), 'yyyy-MM-dd'));

  return (
    <section className="month-calendar" aria-label={`${format(monthDate, 'yyyy年M月')}日历`}>
      <header className="month-calendar-head">
        <div><span className="section-index">月度视图</span><h3 className="month-calendar-title">{format(monthDate, 'yyyy年M月')}</h3></div>
        <div className="month-calendar-actions"><button aria-label="上个月" onClick={() => moveMonth(subMonths(monthDate, 1))}><CaretLeft /></button><button onClick={() => moveMonth(new Date())}>本月</button><button aria-label="下个月" onClick={() => moveMonth(addMonths(monthDate, 1))}><CaretRight /></button></div>
      </header>
      <div className="month-calendar-weekdays" aria-hidden="true">{weekdays.map((day) => <span key={day}>周{day}</span>)}</div>
      <div className="month-calendar-grid">
        {days.map((day) => {
          const date = format(day, 'yyyy-MM-dd');
          const className = ['month-calendar-day', isSameMonth(day, monthDate) ? 'in-month' : 'outside-month', isSameDay(day, selected) ? 'selected' : ''].filter(Boolean).join(' ');
          return <button className={className} aria-label={`选择 ${date}`} aria-pressed={isSameDay(day, selected)} key={date} onClick={() => onSelectDate(date)}><time dateTime={date}>{format(day, 'd')}</time><span className="month-calendar-summary">{renderDay?.(date)}</span></button>;
        })}
      </div>
    </section>
  );
}
