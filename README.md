# 🏛️ PQRS — Alcaldía Municipal de Pulí, Cundinamarca

Sistema web para la gestión de PQRS, Derechos de Petición y Acciones de Tutela conforme a la **Ley 1755 de 2015**.

**Desarrollado por:** Andres Mauricio Araujo Cortes · amac097@gmail.com · Colombia 2026

---

## 📋 Requisitos previos

| Software | Versión | Descarga |
|----------|---------|----------|
| Node.js | v18 o superior | https://nodejs.org |
| MongoDB Community | v6 o superior | https://www.mongodb.com/try/download/community |

---

## ⚡ Instalación paso a paso

### 1. Instalar MongoDB

```bash
# Windows: descargar el instalador desde la web y ejecutar
# Linux (Ubuntu):
wget -qO - https://www.mongodb.org/static/pgp/server-6.0.asc | sudo apt-key add -
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu focal/mongodb-org/6.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-6.0.list
sudo apt-get update && sudo apt-get install -y mongodb-org
sudo systemctl start mongod
sudo systemctl enable mongod
```

### 2. Clonar / copiar el proyecto

```
pqrs-puli/
├── backend/
│   ├── config/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── .env
│   ├── package.json
│   ├── seed.js
│   └── server.js
└── frontend/
    └── public/
        ├── index.html
        ├── css/app.css
        └── js/app.js
```

### 3. Instalar dependencias

```bash
cd pqrs-puli/backend
npm install
```

### 4. Configurar variables de entorno

Editar el archivo `backend/.env`:

```env
PORT=3000
MONGODB_URI=mongodb://localhost:27017/pqrs_puli
JWT_SECRET=cambie-esto-por-una-clave-segura-larga

# Configuración SMTP (correo municipal)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=su-correo@gmail.com
SMTP_PASS=su-contraseña-de-aplicacion
SMTP_FROM=PQRS Alcaldía Pulí <su-correo@gmail.com>

# URL para los enlaces en los correos
APP_URL=http://192.168.1.X:3000
```

> **Nota para Gmail:** Active la verificación en 2 pasos y genere una "Contraseña de aplicación" en https://myaccount.google.com/apppasswords

### 5. Poblar la base de datos

```bash
cd backend
node seed.js
```

Esto crea:
- Usuario admin: `admin@puli-cundinamarca.gov.co` / `Admin2026*`
- 3 usuarios delegados
- 7 tipos de solicitud según la Ley 1755 de 2015

### 6. Iniciar el servidor

```bash
# Producción
npm start

# Desarrollo (auto-reinicio)
npm run dev
```

La aplicación estará disponible en:
- 🖥️ **Local:** http://localhost:3000
- 🌐 **Red local:** http://`<IP-DEL-SERVIDOR>`:3000

---

## 🌐 Configurar red local (LAN)

Para acceder desde otras computadoras de la misma red:

### Encontrar la IP del servidor

```bash
# Windows
ipconfig
# Buscar "Dirección IPv4" → ej: 192.168.1.15

# Linux/Mac
ip addr show
# o: hostname -I
```

### Actualizar APP_URL en .env

```env
APP_URL=http://192.168.1.15:3000
```

### Abrir el puerto en el firewall

```bash
# Windows (PowerShell como Administrador)
netsh advfirewall firewall add rule name="PQRS Puli" dir=in action=allow protocol=TCP localport=3000

# Linux (ufw)
sudo ufw allow 3000
```

### Acceso desde otras PCs

Los empleados acceden desde su navegador:
```
http://192.168.1.15:3000
```

---

## 🏃 Ejecutar como servicio (Windows - arranque automático)

### Con PM2 (recomendado)

```bash
npm install -g pm2
pm2 start backend/server.js --name "pqrs-puli"
pm2 startup
pm2 save
```

### Con NSSM (servicio Windows)

```bash
# Descargar NSSM desde https://nssm.cc
nssm install PQRSPuli "C:\Program Files\nodejs\node.exe" "C:\ruta\pqrs-puli\backend\server.js"
nssm start PQRSPuli
```

---

## 👥 Roles de usuario

| Rol | Permisos |
|-----|----------|
| **Administrador** | Crear solicitudes, asignar delegados, ver todas las solicitudes, gestionar usuarios, ver reportes |
| **Delegado** | Ver sus solicitudes asignadas, registrar respuestas |

---

## ⏱️ Plazos legales (Ley 1755 de 2015)

| Tipo | Días hábiles |
|------|-------------|
| Derecho de petición — interés general | 15 |
| Derecho de petición — documentos/información | 10 |
| Consulta / concepto jurídico | 30 |
| Acción de tutela | 10 |
| PQUR — Petición | 15 |
| PQUR — Queja o reclamo | 15 |
| PQUR — Solicitud de información | 10 |

> Los días hábiles se calculan de **lunes a viernes**, excluyendo **festivos nacionales colombianos** (Ley 51 de 1983 con traslados).

---

## 🔔 Notificaciones automáticas

El sistema envía correos automáticamente:

1. **Al crear una solicitud:** notifica al delegado y al ciudadano (si tiene correo)
2. **Recordatorios diarios (L-V 8:00 AM):** cuando quedan 5, 3, 2 o 1 día hábil
3. **Al vencer:** alerta urgente al delegado

---

## 🗄️ Estructura MongoDB

```
pqrs_puli/
├── usuarios         → Usuarios del sistema (admin, delegados)
├── tiposolicituds   → Tipos de solicitud y plazos legales
└── solicituds       → Solicitudes PQRS con semáforo y seguimiento
```

---

## 🔧 Comandos útiles MongoDB

```bash
# Conectar a MongoDB
mongosh

# Seleccionar base de datos
use pqrs_puli

# Ver solicitudes
db.solicituds.find().pretty()

# Ver usuarios
db.usuarios.find({}, {password: 0}).pretty()

# Backup
mongodump --db pqrs_puli --out backup/

# Restaurar
mongorestore --db pqrs_puli backup/pqrs_puli/
```

---

## 📞 Soporte técnico

**Desarrollador:** Andres Mauricio Araujo Cortes  
**Correo:** amac097@gmail.com  
**País:** Colombia  
**Año:** 2026
