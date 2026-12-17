'use client';

import React, { useMemo } from 'react';
import {
  addDays, addMonths, endOfMonth, endOfWeek, format, isSameMonth,
  parseISO, startOfMonth, startOfWeek, subMonths,
} from 'date-fns';
import { es } from 'date-fns/locale';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { CalendarItem } from '@/lib/agenda';

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export const toDateKey = (date: Date) => format(date, 'yyyy-MM-dd');

/** Índice día -> ítems; un ítem de varios días aparece en cada día que abarca */
export function groupItemsByDay(items: CalendarItem[]) {
  const map = new Map<string, CalendarItem[]>();
  for (const item of items) {
    const start = parseISO(item.startKey);
    const end = item.endKey ? parseISO(item.endKey) : start;
    for (let d = start, i = 0; d <= end && i < 62; d = addDays(d, 1), i++) {
      const key = toDateKey(d);
      map.set(key, [...(map.get(key) ?? []), item]);
    }
  }
  // Primero lo que tiene hora (ordenado), luego todo el día
  for (const list of map.values()) {
    list.sort((a, b) => (a.timeLabel ?? '99:99').localeCompare(b.timeLabel ?? '99:99'));
  }
  return map;
}

export function MonthCalendar({
  items,
  month,
  onMonthChange,
  selectedKey,
  onSelectDay,
  todayKey,
  size = 'compact',
  headerExtra,
}: {
  items: CalendarItem[];
  month: Date;
  onMonthChange: (month: Date) => void;
  selectedKey: string;
  onSelectDay: (key: string) => void;
  /** 'yyyy-MM-dd' de hoy en Chile, calculado en el servidor (evita desfases de zona horaria) */
  todayKey: string;
  size?: 'compact' | 'large';
  headerExtra?: React.ReactNode;
}) {
  const itemsByDay = useMemo(() => groupItemsByDay(items), [items]);
  const maxChips = size === 'large' ? 3 : 2;

  const days = useMemo(() => {
    const first = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
    const last = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
    const result: Date[] = [];
    for (let d = first; d <= last; d = addDays(d, 1)) result.push(d);
    return result;
  }, [month]);

  const goToToday = () => {
    onMonthChange(startOfMonth(parseISO(todayKey)));
    onSelectDay(todayKey);
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-3">
        <button type="button" onClick={() => onMonthChange(subMonths(month, 1))} className="p-1.5 rounded hover:bg-brand-light/40 text-brand-dark" aria-label="Mes anterior">
          <ChevronLeft size={18} />
        </button>
        <div className="flex items-center gap-3">
          <span className={`font-bold text-brand-dark capitalize ${size === 'large' ? 'text-lg' : ''}`}>{format(month, 'MMMM yyyy', { locale: es })}</span>
          <button type="button" onClick={goToToday} className="text-xs font-bold text-brand-teal hover:underline">Hoy</button>
          {headerExtra}
        </div>
        <button type="button" onClick={() => onMonthChange(addMonths(month, 1))} className="p-1.5 rounded hover:bg-brand-light/40 text-brand-dark" aria-label="Mes siguiente">
          <ChevronRight size={18} />
        </button>
      </div>

      <div className="grid grid-cols-7 text-center text-[11px] font-bold uppercase text-brand-grey mb-1">
        {WEEKDAYS.map(d => <div key={d} className="py-1">{d}</div>)}
      </div>

      <div className="grid grid-cols-7 gap-px bg-brand-light/60 border border-brand-light/60 rounded overflow-hidden">
        {days.map(day => {
          const key = toDateKey(day);
          const dayItems = itemsByDay.get(key) ?? [];
          const inMonth = isSameMonth(day, month);
          const selected = key === selectedKey;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectDay(key)}
              aria-label={`${format(day, "d 'de' MMMM", { locale: es })}: ${dayItems.length} actividades`}
              aria-pressed={selected}
              className={`${size === 'large' ? 'min-h-[104px]' : 'min-h-[72px]'} p-1 text-left flex flex-col gap-0.5 transition ${inMonth ? 'bg-white' : 'bg-gray-50'} ${selected ? 'ring-2 ring-inset ring-brand-teal' : 'hover:bg-brand-light/20'}`}
            >
              <span className={`text-xs font-bold self-end w-5 h-5 flex items-center justify-center rounded-full ${key === todayKey ? 'bg-brand-teal text-white' : inMonth ? 'text-brand-dark' : 'text-gray-400'}`}>
                {format(day, 'd')}
              </span>
              {dayItems.slice(0, maxChips).map(item => (
                <span
                  key={`${item.kind}-${item.id}`}
                  title={item.title}
                  className={`block truncate rounded px-1 font-bold leading-4 ${size === 'large' ? 'text-[11px]' : 'text-[10px]'} ${item.colorClass} ${item.done ? 'line-through opacity-60' : ''}`}
                >
                  {item.timeLabel ? `${item.timeLabel} ` : ''}{item.title}
                </span>
              ))}
              {dayItems.length > maxChips && (
                <span className="text-[10px] font-bold text-brand-grey">+{dayItems.length - maxChips} más</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
