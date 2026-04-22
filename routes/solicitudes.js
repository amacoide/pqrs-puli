const express = require('express');
const Solicitud = require('../models/Solicitud');
const TipoSolicitud = require('../models/TipoSolicitud');
const { auth, soloAdmin } = require('../middleware/auth');
const { calcularFechaVencimiento, getSemaforo, diasHabilesRestantes } = require('../config/diasHabiles');
const { enviarNotificacionNuevaSolicitud, enviarRecordatorio, enviarConfirmacionCiudadano, enviarRespuestaCiudadano } = require('../config/mailer');
const Usuario = require('../models/Usuario');
const router = express.Router();

// GET /api/solicitudes/publico/:radicado — consulta ciudadana sin login
router.get('/publico/:radicado', async (req, res) => {
  try {
    const s = await Solicitud.findOne({ radicado: req.params.radicado.toUpperCase() })
      .populate('tipo', 'nombre diasHabiles')
      .select('radicado tipo ciudadano.nombre estado fechaRadicacion fechaVencimiento fechaRespuesta respuesta');
    if (!s) return res.status(404).json({ error: 'No encontrada' });
    res.json({ ...s.toObject(), semaforo: getSemaforo(s) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/solicitudes — listar (admin ve todas, delegado ve las suyas)
router.get('/', auth, async (req, res) => {
  try {
    const filtro = {};
    if (req.usuario.rol === 'delegado') filtro.delegado = req.usuario._id;

    const { estado, tipo, buscar } = req.query;
    if (estado) filtro.estado = estado;
    if (tipo) filtro.tipo = tipo;
    if (buscar) {
      filtro.$or = [
        { radicado: { $regex: buscar, $options: 'i' } },
        { 'ciudadano.nombre': { $regex: buscar, $options: 'i' } },
        { 'ciudadano.cedula': { $regex: buscar, $options: 'i' } }
      ];
    }

    const solicitudes = await Solicitud.find(filtro)
      .populate('tipo')
      .populate('delegado', 'nombre correo area')
      .populate('creadoPor', 'nombre')
      .sort({ fechaRadicacion: -1 });

    const resultado = solicitudes.map(s => ({
      ...s.toObject(),
      semaforo: getSemaforo(s)
    }));

    res.json(resultado);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/solicitudes/stats — estadísticas dashboard
router.get('/stats', auth, async (req, res) => {
  try {
    const filtroBase = req.usuario.rol === 'delegado' ? { delegado: req.usuario._id } : {};
    const [total, respondidas, enProceso] = await Promise.all([
      Solicitud.countDocuments(filtroBase),
      Solicitud.countDocuments({ ...filtroBase, estado: 'respondida' }),
      Solicitud.countDocuments({ ...filtroBase, estado: 'en_proceso' })
    ]);
    const todas = await Solicitud.find({ ...filtroBase, estado: 'en_proceso' }).populate('tipo');
    let vencidas = 0, enRiesgo = 0;
    todas.forEach(s => {
      const sem = getSemaforo(s);
      if (sem.color === 'rojo') vencidas++;
      else if (sem.color === 'amarillo') enRiesgo++;
    });
    res.json({ total, respondidas, enProceso, vencidas, enRiesgo });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/solicitudes/:id
router.get('/:id', auth, async (req, res) => {
  try {
    const s = await Solicitud.findById(req.params.id)
      .populate('tipo')
      .populate('delegado', 'nombre correo area')
      .populate('creadoPor', 'nombre')
      .populate('seguimiento.usuario', 'nombre');
    if (!s) return res.status(404).json({ error: 'No encontrada' });
    res.json({ ...s.toObject(), semaforo: getSemaforo(s) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/solicitudes — crear nueva
router.post('/', auth, async (req, res) => {
  try {
    const { tipoId, ciudadano, descripcion, delegadoId, canal, folios, reservaIdentidad, descripcionAnexo, adjunto } = req.body;
    const tipo = await TipoSolicitud.findById(tipoId);
    if (!tipo) return res.status(400).json({ error: 'Tipo de solicitud no válido' });
    const delegado = await Usuario.findById(delegadoId);
    if (!delegado) return res.status(400).json({ error: 'Delegado no encontrado' });

    const fechaVencimiento = calcularFechaVencimiento(new Date(), tipo.diasHabiles);

    const solicitud = new Solicitud({
      tipo: tipo._id,
      ciudadano,
      descripcion,
      canal: canal || 'presencial',
      folios: folios || 0,
      reservaIdentidad: reservaIdentidad || false,
      descripcionAnexo,
      adjunto,
      creadoPor: req.usuario._id,
      delegado: delegado._id,
      fechaVencimiento,
      seguimiento: [{ usuario: req.usuario._id, accion: 'Solicitud creada y asignada', detalle: `Asignada a ${delegado.nombre}` }]
    });

    await solicitud.save();

    // Enviar notificaciones (sin bloquear la respuesta)
    const notifDelegado = await enviarNotificacionNuevaSolicitud({ solicitud, tipo, delegado, ciudadano });
    const notifCiudadano = await enviarConfirmacionCiudadano({ solicitud, tipo });
    solicitud.notificaciones.push(
      { tipo: 'nueva_delegado', destinatario: delegado.correo, exitoso: notifDelegado?.ok },
      { tipo: 'nueva_ciudadano', destinatario: ciudadano.correo || '', exitoso: notifCiudadano?.ok }
    );
    await solicitud.save();

    const poblada = await Solicitud.findById(solicitud._id).populate('tipo').populate('delegado', 'nombre correo area');
    res.status(201).json({ ...poblada.toObject(), semaforo: getSemaforo(poblada) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/solicitudes/:id/responder
router.patch('/:id/responder', auth, async (req, res) => {
  try {
    const s = await Solicitud.findById(req.params.id).populate('tipo').populate('delegado', 'nombre correo');
    if (!s) return res.status(404).json({ error: 'No encontrada' });
    if (req.usuario.rol === 'delegado' && s.delegado._id.toString() !== req.usuario._id.toString()) {
      return res.status(403).json({ error: 'No puede responder una solicitud que no le fue asignada' });
    }
    if (s.estado === 'respondida') return res.status(400).json({ error: 'Ya fue respondida' });

    const { respuesta, adjunto } = req.body;
    if (!respuesta || !respuesta.trim()) return res.status(400).json({ error: 'La respuesta no puede estar vacía' });

    s.respuesta = respuesta;
    s.adjuntoRespuesta = adjunto || null;
    s.estado = 'respondida';
    s.fechaRespuesta = new Date();
    s.seguimiento.push({ usuario: req.usuario._id, accion: 'Respuesta registrada', detalle: adjunto ? `Con documento adjunto: ${adjunto.nombre}` : 'Sin adjunto' });
    await s.save();

    // Notificar al ciudadano con la respuesta y adjunto
    await enviarRespuestaCiudadano({
      solicitud: s,
      tipo: s.tipo,
      adjuntoBase64: adjunto?.base64 || null,
      adjuntoNombre: adjunto?.nombre || null,
      adjuntoTipo: adjunto?.tipo || null
    });

    res.json({ ok: true, radicado: s.radicado });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/solicitudes/:id — solo admin
router.delete('/:id', auth, soloAdmin, async (req, res) => {
  try {
    await Solicitud.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
