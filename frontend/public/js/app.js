// =============================================
// PQRS Pulí — Frontend SPA
// API base configurada para red local
// =============================================

const API = window.location.origin + '/api';
let TOKEN = localStorage.getItem('pqrs_token');
let ME = null;
let TIPOS = [];
let USUARIOS_DEL = [];

// ── DÍAS HÁBILES (Colombia) ───────────────────────────
const FESTIVOS_FIJOS = ['01-01','05-01','07-20','08-07','12-08','12-25'];
const FESTIVOS_LUNES_BASE = ['01-06','03-19','06-29','08-15','10-12','11-01','11-11'];

function getPascua(año) {
  const a=año%19,b=Math.floor(año/100),c=año%100,d=Math.floor(b/4),e=b%4;
  const f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3);
  const h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4;
  const l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451);
  const mes=Math.floor((h+l-7*m+114)/31),dia=((h+l-7*m+114)%31)+1;
  return new Date(año,mes-1,dia);
}

function siguienteLunes(d) {
  const dt=new Date(d),dow=dt.getDay();
  if(dow===1)return dt;
  dt.setDate(dt.getDate()+(dow===0?1:8-dow));
  return dt;
}

const _festCache={};
function getFestivosAño(año){
  if(_festCache[año])return _festCache[año];
  const f=new Set();
  FESTIVOS_FIJOS.forEach(x=>f.add(`${año}-${x}`));
  FESTIVOS_LUNES_BASE.forEach(x=>{const l=siguienteLunes(new Date(`${año}-${x}`));f.add(l.toISOString().slice(0,10));});
  const p=getPascua(año);
  const jS=new Date(p);jS.setDate(p.getDate()-3);
  const vS=new Date(p);vS.setDate(p.getDate()-2);
  const asc=siguienteLunes(new Date(p.getTime()+39*86400000));
  const cor=siguienteLunes(new Date(p.getTime()+60*86400000));
  const sag=siguienteLunes(new Date(p.getTime()+68*86400000));
  [jS,vS,asc,cor,sag].forEach(d=>f.add(d.toISOString().slice(0,10)));
  _festCache[año]=f;
  return f;
}

function esDiaHabil(fecha){
  const d=new Date(fecha),dow=d.getDay();
  if(dow===0||dow===6)return false;
  return !getFestivosAño(d.getFullYear()).has(d.toISOString().slice(0,10));
}

function calcVencimiento(inicio, dias) {
  let cur=new Date(inicio),r=dias;
  while(r>0){cur.setDate(cur.getDate()+1);if(esDiaHabil(cur))r--;}
  return cur;
}

function diasRestantes(venc) {
  const hoy=new Date(),v=new Date(venc);
  if(hoy>v){let cur=new Date(v),c=0;cur.setDate(cur.getDate()+1);while(cur<=hoy){if(esDiaHabil(cur))c++;cur.setDate(cur.getDate()+1);}return -c;}
  let cur=new Date(hoy),c=0;cur.setDate(cur.getDate()+1);while(cur<=v){if(esDiaHabil(cur))c++;cur.setDate(cur.getDate()+1);}
  return c;
}

function getSemaforo(solicitud) {
  if(solicitud.estado==='respondida')return{color:'verde',label:'Respondida',pct:100};
  const r=diasRestantes(solicitud.fechaVencimiento);
  if(r<=0)return{color:'rojo',label:`Vencida hace ${Math.abs(r)} día(s)`,pct:100};
  const diasMax=solicitud.tipo?.diasHabiles||15;
  const fechaRad=new Date(solicitud.fechaRadicacion);
  const hoy=new Date();
  let trans=0,cur=new Date(fechaRad);cur.setDate(cur.getDate()+1);
  while(cur<=hoy){if(esDiaHabil(cur))trans++;cur.setDate(cur.getDate()+1);}
  const pct=Math.min(100,Math.round((trans/diasMax)*100));
  if(pct>=70)return{color:'amarillo',label:`${r} día(s) hábil(es)`,pct};
  return{color:'verde',label:`${r} día(s) hábil(es)`,pct};
}

// ── API HELPER ────────────────────────────────────────
async function api(path, opts={}) {
  const res = await fetch(API+path, {
    ...opts,
    headers: { 'Content-Type':'application/json', ...(TOKEN?{'Authorization':'Bearer '+TOKEN}:{}), ...opts.headers }
  });
  if(res.status===401){doLogout();return null;}
  const data = await res.json();
  if(!res.ok)throw new Error(data.error||'Error del servidor');
  return data;
}

// ── AUTH ──────────────────────────────────────────────
async function doLogin() {
  const correo = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-pass').value;
  document.getElementById('login-error').classList.add('hidden');
  try {
    const data = await api('/auth/login', { method:'POST', body: JSON.stringify({correo,password}) });
    TOKEN = data.token;
    ME = data.usuario;
    localStorage.setItem('pqrs_token', TOKEN);
    localStorage.setItem('pqrs_user', JSON.stringify(ME));
    iniciarApp();
  } catch(e) {
    document.getElementById('login-error').textContent = e.message;
    document.getElementById('login-error').classList.remove('hidden');
  }
}

function doLogout() {
  TOKEN = null; ME = null;
  localStorage.removeItem('pqrs_token');
  localStorage.removeItem('pqrs_user');
  document.getElementById('app').classList.add('hidden');
  document.getElementById('login-screen').classList.remove('hidden');
}

// ── INIT ──────────────────────────────────────────────
async function iniciarApp() {
  if(!ME){const u=localStorage.getItem('pqrs_user');if(u)ME=JSON.parse(u);else{doLogout();return;}}
  document.getElementById('login-screen').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  document.getElementById('sidebar-nombre').textContent = ME.nombre;
  document.getElementById('sidebar-rol').textContent = ME.rol==='admin'?'Administrador':'Delegado';
  document.getElementById('user-avatar').textContent = ME.nombre.charAt(0).toUpperCase();

  // Ocultar menú admin si es delegado
  if(ME.rol==='delegado') {
    document.querySelectorAll('.admin-only').forEach(el=>el.classList.add('hidden'));
    document.getElementById('nav-nueva').classList.add('hidden');
  }

  // Fecha de hoy
  document.getElementById('fecha-hoy').textContent = new Date().toLocaleDateString('es-CO',{weekday:'short',year:'numeric',month:'long',day:'numeric'});

  // Cargar catálogos
  try {
    TIPOS = await api('/admin/tipos') || [];
    USUARIOS_DEL = (await api('/admin/usuarios') || []).filter(u=>u.rol==='delegado');
  } catch(e) { TIPOS=[]; USUARIOS_DEL=[]; }

  // Escuchar nav
  document.getElementById('main-nav').addEventListener('click', e=>{
    const item = e.target.closest('.nav-item');
    if(item && item.dataset.view){e.preventDefault();showView(item.dataset.view);}
  });
  document.getElementById('btn-nueva').addEventListener('click',()=>showView('nueva'));

  // Enter en login
  document.getElementById('login-pass')?.addEventListener('keydown',e=>{if(e.key==='Enter')doLogin();});

  showView('dashboard');
}

