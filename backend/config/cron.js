const cron = require('node-cron');
const Solicitud = require('../models/Solicitud');
const Usuario = require('../models/Usuario');
const { diasHabilesRestantes } = require('../config/diasHabiles');
const { enviarRecordatorio } = require('../config/mailer');

// Ejecutar todos los días hábiles a las 8:00 AM
// Lunes-Viernes: '0 8 * * 1-5'
function iniciarCron() {
  cron.schedule('0 8 * * 1-5', async () => {
    console.log(`[CRON ${new Date().toISOString()}] Ejecutando recordatorios diarios...`);
    try {
      const solicitudes = await Solicitud.find({ estado: 'en_proceso' })
        .populate('tipo')
        .populate('delegado', 'nombre correo');

      let enviados = 0;
      for (const s of solicitudes) {
        const restantes = diasHabilesRestantes(s.fechaVencimiento);

        // Enviar recordatorio si: vencida, quedan 1, 2, 3 o 5 días
        const debeNotificar = restantes <= 0 || [1, 2, 3, 5].includes(restantes);
        if (!debeNotificar) continue;

        if (restantes <= 0) {
          s.estado = 'vencida';
          await s.save();
        }

        const notif = await enviarRecordatorio({
          solicitud: s,
          tipo: s.tipo,
          delegado: s.delegado,
          diasRestantes: restantes
        });

        s.notificaciones.push({
          tipo: 'recordatorio',
          destinatario: s.delegado.correo,
          exitoso: notif?.ok
        });
        await s.save();
        enviados++;
      }
      console.log(`[CRON] Recordatorios enviados: ${enviados}`);
    } catch (err) {
      console.error('[CRON] Error:', err.message);
    }
  }, {
    timezone: 'America/Bogota'
  });

  console.log('[CRON] Recordatorio diario programado: L-V 8:00 AM (Bogotá)');
}

module.exports = { iniciarCron };
