import { Resend } from 'resend';
import { readFile } from 'fs/promises';
import path from 'path';

const resend = new Resend(process.env.RESEND_API_KEY || 're_placeholder');

const BRAND_NAME = 'F&D Ingeniería';

/** Logo oficial (public/logo.jpeg), adjunto inline como cid:logo en todos los correos */
async function getLogoAttachment(logoBuffer?: Buffer) {
  try {
    const content = logoBuffer ?? await readFile(path.join(process.cwd(), 'public', 'logo.jpeg'));
    return { filename: 'logo-fyd.jpg', content, contentId: 'logo' };
  } catch {
    console.warn('Logo oficial no encontrado para el correo, se usa solo texto.');
    return null;
  }
}

const LOGO_HTML = `<img src="cid:logo" alt="F&amp;D Ingeniería en Mantenimiento" width="280" style="display:block; margin:0 auto; width:280px; max-width:100%; height:auto; border:0;" />`;
const LOGO_FALLBACK_HTML = `<h2 style="color: #00A6A6; margin: 0;">F&amp;D INGENIERÍA</h2>`;

export async function sendCredentialEmail(
  email: string, 
  holderName: string, 
  pdfBuffer: Buffer, 
  credentialType: 'INFORME_SERVICIO' | 'DIPLOMA_CAPACITACION',
  logoBuffer?: Buffer
) {
  try {
    const isDiploma = credentialType === 'DIPLOMA_CAPACITACION';
    const title = isDiploma ? 'Diploma de Capacitación Oficial' : 'Certificado de Validación de Informe Técnico';
    const sender = process.env.EMAIL_NOTIFICACIONES || 'contacto@fydingenieria.cl';

    const attachments: any[] = [
      {
        filename: isDiploma ? 'Diploma_F&D.pdf' : 'Informe_F&D.pdf',
        content: pdfBuffer,
      }
    ];

    const logo = await getLogoAttachment(logoBuffer);
    if (logo) attachments.push(logo);
    const headerHtml = logo ? LOGO_HTML : LOGO_FALLBACK_HTML;

    const { data, error } = await resend.emails.send({
      from: `F&D Ingeniería <${sender}>`,
      to: [email],
      subject: `${title} - F&D Ingeniería`,
      text: `Hola ${holderName},\n\nAdjunto enviamos su ${title} emitido por F&D Ingeniería. Puede validarlo en cualquier momento escaneando el código QR adjunto.\n\nAtentamente,\nF&D Ingeniería`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #F4FAF9; color: #0B3B3F; margin: 0; padding: 40px 20px; }
            .container { max-width: 600px; margin: 0 auto; background-color: #FFFFFF; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.05); }
            .header { background-color: #FFFFFF; padding: 40px 40px 30px; text-align: center; border-bottom: 4px solid #00A6A6; }
            .header img { max-width: 180px; height: auto; }
            .content { padding: 40px; }
            .title { font-size: 24px; font-weight: bold; color: #00A6A6; margin-top: 0; margin-bottom: 24px; letter-spacing: -0.5px; }
            .text { font-size: 16px; line-height: 1.6; color: #5B6B6C; margin-bottom: 24px; }
            .highlight { background-color: #F4FAF9; border-left: 4px solid #6EFA3C; padding: 16px 20px; border-radius: 0 8px 8px 0; margin-bottom: 30px; }
            .highlight p { margin: 0; font-size: 15px; color: #0B3B3F; }
            .footer { background-color: #F4FAF9; padding: 30px 40px; text-align: center; border-top: 1px solid #e4e4e7; }
            .footer p { margin: 0; font-size: 12px; color: #5B6B6C; line-height: 1.5; }
            .social { margin-top: 15px; font-weight: bold; color: #0B3B3F; font-size: 12px; letter-spacing: 1px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              ${headerHtml}
            </div>
            <div class="content">
              <h1 class="title">${title}</h1>
              <p class="text">Estimado/a <strong>${holderName}</strong>,</p>
              <p class="text">Junto con saludar, hacemos entrega formal de su documento adjunto en este correo electrónico, el cual ha sido emitido exitosamente por Ingeniería en Mantenimiento F&D SpA.</p>
              
              <div class="highlight">
                <p><strong>Verificación en Línea</strong><br/>Su documento cuenta con un código QR único. Cualquier supervisor, auditor o mandante puede escanearlo para validar la vigencia y autenticidad del documento directamente en nuestro portal oficial.</p>
              </div>

              <p class="text">Agradecemos su confianza en nuestros servicios.</p>
              <p class="text" style="margin-bottom: 0;">Atentamente,<br/><strong>F&D Ingeniería</strong></p>
            </div>
            <div class="footer">
              <p>Este es un correo generado automáticamente, por favor no responda directamente a esta dirección.</p>
              <p class="social">F&D INGENIERÍA PLATFORM</p>
            </div>
          </div>
        </body>
        </html>
      `,
      attachments
    });

    if (error) {
      console.error('Resend error:', error);
      return { success: false, error };
    }

    return { success: true, data };
  } catch (error) {
    console.error('Failed to send email:', error);
    return { success: false, error };
  }
}

export async function sendQuotationEmail(
  email: string, 
  clientName: string,
  quoteNumber: string,
  serviceName: string,
  pdfBuffer: Buffer, 
  logoBuffer?: Buffer,
  senderEmail?: string
) {
  try {
    const sender = process.env.EMAIL_NOTIFICACIONES || 'contacto@fydingenieria.cl';

    const attachments: any[] = [
      {
        filename: `Cotizacion_${quoteNumber}_F&D.pdf`,
        content: pdfBuffer,
      }
    ];

    const logo = await getLogoAttachment(logoBuffer);
    if (logo) attachments.push(logo);
    const headerHtml = logo ? LOGO_HTML : LOGO_FALLBACK_HTML;

    const { data, error } = await resend.emails.send({
      from: `F&D Ingeniería <${sender}>`,
      to: [email],
      subject: `Cotización ${quoteNumber}: ${serviceName} - F&D Ingeniería`,
      text: `Hola ${clientName},\n\nAdjunto enviamos nuestra cotización comercial para los servicios solicitados.\n\nAtentamente,\nF&D Ingeniería`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #F4FAF9; color: #0B3B3F; margin: 0; padding: 40px 20px; }
            .container { max-width: 600px; margin: 0 auto; background-color: #FFFFFF; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.05); }
            .header { background-color: #FFFFFF; padding: 40px 40px 30px; text-align: center; border-bottom: 4px solid #00A6A6; }
            .header img { max-width: 180px; height: auto; }
            .content { padding: 40px; }
            .title { font-size: 24px; font-weight: bold; color: #00A6A6; margin-top: 0; margin-bottom: 24px; letter-spacing: -0.5px; }
            .text { font-size: 16px; line-height: 1.6; color: #5B6B6C; margin-bottom: 24px; }
            .highlight { background-color: #F4FAF9; border-left: 4px solid #6EFA3C; padding: 16px 20px; border-radius: 0 8px 8px 0; margin-bottom: 30px; }
            .highlight p { margin: 0; font-size: 15px; color: #0B3B3F; }
            .footer { background-color: #F4FAF9; padding: 30px 40px; text-align: center; border-top: 1px solid #e4e4e7; }
            .footer p { margin: 0; font-size: 12px; color: #5B6B6C; line-height: 1.5; }
            .social { margin-top: 15px; font-weight: bold; color: #0B3B3F; font-size: 12px; letter-spacing: 1px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              ${headerHtml}
            </div>
            <div class="content">
              <h1 class="title">Propuesta Comercial</h1>
              <p class="text">Estimado/a <strong>${clientName}</strong>,</p>
              <p class="text">Junto con saludar, hacemos entrega formal de nuestra cotización adjunta en formato PDF para el servicio de <strong>${serviceName}</strong>.</p>
              
              <div class="highlight">
                <p><strong>Vigencia</strong><br/>Recuerde que esta cotización tiene una vigencia de 30 días desde su emisión. Si tiene cualquier duda técnica o comercial, puede responder directamente a este correo.</p>
              </div>

              <p class="text">Agradecemos su interés en nuestros servicios.</p>
              <p class="text" style="margin-bottom: 0;">Atentamente,<br/><strong>F&D Ingeniería</strong></p>
            </div>
            <div class="footer">
              <p>Este es un correo oficial, puede responder directamente a esta dirección para comunicarse con el ejecutivo asignado.</p>
              <p class="social">F&D INGENIERÍA PLATFORM</p>
            </div>
          </div>
        </body>
        </html>
      `,
      attachments
    });

    if (error) {
      console.error('Resend error:', error);
      return { success: false, error };
    }

    return { success: true, data };
  } catch (error) {
    console.error('Failed to send email:', error);
    return { success: false, error };
  }
}

export async function sendQuotationSentNotificationEmail(
  senderEmail: string,
  clientName: string,
  clientEmail: string,
  quoteNumber: string
) {
  try {
    const sender = process.env.EMAIL_NOTIFICACIONES || 'contacto@fydingenieria.cl';

    const { data, error } = await resend.emails.send({
      from: `${BRAND_NAME} <${sender}>`,
      to: [senderEmail],
      subject: `Notificación: Cotización ${quoteNumber} enviada con éxito`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #F4FAF9; color: #0B3B3F; margin: 0; padding: 40px 20px; }
            .container { max-width: 600px; margin: 0 auto; background-color: #FFFFFF; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.05); }
            .header { background-color: #00A6A6; padding: 30px; text-align: center; }
            .header h2 { color: #FFFFFF; margin: 0; font-size: 24px; }
            .content { padding: 40px; }
            .text { font-size: 16px; line-height: 1.6; color: #5B6B6C; margin-bottom: 24px; }
            .highlight { background-color: #F4FAF9; border-left: 4px solid #6EFA3C; padding: 16px 20px; border-radius: 0 8px 8px 0; margin-bottom: 30px; }
            .highlight p { margin: 0; font-size: 15px; color: #0B3B3F; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h2>Confirmación de Envío</h2>
            </div>
            <div class="content">
              <p class="text">La plataforma ha enviado exitosamente la <strong>Cotización ${quoteNumber}</strong>.</p>
              
              <div class="highlight">
                <p><strong>Destinatario:</strong> ${clientName}<br/>
                <strong>Correo enviado a:</strong> ${clientEmail}</p>
              </div>

              <p class="text">El cliente ya recibió el correo oficial con el PDF adjunto de la propuesta comercial.</p>
            </div>
          </div>
        </body>
        </html>
      `
    });

    if (error) {
      console.error('Resend error in notification:', error);
      return { success: false, error };
    }

    return { success: true, data };
  } catch (error) {
    console.error('Failed to send notification email:', error);
    return { success: false, error };
  }
}


function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendEnrollmentEmail(params: {
  email: string;
  fullName: string;
  courseTitle: string;
  dateText: string;
  isWaitlist: boolean;
  amount: number | null;
  paymentUrl: string | null;
}) {
  const { email, isWaitlist, amount, paymentUrl } = params;
  const fullName = escapeHtml(params.fullName);
  const courseTitle = escapeHtml(params.courseTitle);
  const dateText = escapeHtml(params.dateText);
  const sender = process.env.EMAIL_NOTIFICACIONES || 'contacto@fydingenieria.cl';
  const amountText = amount ? `$${Math.round(amount).toLocaleString('es-CL')}` : null;

  const title = isWaitlist ? 'Quedaste en lista de espera' : 'Inscripción recibida';
  const intro = isWaitlist
    ? `Registramos tus datos para <strong>${courseTitle}</strong> (${dateText}). Los cupos de esta sesión están completos: te avisaremos si se libera un cupo o se agenda una nueva fecha.`
    : `Registramos tu inscripción en <strong>${courseTitle}</strong>, sesión del <strong>${dateText}</strong>.`;

  const paymentBlock = paymentUrl
    ? `
      <div class="highlight">
        <p><strong>Pago del curso${amountText ? `: ${amountText}` : ''}</strong><br/>Puedes pagar en línea de forma segura con Mercado Pago (tarjetas de crédito, débito o saldo Mercado Pago). Al acreditarse el pago, tu cupo queda confirmado automáticamente.</p>
      </div>
      <p style="text-align:center; margin: 0 0 30px;">
        <a href="${paymentUrl}" style="display:inline-block; background-color:#009EE3; color:#FFFFFF; text-decoration:none; font-weight:bold; padding:14px 28px; border-radius:8px; font-size:16px;">Pagar con Mercado Pago</a>
      </p>
      <p class="text" style="font-size:14px;">Si tu empresa paga con transferencia u orden de compra, no necesitas pagar en línea: nuestro equipo te contactará para coordinarlo.</p>`
    : isWaitlist
      ? ''
      : `<p class="text">Nuestro equipo se pondrá en contacto contigo para confirmar los detalles y medios de pago.</p>`;

  const textPayment = paymentUrl ? `\n\nPuedes pagar el curso${amountText ? ` (${amountText})` : ''} aquí: ${paymentUrl}` : '';

  const logo = await getLogoAttachment();

  try {
    const { data, error } = await resend.emails.send({
      from: `${BRAND_NAME} <${sender}>`,
      to: [email],
      subject: `${title}: ${params.courseTitle} - ${BRAND_NAME}`,
      attachments: logo ? [logo] : undefined,
      text: `Hola ${params.fullName},\n\n${title} para ${params.courseTitle} (${params.dateText}).${textPayment}\n\nAtentamente,\nF&D Ingeniería`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #F4FAF9; color: #0B3B3F; margin: 0; padding: 40px 20px; }
            .container { max-width: 600px; margin: 0 auto; background-color: #FFFFFF; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.05); }
            .header { background-color: #FFFFFF; padding: 30px 40px; text-align: center; border-bottom: 4px solid #00A6A6; }
            .content { padding: 40px; }
            .title { font-size: 24px; font-weight: bold; color: #00A6A6; margin-top: 0; margin-bottom: 24px; }
            .text { font-size: 16px; line-height: 1.6; color: #5B6B6C; margin-bottom: 24px; }
            .highlight { background-color: #F4FAF9; border-left: 4px solid #6EFA3C; padding: 16px 20px; border-radius: 0 8px 8px 0; margin-bottom: 24px; }
            .highlight p { margin: 0; font-size: 15px; color: #0B3B3F; line-height: 1.5; }
            .footer { background-color: #F4FAF9; padding: 30px 40px; text-align: center; border-top: 1px solid #e4e4e7; }
            .footer p { margin: 0; font-size: 12px; color: #5B6B6C; line-height: 1.5; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">${logo ? LOGO_HTML : LOGO_FALLBACK_HTML}</div>
            <div class="content">
              <h1 class="title">${title}</h1>
              <p class="text">Hola <strong>${fullName}</strong>,</p>
              <p class="text">${intro}</p>
              ${paymentBlock}
              <p class="text" style="margin-bottom: 0;">Atentamente,<br/><strong>F&amp;D Ingeniería</strong></p>
            </div>
            <div class="footer">
              <p>Si tienes dudas sobre tu inscripción, responde a este correo o contáctanos en fydingenieria.cl.</p>
            </div>
          </div>
        </body>
        </html>
      `,
    });

    if (error) {
      console.error('Resend error (inscripción):', error);
      return { success: false, error };
    }
    return { success: true, data };
  } catch (error) {
    console.error('Failed to send enrollment email:', error);
    return { success: false, error };
  }
}

/**
 * Destinatarios internos de avisos de inscripción. Se configuran con
 * ENROLLMENT_NOTIFY_EMAILS (separados por coma).
 */
function getEnrollmentNotifyRecipients(): string[] {
  const raw = process.env.ENROLLMENT_NOTIFY_EMAILS || 'beatriz.rain@fydingenieria.cl,alamiro.fernandez@fydingenieria.cl';
  return raw.split(',').map(e => e.trim()).filter(Boolean);
}

/** Aviso interno al equipo de F&D cada vez que alguien se inscribe a una sesión. */
export async function sendEnrollmentStaffNotification(params: {
  fullName: string;
  rut: string;
  email: string;
  phone: string;
  company: string | null;
  position: string | null;
  courseTitle: string;
  dateText: string;
  isWaitlist: boolean;
  amount: number | null;
  seatsText: string;
  adminUrl: string;
}) {
  const to = getEnrollmentNotifyRecipients();
  if (to.length === 0) return { success: false, error: 'Sin destinatarios' };

  const sender = process.env.EMAIL_NOTIFICACIONES || 'contacto@fydingenieria.cl';
  const statusText = params.isWaitlist ? 'Lista de espera (sin cupos)' : 'Inscrito (cupo reservado)';
  const amountText = params.amount ? `$${Math.round(params.amount).toLocaleString('es-CL')}` : 'Sin precio online';
  const heading = params.isWaitlist ? 'Nueva persona en lista de espera' : 'Nueva inscripción recibida';
  const logo = await getLogoAttachment();

  const rows: [string, string][] = [
    ['Participante', params.fullName],
    ['RUT', params.rut],
    ['Correo', params.email],
    ['Teléfono', params.phone],
    ['Empresa', params.company || '—'],
    ['Cargo', params.position || '—'],
    ['Curso', params.courseTitle],
    ['Sesión', params.dateText],
    ['Estado', statusText],
    ['Valor', amountText],
    ['Cupos', params.seatsText],
  ];

  try {
    const { data, error } = await resend.emails.send({
      from: `${BRAND_NAME} <${sender}>`,
      to,
      replyTo: params.email,
      subject: `${params.isWaitlist ? 'Lista de espera' : 'Nueva inscripción'}: ${params.fullName} - ${params.courseTitle}`,
      attachments: logo ? [logo] : undefined,
      text: [
        `${heading}: ${params.courseTitle} (${params.dateText}).`,
        '',
        ...rows.map(([k, v]) => `${k}: ${v}`),
        '',
        `Ver inscritos: ${params.adminUrl}`,
      ].join('\n'),
      html: `
        <!DOCTYPE html>
        <html>
        <body style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #F4FAF9; color: #0B3B3F; margin: 0; padding: 40px 20px;">
          <div style="max-width: 600px; margin: 0 auto; background-color: #FFFFFF; border-radius: 12px; overflow: hidden;">
            <div style="padding: 30px 40px; text-align: center; border-bottom: 4px solid #00A6A6;">${logo ? LOGO_HTML : LOGO_FALLBACK_HTML}</div>
            <div style="padding: 32px 40px;">
              <h1 style="font-size: 22px; color: #00A6A6; margin: 0 0 8px;">${heading}</h1>
              <p style="font-size: 15px; color: #5B6B6C; margin: 0 0 24px;">${escapeHtml(params.courseTitle)} · ${escapeHtml(params.dateText)}</p>
              <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                ${rows.map(([k, v]) => `<tr><td style="padding: 8px 0; color: #5B6B6C; width: 120px; vertical-align: top; border-bottom: 1px solid #eef2f2;">${k}</td><td style="padding: 8px 0; font-weight: bold; color: #0B3B3F; border-bottom: 1px solid #eef2f2;">${escapeHtml(v)}</td></tr>`).join('')}
              </table>
              <p style="text-align: center; margin: 32px 0 0;">
                <a href="${params.adminUrl}" style="display: inline-block; background-color: #00A6A6; color: #FFFFFF; text-decoration: none; font-weight: bold; padding: 12px 24px; border-radius: 8px;">Ver inscritos en el panel</a>
              </p>
              <p style="font-size: 12px; color: #5B6B6C; margin: 24px 0 0; text-align: center;">Puedes responder este correo para escribirle directamente al participante.</p>
            </div>
          </div>
        </body>
        </html>
      `,
    });

    if (error) {
      console.error('Resend error (aviso interno de inscripción):', error);
      return { success: false, error };
    }
    return { success: true, data };
  } catch (error) {
    console.error('Failed to send enrollment staff notification:', error);
    return { success: false, error };
  }
}
