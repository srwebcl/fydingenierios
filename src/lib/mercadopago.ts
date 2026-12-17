import { randomUUID } from 'crypto';
import { MercadoPagoConfig, Order } from 'mercadopago';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { prisma } from '@/lib/db';
import { toDateOnly } from '@/lib/date';
import { EnrollmentPaymentStatus } from '@prisma/client';

/**
 * Integración Mercado Pago Checkout Pro mediante la API de Orders
 * (la API de Preferences está siendo descontinuada).
 *
 * Flujo: se crea una orden `online` por cada intento de pago y se redirige al
 * alumno a su `checkout_url`. El estado se confirma SIEMPRE consultando la
 * orden en la API (webhook "order" o al volver a la página de pago), nunca
 * leyendo parámetros de la URL.
 */

const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;

export function isMercadoPagoEnabled() {
  return Boolean(accessToken);
}

function getClient() {
  if (!accessToken) throw new Error('MERCADOPAGO_ACCESS_TOKEN no está configurado');
  return new MercadoPagoConfig({ accessToken, options: { timeout: 10000 } });
}

export function getSiteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.fydingenieria.cl').replace(/\/+$/, '');
}

/** Precio efectivo de una sesión: el de la sesión si existe, si no el del curso. */
export function getEffectivePrice(
  session: { price: number | null },
  course: { price: number | null } | null,
): number | null {
  const price = session.price ?? course?.price ?? null;
  return price && price > 0 ? price : null;
}

export function getPaymentPageUrl(enrollmentId: string) {
  return `${getSiteUrl()}/capacitaciones/pago/${enrollmentId}`;
}

/**
 * Crea una orden de Checkout Pro para una inscripción y devuelve la URL de pago
 * (checkout_url). Se crea una orden nueva por cada intento, así el link que
 * recibe el alumno por correo nunca expira.
 */
export async function createEnrollmentCheckout(enrollmentId: string): Promise<string> {
  const enrollment = await prisma.enrollment.findUnique({
    where: { id: enrollmentId },
    include: { courseSession: true },
  });
  if (!enrollment) throw new Error('ENROLLMENT_NOT_FOUND');
  if (enrollment.paymentStatus === 'PAGADO') throw new Error('ALREADY_PAID');
  if (enrollment.status === 'RECHAZADO' || enrollment.status === 'LISTA_ESPERA') throw new Error('NOT_PAYABLE');

  const session = enrollment.courseSession;
  const course = await prisma.course.findUnique({ where: { slug: session.courseSlug } });
  const amount = enrollment.paymentAmount ?? getEffectivePrice(session, course);
  if (!amount) throw new Error('NO_PRICE');

  const returnUrl = getPaymentPageUrl(enrollment.id);
  // Mercado Pago solo auto-redirige a URLs públicas https (no localhost)
  const isPublicHttps = getSiteUrl().startsWith('https://');
  const dateText = format(toDateOnly(session.startDate), "dd 'de' MMMM yyyy", { locale: es });
  // CLP no usa decimales: los montos van como string entero
  const amountText = String(Math.round(amount));

  const order = await new Order(getClient()).create({
    body: {
      type: 'online',
      processing_mode: 'manual',
      capture_mode: 'automatic_async',
      total_amount: amountText,
      external_reference: enrollment.id,
      description: `Inscripción ${course?.title ?? session.courseSlug}`.slice(0, 256),
      payer: { email: enrollment.email },
      items: [
        {
          title: `Capacitación: ${course?.title ?? session.courseSlug}`.slice(0, 256),
          description: `Sesión del ${dateText} - ${enrollment.fullName}`.slice(0, 256),
          external_code: session.id.slice(0, 30),
          category_id: 'learnings',
          quantity: 1,
          unit_price: amountText,
        },
      ],
      config: {
        statement_descriptor: 'FYD INGENIERIA',
        online: {
          success_url: `${returnUrl}?r=ok`,
          pending_url: `${returnUrl}?r=pending`,
          failure_url: `${returnUrl}?r=fail`,
          ...(isPublicHttps ? { auto_return: 'approved' as const } : {}),
        },
      },
    },
    requestOptions: { idempotencyKey: randomUUID() },
  });

  if (!order.id || !order.checkout_url) throw new Error('ORDER_FAILED');

  await prisma.enrollment.update({
    where: { id: enrollment.id },
    data: { mpOrderId: order.id, paymentAmount: amount },
  });

  return order.checkout_url;
}

export type MpOrderStatus = string | null;

/**
 * Consulta una orden en la API de Mercado Pago (fuente de verdad) y actualiza
 * la inscripción asociada vía external_reference. Es idempotente: se puede
 * llamar desde el webhook y desde la página de retorno sin efectos duplicados.
 */
export async function syncEnrollmentOrder(orderId: string) {
  const order = await new Order(getClient()).get({ id: orderId });
  const orderStatus: MpOrderStatus = order.status ?? null;
  const enrollmentId = order.external_reference;
  if (!enrollmentId) return { enrollment: null, orderStatus };

  const enrollment = await prisma.enrollment.findUnique({ where: { id: enrollmentId } });
  if (!enrollment) return { enrollment: null, orderStatus };

  const payments = order.transactions?.payments ?? [];
  const approvedPayment = payments.find(p => p.status === 'processed') ?? payments[0];

  let paymentStatus: EnrollmentPaymentStatus | null = null;
  switch (order.status) {
    case 'processed': {
      // Se valida que monto y moneda correspondan a lo cobrado por esta inscripción
      const paid = Number(order.total_paid_amount ?? approvedPayment?.paid_amount ?? approvedPayment?.amount ?? 0);
      const currencyOk = !order.currency || order.currency === 'CLP';
      if (currencyOk && enrollment.paymentAmount != null && paid >= enrollment.paymentAmount) {
        paymentStatus = 'PAGADO';
      } else {
        console.error('Mercado Pago: monto/moneda no coincide', { orderId, enrollmentId, paid, currency: order.currency });
      }
      break;
    }
    case 'failed':
      paymentStatus = 'RECHAZADO';
      break;
    case 'refunded':
    case 'charged_back':
      paymentStatus = 'REEMBOLSADO';
      break;
    default:
      // created / processing / action_required: se espera la siguiente notificación.
      // canceled / expired: el alumno no pagó; la inscripción sigue pendiente y puede reintentar.
      break;
  }

  if (!paymentStatus) return { enrollment, orderStatus };
  // Un intento rechazado posterior no debe pisar un pago ya aprobado
  if (enrollment.paymentStatus === 'PAGADO' && paymentStatus === 'RECHAZADO') return { enrollment, orderStatus };
  const paymentId = approvedPayment?.id ?? order.id ?? null;
  if (enrollment.paymentStatus === paymentStatus && enrollment.mpPaymentId === paymentId) return { enrollment, orderStatus };

  const updated = await prisma.enrollment.update({
    where: { id: enrollment.id },
    data: {
      paymentStatus,
      mpOrderId: order.id ?? enrollment.mpOrderId,
      mpPaymentId: paymentId,
      paidAt: paymentStatus === 'PAGADO' ? new Date(order.last_updated_date ?? Date.now()) : enrollment.paidAt,
      // Pagar confirma automáticamente el cupo (INSCRITO y CONFIRMADO ocupan cupo, no cambia el conteo)
      status: paymentStatus === 'PAGADO' && enrollment.status === 'INSCRITO' ? 'CONFIRMADO' : enrollment.status,
    },
  });

  return { enrollment: updated, orderStatus };
}
