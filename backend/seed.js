// Script para poblar la base de datos inicial
// Ejecutar: node seed.js

require('dotenv').config();
const mongoose = require('mongoose');
const Usuario = require('./models/Usuario');
const TipoSolicitud = require('./models/TipoSolicitud');

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Conectado a MongoDB');

  // Limpiar colecciones
  await Promise.all([Usuario.deleteMany(), TipoSolicitud.deleteMany()]);
  console.log('Colecciones limpiadas');

  // Crear usuarios iniciales
  const usuarios = await Usuario.create([
    {
      nombre: 'Administrador PQRS',
      correo: 'admin@puli-cundinamarca.gov.co',
      password: 'Admin2026*',
      rol: 'admin',
      area: 'Administración Municipal'
    },
    {
      nombre: 'Carlos Gómez',
      correo: 'cgomez@puli-cundinamarca.gov.co',
      password: 'Delegado2026*',
      rol: 'delegado',
      area: 'Secretaría General'
    },
    {
      nombre: 'Ana Rodríguez',
      correo: 'arodriguez@puli-cundinamarca.gov.co',
      password: 'Delegado2026*',
      rol: 'delegado',
      area: 'Jurídica'
    },
    {
      nombre: 'Luis Herrera',
      correo: 'lherrera@puli-cundinamarca.gov.co',
      password: 'Delegado2026*',
      rol: 'delegado',
      area: 'Atención al Ciudadano'
    }
  ]);
  console.log(`✓ ${usuarios.length} usuarios creados`);

  // Crear tipos de solicitud
  const tipos = await TipoSolicitud.create([
    {
      codigo: 'DP-GRAL',
      nombre: 'Derecho de petición — interés general o particular',
      categoria: 'derecho_peticion',
      diasHabiles: 15,
      correoDestino: 'secretaria@puli-cundinamarca.gov.co',
      descripcionLegal: 'Art. 14 Ley 1755/2015 — 15 días hábiles'
    },
    {
      codigo: 'DP-DOCS',
      nombre: 'Derecho de petición — documentos o información',
      categoria: 'derecho_peticion',
      diasHabiles: 10,
      correoDestino: 'secretaria@puli-cundinamarca.gov.co',
      descripcionLegal: 'Art. 14 Ley 1755/2015 — 10 días hábiles'
    },
    {
      codigo: 'DP-CONS',
      nombre: 'Consulta / concepto jurídico',
      categoria: 'derecho_peticion',
      diasHabiles: 30,
      correoDestino: 'juridica@puli-cundinamarca.gov.co',
      descripcionLegal: 'Art. 14 Ley 1755/2015 — 30 días hábiles'
    },
    {
      codigo: 'TUTELA',
      nombre: 'Acción de tutela',
      categoria: 'tutela',
      diasHabiles: 10,
      correoDestino: 'juridica@puli-cundinamarca.gov.co',
      descripcionLegal: 'Decreto 2591/1991 — 10 días hábiles para fallar'
    },
    {
      codigo: 'PQUR-PET',
      nombre: 'PQUR — Petición',
      categoria: 'pqur',
      diasHabiles: 15,
      correoDestino: 'atencionciudadano@puli-cundinamarca.gov.co',
      descripcionLegal: 'Ley 1755/2015 — 15 días hábiles'
    },
    {
      codigo: 'PQUR-QR',
      nombre: 'PQUR — Queja o reclamo',
      categoria: 'pqur',
      diasHabiles: 15,
      correoDestino: 'atencionciudadano@puli-cundinamarca.gov.co',
      descripcionLegal: 'Ley 1755/2015 — 15 días hábiles'
    },
    {
      codigo: 'PQUR-INFO',
      nombre: 'PQUR — Solicitud de información o documentos',
      categoria: 'pqur',
      diasHabiles: 10,
      correoDestino: 'atencionciudadano@puli-cundinamarca.gov.co',
      descripcionLegal: 'Ley 1755/2015 — 10 días hábiles'
    }
  ]);
  console.log(`✓ ${tipos.length} tipos de solicitud creados`);

  console.log('\n===================================');
  console.log('✅ Base de datos lista');
  console.log('===================================');
  console.log('Usuario admin:');
  console.log('  correo: admin@puli-cundinamarca.gov.co');
  console.log('  password: Admin2026*');
  console.log('===================================\n');

  await mongoose.disconnect();
}

seed().catch(err => { console.error(err); process.exit(1); });
