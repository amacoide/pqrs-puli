const express = require('express');
const jwt = require('jsonwebtoken');
const Usuario = require('../models/Usuario');
const { auth } = require('../middleware/auth');
const router = express.Router();

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { correo, password } = req.body;
    if (!correo || !password) return res.status(400).json({ error: 'Correo y contraseña requeridos' });
    const usuario = await Usuario.findOne({ correo: correo.toLowerCase().trim() });
    if (!usuario || !usuario.activo) return res.status(401).json({ error: 'Credenciales incorrectas' });
    const valido = await usuario.verificarPassword(password);
    if (!valido) return res.status(401).json({ error: 'Credenciales incorrectas' });
    usuario.ultimoAcceso = new Date();
    await usuario.save();
    const token = jwt.sign({ id: usuario._id, rol: usuario.rol }, process.env.JWT_SECRET, { expiresIn: '8h' });
    res.json({ token, usuario: { id: usuario._id, nombre: usuario.nombre, correo: usuario.correo, rol: usuario.rol, area: usuario.area } });
  } catch (err) {
    res.status(500).json({ error: 'Error en el servidor' });
  }
});

// GET /api/auth/me
router.get('/me', auth, (req, res) => res.json(req.usuario));

// POST /api/auth/logout (solo para registro de auditoría)
router.post('/logout', auth, async (req, res) => res.json({ ok: true }));

module.exports = router;
