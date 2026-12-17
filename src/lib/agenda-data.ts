import { format } from 'date-fns';
import { prisma as db } from '@/lib/db';
import { toDateOnly } from '@/lib/date';
import type { AgendaEventDTO, SessionDTO } from '@/lib/agenda';

const dateKey = (date: Date) => format(toDateOnly(date), 'yyyy-MM-dd');

/** Todas las sesiones de cursos, serializadas para el calendario */
export async function getCalendarSessions(): Promise<SessionDTO[]> {
  const [sessions, courses] = await Promise.all([
    db.courseSession.findMany({ orderBy: { startDate: 'asc' } }),
    db.course.findMany({ select: { slug: true, title: true } }),
  ]);
  const titles = new Map(courses.map(c => [c.slug, c.title]));
  return sessions.map(s => ({
    id: s.id,
    courseTitle: titles.get(s.courseSlug) ?? s.courseSlug,
    startKey: dateKey(s.startDate),
    endKey: s.endDate ? dateKey(s.endDate) : null,
    status: s.status,
    seatsTaken: s.seatsTaken,
    seatsTotal: s.seatsTotal,
    modality: s.modality,
    location: s.location,
  }));
}

/** Todas las actividades de la agenda, serializadas para el calendario */
export async function getAgendaEvents(): Promise<AgendaEventDTO[]> {
  const events = await db.agendaEvent.findMany({ orderBy: [{ date: 'asc' }, { startTime: 'asc' }] });
  return events.map(e => ({
    id: e.id,
    title: e.title,
    category: e.category,
    dateKey: dateKey(e.date),
    endDateKey: e.endDate ? dateKey(e.endDate) : null,
    startTime: e.startTime,
    endTime: e.endTime,
    location: e.location,
    notes: e.notes,
    done: e.done,
  }));
}
