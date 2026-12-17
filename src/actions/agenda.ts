'use server'

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma as db } from '@/lib/db';
import { AGENDA_CATEGORIES } from '@/lib/agenda';

const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida');
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora inválida');
const optionalText = (max: number) =>
  z.string().trim().max(max).optional().transform(v => (v ? v : null));

const eventSchema = z
  .object({
    title: z.string().trim().min(1, 'El título es obligatorio').max(200),
    category: z.enum(AGENDA_CATEGORIES),
    date: dateKey,
    endDate: dateKey.optional().or(z.literal('')).transform(v => v || null),
    startTime: time.optional().or(z.literal('')).transform(v => v || null),
    endTime: time.optional().or(z.literal('')).transform(v => v || null),
    location: optionalText(200),
    notes: optionalText(2000),
  })
  .refine(d => !d.endDate || d.endDate >= d.date, { message: 'La fecha de término no puede ser anterior al inicio', path: ['endDate'] })
  .refine(d => !d.endTime || !d.startTime || d.endDate || d.endTime >= d.startTime, { message: 'La hora de término no puede ser anterior al inicio', path: ['endTime'] });

export type AgendaEventInput = z.input<typeof eventSchema>;

/** 'yyyy-MM-dd' -> medianoche UTC (mismo criterio que las fechas de sesión) */
const toUtcDate = (key: string) => new Date(`${key}T00:00:00.000Z`);

function revalidateAgenda() {
  revalidatePath('/admin-panel/agenda');
  revalidatePath('/admin-panel');
}

function toData(input: z.output<typeof eventSchema>) {
  return {
    title: input.title,
    category: input.category,
    date: toUtcDate(input.date),
    endDate: input.endDate && input.endDate !== input.date ? toUtcDate(input.endDate) : null,
    startTime: input.startTime,
    endTime: input.endTime,
    location: input.location,
    notes: input.notes,
  };
}

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof z.ZodError) return error.issues[0]?.message ?? fallback;
  return fallback;
}

export async function createAgendaEvent(input: AgendaEventInput) {
  try {
    const data = toData(eventSchema.parse(input));
    const event = await db.agendaEvent.create({ data });
    revalidateAgenda();
    return { success: true as const, id: event.id };
  } catch (error) {
    if (!(error instanceof z.ZodError)) console.error('Error creando actividad de agenda:', error);
    return { success: false as const, error: errorMessage(error, 'No se pudo guardar la actividad') };
  }
}

export async function updateAgendaEvent(id: string, input: AgendaEventInput) {
  try {
    const data = toData(eventSchema.parse(input));
    await db.agendaEvent.update({ where: { id }, data });
    revalidateAgenda();
    return { success: true as const, id };
  } catch (error) {
    if (!(error instanceof z.ZodError)) console.error('Error actualizando actividad de agenda:', error);
    return { success: false as const, error: errorMessage(error, 'No se pudo actualizar la actividad') };
  }
}

export async function setAgendaEventDone(id: string, done: boolean) {
  try {
    await db.agendaEvent.update({ where: { id }, data: { done } });
    revalidateAgenda();
    return { success: true as const };
  } catch (error) {
    console.error('Error actualizando estado de actividad:', error);
    return { success: false as const, error: 'No se pudo actualizar la actividad' };
  }
}

export async function deleteAgendaEvent(id: string) {
  try {
    await db.agendaEvent.delete({ where: { id } });
    revalidateAgenda();
    return { success: true as const };
  } catch (error) {
    console.error('Error eliminando actividad de agenda:', error);
    return { success: false as const, error: 'No se pudo eliminar la actividad' };
  }
}
