import { NextRequest, NextResponse } from 'next/server';
import { WebhookSignatureValidator, InvalidWebhookSignatureError } from 'mercadopago';
import { revalidatePath } from 'next/cache';
import { syncEnrollmentOrder } from '@/lib/mercadopago';

/**
 * Webhook de Mercado Pago (Checkout Pro con API de Orders).
 *
 * Se configura en el panel de la aplicación: "Webhooks" > URL
 * https://www.fydingenieria.cl/api/mercadopago/webhook, evento "Order (Mercado Pago)".
 * La clave secreta de ese panel va en MERCADOPAGO_WEBHOOK_SECRET.
 *
 * El estado nunca se toma del body: siempre se consulta la orden en la API.
 */

/** Verifica x-signature. Los IDs de orden son alfanuméricos: MP firma el id en minúsculas. */
function isValidSignature(request: NextRequest, dataId: string, secret: string) {
  const xSignature = request.headers.get('x-signature');
  const xRequestId = request.headers.get('x-request-id');
  const candidates = [...new Set([dataId.toLowerCase(), dataId])];
  let lastError: unknown = null;

  for (const id of candidates) {
    try {
      // Sin toleranceSeconds: la doc de MP indica `ts` en milisegundos y el SDK 3.7 lo
      // interpreta como segundos, lo que rechazaría notificaciones válidas. No se
      // necesita anti-replay: el estado siempre se consulta a la API (idempotente).
      WebhookSignatureValidator.validate({ xSignature, xRequestId, dataId: id, secret });
      return true;
    } catch (error) {
      if (!(error instanceof InvalidWebhookSignatureError)) throw error;
      lastError = error;
    }
  }

  if (lastError instanceof InvalidWebhookSignatureError) {
    console.warn('Webhook Mercado Pago con firma inválida:', lastError.reason, lastError.requestId);
  }
  return false;
}

export async function POST(request: NextRequest) {
  const url = request.nextUrl;
  let body: { type?: string; action?: string; data?: { id?: string | number } } = {};
  try {
    body = await request.json();
  } catch {
    // Algunas notificaciones llegan sin body; los datos vienen en la query
  }

  const type = url.searchParams.get('type') ?? body?.type;
  const dataId = url.searchParams.get('data.id') ?? (body?.data?.id != null ? String(body.data.id) : null);

  if (type !== 'order' || !dataId) {
    // Otros eventos se ignoran sin error para que Mercado Pago no reintente
    return NextResponse.json({ received: true });
  }

  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (secret && !isValidSignature(request, dataId, secret)) {
    return NextResponse.json({ error: 'invalid signature' }, { status: 401 });
  }

  try {
    const { enrollment } = await syncEnrollmentOrder(dataId);
    if (enrollment) {
      revalidatePath(`/admin-panel/capacitaciones/sesiones/${enrollment.courseSessionId}/inscritos`);
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Error procesando webhook de Mercado Pago:', error);
    // 500 => Mercado Pago reintenta la notificación más tarde
    return NextResponse.json({ error: 'processing error' }, { status: 500 });
  }
}
