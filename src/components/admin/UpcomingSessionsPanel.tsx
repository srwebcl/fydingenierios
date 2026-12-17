'use client';

import React, { useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { format, parseISO, startOfMonth } from 'date-fns';
import { es } from 'date-fns/locale';
import { CalendarDays, List } from 'lucide-react';
import { MonthCalendar } from '@/components/admin/MonthCalendar';
import {
  AGENDA_CATEGORY_LABELS, AGENDA_CATEGORY_STYLES, SESSION_STATUS_STYLES,
  eventToCalendarItem, sessionToCalendarItem,
  type AgendaEventDTO, type SessionDTO,
} from '@/lib/agenda';

const VIEW_STORAGE_KEY = 'admin-dashboard-sessions-view';

type View = 'list' | 'calendar';

// Preferencia de vista recordada en este navegador (localStorage)
const viewListeners = new Set<() => void>();
const viewStore = {
  subscribe(listener: () => void) {
    viewListeners.add(listener);
    return () => { viewListeners.delete(listener); };
  },
  get(): View {
    return window.localStorage.getItem(VIEW_STORAGE_KEY) === 'calendar' ? 'calendar' : 'list';
  },
  set(view: View) {
    window.localStorage.setItem(VIEW_STORAGE_KEY, view);
    viewListeners.forEach(l => l());
  },
};

const inRange = (key: string, start: string, end: string | null) => key >= start && key <= (end ?? start);

export function UpcomingSessionsPanel({
  upcoming,
  calendarSessions,
  events,
  todayKey,
}: {
  upcoming: SessionDTO[];
  calendarSessions: SessionDTO[];
  events: AgendaEventDTO[];
  todayKey: string;
}) {
  const view = useSyncExternalStore(viewStore.subscribe, viewStore.get, () => 'list' as View);
  const [month, setMonth] = useState(() => startOfMonth(parseISO(todayKey)));
  const [selectedKey, setSelectedKey] = useState(todayKey);

  const items = useMemo(
    () => [...calendarSessions.map(sessionToCalendarItem), ...events.map(eventToCalendarItem)],
    [calendarSessions, events],
  );

  const daySessions = calendarSessions.filter(s => inRange(selectedKey, s.startKey, s.endKey));
  const dayEvents = events
    .filter(e => inRange(selectedKey, e.dateKey, e.endDateKey))
    .sort((a, b) => (a.startTime ?? '99:99').localeCompare(b.startTime ?? '99:99'));

  const viewButton = (value: View, icon: React.ReactNode, label: string) => (
    <button
      type="button"
      onClick={() => viewStore.set(value)}
      aria-pressed={view === value}
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold transition ${view === value ? 'bg-brand-teal text-white' : 'text-brand-grey hover:text-brand-dark'}`}
    >
      {icon} {label}
    </button>
  );

  return (
    <div className="bg-white rounded-lg shadow border border-brand-light overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-brand-light">
        <h3 className="font-bold text-brand-dark">Próximas Sesiones</h3>
        <div className="flex items-center gap-3">
          <div className="inline-flex rounded-md border border-brand-light p-0.5" role="group" aria-label="Vista de sesiones">
            {viewButton('list', <List size={14} />, 'Lista')}
            {viewButton('calendar', <CalendarDays size={14} />, 'Calendario')}
          </div>
          {view === 'calendar'
            ? <Link href="/admin-panel/agenda" className="text-xs font-bold text-brand-teal hover:underline">Abrir agenda</Link>
            : <Link href="/admin-panel/capacitaciones" className="text-xs font-bold text-brand-teal hover:underline">Gestionar</Link>}
        </div>
      </div>

      {view === 'list' ? (
        upcoming.length === 0 ? (
          <p className="px-6 py-8 text-center text-brand-grey text-sm">No hay sesiones programadas.</p>
        ) : (
          <table className="min-w-full text-sm text-left">
            <tbody className="divide-y divide-gray-200">
              {upcoming.map(session => (
                <tr key={session.id} className="hover:bg-brand-light/10 transition">
                  <td className="px-6 py-3">
                    <div className="font-bold text-brand-dark">{session.courseTitle}</div>
                    <div className="text-xs text-brand-grey">{format(parseISO(session.startKey), 'dd MMM yyyy', { locale: es })}</div>
                  </td>
                  <td className="px-6 py-3 whitespace-nowrap text-brand-grey text-xs">
                    {session.seatsTaken} / {session.seatsTotal} cupos
                  </td>
                  <td className="px-6 py-3 text-right">
                    <Link href={`/admin-panel/capacitaciones/sesiones/${session.id}/inscritos`} className={`px-2 py-1 rounded text-xs font-bold ${SESSION_STATUS_STYLES[session.status]}`}>
                      {session.status.replace('_', ' ')}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )
      ) : (
        <div className="p-4">
          <MonthCalendar
            items={items}
            month={month}
            onMonthChange={setMonth}
            selectedKey={selectedKey}
            onSelectDay={setSelectedKey}
            todayKey={todayKey}
          />

          <div className="mt-4">
            <h4 className="text-xs font-bold uppercase text-brand-grey mb-2">
              {format(parseISO(selectedKey), "EEEE d 'de' MMMM", { locale: es })}
            </h4>
            {daySessions.length === 0 && dayEvents.length === 0 ? (
              <p className="text-sm text-brand-grey">
                Sin actividades este día. <Link href="/admin-panel/agenda" className="font-bold text-brand-teal hover:underline">Agregar en la agenda</Link>
              </p>
            ) : (
              <ul className="divide-y divide-gray-200 border border-brand-light rounded">
                {dayEvents.map(e => (
                  <li key={e.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                    <div className="min-w-0">
                      <div className={`font-bold text-brand-dark truncate ${e.done ? 'line-through opacity-60' : ''}`}>{e.title}</div>
                      <div className="text-xs text-brand-grey">
                        {e.startTime ? `${e.startTime}${e.endTime ? `–${e.endTime}` : ''}` : 'Todo el día'}
                        {e.location ? ` · ${e.location}` : ''}
                      </div>
                    </div>
                    <span className={`shrink-0 px-2 py-1 rounded text-xs font-bold ${AGENDA_CATEGORY_STYLES[e.category]}`}>{AGENDA_CATEGORY_LABELS[e.category]}</span>
                  </li>
                ))}
                {daySessions.map(s => (
                  <li key={s.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                    <div className="min-w-0">
                      <div className="font-bold text-brand-dark truncate">{s.courseTitle}</div>
                      <div className="text-xs text-brand-grey">
                        {format(parseISO(s.startKey), 'dd MMM', { locale: es })}
                        {s.endKey && s.endKey !== s.startKey ? ` – ${format(parseISO(s.endKey), 'dd MMM', { locale: es })}` : ''}
                        {' · '}{s.modality.replace('_', ' ').toLowerCase()}
                        {s.location ? ` · ${s.location}` : ''}
                        {' · '}{s.seatsTaken}/{s.seatsTotal} cupos
                      </div>
                    </div>
                    <Link href={`/admin-panel/capacitaciones/sesiones/${s.id}/inscritos`} className={`shrink-0 px-2 py-1 rounded text-xs font-bold ${SESSION_STATUS_STYLES[s.status]}`}>
                      {s.status.replace('_', ' ')}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
