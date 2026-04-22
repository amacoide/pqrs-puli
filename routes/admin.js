const express = require('express');
const Usuario = require('../models/Usuario');
const TipoSolicitud = require('../models/TipoSolicitud');
const { auth, soloAdmin } = require('../middleware/auth');
const router = express.Router();

// ── USUARIOS ──────────────────────────────────────────
router.get('/usuarios', auth, soloAdmin, async (req, res) => {
  try {
    const usuarios = await Usuario.find().select('-password').sort({ nombre: 1 });
    res.json(usuarios);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/usuarios', auth, soloAdmin, async (req, res) => {
  try {
    const { nombre, correo, password, rol, area } = req.body;
    if (!nombre || !correo || !password) return res.status(400).json({ error: 'Faltan campos requeridos' });
    const existe = await Usuario.findOne({ correo: correo.toLowerCase() });
    if (existe) return res.status(409).json({ error: 'El correo ya está registrado' });
    const usuario = new Usuario({ nombre, correo, password, rol, area });
    await usuario.save();
    res.status(201).json(usuario.toJSON());
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.patch('/usuarios/:id', auth, soloAdmin, async (req, res) => {
  try {
    const { nombre, correo, rol, area, activo, password } = req.body;
    const usuario = await Usuario.findById(req.params.id);
    if (!usuario) return res.status(404).json({ error: 'No encontrado' });
    if (nombre) usuario.nombre = nombre;
    if (correo) usuario.correo = correo;
    if (rol) usuario.rol = rol;
    if (area !== undefined) usuario.area = area;
    if (activo !== undefined) usuario.activo = activo;
    if (password) usuario.password = password;
    await usuario.save();
    res.json(usuario.toJSON());
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/usuarios/:id', auth, soloAdmin, async (req, res) => {
  try {
    if (req.params.id === req.usuario._id.toString()) return res.status(400).json({ error: 'No puede eliminar su propio usuario' });
    await Usuario.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── TIPOS DE SOLICITUD ────────────────────────────────
router.get('/tipos', auth, async (req, res) => {
  try {
    const tipos = await TipoSolicitud.find({ activo: true }).sort({ nombre: 1 });
    res.json(tipos);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/tipos', auth, soloAdmin, async (req, res) => {
  try {
    const tipo = new TipoSolicitud(req.body);
    await tipo.save();
    res.status(201).json(tipo);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.patch('/tipos/:id', auth, soloAdmin, async (req, res) => {
  try {
    const tipo = await TipoSolicitud.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!tipo) return res.status(404).json({ error: 'No encontrado' });
    res.json(tipo);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
