// Festivos Colombia (generados hasta 2030)
// Fuente: Ley 51 de 1983, traslado de festivos a lunes
const FESTIVOS_FIJOS = [
  '01-01', // Año Nuevo
  '05-01', // Día del Trabajo
  '07-20', // Independencia
  '08-07', // Batalla de Boyacá
  '12-08', // Inmaculada Concepción
  '12-25', // Navidad
];

// Festivos que se trasladan al lunes siguiente
const FESTIVOS_LUNES = [
  '01-06', // Reyes Magos
  '03-19', // San José
  '06-29', // San Pedro y San Pablo
  '08-15', // Asunción
  '10-12', // Día de la Raza
  '11-01', // Todos los Santos
  '11-11', // Independencia de Cartagena
];

// Festivos que dependen de Semana Santa (relativos al Domingo de Pascua)
function getPascua(año) {
  const a = año % 19;
  const b = Math.floor(año / 100);
  const c = año % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(año, mes - 1, dia);
}

function siguienteLunes(fecha) {
  const d = new Date(fecha);
  const dow = d.getDay();
  if (dow === 1) return d;
  const diff = dow === 0 ? 1 : 8 - dow;
  d.setDate(d.getDate() + diff);
  return d;
}

function getFestivos(año) {
  const festivos = new Set();

  // Fijos
  FESTIVOS_FIJOS.forEach(f => festivos.add(`${año}-${f}`));

  // Trasladados al lunes
  FESTIVOS_LUNES.forEach(f => {
    const base = new Date(`${año}-${f}`);
    const lunes = siguienteLunes(base);
    festivos.add(lunes.toISOString().slice(0, 10));
  });

  // Relativos a Semana Santa
  const pascua = getPascua(año);
  const juevesS = new Date(pascua); juevesS.setDate(pascua.getDate() - 3);
  const viernesS = new Date(pascua); viernesS.setDate(pascua.getDate() - 2);
  const ascension = siguienteLunes(new Date(pascua.getTime() + 39 * 86400000));
  const corpusChristi = siguienteLunes(new Date(pascua.getTime() + 60 * 86400000));
  const sagradoCorazon = siguienteLunes(new Date(pascua.getTime() + 68 * 86400000));

  [juevesS, viernesS, ascension, corpusChristi, sagradoCorazon].forEach(d => {
    festivos.add(d.toISOString().slice(0, 10));
  });

  return festivos;
}

// Cache de festivos por año
const _cache = {};
function getFestivosAño(año) {
  if (!_cache[año]) _cache[año] = getFestivos(año);
  return _cache[año];
}

function esDiaHabil(fecha) {
  const d = new Date(fecha);
  const dow = d.getDay();
  if (dow === 0 || dow === 6) return false;
  const iso = d.toISOString().slice(0, 10);
  const año = d.getFullYear();
  return !getFestivosAño(año).has(iso);
}

function calcularFechaVencimiento(fechaInicio, diasHabiles) {
  let cur = new Date(fechaInicio);
  let restante = diasHabiles;
  while (restante > 0) {
    cur.setDate(cur.getDate() + 1);
    if (esDiaHabil(cur)) restante--;
  }
  return cur;
}

function diasHabilesTranscurridos(fechaInicio, hasta) {
  const fin = hasta ? new Date(hasta) : new Date();
  let cur = new Date(fechaInicio);
  cur.setDate(cur.getDate() + 1);
  let cont = 0;
  while (cur <= fin) {
    if (esDiaHabil(cur)) cont++;
    cur.setDate(cur.getDate() + 1);
  }
  return cont;
}

function diasHabilesRestantes(fechaVencimiento) {
  const hoy = new Date();
  const venc = new Date(fechaVencimiento);
  if (hoy > venc) {
    let cur = new Date(venc);
    cur.setDate(cur.getDate() + 1);
    let cont = 0;
    while (cur <= hoy) {
      if (esDiaHabil(cur)) cont++;
      cur.setDate(cur.getDate() + 1);
    }
    return -cont;
  }
  let cur = new Date(hoy);
  cur.setDate(cur.getDate() + 1);
  let cont = 0;
  while (cur <= venc) {
    if (esDiaHabil(cur)) cont++;
    cur.setDate(cur.getDate() + 1);
  }
  return cont;
}

function getSemaforo(solicitud) {
  if (solicitud.estado === 'respondida') return { color: 'verde', label: 'Respondida', porcentaje: 100 };
  const restantes = diasHabilesRestantes(solicitud.fechaVencimiento);
  if (restantes <= 0) return { color: 'rojo', label: `Vencida hace ${Math.abs(restantes)} día(s) hábil(es)`, porcentaje: 100 };
  const tipo = solicitud.tipo;
  const diasMax = tipo ? tipo.diasHabiles : 15;
  const transcurridos = diasHabilesTranscurridos(solicitud.fechaRadicacion);
  const pct = Math.min(100, Math.round((transcurridos / diasMax) * 100));
  if (pct >= 70) return { color: 'amarillo', label: `${restantes} día(s) hábil(es) restantes`, porcentaje: pct };
  return { color: 'verde', label: `${restantes} día(s) hábil(es) restantes`, porcentaje: pct };
}

module.exports = { esDiaHabil, calcularFechaVencimiento, diasHabilesTranscurridos, diasHabilesRestantes, getSemaforo };
