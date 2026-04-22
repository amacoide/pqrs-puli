const mongoose = require('mongoose');

const tipoSolicitudSchema = new mongoose.Schema({
  codigo: { type: String, required: true, unique: true, uppercase: true },
  nombre: { type: String, required: true },
  categoria: {
    type: String,
    enum: ['derecho_peticion', 'tutela', 'pqur'],
    required: true
  },
  diasHabiles: { type: Number, required: true },
  correoDestino: { type: String, required: true },
  descripcionLegal: { type: String },
  activo: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('TipoSolicitud', tipoSolicitudSchema);
