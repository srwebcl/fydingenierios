import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { CheckCircle2, Clock, XCircle, CreditCard, Building2 } from 'lucide-react';
import { prisma } from '@/lib/db';
import { toDateOnly } from '@/lib/date';
import { formatCLP } from '@/lib/format';
import { getEffectivePrice, isMercadoPagoEnabled, syncEnrollmentOrder, type MpOrderStatus } from '@/lib/mercadopago';
import { startEnrollmentCheckout } from '@/actions/payments';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Pago de inscripción | F&D Ingeniería',
  robots: { index: false, follow: false },
};

const ERROR_MESSAGES: Record<string, string> = {
  no_disponible: 'El pago online no está disponible en este momento. Contáctanos para coordinar el pago.',
  sin_precio: 'Esta sesión aún no tiene un valor publicado. Nuestro equipo te contactará para coordinar el pago.',
  no_pagable: 'Esta inscripción no está habilitada para pago online.',
  ya_pagado: 'Esta inscripción ya se encuentra pagada.',
  error: 'No pudimos conectar con Mercado Pago. Inténtalo nuevamente en unos minutos.',
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function PagoInscripcionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { id } = await params;
  const query = await searchParams;

  let enrollment = await prisma.enrollment.findUnique({
    where: { id },
    include: { courseSession: true },
  });

  // Al volver desde Mercado Pago (?r=ok|pending|fail) se sincroniza la última
  // orden de inmediato, porque el webhook puede tardar. El estado se consulta
  // a la API; el parámetro r solo indica que el alumno viene de vuelta.
  const returned = first(query.r);
  let orderStatus: MpOrderStatus = null;
  if (returned && enrollment?.mpOrderId && enrollment.paymentStatus !== 'PAGADO' && isMercadoPagoEnabled()) {
    try {
      const result = await syncEnrollmentOrder(enrollment.mpOrderId);
      orderStatus = result.orderStatus;
      if (result.enrollment) enrollment = { ...enrollment, ...result.enrollment };
    } catch (error) {
      console.error('No se pudo sincronizar la orden al retornar:', error);
    }
  }

  if (!enrollment) {
    return (
      <main className="container mx-auto px-4 py-24 max-w-2xl text-center">
        <h1 className="font-heading text-3xl font-bold text-brand-dark mb-4">Inscripción no encontrada</h1>
        <p className="text-brand-grey mb-8">El link de pago no es válido. Si crees que es un error, contáctanos.</p>
        <Link href="/contacto" className="inline-block bg-brand-teal text-white font-bold px-6 py-3 rounded hover:bg-brand-dark transition">
          Contactar a F&D
        </Link>
      </main>
    );
  }

  const session = enrollment.courseSession;
  const course = await prisma.course.findUnique({ where: { slug: session.courseSlug } });
  const amount = enrollment.paymentAmount ?? getEffectivePrice(session, course);
  const errorCode = first(query.error);

  const isPaid = enrollment.paymentStatus === 'PAGADO';
  const isPendingAtMp = !isPaid && (
    orderStatus === 'processing' || orderStatus === 'action_required'
    || (orderStatus === null && returned === 'pending')
  );
  const lastAttemptFailed = !isPaid && !isPendingAtMp && (
    orderStatus === 'failed' || returned === 'fail' || enrollment.paymentStatus === 'RECHAZADO'
  );
  const canPay = !isPaid
    && isMercadoPagoEnabled()
    && amount != null
    && enrollment.status !== 'RECHAZADO'
    && enrollment.status !== 'LISTA_ESPERA'
    && enrollment.paymentStatus !== 'REEMBOLSADO';

  const payAction = startEnrollmentCheckout.bind(null, enrollment.id);

  return (
    <main className="container mx-auto px-4 py-12 md:py-16 max-w-xl">
      <div className="text-center mb-8">
        <h1 className="font-heading text-3xl md:text-4xl font-bold text-brand-dark mb-2">Pago de inscripción</h1>
        <p className="text-brand-grey">{course?.title ?? session.courseSlug}</p>
      </div>

      <div className="bg-white border border-brand-grey/20 shadow-xl rounded-xl overflow-hidden">
        <dl className="divide-y divide-brand-light text-sm">
          <div className="flex justify-between gap-4 px-6 py-3">
            <dt className="text-brand-grey">Participante</dt>
            <dd className="font-bold text-brand-dark text-right">{enrollment.fullName}</dd>
          </div>
          <div className="flex justify-between gap-4 px-6 py-3">
            <dt className="text-brand-grey">Fecha</dt>
            <dd className="font-bold text-brand-dark text-right">
              {format(toDateOnly(session.startDate), "dd 'de' MMMM yyyy", { locale: es })}
            </dd>
          </div>
          <div className="flex justify-between gap-4 px-6 py-3">
            <dt className="text-brand-grey">Modalidad</dt>
            <dd className="font-bold text-brand-dark text-right">{session.modality.replace('_', ' ')}</dd>
          </div>
          <div className="flex justify-between gap-4 px-6 py-4 bg-brand-light/40">
            <dt className="text-brand-dark font-bold">Total a pagar</dt>
            <dd className="font-heading text-2xl font-bold text-brand-dark">
              {amount != null ? `$${formatCLP(amount)}` : 'Por confirmar'}
            </dd>
          </div>
        </dl>

        <div className="p-6">
          {errorCode && ERROR_MESSAGES[errorCode] && !isPaid && (
            <div className="bg-red-50 text-red-700 p-3 rounded text-sm mb-4">{ERROR_MESSAGES[errorCode]}</div>
          )}

          {isPaid && (
            <div className="text-center">
              <CheckCircle2 size={48} className="mx-auto text-brand-lime mb-3" />
              <h2 className="font-bold text-xl text-brand-dark mb-2">¡Pago recibido!</h2>
              <p className="text-brand-grey text-sm">
                Tu cupo quedó confirmado. Te enviaremos los detalles de la capacitación a <strong>{enrollment.email}</strong>.
              </p>
            </div>
          )}

          {isPendingAtMp && (
            <div className="text-center mb-4">
              <Clock size={40} className="mx-auto text-yellow-500 mb-3" />
              <h2 className="font-bold text-lg text-brand-dark mb-1">Pago en proceso</h2>
              <p className="text-brand-grey text-sm">Mercado Pago está procesando tu pago. Te avisaremos apenas se acredite.</p>
            </div>
          )}

          {lastAttemptFailed && (
            <div className="flex items-start gap-3 bg-red-50 text-red-700 p-3 rounded text-sm mb-4">
              <XCircle size={18} className="shrink-0 mt-0.5" />
              <span>El último intento de pago no se completó. Puedes intentarlo nuevamente.</span>
            </div>
          )}

          {canPay && !isPendingAtMp && (
            <form action={payAction}>
              <button
                type="submit"
                className="w-full flex items-center justify-center gap-2 bg-[#009EE3] text-white font-bold py-3.5 rounded-lg hover:bg-[#0080b8] transition-colors"
              >
                <CreditCard size={20} className="shrink-0" />
                <span>Pagar con Mercado Pago</span>
              </button>
              <p className="text-xs text-brand-grey text-center mt-3">
                Tarjetas de crédito, débito y saldo Mercado Pago. Serás redirigido al sitio seguro de Mercado Pago.
              </p>
            </form>
          )}

          {!isPaid && (
            <div className="mt-6 pt-5 border-t border-brand-light flex items-start gap-3 text-sm text-brand-grey">
              <Building2 size={18} className="shrink-0 mt-0.5 text-brand-teal" />
              <p>
                ¿Pagas con <strong>transferencia u orden de compra</strong> de tu empresa? No necesitas pagar aquí:
                nuestro equipo te contactará para coordinarlo.{' '}
                <Link href="/contacto" className="text-brand-teal font-bold hover:underline">Contáctanos</Link>
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
