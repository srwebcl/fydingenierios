/**
 * Tipos y estilos de la agenda, compartidos entre servidor y cliente
 * (sin dependencias de Prisma para poder usarse en componentes cliente).
 */

/** 'yyyy-MM-dd' de hoy en hora de Chile */
export function todayKeyInChile(now: Date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export const AGENDA_CATEGORIES = ['REUNION', 'VISITA_TERRENO', 'SERVICIO', 'TRAMITE', 'RECORDATORIO', 'OTRO'] as const;
export type AgendaCategoryKey = (typeof AGENDA_CATEGORIES)[number];

export const AGENDA_CATEGORY_LABELS: Record<AgendaCategoryKey, string> = {
  REUNION: 'Reunión',
  VISITA_TERRENO: 'Visita a terreno',
  SERVICIO: 'Servicio',
  TRAMITE: 'Trámite',
  RECORDATORIO: 'Recordatorio',
  OTRO: 'Otro',
};

/** Clases para etiquetas en el calendario, por categoría */
export const AGENDA_CATEGORY_STYLES: Record<AgendaCategoryKey, string> = {
  REUNION: 'bg-blue-100 text-blue-800',
  VISITA_TERRENO: 'bg-orange-100 text-orange-800',
  SERVICIO: 'bg-teal-100 text-teal-800',
  TRAMITE: 'bg-purple-100 text-purple-800',
  RECORDATORIO: 'bg-pink-100 text-pink-800',
  OTRO: 'bg-gray-200 text-gray-800',
};

/** Estilos de las sesiones de cursos (mismos colores de estado del resto del admin) */
export const SESSION_STATUS_STYLES: Record<string, string> = {
  ABIERTA: 'bg-brand-lime text-brand-dark',
  CUPOS_LIMITADOS: 'bg-yellow-400 text-yellow-900',
  CERRADA: 'bg-brand-grey text-white',
  FINALIZADA: 'bg-brand-dark text-brand-teal',
};

/** Ítem genérico del calendario: una sesión de curso o una actividad de agenda */
export interface CalendarItem {
  id: string;
  kind: 'session' | 'event';
  title: string;
  /** Fecha-calendario 'yyyy-MM-dd' (sin zona horaria) */
  startKey: string;
  endKey: string | null;
  /** Clases de color de la etiqueta */
  colorClass: string;
  /** Texto corto opcional antes del título, ej. "09:30" */
  timeLabel?: string | null;
  done?: boolean;
}

/** Actividad de agenda serializada para el cliente */
export interface AgendaEventDTO {
  id: string;
  title: string;
  category: AgendaCategoryKey;
  dateKey: string;
  endDateKey: string | null;
  startTime: string | null;
  endTime: string | null;
  location: string | null;
  notes: string | null;
  done: boolean;
}

/** Sesión de curso serializada para el cliente */
export interface SessionDTO {
  id: string;
  courseTitle: string;
  startKey: string;
  endKey: string | null;
  status: string;
  seatsTaken: number;
  seatsTotal: number;
  modality: string;
  location: string | null;
}

export function sessionToCalendarItem(s: SessionDTO): CalendarItem {
  return {
    id: s.id,
    kind: 'session',
    title: s.courseTitle,
    startKey: s.startKey,
    endKey: s.endKey,
    colorClass: SESSION_STATUS_STYLES[s.status] ?? 'bg-gray-200 text-gray-800',
  };
}

export function eventToCalendarItem(e: AgendaEventDTO): CalendarItem {
  return {
    id: e.id,
    kind: 'event',
    title: e.title,
    startKey: e.dateKey,
    endKey: e.endDateKey,
    colorClass: AGENDA_CATEGORY_STYLES[e.category],
    timeLabel: e.startTime,
    done: e.done,
  };
}