// ── VISTAS ────────────────────────────────────────────
function showView(view) {
  document.querySelectorAll('.nav-item').forEach(el=>el.classList.toggle('active',el.dataset.view===view));
  const titles={dashboard:'Dashboard',solicitudes:'Solicitudes PQRS',nueva:'Nueva solicitud',usuarios:'Gestión de usuarios',tipos:'Tipos de solicitud',reportes:'Reportes y exportación'};
  const breadcrumbs={dashboard:'Inicio / Dashboard',solicitudes:'Inicio / Solicitudes',nueva:'Inicio / Solicitudes / Nueva',usuarios:'Inicio / Administración / Usuarios',tipos:'Inicio / Administración / Tipos',reportes:'Inicio / Reportes'};
  document.getElementById('page-title').textContent=titles[view]||view;
  document.getElementById('breadcrumb').textContent=breadcrumbs[view]||'';

  // Delegados no pueden ir a vistas admin
  if(ME.rol==='delegado'&&(view==='usuarios'||view==='tipos'||view==='nueva'))return;

  const area=document.getElementById('content-area');
  area.innerHTML='<div class="empty-state"><div class="empty-state-icon">⏳</div><div class="empty-state-text">Cargando...</div></div>';

  if(view==='dashboard')renderDashboard();
  else if(view==='solicitudes')renderSolicitudes();
  else if(view==='nueva')renderNueva();
  else if(view==='usuarios')renderUsuarios();
  else if(view==='tipos')renderTipos();
  else if(view==='reportes')renderReportes();
}

// ── DASHBOARD ─────────────────────────────────────────
async function renderDashboard() {
  const [stats,solicitudes] = await Promise.all([
    api('/solicitudes/stats'),
    api('/solicitudes')
  ]);
  if(!stats)return;
  const area = document.getElementById('content-area');
  area.innerHTML=`
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-label">Total solicitudes</div><div class="stat-val gris">${stats.total}</div></div>
      <div class="stat-card"><div class="stat-label">En proceso</div><div class="stat-val azul">${stats.enProceso}</div></div>
      <div class="stat-card"><div class="stat-label">Respondidas</div><div class="stat-val verde">${stats.respondidas}</div></div>
      <div class="stat-card"><div class="stat-label">En riesgo</div><div class="stat-val amarillo">${stats.enRiesgo}</div></div>
      <div class="stat-card"><div class="stat-label">Vencidas</div><div class="stat-val rojo">${stats.vencidas}</div></div>
    </div>
    <div class="card">
      <div class="card-header"><span class="card-title">Solicitudes recientes</span><button class="btn-secondary btn-sm" onclick="showView('solicitudes')">Ver todas</button></div>
      <div class="table-wrapper">${buildTable(solicitudes?.slice(0,8)||[], true)}</div>
    </div>
  `;
}

// ── SOLICITUDES ───────────────────────────────────────
async function renderSolicitudes() {
  const solicitudes = await api('/solicitudes');
  if(!solicitudes)return;
  const area = document.getElementById('content-area');
  area.innerHTML=`
    <div class="filters">
      <input class="search-box" id="search-box" placeholder="Buscar por radicado, ciudadano..." oninput="filtrarTabla()">
      <button class="filter-chip active" data-estado="todos" onclick="setFiltro(this,'todos')">Todas (${solicitudes.length})</button>
      <button class="filter-chip" data-estado="en_proceso" onclick="setFiltro(this,'en_proceso')">En proceso (${solicitudes.filter(s=>s.estado==='en_proceso').length})</button>
      <button class="filter-chip" data-estado="respondida" onclick="setFiltro(this,'respondida')">Respondidas (${solicitudes.filter(s=>s.estado==='respondida').length})</button>
      <button class="filter-chip" data-estado="vencida" onclick="setFiltro(this,'vencida')">Vencidas (${solicitudes.filter(s=>s.estado==='vencida'||getSemaforo(s).color==='rojo').length})</button>
      ${ME.rol==='admin'?`<button class="btn-primary btn-sm" style="margin-left:auto" onclick="showView('nueva')">+ Nueva</button>`:''}
    </div>
    <div class="card">
      <div class="table-wrapper" id="tabla-wrap">${buildTable(solicitudes, false)}</div>
    </div>
  `;
  window._allSolicitudes = solicitudes;
}

let _filtroEstado='todos';
function setFiltro(btn,estado){
  _filtroEstado=estado;
  document.querySelectorAll('.filter-chip').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  filtrarTabla();
}
function filtrarTabla(){
  const q=(document.getElementById('search-box')?.value||'').toLowerCase();
  let lista=window._allSolicitudes||[];
  if(_filtroEstado!=='todos')lista=lista.filter(s=>{
    if(_filtroEstado==='vencida')return s.estado==='vencida'||getSemaforo(s).color==='rojo';
    return s.estado===_filtroEstado;
  });
  if(q)lista=lista.filter(s=>s.radicado?.toLowerCase().includes(q)||s.ciudadano?.nombre?.toLowerCase().includes(q));
  document.getElementById('tabla-wrap').innerHTML=buildTable(lista,false);
}

