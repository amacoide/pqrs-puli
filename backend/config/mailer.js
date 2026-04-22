const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  },
  tls: { rejectUnauthorized: false }
});

const BASE_STYLE = `
  font-family: 'Segoe UI', Arial, sans-serif;
  color: #1a1a2e;
  max-width: 600px;
  margin: 0 auto;
`;

const HEADER = `
  <div style="background: linear-gradient(135deg, #004A99, #006633); padding: 24px 32px; border-radius: 8px 8px 0 0;">
    <div style="display:flex;align-items:center;gap:16px;">
      <div>
        <div style="color:#fff;font-size:20px;font-weight:700;letter-spacing:0.5px;">Alcaldía Municipal de Pulí</div>
        <div style="color:rgba(255,255,255,0.75);font-size:13px;margin-top:2px;">Cundinamarca — Sistema PQRS</div>
      </div>
    </div>
  </div>
`;

const FOOTER = `
  <div style="background:#f5f5f5;padding:16px 32px;border-radius:0 0 8px 8px;border-top:3px solid #006633;">
    <div style="font-size:11px;color:#666;text-align:center;line-height:1.6;">
      Este es un mensaje automático del Sistema PQRS · Alcaldía Municipal de Pulí, Cundinamarca<br>
      Calle Principal · Pulí, Cundinamarca · Colombia<br>
      <span style="color:#004A99;">Desarrollado por: Andres Mauricio Araujo Cortes · amac097@gmail.com</span>
    </div>
  </div>
`;

async function enviarNotificacionNuevaSolicitud({ solicitud, tipo, delegado, ciudadano }) {
  const html = `
    <div style="${BASE_STYLE}">
      ${HEADER}
      <div style="background:#fff;padding:28px 32px;border:1px solid #e0e0e0;border-top:none;">
        <h2 style="color:#004A99;font-size:16px;margin:0 0 16px;">Nueva solicitud asignada</h2>
        <p>Estimado/a <strong>${delegado.nombre}</strong>,</p>
        <p>Se le ha asignado una nueva solicitud que requiere respuesta dentro del plazo legal establecido.</p>
        <div style="background:#F0F7FF;border-left:4px solid #004A99;padding:16px 20px;border-radius:4px;margin:20px 0;">
          <table style="width:100%;font-size:14px;border-collapse:collapse;">
            <tr><td style="color:#666;padding:5px 0;width:40%">Radicado</td><td style="font-weight:700;color:#004A99">${solicitud.radicado}</td></tr>
            <tr><td style="color:#666;padding:5px 0">Ciudadano</td><td>${ciudadano.nombre}</td></tr>
            <tr><td style="color:#666;padding:5px 0">Tipo</td><td>${tipo.nombre}</td></tr>
            <tr><td style="color:#666;padding:5px 0">Fecha radicación</td><td>${new Date(solicitud.fechaRadicacion).toLocaleDateString('es-CO')}</td></tr>
            <tr><td style="color:#666;padding:5px 0">Plazo legal</td><td style="color:#cc0000;font-weight:600">${tipo.diasHabiles} días hábiles</td></tr>
            <tr><td style="color:#666;padding:5px 0">Fecha vencimiento</td><td style="color:#cc0000;font-weight:600">${new Date(solicitud.fechaVencimiento).toLocaleDateString('es-CO')}</td></tr>
          </table>
        </div>
        <p>Según la <strong>Ley 1755 de 2015</strong>, está obligado/a a responder dentro del plazo indicado. Si no puede responder en ese tiempo, debe informar al ciudadano antes del vencimiento explicando la demora.</p>
        <div style="text-align:center;margin:24px 0;">
          <a href="${process.env.APP_URL}" style="background:#004A99;color:#fff;padding:12px 28px;border-radius:6px;text-decoration:none;font-weight:600;font-size:14px;">Ingresar al sistema</a>
        </div>
      </div>
      ${FOOTER}
    </div>
  `;
  return enviar({ to: [delegado.correo, tipo.correoDestino], subject: `[${solicitud.radicado}] Nueva solicitud asignada — ${tipo.nombre}`, html });
}

