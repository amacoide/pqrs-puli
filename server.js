require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const { iniciarCron } = require('./config/cron');

const app = express();

// ── Middlewares ───────────────────────────────────────
app.use(cors({ origin: '*', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Servir archivos estáticos del frontend
app.use(express.static(path.join(__dirname, '../frontend/public')));

// ── Rutas API ─────────────────────────────────────────
app.use('/api/auth', require('./routes/auth'));
app.use('/api/solicitudes', require('./routes/solicitudes'));
app.use('/api/admin', require('./routes/admin'));

// Health check
app.get('/api/health', (req, res) => res.json({
  ok: true,
  version: '1.0.0',
  app: 'PQRS Pulí — Alcaldía Municipal de Pulí, Cundinamarca',
  timestamp: new Date().toISOString()
}));

// Cualquier otra ruta devuelve el frontend (SPA)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/public/index.html'));
});

// ── Base de datos ─────────────────────────────────────
mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('✅ Conectado a MongoDB:', process.env.MONGODB_URI);
    iniciarCron();
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`\n🚀 PQRS Pulí corriendo en http://0.0.0.0:${PORT}`);
      console.log(`   Acceso local:     http://localhost:${PORT}`);
      console.log(`   Acceso en red:    http://<IP-DEL-SERVIDOR>:${PORT}`);
      console.log(`   API:              http://localhost:${PORT}/api/health\n`);
    });
  })
  .catch(err => {
    console.error('❌ Error conectando a MongoDB:', err.message);
    process.exit(1);
  });

module.exports = app;
