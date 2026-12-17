'use client';

import React, { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { format, parseISO, startOfMonth } from 'date-fns';
import { es } from 'date-fns/locale';
import { Plus, Pencil, Trash2, MapPin, Clock, GraduationCap, X, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import { MonthCalendar } from '@/components/admin/MonthCalendar';
import { createAgendaEvent, deleteAgendaEvent, setAgendaEventDone, updateAgendaEvent } from '@/actions/agenda';
import {
  AGENDA_CATEGORIES, AGENDA_CATEGORY_LABELS, AGENDA_CATEGORY_STYLES, SESSION_STATUS_STYLES,
  eventToCalendarItem, sessionToCalendarItem,
  type AgendaCategoryKey, type AgendaEventDTO, type SessionDTO,
} from '@/lib/agenda';

type FormState = {
  title: string;
  category: AgendaCategoryKey;
  date: string;
  endDate: string;
  startTime: string;
  endTime: string;
  location: string;
  notes: string;
};

const emptyForm = (date: string): FormState => ({
  title: '', category: 'REUNION', date, endDate: '', startTime: '', endTime: '', location: '', notes: '',
});

const fromEvent = (e: AgendaEventDTO): FormState => ({
  title: e.title,
  category: e.category,
  date: e.dateKey,
  endDate: e.endDateKey ?? '',
  startTime: e.startTime ?? '',
  endTime: e.endTime ?? '',
  location: e.location ?? '',
  notes: e.notes ?? '',
});

const inRange = (key: string, start: string, end: string | null) => key >= start && key <= (end ?? start);
const fmtDay = (key: string, pattern = "d 'de' MMM") => format(parseISO(key), pattern, { locale: es });

const inputClass = 'w-full border border-brand-light rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/20';
const labelClass = 'block text-xs font-bold text-brand-dark mb-1';

export function AgendaManager({
  sessions,
  events,
  todayKey,
}: {
  sessions: SessionDTO[];
  events: AgendaEventDTO[];
  todayKey: string;
}) {
  const [month, setMonth] = useState(() => startOfMonth(parseISO(todayKey)));
  const [selectedKey, setSelectedKey] = useState(todayKey);
  const [showSessions, setShowSessions] = useState(true);
  const [showEvents, setShowEvents] = useState(true);
  // null = sin formulario; 'new' = creando; id = editando
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(() => emptyForm(todayKey));
  const [isPending, startTransition] = useTransition();

  const calendarItems = useMemo(() => [
    ...(showSessions ? sessions.map(sessionToCalendarItem) : []),
    ...(showEvents ? events.map(eventToCalendarItem) : []),
  ], [sessions, events, showSessions, showEvents]);

  const daySessions = sessions.filter(s => inRange(selectedKey, s.startKey, s.endKey));
  const dayEvents = events
    .filter(e => inRange(selectedKey, e.dateKey, e.endDateKey))
    .sort((a, b) => (a.startTime ?? '99:99').localeCompare(b.startTime ?? '99:99'));

  const upcoming = events
    .filter(e => !e.done && (e.endDateKey ?? e.dateKey) >= todayKey)
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey) || (a.startTime ?? '99:99').localeCompare(b.startTime ?? '99:99'))
    .slice(0, 8);

  const selectDay = (key: string) => {
    setSelectedKey(key);
    if (editing === 'new') setForm(f => ({ ...f, date: key }));
  };

  const openNew = () => {
    setForm(emptyForm(selectedKey));
    setEditing('new');
  };

  const openEdit = (e: AgendaEventDTO) => {
    setForm(fromEvent(e));
    setEditing(e.id);
    setSelectedKey(e.dateKey);
    setMonth(startOfMonth(parseISO(e.dateKey)));
  };

  const set = <K extends keyof FormState>(field: K, value: FormState[K]) => setForm(f => ({ ...f, [field]: value }));

  const handleSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    startTransition(async () => {
      const res = editing && editing !== 'new'
        ? await updateAgendaEvent(editing, form)
        : await createAgendaEvent(form);
      if (res.success) {
        toast.success(editing === 'new' ? 'Actividad agregada' : 'Actividad actualizada');
        setSelectedKey(form.date);
        setEditing(null);
      } else {
        toast.error(res.error);
      }
    });
  };

  const handleDelete = (e: AgendaEventDTO) => {
    if (!confirm(`¿Eliminar "${e.title}"? Esta acción no se puede deshacer.`)) return;
    startTransition(async () => {
      const res = await deleteAgendaEvent(e.id);
      if (res.success) {
        toast.success('Actividad eliminada');
        if (editing === e.id) setEditing(null);
      } else {
        toast.error(res.error);
      }
    });
  };

  const handleToggleDone = (e: AgendaEventDTO) => {
    startTransition(async () => {
      const res = await setAgendaEventDone(e.id, !e.done);
      if (!res.success) toast.error(res.error);
    });
  };

  const legend = (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-4 text-xs">
      <label className="inline-flex items-center gap-1.5 font-bold text-brand-dark cursor-pointer">
        <input type="checkbox" checked={showSessions} onChange={e => setShowSessions(e.target.checked)} className="accent-brand-teal" />
        Sesiones de cursos
      </label>
      <label className="inline-flex items-center gap-1.5 font-bold text-brand-dark cursor-pointer">
        <input type="checkbox" checked={showEvents} onChange={e => setShowEvents(e.target.checked)} className="accent-brand-teal" />
        Actividades
      </label>
      <span className="hidden sm:inline text-brand-light">|</span>
      {AGENDA_CATEGORIES.map(c => (
        <span key={c} className={`px-1.5 py-0.5 rounded font-bold ${AGENDA_CATEGORY_STYLES[c]}`}>{AGENDA_CATEGORY_LABELS[c]}</span>
      ))}
    </div>
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-6 items-start">
      {/* Calendario */}
      <section className="bg-white rounded-xl shadow-sm border border-brand-light p-4 md:p-6">
        <MonthCalendar
          items={calendarItems}
          month={month}
          onMonthChange={setMonth}
          selectedKey={selectedKey}
          onSelectDay={selectDay}
          todayKey={todayKey}
          size="large"
        />
        {legend}
      </section>

      {/* Panel lateral */}
      <aside className="space-y-6">
        <section className="bg-white rounded-xl shadow-sm border border-brand-light">
          <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-brand-light">
            <h2 className="font-bold text-brand-dark capitalize">{fmtDay(selectedKey, "EEEE d 'de' MMMM")}</h2>
            {editing === null && (
              <button type="button" onClick={openNew} className="inline-flex items-center gap-1.5 bg-brand-teal text-white text-sm font-bold px-3 py-1.5 rounded-lg hover:bg-brand-dark transition-colors">
                <Plus size={16} /> Nueva
              </button>
            )}
          </div>

          {editing !== null ? (
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-brand-teal">{editing === 'new' ? 'Nueva actividad' : 'Editar actividad'}</h3>
                <button type="button" onClick={() => setEditing(null)} className="p-1 text-brand-grey hover:text-brand-dark" aria-label="Cerrar formulario">
                  <X size={18} />
                </button>
              </div>
              <div>
                <label className={labelClass} htmlFor="ag-title">Asunto</label>
                <input id="ag-title" className={inputClass} value={form.title} onChange={e => set('title', e.target.value)} placeholder="Ej. Reunión con cliente Codelco" required maxLength={200} autoFocus />
              </div>
              <div>
                <label className={labelClass} htmlFor="ag-cat">Tipo</label>
                <select id="ag-cat" className={`${inputClass} bg-white`} value={form.category} onChange={e => set('category', e.target.value as AgendaCategoryKey)}>
                  {AGENDA_CATEGORIES.map(c => <option key={c} value={c}>{AGENDA_CATEGORY_LABELS[c]}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass} htmlFor="ag-date">Fecha</label>
                  <input id="ag-date" type="date" className={inputClass} value={form.date} onChange={e => set('date', e.target.value)} required />
                </div>
                <div>
                  <label className={labelClass} htmlFor="ag-end">Hasta (opcional)</label>
                  <input id="ag-end" type="date" className={inputClass} value={form.endDate} min={form.date} onChange={e => set('endDate', e.target.value)} />
                </div>
                <div>
                  <label className={labelClass} htmlFor="ag-st">Hora inicio</label>
                  <input id="ag-st" type="time" className={inputClass} value={form.startTime} onChange={e => set('startTime', e.target.value)} />
                </div>
                <div>
                  <label className={labelClass} htmlFor="ag-et">Hora término</label>
                  <input id="ag-et" type="time" className={inputClass} value={form.endTime} onChange={e => set('endTime', e.target.value)} />
                </div>
              </div>
              <p className="text-[11px] text-brand-grey -mt-2">Sin hora, la actividad queda como &quot;todo el día&quot;.</p>
              <div>
                <label className={labelClass} htmlFor="ag-loc">Lugar</label>
                <input id="ag-loc" className={inputClass} value={form.location} onChange={e => set('location', e.target.value)} placeholder="Ej. Planta Rancagua / Google Meet" maxLength={200} />
              </div>
              <div>
                <label className={labelClass} htmlFor="ag-notes">Notas</label>
                <textarea id="ag-notes" rows={4} className={`${inputClass} resize-y`} value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Detalles, contactos, pendientes…" maxLength={2000} />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 text-sm font-bold text-brand-grey hover:text-brand-dark">Cancelar</button>
                <button type="submit" disabled={isPending} className="px-4 py-2 text-sm font-bold bg-brand-teal text-white rounded-lg hover:bg-brand-dark transition-colors disabled:opacity-50">
                  {isPending ? 'Guardando…' : 'Guardar'}
                </button>
              </div>
            </form>
          ) : daySessions.length === 0 && dayEvents.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-brand-grey">Sin actividades este día.</p>
          ) : (
            <ul className="divide-y divide-brand-light">
              {dayEvents.map(e => (
                <li key={e.id} className="px-5 py-3 flex gap-3">
                  <button
                    type="button"
                    onClick={() => handleToggleDone(e)}
                    disabled={isPending}
                    aria-label={e.done ? 'Marcar como pendiente' : 'Marcar como hecha'}
                    title={e.done ? 'Marcar como pendiente' : 'Marcar como hecha'}
                    className={`mt-0.5 shrink-0 w-5 h-5 rounded border flex items-center justify-center transition-colors ${e.done ? 'bg-brand-teal border-brand-teal text-white' : 'border-brand-grey/50 hover:border-brand-teal'}`}
                  >
                    {e.done && <Check size={14} />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className={`font-bold text-sm text-brand-dark ${e.done ? 'line-through opacity-60' : ''}`}>{e.title}</div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-brand-grey">
                      <span className={`px-1.5 py-0.5 rounded font-bold ${AGENDA_CATEGORY_STYLES[e.category]}`}>{AGENDA_CATEGORY_LABELS[e.category]}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} />
                        {e.startTime ? `${e.startTime}${e.endTime ? `–${e.endTime}` : ''}` : 'Todo el día'}
                        {e.endDateKey ? ` · hasta ${fmtDay(e.endDateKey)}` : ''}
                      </span>
                      {e.location && <span className="inline-flex items-center gap-1"><MapPin size={12} />{e.location}</span>}
                    </div>
                    {e.notes && <p className="mt-1.5 text-xs text-brand-dark/80 whitespace-pre-line">{e.notes}</p>}
                  </div>
                  <div className="flex items-start gap-1 shrink-0">
                    <button type="button" onClick={() => openEdit(e)} className="p-1.5 rounded text-brand-grey hover:text-brand-teal hover:bg-brand-light/40" aria-label="Editar actividad" title="Editar">
                      <Pencil size={15} />
                    </button>
                    <button type="button" onClick={() => handleDelete(e)} disabled={isPending} className="p-1.5 rounded text-brand-grey hover:text-red-600 hover:bg-red-50" aria-label="Eliminar actividad" title="Eliminar">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </li>
              ))}
              {daySessions.map(s => (
                <li key={s.id} className="px-5 py-3 flex gap-3">
                  <GraduationCap size={18} className="mt-0.5 shrink-0 text-brand-teal" />
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-sm text-brand-dark">{s.courseTitle}</div>
                    <div className="text-xs text-brand-grey mt-0.5">
                      Sesión de curso · {fmtDay(s.startKey)}{s.endKey && s.endKey !== s.startKey ? ` – ${fmtDay(s.endKey)}` : ''}
                      {' · '}{s.modality.replace('_', ' ').toLowerCase()}
                      {s.location ? ` · ${s.location}` : ''}
                      {' · '}{s.seatsTaken}/{s.seatsTotal} cupos
                    </div>
                  </div>
                  <Link href={`/admin-panel/capacitaciones/sesiones/${s.id}/inscritos`} className={`self-start shrink-0 px-2 py-1 rounded text-xs font-bold ${SESSION_STATUS_STYLES[s.status]}`}>
                    {s.status.replace('_', ' ')}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Próximas actividades */}
        <section className="bg-white rounded-xl shadow-sm border border-brand-light">
          <h2 className="px-5 py-4 border-b border-brand-light font-bold text-brand-dark">Próximas actividades</h2>
          {upcoming.length === 0 ? (
            <p className="px-5 py-6 text-center text-sm text-brand-grey">No hay actividades pendientes.</p>
          ) : (
            <ul className="divide-y divide-brand-light">
              {upcoming.map(e => (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => { setSelectedKey(e.dateKey); setMonth(startOfMonth(parseISO(e.dateKey))); setEditing(null); }}
                    className="w-full text-left px-5 py-2.5 flex items-center gap-3 hover:bg-brand-light/20"
                  >
                    <span className="w-14 shrink-0 text-xs font-bold text-brand-teal capitalize">{fmtDay(e.dateKey, 'd MMM')}</span>
                    <span className="min-w-0 flex-1 truncate text-sm text-brand-dark">{e.title}</span>
                    <span className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold ${AGENDA_CATEGORY_STYLES[e.category]}`}>{AGENDA_CATEGORY_LABELS[e.category]}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>
    </div>
  );
}