async function enviarRecordatorio({ solicitud, tipo, delegado, diasRestantes }) {
  const urgente = diasRestantes <= 2;
  const html = `
    <div style="${BASE_STYLE}">
      ${HEADER}
      <div style="background:#fff;padding:28px 32px;border:1px solid #e0e0e0;border-top:none;">
        <div style="background:${urgente ? '#FFF0F0' : '#FFFBF0'};border-left:4px solid ${urgente ? '#cc0000' : '#E6A817'};padding:14px 20px;border-radius:4px;margin-bottom:20px;">
          <strong style="color:${urgente ? '#cc0000' : '#9A6D00'};font-size:15px;">
            ${urgente ? 'URGENTE: ' : ''}${diasRestantes <= 0 ? 'Solicitud VENCIDA' : `Quedan ${diasRestantes} día(s) hábil(es)`}
          </strong>
        </div>
        <p>Estimado/a <strong>${delegado.nombre}</strong>,</p>
        <p>${diasRestantes <= 0
          ? `La solicitud <strong>${solicitud.radicado}</strong> ha VENCIDO su plazo legal sin respuesta.`
          : `La solicitud <strong>${solicitud.radicado}</strong> vence en <strong>${diasRestantes} día(s) hábil(es)</strong>.`
        }</p>
        <div style="background:#f5f5f5;padding:14px 20px;border-radius:4px;margin:16px 0;font-size:13px;">
          <strong>Ciudadano:</strong> ${solicitud.ciudadano.nombre}<br>
          <strong>Tipo:</strong> ${tipo.nombre}<br>
          <strong>Vence:</strong> ${new Date(solicitud.fechaVencimiento).toLocaleDateString('es-CO')}
        </div>
        <div style="text-align:center;margin:24px 0;">
          <a href="${process.env.APP_URL}" style="background:${urgente ? '#cc0000' : '#004A99'};color:#fff;padding:12px 28px;border-radius:6px;text-decoration:none;font-weight:600;font-size:14px;">Responder ahora</a>
        </div>
      </div>
      ${FOOTER}
    </div>
  `;
  return enviar({ to: delegado.correo, subject: `${urgente ? '🔴 URGENTE' : '🟡 Recordatorio'} [${solicitud.radicado}] — ${diasRestantes <= 0 ? 'VENCIDA' : `${diasRestantes} días para vencer`}`, html });
}

async function enviarConfirmacionCiudadano({ solicitud, tipo }) {
  if (!solicitud.ciudadano.correo) return null;
  const html = `
    <div style="${BASE_STYLE}">
      ${HEADER}
      <div style="background:#fff;padding:28px 32px;border:1px solid #e0e0e0;border-top:none;">
        <h2 style="color:#006633;font-size:16px;margin:0 0 16px;">Su solicitud ha sido radicada</h2>
        <p>Estimado/a <strong>${solicitud.ciudadano.nombre}</strong>,</p>
        <p>Hemos recibido su solicitud y la hemos registrado exitosamente con el siguiente número de radicado:</p>
        <div style="text-align:center;padding:24px;background:#F0F7FF;border-radius:8px;margin:20px 0;">
          <div style="font-size:28px;font-weight:700;color:#004A99;letter-spacing:2px;">${solicitud.radicado}</div>
          <div style="color:#666;font-size:13px;margin-top:8px;">Conserve este número para hacer seguimiento</div>
        </div>
        <table style="width:100%;font-size:14px;border-collapse:collapse;margin:16px 0;">
          <tr><td style="color:#666;padding:5px 0;width:40%">Tipo de solicitud</td><td>${tipo.nombre}</td></tr>
          <tr><td style="color:#666;padding:5px 0">Fecha radicación</td><td>${new Date(solicitud.fechaRadicacion).toLocaleDateString('es-CO')}</td></tr>
          <tr><td style="color:#666;padding:5px 0">Plazo de respuesta</td><td><strong>${tipo.diasHabiles} días hábiles</strong></td></tr>
          <tr><td style="color:#666;padding:5px 0">Fecha límite</td><td><strong>${new Date(solicitud.fechaVencimiento).toLocaleDateString('es-CO')}</strong></td></tr>
        </table>
        <p style="font-size:13px;color:#666;border-top:1px solid #eee;padding-top:16px;margin-top:16px;">
          De acuerdo con la <strong>Ley 1755 de 2015</strong>, la entidad está obligada a responder dentro del plazo indicado. Si no recibe respuesta en el tiempo establecido, puede elevar una queja o acudir a las autoridades competentes.
        </p>
      </div>
      ${FOOTER}
    </div>
  `;
  return enviar({ to: solicitud.ciudadano.correo, subject: `Radicado ${solicitud.radicado} — Su solicitud fue recibida · Alcaldía de Pulí`, html });
}

