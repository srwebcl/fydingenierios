'use server'

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { EnrollmentPaymentStatus } from '@prisma/client';
import { prisma as db } from '@/lib/db';
import { createEnrollmentCheckout, isMercadoPagoEnabled } from '@/lib/mercadopago';

/** Inicia el pago de una inscripción y redirige al checkout de Mercado Pago. */
export async function startEnrollmentCheckout(enrollmentId: string) {
  if (!isMercadoPagoEnabled()) {
    redirect(`/capacitaciones/pago/${enrollmentId}?error=no_disponible`);
  }

  let checkoutUrl: string;
  try {
    checkoutUrl = await createEnrollmentCheckout(enrollmentId);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const code = message === 'ALREADY_PAID' ? 'ya_pagado'
      : message === 'NO_PRICE' ? 'sin_precio'
      : message === 'NOT_PAYABLE' ? 'no_pagable'
      : 'error';
    if (code === 'error') console.error('Error creando preferencia de Mercado Pago:', error);
    redirect(`/capacitaciones/pago/${enrollmentId}?error=${code}`);
  }

  redirect(checkoutUrl);
}

/** Cambio manual del estado de pago desde el admin (ej. transferencia u orden de compra). */
export async function updateEnrollmentPaymentStatus(id: string, paymentStatus: EnrollmentPaymentStatus) {
  try {
    const current = await db.enrollment.findUnique({ where: { id } });
    if (!current) return { success: false, error: 'Inscripción no encontrada' };

    const enrollment = await db.enrollment.update({
      where: { id },
      data: {
        paymentStatus,
        paidAt: paymentStatus === 'PAGADO' ? (current.paidAt ?? new Date()) : null,
      },
    });
    revalidatePath(`/admin-panel/capacitaciones/sesiones/${enrollment.courseSessionId}/inscritos`);
    return { success: true, enrollment };
  } catch (error) {
    console.error('Error updating payment status:', error);
    return { success: false, error: 'Error al actualizar el estado de pago' };
  }
}