function buildTable(lista, mini) {
  if(!lista.length)return`<div class="empty-state"><div class="empty-state-icon">📋</div><div class="empty-state-text">Sin solicitudes</div></div>`;
  const rows=lista.map(s=>{
    const sem=getSemaforo(s);
    const del=s.delegado?.nombre||'—';
    const tipo=s.tipo?.nombre||'—';
    return`<tr onclick="verDetalle('${s._id||s.id}')">
      <td><strong style="color:var(--azul)">${s.radicado}</strong></td>
      <td>${s.ciudadano?.nombre||'—'}</td>
      ${mini?'':` <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px">${tipo}</td>`}
      <td style="font-size:12px">${new Date(s.fechaRadicacion).toLocaleDateString('es-CO')}</td>
      <td style="font-size:12px">${del}</td>
      <td>${semBadge(s.estado,sem)}</td>
      <td>
        <div class="progress-wrap">
          <div class="progress-bar"><div class="progress-fill pf-${sem.color}" style="width:${sem.pct}%"></div></div>
          <span class="progress-label">${s.estado==='respondida'?'✓':sem.label}</span>
        </div>
      </td>
    </tr>`;
  }).join('');
  return`<table>
    <thead><tr>
      <th>Radicado</th><th>Ciudadano</th>
      ${mini?'':'<th>Tipo</th>'}
      <th>Fecha</th><th>Delegado</th><th>Estado</th><th style="min-width:160px">Semáforo</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function semBadge(estado,sem){
  if(estado==='respondida')return`<span class="badge badge-verde">✓ Respondida</span>`;
  if(sem.color==='rojo')return`<span class="badge badge-rojo"><span class="sem-dot sem-rojo"></span>Vencida</span>`;
  if(sem.color==='amarillo')return`<span class="badge badge-amarillo"><span class="sem-dot sem-amarillo"></span>En riesgo</span>`;
  return`<span class="badge badge-azul"><span class="sem-dot sem-verde"></span>En tiempo</span>`;
}

// ── NUEVA SOLICITUD ───────────────────────────────────
function renderNueva() {
  const tipoOpts=TIPOS.map(t=>`<option value="${t._id}">${t.nombre} (${t.diasHabiles} días hábiles)</option>`).join('');
  const delOpts=USUARIOS_DEL.map(u=>`<option value="${u._id}">${u.nombre} — ${u.area||''}</option>`).join('');
  document.getElementById('content-area').innerHTML=`
    <div class="form-card" style="max-width:780px">
      <div class="flag-strip" style="margin:-28px -28px 24px;border-radius:var(--radio-lg) var(--radio-lg) 0 0;"></div>

      <!-- SECCIÓN 1: IDENTIFICACIÓN -->
      <div class="form-section">
        <div class="form-section-title">Identificación del ciudadano</div>
        <div class="form-row3">
          <div class="form-group">
            <label class="form-label">Tipo de documento *</label>
            <select class="form-select" id="f-tipodoc">
              <option value="">— Seleccione —</option>
              <option value="CC">CC — Cédula de ciudadanía</option>
              <option value="TI">TI — Tarjeta de identidad</option>
              <option value="CE">CE — Cédula de extranjería</option>
              <option value="NIT">NIT — NIT empresa</option>
              <option value="PA">PA — Pasaporte</option>
              <option value="RC">RC — Registro civil</option>
              <option value="NUIP">NUIP — Número único de identidad</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Número de documento *</label>
            <input class="form-input" id="f-cedula" placeholder="Ej: 1234567890">
          </div>
          <div class="form-group">
            <label class="form-label">Nombre completo *</label>
            <input class="form-input" id="f-nombre" placeholder="Nombres y apellidos">
          </div>
        </div>
      </div>

      <!-- SECCIÓN 2: CONTACTO -->
      <div class="form-section">
        <div class="form-section-title">Datos de contacto y ubicación</div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Teléfono / celular *</label>
            <input class="form-input" id="f-tel" placeholder="Ej: 3001234567">
          </div>
          <div class="form-group">
            <label class="form-label">Correo electrónico (notificación)</label>
            <input class="form-input" id="f-correo" type="email" placeholder="correo@ejemplo.com">
            <div class="form-hint">Si no tiene correo, la respuesta se notificará de forma presencial</div>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Dirección de residencia</label>
            <input class="form-input" id="f-dir" placeholder="Calle, carrera, número">
          </div>
          <div class="form-group">
            <label class="form-label">Barrio / Vereda</label>
            <input class="form-input" id="f-barrio" placeholder="Ej: Vereda El Palmar">
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Municipio de residencia</label>
            <input class="form-input" id="f-municipio" placeholder="Ej: Pulí" value="Pulí">
          </div>
          <div class="form-group">
            <label class="form-label">Medio preferido de notificación</label>
            <select class="form-select" id="f-medionotif">
              <option value="correo_electronico">Correo electrónico</option>
              <option value="presencial">Presencial (retirar en alcaldía)</option>
              <option value="correo_postal">Correo postal / físico</option>
              <option value="telefono">Llamada telefónica</option>
            </select>
          </div>
        </div>
      </div>

      <!-- SECCIÓN 3: SOLICITUD -->
      <div class="form-section">
        <div class="form-section-title">Información de la solicitud</div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Tipo de solicitud *</label>
            <select class="form-select" id="f-tipo" onchange="actualizarPlazo()">
              <option value="">— Seleccione el tipo —</option>
              ${tipoOpts}
            </select>
            <div id="plazo-info" class="plazo-badge hidden">📅 Calculando plazo...</div>
          </div>
          <div class="form-group">
            <label class="form-label">Canal de entrada</label>
            <select class="form-select" id="f-canal">
              <option value="presencial">Presencial (ventanilla)</option>
              <option value="virtual">Virtual (plataforma / web)</option>
              <option value="correo_electronico">Correo electrónico</option>
              <option value="correo_fisico">Correo físico / postal</option>
              <option value="telefono">Telefónico</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Descripción completa de la solicitud *</label>
          <textarea class="form-textarea" id="f-desc" rows="6" placeholder="Describa de manera clara y detallada su solicitud, petición, queja, reclamo o denuncia. Incluya fechas, lugares y hechos relevantes..."></textarea>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Número de folios adjuntos</label>
            <input class="form-input" id="f-folios" type="number" min="0" value="0" placeholder="0">
            <div class="form-hint">Cantidad de páginas físicas que acompaña la solicitud</div>
          </div>
          <div class="form-group">
            <label class="form-label">¿Solicita reserva de identidad?</label>
            <select class="form-select" id="f-reserva">
              <option value="no">No — solicitud ordinaria</option>
              <option value="si">Sí — solicitud anónima (Art. 22 Ley 1755/2015)</option>
            </select>
          </div>
        </div>
      </div>

      <!-- SECCIÓN 4: ADJUNTOS -->
      <div class="form-section">
        <div class="form-section-title">Documentos adjuntos</div>
        <div class="form-group">
          <label class="form-label">Adjuntar archivo (PDF o Word, máx. 5 MB)</label>
          <div class="file-drop-zone" id="file-drop-zone" onclick="document.getElementById('f-archivo').click()" ondragover="fileDragOver(event)" ondrop="fileDrop(event)">
            <div class="file-drop-icon">📎</div>
            <div class="file-drop-text">Haga clic aquí o arrastre su archivo</div>
            <div class="file-drop-sub">PDF (.pdf) · Word (.doc, .docx) · Máximo 5 MB</div>
          </div>
          <input type="file" id="f-archivo" accept=".pdf,.doc,.docx" style="display:none" onchange="archivoSeleccionado(this)">
          <div id="file-preview" class="file-preview hidden"></div>
        </div>
        <div class="form-group">
          <label class="form-label">Descripción del anexo</label>
          <input class="form-input" id="f-anexo-desc" placeholder="Ej: Copia de la cédula, escritura, recibo de pago...">
        </div>
      </div>

      <!-- SECCIÓN 5: ASIGNACIÓN -->
      <div class="form-section">
        <div class="form-section-title">Asignación interna</div>
        <div class="form-group">
          <label class="form-label">Funcionario delegado para respuesta *</label>
          <select class="form-select" id="f-del">
            <option value="">— Seleccione el funcionario —</option>
            ${delOpts}
          </select>
        </div>
      </div>

      <div class="alerta-ley">⚖️ <strong>Ley 1755 de 2015:</strong> Al radicar la solicitud, el sistema notificará automáticamente al funcionario delegado y al ciudadano (si tiene correo registrado) con el número de radicado y el plazo legal de respuesta.</div>
      <div style="display:flex;gap:12px;justify-content:flex-end;margin-top:20px">
        <button class="btn-secondary" onclick="showView('solicitudes')">Cancelar</button>
        <button class="btn-verde" onclick="crearSolicitud()">✓ Radicar solicitud</button>
      </div>
    </div>
  `;
}

// Manejo de archivos
function fileDragOver(e){e.preventDefault();document.getElementById('file-drop-zone').style.borderColor='var(--azul)';}
function fileDrop(e){
  e.preventDefault();
  document.getElementById('file-drop-zone').style.borderColor='';
  const file=e.dataTransfer.files[0];
  if(file)procesarArchivo(file);
}
function archivoSeleccionado(input){if(input.files[0])procesarArchivo(input.files[0]);}
function procesarArchivo(file){
  const permitidos=['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
  if(!permitidos.includes(file.type)){showToast('Solo se permiten archivos PDF o Word','error');return;}
  if(file.size>5*1024*1024){showToast('El archivo supera los 5 MB','error');return;}
  window._archivoAdjunto=file;
  const preview=document.getElementById('file-preview');
  const ext=file.name.split('.').pop().toUpperCase();
  const size=(file.size/1024).toFixed(0);
  preview.innerHTML=`<span class="badge badge-azul">📄 ${ext}</span> <strong>${file.name}</strong> <span style="color:var(--gris-600)">(${size} KB)</span> <button onclick="quitarArchivo()" style="background:none;border:none;color:var(--rojo);cursor:pointer;margin-left:8px">✕ Quitar</button>`;
  preview.classList.remove('hidden');
  document.getElementById('file-drop-text') && (document.querySelector('.file-drop-text').textContent='Archivo seleccionado ✓');
}
function quitarArchivo(){window._archivoAdjunto=null;document.getElementById('file-preview').classList.add('hidden');document.getElementById('f-archivo').value='';}

function actualizarPlazo() {
  const tipoId=document.getElementById('f-tipo').value;
  const tipo=TIPOS.find(t=>t._id===tipoId);
  const info=document.getElementById('plazo-info');
  if(tipo){
    const venc=calcVencimiento(new Date(),tipo.diasHabiles);
    info.textContent=`📅 Plazo: ${tipo.diasHabiles} días hábiles — vence el ${venc.toLocaleDateString('es-CO',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}`;
    info.classList.remove('hidden');
  } else { info.classList.add('hidden'); }
}

async function crearSolicitud() {
  const tipodoc=document.getElementById('f-tipodoc').value;
  const nombre=document.getElementById('f-nombre').value.trim();
  const tipoId=document.getElementById('f-tipo').value;
  const desc=document.getElementById('f-desc').value.trim();
  const delId=document.getElementById('f-del').value;
  const cedula=document.getElementById('f-cedula').value.trim();
  if(!tipodoc){showToast('Seleccione el tipo de documento','error');return;}
  if(!cedula){showToast('Ingrese el número de documento','error');return;}
  if(!nombre||!tipoId||!desc||!delId){showToast('Complete los campos obligatorios (*)','error');return;}

  // Convertir archivo a base64 si existe
  let adjunto=null;
  if(window._archivoAdjunto){
    adjunto=await new Promise((res,rej)=>{
      const r=new FileReader();
      r.onload=()=>res({nombre:window._archivoAdjunto.name,tipo:window._archivoAdjunto.type,tamaño:window._archivoAdjunto.size,base64:r.result.split(',')[1]});
      r.onerror=rej;
      r.readAsDataURL(window._archivoAdjunto);
    });
  }

  const ciudadano={
    nombre,
    tipoDocumento: tipodoc,
    cedula,
    telefono:document.getElementById('f-tel').value,
    correo:document.getElementById('f-correo').value,
    direccion:document.getElementById('f-dir').value,
    barrio:document.getElementById('f-barrio').value,
    municipio:document.getElementById('f-municipio').value,
    medioNotificacion:document.getElementById('f-medionotif').value
  };
  const extras={
    canal:document.getElementById('f-canal').value,
    folios:parseInt(document.getElementById('f-folios').value)||0,
    reservaIdentidad:document.getElementById('f-reserva').value==='si',
    descripcionAnexo:document.getElementById('f-anexo-desc').value,
    adjunto
  };

  try {
    const sol=await api('/solicitudes',{method:'POST',body:JSON.stringify({tipoId,ciudadano,descripcion:desc,delegadoId:delId,...extras})});
    const tipo=TIPOS.find(t=>t._id===tipoId);
    const del=USUARIOS_DEL.find(u=>u._id===delId);
    window._archivoAdjunto=null;
    showModal(`
      <div class="modal-header"><span class="modal-title">Solicitud radicada exitosamente</span><button class="modal-close" onclick="closeModal()">×</button></div>
      <div class="modal-body">
        <div style="text-align:center;padding:16px 0 20px;">
          <div style="font-size:32px;font-weight:700;color:var(--azul);letter-spacing:2px">${sol.radicado}</div>
          <div style="font-size:12px;color:var(--gris-600);margin-top:4px">Número de radicado asignado</div>
        </div>
        <div class="detail-grid">
          <div class="detail-item"><div class="detail-item-label">Ciudadano</div><div class="detail-item-val">${nombre}</div></div>
          <div class="detail-item"><div class="detail-item-label">Documento</div><div class="detail-item-val">${tipodoc} ${cedula}</div></div>
          <div class="detail-item"><div class="detail-item-label">Tipo de solicitud</div><div class="detail-item-val">${tipo?.nombre||''}</div></div>
          <div class="detail-item"><div class="detail-item-label">Plazo legal</div><div class="detail-item-val" style="color:var(--rojo);font-weight:600">${tipo?.diasHabiles||''} días hábiles</div></div>
          <div class="detail-item"><div class="detail-item-label">Fecha vencimiento</div><div class="detail-item-val" style="color:var(--rojo);font-weight:600">${new Date(sol.fechaVencimiento).toLocaleDateString('es-CO',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}</div></div>
          <div class="detail-item"><div class="detail-item-label">Delegado</div><div class="detail-item-val">${del?.nombre||''}</div></div>
        </div>
        <div class="email-preview">
          <strong>Notificación enviada a:</strong> ${del?.correo||'delegado'} / ${tipo?.correoDestino||''}<br>
          ${ciudadano.correo?`<strong>Ciudadano notificado en:</strong> ${ciudadano.correo}`:'<em>Sin correo de ciudadano — notificación presencial</em>'}
          ${adjunto?`<br><strong>Archivo adjunto:</strong> ${adjunto.nombre}`:''}
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn-secondary" onclick="closeModal();showView('solicitudes')">Ver solicitudes</button>
        <button class="btn-primary" onclick="closeModal();renderNueva()">+ Otra solicitud</button>
      </div>
    `);
  } catch(e){showToast(e.message,'error');}
}

// ── DETALLE SOLICITUD ─────────────────────────────────
async function verDetalle(id) {
  try {
    const s = await api(`/solicitudes/${id}`);
    if(!s)return;
    const sem=getSemaforo(s);
    const tipo=s.tipo;
    const del=s.delegado;
    const puedeResponder=s.estado!=='respondida'&&(ME.rol==='admin'||(ME.rol==='delegado'&&del?._id===ME.id));
    showModal(`
      <div class="modal-header">
        <div>
          <div class="modal-title">${s.radicado}</div>
          <div style="font-size:11px;color:var(--gris-600);margin-top:2px">${tipo?.nombre||''}</div>
        </div>
        <button class="modal-close" onclick="closeModal()">×</button>
      </div>
      <div class="modal-body">
        ${semBadge(s.estado,sem)}
        <div class="sem-block mt-16">
          <div class="sem-title">Semáforo de tiempo</div>
          <div class="sem-row">
            <span class="sem-dot sem-${sem.color}"></span>
            <div class="progress-bar" style="flex:1"><div class="progress-fill pf-${sem.color}" style="width:${sem.pct}%"></div></div>
            <span class="progress-label">${sem.label}</span>
          </div>
        </div>
        <div class="detail-grid">
          <div class="detail-item"><div class="detail-item-label">Ciudadano</div><div class="detail-item-val">${s.ciudadano?.nombre||'—'}</div></div>
          <div class="detail-item"><div class="detail-item-label">Cédula</div><div class="detail-item-val">${s.ciudadano?.cedula||'—'}</div></div>
          <div class="detail-item"><div class="detail-item-label">Fecha radicación</div><div class="detail-item-val">${new Date(s.fechaRadicacion).toLocaleDateString('es-CO')}</div></div>
          <div class="detail-item"><div class="detail-item-label">Fecha vencimiento</div><div class="detail-item-val" style="color:var(--rojo);font-weight:500">${new Date(s.fechaVencimiento).toLocaleDateString('es-CO')}</div></div>
          <div class="detail-item"><div class="detail-item-label">Delegado</div><div class="detail-item-val">${del?.nombre||'—'}</div></div>
          <div class="detail-item"><div class="detail-item-label">Área</div><div class="detail-item-val">${del?.area||'—'}</div></div>
          <div class="detail-item"><div class="detail-item-label">Correo ciudadano</div><div class="detail-item-val">${s.ciudadano?.correo||'—'}</div></div>
          <div class="detail-item"><div class="detail-item-label">Teléfono</div><div class="detail-item-val">${s.ciudadano?.telefono||'—'}</div></div>
        </div>
        <div style="margin-bottom:8px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;color:var(--gris-600)">Descripción</div>
        <div class="desc-block">${s.descripcion}</div>
        ${s.estado==='respondida'&&s.respuesta?`
          <div style="margin-bottom:8px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;color:var(--verde)">Respuesta registrada</div>
          <div class="resp-block">${s.respuesta}</div>
          ${s.adjuntoRespuesta?`<div style="margin-bottom:16px;"><span class="badge badge-verde">📎 ${s.adjuntoRespuesta.nombre}</span> <span style="font-size:11px;color:var(--gris-600)">(adjunto enviado al ciudadano)</span></div>`:''}
        `:''}
        ${puedeResponder?`
          <div style="margin-bottom:8px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;color:var(--azul)">Registrar respuesta oficial</div>
          <textarea class="form-textarea" id="resp-text" rows="5" placeholder="Escriba aquí la respuesta oficial de la Alcaldía de Pulí..."></textarea>
          <div style="margin-top:12px;">
            <label class="form-label">Adjuntar documento de respuesta (PDF o Word, máx. 5 MB)</label>
            <div class="file-drop-zone" style="padding:16px" onclick="document.getElementById('resp-archivo').click()" ondragover="fileDragOver(event)" ondrop="fileDropResp(event)">
              <div class="file-drop-text" style="font-size:13px">📎 Clic aquí o arrastre el documento de respuesta</div>
              <div class="file-drop-sub">PDF · Word · Máximo 5 MB — Se enviará al ciudadano por correo</div>
            </div>
            <input type="file" id="resp-archivo" accept=".pdf,.doc,.docx" style="display:none" onchange="archivoRespSeleccionado(this)">
            <div id="resp-file-preview" class="file-preview hidden"></div>
          </div>
          <div class="alerta-ley mt-16">⚖️ Al guardar, la respuesta y el documento adjunto serán enviados automáticamente al correo del ciudadano.</div>
        `:''}
      </div>
      <div class="modal-footer">
        <button class="btn-secondary" onclick="closeModal()">Cerrar</button>
        ${puedeResponder?`<button class="btn-verde" onclick="guardarRespuesta('${s._id}')">✓ Guardar y notificar ciudadano</button>`:''}
      </div>
    `);
  } catch(e){showToast(e.message,'error');}
}

// Manejo archivo respuesta
function fileDropResp(e){e.preventDefault();const f=e.dataTransfer.files[0];if(f)procesarArchivoResp(f);}
function archivoRespSeleccionado(input){if(input.files[0])procesarArchivoResp(input.files[0]);}
function procesarArchivoResp(file){
  const permitidos=['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
  if(!permitidos.includes(file.type)){showToast('Solo PDF o Word','error');return;}
  if(file.size>5*1024*1024){showToast('El archivo supera los 5 MB','error');return;}
  window._archivoRespuesta=file;
  const prev=document.getElementById('resp-file-preview');
  const ext=file.name.split('.').pop().toUpperCase();
  const size=(file.size/1024).toFixed(0);
  prev.innerHTML=`<span class="badge badge-verde">📄 ${ext}</span> <strong>${file.name}</strong> <span style="color:var(--gris-600)">(${size} KB)</span> <button onclick="quitarArchivoResp()" style="background:none;border:none;color:var(--rojo);cursor:pointer;margin-left:8px">✕ Quitar</button>`;
  prev.classList.remove('hidden');
}
function quitarArchivoResp(){window._archivoRespuesta=null;document.getElementById('resp-file-preview').classList.add('hidden');document.getElementById('resp-archivo').value='';}

async function guardarRespuesta(id) {
  const texto=document.getElementById('resp-text')?.value.trim();
  if(!texto){showToast('Escriba la respuesta antes de guardar','error');return;}

  let adjunto=null;
  if(window._archivoRespuesta){
    adjunto=await new Promise((res,rej)=>{
      const r=new FileReader();
      r.onload=()=>res({nombre:window._archivoRespuesta.name,tipo:window._archivoRespuesta.type,tamaño:window._archivoRespuesta.size,base64:r.result.split(',')[1]});
      r.onerror=rej;
      r.readAsDataURL(window._archivoRespuesta);
    });
  }

  try {
    await api(`/solicitudes/${id}/responder`,{method:'PATCH',body:JSON.stringify({respuesta:texto,adjunto})});
    window._archivoRespuesta=null;
    closeModal();
    showToast('Respuesta guardada y enviada al ciudadano','success');
    showView('solicitudes');
  } catch(e){showToast(e.message,'error');}
}

// ── USUARIOS ──────────────────────────────────────────
async function renderUsuarios() {
  const usuarios=await api('/admin/usuarios');
  if(!usuarios)return;
  const rows=usuarios.map(u=>`<tr>
    <td>${u.nombre}</td>
    <td><span class="badge ${u.rol==='admin'?'badge-azul':'badge-gris'}">${u.rol==='admin'?'Administrador':'Delegado'}</span></td>
    <td style="font-size:12px">${u.correo}</td>
    <td style="font-size:12px">${u.area||'—'}</td>
    <td><span class="badge ${u.activo?'badge-verde':'badge-rojo'}">${u.activo?'Activo':'Inactivo'}</span></td>
    <td><button class="btn-secondary btn-sm" onclick="editUsuario('${u._id}','${u.nombre}','${u.correo}','${u.rol}','${u.area||''}')">Editar</button></td>
  </tr>`).join('');
  document.getElementById('content-area').innerHTML=`
    <div style="display:flex;justify-content:flex-end;margin-bottom:14px">
      <button class="btn-primary" onclick="nuevoUsuarioModal()">+ Nuevo usuario</button>
    </div>
    <div class="card">
      <div class="card-header"><span class="card-title">Usuarios del sistema</span></div>
      <div class="table-wrapper">
        <table><thead><tr><th>Nombre</th><th>Rol</th><th>Correo</th><th>Área</th><th>Estado</th><th></th></tr></thead>
        <tbody>${rows}</tbody></table>
      </div>
    </div>`;
}

function nuevoUsuarioModal(){
  showModal(`
    <div class="modal-header"><span class="modal-title">Nuevo usuario</span><button class="modal-close" onclick="closeModal()">×</button></div>
    <div class="modal-body">
      <div class="form-group"><label class="form-label">Nombre completo</label><input class="form-input" id="nu-nom"></div>
      <div class="form-group"><label class="form-label">Correo institucional</label><input class="form-input" id="nu-cor" type="email" placeholder="correo@puli-cundinamarca.gov.co"></div>
      <div class="form-group"><label class="form-label">Contraseña inicial</label><input class="form-input" id="nu-pass" type="password"></div>
      <div class="form-row">
        <div class="form-group"><label class="form-label">Rol</label><select class="form-select" id="nu-rol"><option value="delegado">Delegado</option><option value="admin">Administrador</option></select></div>
        <div class="form-group"><label class="form-label">Área / Dependencia</label><input class="form-input" id="nu-area"></div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn-secondary" onclick="closeModal()">Cancelar</button>
      <button class="btn-primary" onclick="guardarNuevoUsuario()">Crear usuario</button>
    </div>
  `);
}

async function guardarNuevoUsuario(){
  const nombre=document.getElementById('nu-nom').value.trim();
  const correo=document.getElementById('nu-cor').value.trim();
  const password=document.getElementById('nu-pass').value;
  const rol=document.getElementById('nu-rol').value;
  const area=document.getElementById('nu-area').value.trim();
  if(!nombre||!correo||!password){showToast('Complete todos los campos','error');return;}
  try{
    await api('/admin/usuarios',{method:'POST',body:JSON.stringify({nombre,correo,password,rol,area})});
    closeModal();showToast('Usuario creado','success');renderUsuarios();
  }catch(e){showToast(e.message,'error');}
}

function editUsuario(id,nombre,correo,rol,area){
  showModal(`
    <div class="modal-header"><span class="modal-title">Editar usuario</span><button class="modal-close" onclick="closeModal()">×</button></div>
    <div class="modal-body">
      <div class="form-group"><label class="form-label">Nombre</label><input class="form-input" id="eu-nom" value="${nombre}"></div>
      <div class="form-group"><label class="form-label">Correo</label><input class="form-input" id="eu-cor" value="${correo}"></div>
      <div class="form-row">
        <div class="form-group"><label class="form-label">Rol</label><select class="form-select" id="eu-rol"><option value="delegado" ${rol==='delegado'?'selected':''}>Delegado</option><option value="admin" ${rol==='admin'?'selected':''}>Administrador</option></select></div>
        <div class="form-group"><label class="form-label">Área</label><input class="form-input" id="eu-area" value="${area}"></div>
      </div>
      <div class="form-group"><label class="form-label">Nueva contraseña (dejar vacío para no cambiar)</label><input class="form-input" id="eu-pass" type="password" placeholder="••••••••"></div>
    </div>
    <div class="modal-footer">
      <button class="btn-secondary" onclick="closeModal()">Cancelar</button>
      <button class="btn-primary" onclick="guardarEditUsuario('${id}')">Guardar cambios</button>
    </div>
  `);
}

async function guardarEditUsuario(id){
  const body={nombre:document.getElementById('eu-nom').value,correo:document.getElementById('eu-cor').value,rol:document.getElementById('eu-rol').value,area:document.getElementById('eu-area').value};
  const pass=document.getElementById('eu-pass').value;
  if(pass)body.password=pass;
  try{await api(`/admin/usuarios/${id}`,{method:'PATCH',body:JSON.stringify(body)});closeModal();showToast('Usuario actualizado','success');renderUsuarios();}
  catch(e){showToast(e.message,'error');}
}

// ── TIPOS ─────────────────────────────────────────────
async function renderTipos(){
  const tipos=await api('/admin/tipos');
  if(!tipos)return;
  const catLabel={derecho_peticion:'Derecho de petición',tutela:'Acción de tutela',pqur:'PQUR'};
  const rows=tipos.map(t=>`<tr>
    <td><strong>${t.codigo}</strong></td>
    <td>${t.nombre}</td>
    <td><span class="badge badge-azul">${catLabel[t.categoria]||t.categoria}</span></td>
    <td><span class="badge badge-amarillo">⏱ ${t.diasHabiles} días hábiles</span></td>
    <td style="font-size:11px;color:var(--gris-600)">${t.correoDestino}</td>
    <td style="font-size:11px;color:var(--gris-600)">${t.descripcionLegal||'—'}</td>
  </tr>`).join('');
  document.getElementById('content-area').innerHTML=`
    <div class="card">
      <div class="card-header"><span class="card-title">Tipos de solicitud — Ley 1755 de 2015</span></div>
      <div class="table-wrapper">
        <table><thead><tr><th>Código</th><th>Nombre</th><th>Categoría</th><th>Plazo legal</th><th>Correo destino</th><th>Base legal</th></tr></thead>
        <tbody>${rows}</tbody></table>
      </div>
    </div>
    <div style="margin-top:14px;font-size:12px;color:var(--gris-600);padding:0 4px">
      Los plazos son calculados en días hábiles colombianos (lunes a viernes, excluyendo festivos nacionales según la Ley 51 de 1983 y el decreto de traslados vigente).
    </div>`;
}

// ── MODAL ─────────────────────────────────────────────
function showModal(html){
  document.getElementById('modal-box').innerHTML=html;
  document.getElementById('modal-overlay').classList.remove('hidden');
}
function closeModal(e){
  if(e&&e.target!==document.getElementById('modal-overlay'))return;
  document.getElementById('modal-overlay').classList.add('hidden');
}

// ── TOAST ─────────────────────────────────────────────
function showToast(msg,type=''){
  const t=document.getElementById('toast');
  t.textContent=msg;t.className='toast'+(type?' '+type:'');
  t.classList.remove('hidden');
  setTimeout(()=>t.classList.add('hidden'),3500);
}

// ── TABS LOGIN ────────────────────────────────────────
function switchTab(tab) {
  document.querySelectorAll('.ltab').forEach(b=>b.classList.remove('active'));
  document.querySelectorAll('.login-body').forEach(d=>d.classList.add('hidden'));
  document.querySelector(`.ltab:nth-child(${tab==='login'?1:2})`).classList.add('active');
  document.getElementById(`tab-${tab}`).classList.remove('hidden');
}

// ── CONSULTA PÚBLICA CIUDADANA ────────────────────────
async function consultarRadicado() {
  const raw = document.getElementById('consulta-radicado').value.trim().toUpperCase();
  document.getElementById('consulta-error').classList.add('hidden');
  document.getElementById('consulta-resultado').classList.add('hidden');
  if (!raw) { showToast('Ingrese el número de radicado','error'); return; }
  try {
    const res = await fetch(`${API}/solicitudes/publico/${encodeURIComponent(raw)}`);
    if (!res.ok) { document.getElementById('consulta-error').classList.remove('hidden'); return; }
    const s = await res.json();
    const sem = getSemaforo(s);
    const colorSem = sem.color==='verde'?'#27AE60':sem.color==='amarillo'?'#E6A817':'#C0392B';
    const venc = new Date(s.fechaVencimiento).toLocaleDateString('es-CO',{year:'numeric',month:'long',day:'numeric'});
    document.getElementById('consulta-resultado').innerHTML = `
      <div class="consulta-card">
        <div class="consulta-radicado">${s.radicado}</div>
        <div style="margin-bottom:10px">
          <span class="badge" style="background:${colorSem}20;color:${colorSem};font-size:12px">
            <span style="width:8px;height:8px;border-radius:50%;background:${colorSem};display:inline-block;margin-right:4px"></span>
            ${sem.label}
          </span>
          &nbsp;
          <span class="badge badge-gris">${s.estado==='respondida'?'Respondida':'En proceso'}</span>
        </div>
        <table style="width:100%;font-size:12px;border-collapse:collapse">
          <tr><td style="color:#6B7280;padding:3px 0;width:45%">Tipo de solicitud</td><td><strong>${s.tipo?.nombre||'—'}</strong></td></tr>
          <tr><td style="color:#6B7280;padding:3px 0">Fecha de radicación</td><td>${new Date(s.fechaRadicacion).toLocaleDateString('es-CO')}</td></tr>
          <tr><td style="color:#6B7280;padding:3px 0">Fecha límite de respuesta</td><td style="color:#C0392B;font-weight:600">${venc}</td></tr>
          <tr><td style="color:#6B7280;padding:3px 0">Plazo legal</td><td>${s.tipo?.diasHabiles||'—'} días hábiles</td></tr>
          ${s.estado==='respondida'?`<tr><td style="color:#006633;padding:3px 0;font-weight:600">Fecha de respuesta</td><td style="color:#006633;font-weight:600">${new Date(s.fechaRespuesta).toLocaleDateString('es-CO')}</td></tr>`:''}
        </table>
        ${s.estado==='respondida'&&s.respuesta?`<div style="margin-top:12px;background:#E6F5EC;border-left:3px solid #006633;padding:10px 12px;border-radius:0 6px 6px 0;font-size:12px;color:#004D26;line-height:1.6"><strong>Respuesta:</strong><br>${s.respuesta}</div>`:''}
        <div style="margin-top:12px;font-size:11px;color:#6B7280;border-top:1px solid #E0E4EA;padding-top:10px">
          Alcaldía Municipal de Pulí, Cundinamarca — Sistema PQRS<br>
          Ley 1755 de 2015 · Desarrollado por Andres Mauricio Araujo Cortes
        </div>
      </div>`;
    document.getElementById('consulta-resultado').classList.remove('hidden');
  } catch(e) {
    document.getElementById('consulta-error').classList.remove('hidden');
  }
}

// ── REPORTES ──────────────────────────────────────────
async function renderReportes() {
  document.getElementById('content-area').innerHTML=`
    <div class="reporte-opciones">
      <div class="reporte-card" onclick="generarReporte('todas')">
        <div class="reporte-icono">📄</div>
        <div class="reporte-titulo">Todas las solicitudes</div>
        <div class="reporte-desc">Reporte completo en PDF con todas las PQRS</div>
      </div>
      <div class="reporte-card" onclick="generarReporte('en_proceso')">
        <div class="reporte-icono">⏳</div>
        <div class="reporte-titulo">En proceso</div>
        <div class="reporte-desc">Solo solicitudes pendientes de respuesta</div>
      </div>
      <div class="reporte-card" onclick="generarReporte('vencidas')">
        <div class="reporte-icono">🔴</div>
        <div class="reporte-titulo">Vencidas</div>
        <div class="reporte-desc">Solicitudes que superaron el plazo legal</div>
      </div>
    </div>
    <div class="card">
      <div class="card-header"><span class="card-title">Vista previa — seleccione un tipo de reporte arriba</span></div>
      <div id="reporte-preview" style="padding:32px;text-align:center;color:var(--gris-600)">
        Seleccione una opción para generar el reporte
      </div>
    </div>`;
}

async function generarReporte(tipo) {
  const solicitudes = await api('/solicitudes') || [];
  let lista = solicitudes;
  if (tipo==='en_proceso') lista = solicitudes.filter(s=>s.estado==='en_proceso');
  if (tipo==='vencidas') lista = solicitudes.filter(s=>getSemaforo(s).color==='rojo');

  const hoy = new Date().toLocaleDateString('es-CO',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
  const titulos = {todas:'Reporte General de Solicitudes PQRS', en_proceso:'Solicitudes en Proceso', vencidas:'Solicitudes Vencidas'};

  const filas = lista.map(s=>{
    const sem=getSemaforo(s);
    const colores={verde:'#006633',amarillo:'#7A5800',rojo:'#C0392B'};
    return `<tr style="border-bottom:1px solid #eee">
      <td style="padding:7px 8px;font-size:11px;font-weight:600;color:#004A99">${s.radicado}</td>
      <td style="padding:7px 8px;font-size:11px">${s.ciudadano?.nombre||'—'}</td>
      <td style="padding:7px 8px;font-size:10px">${s.tipo?.nombre||'—'}</td>
      <td style="padding:7px 8px;font-size:11px">${new Date(s.fechaRadicacion).toLocaleDateString('es-CO')}</td>
      <td style="padding:7px 8px;font-size:11px;color:#C0392B">${new Date(s.fechaVencimiento).toLocaleDateString('es-CO')}</td>
      <td style="padding:7px 8px;font-size:11px">${s.delegado?.nombre||'—'}</td>
      <td style="padding:7px 8px;font-size:11px;color:${colores[sem.color]};font-weight:600">${sem.color==='verde'?'En tiempo':sem.color==='amarillo'?'En riesgo':'Vencida'}</td>
    </tr>`;
  }).join('');

  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">
  <style>
    body{font-family:Arial,sans-serif;margin:0;padding:20px;color:#1F2937}
    .header{background:linear-gradient(135deg,#004A99,#006633);color:#fff;padding:20px 24px;border-radius:8px;margin-bottom:20px;display:flex;align-items:center;gap:16px}
    .header-text h1{font-size:16px;margin:0 0 4px}
    .header-text p{font-size:12px;margin:0;opacity:0.8}
    .meta{display:flex;gap:20px;margin-bottom:16px;font-size:12px;color:#6B7280}
    .meta span{background:#F0F2F5;padding:4px 10px;border-radius:4px}
    table{width:100%;border-collapse:collapse}
    thead th{background:#003070;color:#fff;padding:8px;font-size:10px;text-align:left;letter-spacing:0.5px;text-transform:uppercase}
    tbody tr:nth-child(even){background:#F8F9FA}
    .footer{margin-top:20px;font-size:10px;color:#6B7280;text-align:center;border-top:1px solid #E0E4EA;padding-top:10px}
  </style></head><body>
  <div class="header">
    <div class="header-text">
      <h1>Alcaldía Municipal de Pulí, Cundinamarca</h1>
      <p>${titulos[tipo]} — Generado el ${hoy}</p>
    </div>
  </div>
  <div class="meta">
    <span>Total: <strong>${lista.length}</strong> solicitudes</span>
    <span>Respondidas: <strong>${lista.filter(s=>s.estado==='respondida').length}</strong></span>
    <span>Vencidas: <strong>${lista.filter(s=>getSemaforo(s).color==='rojo').length}</strong></span>
  </div>
  <table>
    <thead><tr><th>Radicado</th><th>Ciudadano</th><th>Tipo</th><th>Fecha rad.</th><th>Vence</th><th>Delegado</th><th>Estado</th></tr></thead>
    <tbody>${filas}</tbody>
  </table>
  <div class="footer">
    Sistema PQRS — Alcaldía Municipal de Pulí, Cundinamarca · Ley 1755 de 2015<br>
    Desarrollado por: Andres Mauricio Araujo Cortes · amac097@gmail.com · Colombia 2026
  </div>
  </body></html>`;

  const win = window.open('','_blank');
  win.document.write(html);
  win.document.close();
  setTimeout(()=>win.print(), 600);
}

// ── INICIO ────────────────────────────────────────────
document.addEventListener('DOMContentLoaded',()=>{
  document.getElementById('login-pass')?.addEventListener('keydown',e=>{if(e.key==='Enter')doLogin();});
  document.getElementById('consulta-radicado')?.addEventListener('keydown',e=>{if(e.key==='Enter')consultarRadicado();});
  if(TOKEN){iniciarApp();}
});
