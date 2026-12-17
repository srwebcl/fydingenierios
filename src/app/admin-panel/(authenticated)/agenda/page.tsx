import React from 'react';
import type { Metadata } from 'next';
import { AgendaManager } from '@/components/admin/AgendaManager';
import { getAgendaEvents, getCalendarSessions } from '@/lib/agenda-data';
import { todayKeyInChile } from '@/lib/agenda';

export const metadata: Metadata = {
  title: 'Agenda | F&D Admin',
};

export const dynamic = 'force-dynamic';

export default async function AgendaPage() {
  const [sessions, events] = await Promise.all([getCalendarSessions(), getAgendaEvents()]);

  return (
    <div className="w-full">
      <div className="mb-6">
        <h1 className="text-2xl font-heading font-bold text-brand-dark">Agenda</h1>
        <p className="text-sm text-brand-grey mt-1">Sesiones de cursos y actividades del equipo: reuniones, visitas a terreno, trámites y recordatorios.</p>
      </div>
      <AgendaManager sessions={sessions} events={events} todayKey={todayKeyInChile()} />
    </div>
  );
}
