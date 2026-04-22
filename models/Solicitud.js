const mongoose = require('mongoose');

const seguimientoSchema = new mongoose.Schema({
  fecha: { type: Date, default: Date.now },
  usuario: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario' },
  accion: { type: String, required: true },
  detalle: { type: String }
});

const solicitudSchema = new mongoose.Schema({
  radicado: { type: String, unique: true },
  tipo: { type: mongoose.Schema.Types.ObjectId, ref: 'TipoSolicitud', required: true },

  // Datos del ciudadano
  ciudadano: {
    nombre: { type: String, required: true },
    tipoDocumento: { type: String, enum: ['CC','TI','CE','NIT','PA','RC','NUIP'], default: 'CC' },
    cedula: { type: String },
    telefono: { type: String },
    correo: { type: String },
    direccion: { type: String },
    barrio: { type: String },
    municipio: { type: String, default: 'Pulí' },
    medioNotificacion: { type: String, enum: ['correo_electronico','presencial','correo_postal','telefono'], default: 'correo_electronico' }
  },

  descripcion: { type: String, required: true },

  // Datos adicionales de la solicitud
  canal: { type: String, enum: ['presencial','virtual','correo_electronico','correo_fisico','telefono'], default: 'presencial' },
  folios: { type: Number, default: 0 },
  reservaIdentidad: { type: Boolean, default: false },
  descripcionAnexo: { type: String },
  adjunto: {
    nombre: String,
    tipo: String,
    tamaño: Number,
    base64: String
  },

  // Asignación
  creadoPor: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
  delegado: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },

  // Estado y fechas
  estado: {
    type: String,
    enum: ['en_proceso', 'respondida', 'vencida', 'prorrogada'],
    default: 'en_proceso'
  },
  fechaRadicacion: { type: Date, default: Date.now },
  fechaVencimiento: { type: Date },
  fechaRespuesta: { type: Date },

  // Respuesta
  respuesta: { type: String },
  adjuntoRespuesta: {
    nombre: String,
    tipo: String,
    tamaño: Number,
    base64: String
  },
  archivosAdjuntos: [{ nombre: String, url: String, tipo: String }],

  // Prorroga
  prorroga: {
    solicitada: { type: Boolean, default: false },
    fechaSolicitud: Date,
    motivo: String,
    nuevaFechaVencimiento: Date,
    aprobada: Boolean
  },

  // Seguimiento
  seguimiento: [seguimientoSchema],

  // Notificaciones enviadas
  notificaciones: [{
    tipo: String,
    fecha: { type: Date, default: Date.now },
    destinatario: String,
    exitoso: Boolean
  }]

}, { timestamps: true });

// Auto-generar radicado: PQ-YYYY-NNNNN
solicitudSchema.pre('save', async function(next) {
  if (!this.radicado) {
    const año = new Date().getFullYear();
    const count = await this.constructor.countDocuments();
    this.radicado = `PQ-${año}-${String(count + 1).padStart(5, '0')}`;
  }
  next();
});

module.exports = mongoose.model('Solicitud', solicitudSchema);