async function enviarRespuestaCiudadano({ solicitud, tipo, adjuntoBase64, adjuntoNombre, adjuntoTipo }) {
  if (!solicitud.ciudadano.correo) return null;
  const attachments = [];
  if (adjuntoBase64 && adjuntoNombre) {
    attachments.push({ filename: adjuntoNombre, content: Buffer.from(adjuntoBase64, 'base64'), contentType: adjuntoTipo || 'application/octet-stream' });
  }
  const html = `
    <div style="${BASE_STYLE}">
      ${HEADER}
      <div style="background:#fff;padding:28px 32px;border:1px solid #e0e0e0;border-top:none;">
        <h2 style="color:#006633;font-size:16px;margin:0 0 16px;">Su solicitud ha sido respondida</h2>
        <p>Estimado/a <strong>${solicitud.ciudadano.nombre}</strong>,</p>
        <p>La Alcaldía Municipal de Pulí, Cundinamarca, da respuesta a su solicitud con radicado <strong>${solicitud.radicado}</strong>.</p>
        <div style="background:#F0F7FF;border-left:4px solid #004A99;padding:14px 20px;border-radius:4px;margin:16px 0;font-size:13px;">
          <strong>Radicado:</strong> ${solicitud.radicado}<br>
          <strong>Tipo:</strong> ${tipo?.nombre || ''}<br>
          <strong>Fecha de respuesta:</strong> ${new Date().toLocaleDateString('es-CO', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </div>
        <div style="background:#f9f9f9;border:1px solid #e0e0e0;border-radius:6px;padding:18px 20px;margin:16px 0;font-size:13px;line-height:1.7;">
          <strong style="color:#004A99;">Respuesta oficial:</strong><br><br>
          ${solicitud.respuesta}
        </div>
        ${adjuntoNombre ? `<p style="font-size:13px;color:#666;">Se adjunta documento: <strong>${adjuntoNombre}</strong></p>` : ''}
        <p style="font-size:12px;color:#888;border-top:1px solid #eee;padding-top:14px;margin-top:16px;">
          Si considera que su solicitud no fue atendida correctamente, puede elevar una queja ante la Alcaldía o acudir a la Personería Municipal de Pulí.
        </p>
      </div>
      ${FOOTER}
    </div>
  `;
  return enviar({ to: solicitud.ciudadano.correo, subject: `[${solicitud.radicado}] Respuesta a su solicitud — Alcaldía de Pulí`, html, attachments });
}

async function enviar({ to, subject, html, attachments = [] }) {
  try {
    const info = await transporter.sendMail({
      from: process.env.SMTP_FROM,
      to: Array.isArray(to) ? to.join(', ') : to,
      subject,
      html,
      attachments
    });
    return { ok: true, messageId: info.messageId };
  } catch (err) {
    console.error('Error enviando correo:', err.message);
    return { ok: false, error: err.message };
  }
}

module.exports = { enviarNotificacionNuevaSolicitud, enviarRecordatorio, enviarConfirmacionCiudadano, enviarRespuestaCiudadano };
