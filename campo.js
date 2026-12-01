// campo.js
// Aplicaciones e insumos, riego y clima.
// Se carga ANTES de app.js; app.js llama a iniciarCampo() al arrancar.
// Usa las utilidades de app.js ($, datos, guardar, crear, etc.).

const TIPOS_INSUMO = ['Fertilizante', 'Herbicida', 'Insecticida / plaguicida', 'Fungicida', 'Otro'];

// porHa = unidad que permite calcular el total con la superficie tratada
const UNIDADES_DOSIS = [
  { v: 'kg/ha', porHa: 'kg' },
  { v: 'L/ha', porHa: 'L' },
  { v: 'g/ha', porHa: 'g' },
  { v: 'mL/ha', porHa: 'mL' },
  { v: 'mL por 20 L de agua', porHa: '' },
  { v: 'g por 20 L de agua', porHa: '' },
  { v: 'mL por 100 L de agua', porHa: '' },
  { v: 'g por 100 L de agua', porHa: '' }
];

// ---------- Utilidades ----------
function numero(n) {
  return n.toLocaleString('es-MX', { maximumFractionDigits: 2 });
}

function parcelas() {
  return datos.cuentas.filter((c) => c.tipo === 'parcela');
}

function llenarSelectParcelas(select, primera) {
  const anterior = select.value;
  select.innerHTML = '';
  select.appendChild(crearOpcion('', primera));
  parcelas().forEach((c) => select.appendChild(crearOpcion(c.id, c.nombre + ' (' + c.titular + ')')));
  if (Array.from(select.options).some((o) => o.value === anterior)) select.value = anterior;
}

// Registros de una lista que pasan los filtros de la pestaña Campo
function filtrarCampo(registros) {
  const parcela = $('campoFiltroParcela').value;
  const ciclo = buscarCiclo($('campoFiltroCiclo').value);
  return registros.filter((r) =>
    (!parcela || r.cuentaId === parcela) && (!ciclo || enCiclo(r, ciclo)));
}

function botonBorrar(pregunta, alBorrar) {
  const b = crear('button', 'btn-mini rojo', 'Borrar');
  b.type = 'button';
  b.addEventListener('click', () => {
    if (!confirm(pregunta)) return;
    alBorrar();
    guardar();
    mostrarCampo();
    mostrarAgenda();
  });
  return b;
}

function descargarCSV(filas, nombre) {
  const comillas = (t) => {
    let s = String(t === undefined || t === null ? '' : t);
    if (/^[=+\-@]/.test(s)) s = "'" + s; // que Excel no lo tome como fórmula
    return '"' + s.replace(/"/g, '""') + '"';
  };
  const texto = filas.map((f) => f.map(comillas).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob(['﻿' + texto], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ---------- Aplicaciones e insumos ----------
// Total de producto usado, solo si la dosis es por hectárea y hay superficie
function totalAplicado(a) {
  const u = UNIDADES_DOSIS.find((x) => x.v === a.dosisUnidad);
  if (!u || !u.porHa || !(a.superficie > 0)) return '';
  return `${numero(a.dosis * a.superficie)} ${u.porHa}`;
}

function mostrarAplicaciones() {
  const regs = filtrarCampo(datos.aplicaciones)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id.localeCompare(a.id));
  const ul = $('listaAplicaciones');
  ul.innerHTML = '';
  regs.forEach((a) => {
    const li = crear('li', 'labor');
    const titulo = crear('div', 'cat', a.producto);
    titulo.appendChild(crear('span', 'tag', a.tipo));
    li.appendChild(titulo);
    li.appendChild(crear('div', 'detalle',
      [formatearFecha(a.fecha), nombreCuenta(a.cuentaId), 'Aplicó: ' + a.quien].join(' · ')));
    let dosis = `Dosis: ${numero(a.dosis)} ${a.dosisUnidad}`;
    if (a.superficie > 0) dosis += ` · Superficie: ${numero(a.superficie)} ha`;
    if (totalAplicado(a)) dosis += ` · Total: ${totalAplicado(a)}`;
    li.appendChild(crear('div', 'detalle', dosis));
    if (a.nota) li.appendChild(crear('div', 'detalle', a.nota));
    const botones = crear('div', 'botones');
    botones.appendChild(botonBorrar(`¿Borrar la aplicación de "${a.producto}"?`, () => {
      datos.aplicaciones = datos.aplicaciones.filter((x) => x.id !== a.id);
    }));
    li.appendChild(botones);
    ul.appendChild(li);
  });
  $('vacioAplicaciones').hidden = regs.length > 0;

  // Sugerencias de productos y personas ya escritos
  llenarSugerencias('listaProductos', datos.aplicaciones.map((a) => a.producto));
  llenarSugerencias('listaPersonas',
    datos.aplicaciones.map((a) => a.quien).concat(datos.riegos.map((r) => r.quien)));
}

function llenarSugerencias(id, valores) {
  const lista = $(id);
  lista.innerHTML = '';
  Array.from(new Set(valores.filter(Boolean))).sort().forEach((v) => lista.appendChild(crearOpcion(v, v)));
}

function guardarAplicacion(e) {
  e.preventDefault();
  const cuentaId = $('aplParcela').value;
  const producto = $('aplProducto').value.trim();
  const quien = $('aplQuien').value.trim();
  const dosis = parseFloat($('aplDosis').value);
  const fecha = $('aplFecha').value;
  if (!cuentaId) { $('aplParcela').focus(); return; }
  if (!producto) { $('aplProducto').focus(); return; }
  if (!(dosis > 0)) { $('aplDosis').focus(); return; }
  if (!quien) { $('aplQuien').focus(); return; }
  if (fecha > hoy()) {
    alert('Aquí se anota lo que ya se aplicó. Para planearlo, usa la Agenda.');
    return;
  }

  datos.aplicaciones.push({
    id: String(Date.now()),
    cuentaId: cuentaId,
    fecha: fecha,
    tipo: $('aplTipo').value,
    producto: producto,
    dosis: dosis,
    dosisUnidad: $('aplUnidad').value,
    superficie: parseFloat($('aplSuperficie').value) || 0,
    quien: quien,
    nota: $('aplNota').value.trim()
  });
  guardar();
  ['aplProducto', 'aplDosis', 'aplNota'].forEach((id) => { $(id).value = ''; });
  verEnFiltros(cuentaId, fecha);
  mostrarCampo();
  avisarEn('avisoAplicacion', 'Aplicación guardada');
}

// Si los filtros ocultan lo recién guardado, los quitamos
function verEnFiltros(cuentaId, fecha) {
  const parcela = $('campoFiltroParcela');
  if (parcela.value && parcela.value !== cuentaId) parcela.value = '';
  const ciclo = buscarCiclo($('campoFiltroCiclo').value);
  if (ciclo && !enCiclo({ fecha: fecha }, ciclo)) $('campoFiltroCiclo').value = '';
}

function avisarEn(id, texto) {
  $(id).textContent = texto;
  setTimeout(() => { $(id).textContent = ''; }, 2500);
}

// ---------- Riego ----------
// Litros por segundo × horas × 3.6 = metros cúbicos
function aguaDeCaudal(caudal, horas) {
  return caudal > 0 && horas > 0 ? Math.round(caudal * horas * 3.6 * 100) / 100 : 0;
}

// El dato escrito en m³ manda; si no hay, se calcula con el caudal
function aguaRiego(r) {
  return r.volumen > 0 ? r.volumen : aguaDeCaudal(r.caudal, r.horas);
}

function textoRiego(r) {
  const partes = [];
  if (r.hora) partes.push('Inicia ' + r.hora);
  if (r.horas > 0) partes.push(numero(r.horas) + ' h');
  if (r.quien) partes.push('Regador: ' + r.quien);
  const agua = aguaRiego(r);
  if (agua > 0) {
    partes.push(`${r.hecho ? 'Agua' : 'Agua estimada'}: ${numero(agua)} m³` +
      (r.volumen > 0 ? '' : ' (calculada)'));
  }
  if (r.nota) partes.push(r.nota);
  return partes.join(' · ');
}

function marcarRiegoHecho(r) {
  if (r.fecha > hoy()) {
    if (!confirm('Este turno tiene fecha futura. ¿Ya se regó hoy?')) return;
  } else if (!confirm(`¿Marcar como regado: ${nombreCuenta(r.cuentaId)}?`)) {
    return;
  }
  if (r.fecha > hoy()) r.fecha = hoy();
  if (!aguaRiego(r)) {
    const resp = prompt('¿Cuánta agua se usó, en m³? (déjalo vacío si no lo sabes)', '');
    if (resp !== null) r.volumen = Math.max(parseFloat(resp.replace(',', '.')) || 0, 0);
  }
  r.hecho = true;
  guardar();
  mostrarCampo();
  mostrarAgenda();
}

// Elemento de un turno (se usa en la pestaña Campo y en la Agenda)
function crearRiego(r) {
  const n = diasHasta(r.fecha);
  const li = crear('li', 'labor' + (!r.hecho && n < 0 ? ' atrasada' : ''));
  const titulo = crear('div', 'cat', 'Riego: ' + nombreCuenta(r.cuentaId));
  titulo.appendChild(crear('span', r.hecho ? 'tag' : 'tag pend', r.hecho ? 'Regado' : 'Turno'));
  li.appendChild(titulo);
  li.appendChild(crear('div', 'detalle',
    formatearFecha(r.fecha) + (r.hecho ? '' : ' · ' + textoDias(n))));
  if (textoRiego(r)) li.appendChild(crear('div', 'detalle', textoRiego(r)));

  const botones = crear('div', 'botones');
  if (!r.hecho) {
    const b = crear('button', 'btn-mini verde', 'Ya se regó');
    b.type = 'button';
    b.addEventListener('click', () => marcarRiegoHecho(r));
    botones.appendChild(b);
  }
  botones.appendChild(botonBorrar('¿Borrar este riego?', () => {
    datos.riegos = datos.riegos.filter((x) => x.id !== r.id);
  }));
  li.appendChild(botones);
  return li;
}

function mostrarRiegos() {
  const regs = filtrarCampo(datos.riegos);
  const pendientes = regs.filter((r) => !r.hecho)
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.hora || '').localeCompare(b.hora || ''));
  const hechos = regs.filter((r) => r.hecho)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id.localeCompare(a.id));

  [['listaTurnos', pendientes, 'vacioTurnos'], ['listaRiegos', hechos, 'vacioRiegos']]
    .forEach(([lista, items, vacio]) => {
      $(lista).innerHTML = '';
      items.forEach((r) => $(lista).appendChild(crearRiego(r)));
      $(vacio).hidden = items.length > 0;
    });

  // Consumo de agua por parcela (solo riegos ya hechos)
  const ul = $('listaConsumo');
  ul.innerHTML = '';
  const ids = Array.from(new Set(hechos.map((r) => r.cuentaId)))
    .sort((a, b) => nombreCuenta(a).localeCompare(nombreCuenta(b)));
  ids.forEach((id) => {
    const suyos = hechos.filter((r) => r.cuentaId === id);
    const total = suyos.reduce((s, r) => s + aguaRiego(r), 0);
    const sinDato = suyos.filter((r) => !aguaRiego(r)).length;
    const c = buscarCuenta(id);

    const li = crear('li', 'fila-cuenta');
    const info = crear('div');
    info.appendChild(crear('div', 'nombre', nombreCuenta(id)));
    info.appendChild(crear('div', 'sub', suyos.length + (suyos.length === 1 ? ' riego' : ' riegos') +
      (sinDato ? ` · ${sinDato} sin dato de agua (no suma)` : '')));
    if (c && c.tamano > 0 && total > 0) {
      info.appendChild(crear('div', 'sub', `${numero(total / c.tamano)} m³ por ha`));
    }
    li.append(info, crear('div', 'cifras', numero(total) + ' m³'));
    ul.appendChild(li);
  });
  $('vacioConsumo').hidden = ids.length > 0;
}

function mostrarCalculoAgua() {
  const calc = aguaDeCaudal(parseFloat($('riegoCaudal').value), parseFloat($('riegoHoras').value));
  $('riegoCalculo').textContent = calc > 0
    ? `Con ese caudal y esas horas: ${numero(calc)} m³`
    : '';
}

function guardarRiego(e) {
  e.preventDefault();
  const cuentaId = $('riegoParcela').value;
  const fecha = $('riegoFecha').value;
  const hecho = document.querySelector('input[name="estadoRiego"]:checked').value === 'hecho';
  if (!cuentaId) { $('riegoParcela').focus(); return; }
  if (!fecha) return;
  if (hecho && fecha > hoy()) {
    alert('Un riego ya hecho no puede tener fecha futura. Elige "Turno programado".');
    return;
  }

  datos.riegos.push({
    id: String(Date.now()),
    cuentaId: cuentaId,
    fecha: fecha,
    hora: $('riegoHora').value,
    horas: parseFloat($('riegoHoras').value) || 0,
    caudal: parseFloat($('riegoCaudal').value) || 0,
    volumen: parseFloat($('riegoVolumen').value) || 0,
    quien: $('riegoQuien').value.trim(),
    nota: $('riegoNota').value.trim(),
    hecho: hecho
  });
  guardar();
  ['riegoHora', 'riegoVolumen', 'riegoNota'].forEach((id) => { $(id).value = ''; });
  verEnFiltros(cuentaId, fecha);
  mostrarCampo();
  mostrarAgenda();
  avisarEn('avisoRiego', hecho ? 'Riego guardado' : 'Turno agregado a la agenda');
}

// ---------- Clima (necesita internet para actualizarse) ----------
const CLAVE_CLIMA = 'cuentas-campo-clima';
const HORAS_PARA_RENOVAR = 3;
const HORAS_VIGENTE = 24; // más viejo que esto ya no genera avisos arriba

// Límites de las alertas
const TEMP_RIESGO_HELADA = 3;   // °C
const MM_LLUVIA_FUERTE = 25;    // mm en el día

const CIELO = {
  0: 'Despejado', 1: 'Casi despejado', 2: 'Parcialmente nublado', 3: 'Nublado',
  45: 'Niebla', 48: 'Niebla con escarcha',
  51: 'Llovizna ligera', 53: 'Llovizna', 55: 'Llovizna intensa',
  56: 'Llovizna helada', 57: 'Llovizna helada intensa',
  61: 'Lluvia ligera', 63: 'Lluvia', 65: 'Lluvia intensa',
  66: 'Lluvia helada', 67: 'Lluvia helada intensa',
  71: 'Nevada ligera', 73: 'Nevada', 75: 'Nevada intensa', 77: 'Aguanieve',
  80: 'Chubascos ligeros', 81: 'Chubascos', 82: 'Chubascos violentos',
  85: 'Chubascos de nieve', 86: 'Chubascos de nieve intensos',
  95: 'Tormenta eléctrica', 96: 'Tormenta con granizo', 97: 'Tormenta fuerte',
  99: 'Tormenta con granizo fuerte'
};

function leerClima() {
  try {
    const c = JSON.parse(localStorage.getItem(CLAVE_CLIMA));
    const u = datos.ubicacion;
    // Solo sirve si es de la ubicación actual
    if (c && u && c.lat === u.lat && c.lon === u.lon && Array.isArray(c.dias)) return c;
  } catch (e) {
    // sin pronóstico guardado
  }
  return null;
}

function horasDesde(momento) {
  return (Date.now() - momento) / 3600000;
}

function alertasDelDia(d) {
  const alertas = [];
  if (d.min !== null && d.min <= 0) alertas.push({ nivel: 'roja', texto: 'Helada probable' });
  else if (d.min !== null && d.min <= TEMP_RIESGO_HELADA) {
    alertas.push({ nivel: 'amarilla', texto: 'Riesgo de helada' });
  }
  if (d.codigo === 96 || d.codigo === 99) alertas.push({ nivel: 'roja', texto: 'Posible granizo' });
  else if (d.codigo === 95 || d.codigo === 97) {
    alertas.push({ nivel: 'amarilla', texto: 'Tormenta (puede traer granizo)' });
  }
  if (d.lluvia >= MM_LLUVIA_FUERTE || d.codigo === 65 || d.codigo === 82) {
    alertas.push({ nivel: 'roja', texto: 'Lluvia fuerte' });
  }
  return alertas;
}

let climaCargando = false;
let climaError = '';

async function pedirJSON(url) {
  const control = new AbortController();
  const limite = setTimeout(() => control.abort(), 15000);
  try {
    const r = await fetch(url, { signal: control.signal, cache: 'no-store' });
    if (!r.ok) throw new Error('Respuesta ' + r.status);
    return await r.json();
  } finally {
    clearTimeout(limite);
  }
}

async function actualizarClima() {
  const u = datos.ubicacion;
  if (!u || climaCargando) return;
  climaCargando = true;
  climaError = '';
  mostrarClima();
  try {
    const j = await pedirJSON('https://api.open-meteo.com/v1/forecast' +
      `?latitude=${u.lat}&longitude=${u.lon}` +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max' +
      '&timezone=auto&forecast_days=7');
    const d = j.daily;
    const dias = d.time.map((fecha, i) => ({
      fecha: fecha,
      codigo: d.weather_code[i],
      max: d.temperature_2m_max[i],
      min: d.temperature_2m_min[i],
      lluvia: d.precipitation_sum[i],
      prob: d.precipitation_probability_max[i]
    }));
    localStorage.setItem(CLAVE_CLIMA,
      JSON.stringify({ lat: u.lat, lon: u.lon, momento: Date.now(), dias: dias }));
  } catch (e) {
    climaError = 'No se pudo actualizar. Revisa tu conexión a internet.';
  }
  climaCargando = false;
  mostrarClima();
  // Si cambiaron de ubicación mientras cargaba, pedir la nueva
  if (datos.ubicacion !== u) actualizarClima();
}

function renovarClimaSiHaceFalta() {
  const c = leerClima();
  if (datos.ubicacion && navigator.onLine !== false &&
      (!c || horasDesde(c.momento) >= HORAS_PARA_RENOVAR)) {
    actualizarClima();
  }
}

function usarUbicacion(nombre, lat, lon) {
  // 2 decimales (cerca de 1 km): suficiente para el pronóstico
  datos.ubicacion = { nombre: nombre, lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100 };
  guardar();
  $('resultadosLugar').innerHTML = '';
  $('buscarLugar').value = '';
  actualizarClima();
  mostrarClima();
}

async function buscarLugar(e) {
  e.preventDefault();
  const texto = $('buscarLugar').value.trim();
  if (texto.length < 2) return;
  const ul = $('resultadosLugar');
  ul.innerHTML = '';
  $('avisoLugar').textContent = 'Buscando...';
  try {
    const j = await pedirJSON('https://geocoding-api.open-meteo.com/v1/search?count=6&language=es&name=' +
      encodeURIComponent(texto));
    const lugares = j.results || [];
    $('avisoLugar').textContent = lugares.length ? 'Toca tu localidad:' :
      'No se encontró. Escribe solo el nombre del pueblo o del municipio.';
    lugares.forEach((l) => {
      const nombre = [l.name, l.admin1, l.country].filter(Boolean).join(', ');
      const li = crear('li');
      const b = crear('button', 'btn-chico btn-bloque', nombre);
      b.type = 'button';
      b.addEventListener('click', () => {
        $('avisoLugar').textContent = '';
        usarUbicacion(nombre, l.latitude, l.longitude);
      });
      li.appendChild(b);
      ul.appendChild(li);
    });
  } catch (err) {
    $('avisoLugar').textContent = 'No se pudo buscar. Revisa tu conexión a internet.';
  }
}

function ubicacionDelCelular() {
  if (!navigator.geolocation) {
    $('avisoLugar').textContent = 'Este dispositivo no permite obtener la ubicación.';
    return;
  }
  $('avisoLugar').textContent = 'Obteniendo ubicación...';
  navigator.geolocation.getCurrentPosition(
    (p) => {
      $('avisoLugar').textContent = '';
      usarUbicacion('Ubicación tomada con el celular', p.coords.latitude, p.coords.longitude);
    },
    () => { $('avisoLugar').textContent = 'No se pudo obtener. Busca tu localidad por nombre.'; },
    { timeout: 15000 }
  );
}

function mostrarClima() {
  const u = datos.ubicacion;
  const c = leerClima();
  $('textoUbicacion').textContent = u ? 'Pronóstico para: ' + u.nombre : 'Primero elige la ubicación de tu campo.';
  $('panelPronostico').hidden = !u;
  $('btnClima').disabled = climaCargando;
  $('btnClima').textContent = climaCargando ? 'Actualizando...' : 'Actualizar pronóstico';

  let estado = climaError;
  if (c) {
    const fecha = new Date(c.momento).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
    estado += (estado ? ' ' : '') + 'Actualizado: ' + fecha;
    if (horasDesde(c.momento) >= HORAS_VIGENTE) {
      estado += ' · Este pronóstico es viejo: actualízalo antes de decidir.';
    }
  }
  $('estadoClima').textContent = estado;

  const ul = $('listaClima');
  ul.innerHTML = '';
  const dias = c ? c.dias.filter((d) => d.fecha >= hoy()) : [];
  dias.forEach((d) => {
    const li = crear('li', 'labor');
    li.appendChild(crear('div', 'cat', textoDias(diasHasta(d.fecha)) + ' · ' + formatearFecha(d.fecha)));
    const partes = [CIELO[d.codigo] || 'Sin descripción'];
    if (d.min !== null && d.max !== null) {
      partes.push(`Mín. ${numero(d.min)} °C / Máx. ${numero(d.max)} °C`);
    }
    if (d.lluvia !== null) {
      partes.push(`Lluvia ${numero(d.lluvia)} mm` + (d.prob !== null ? ` (${d.prob}% de probabilidad)` : ''));
    }
    li.appendChild(crear('div', 'detalle', partes.join(' · ')));
    alertasDelDia(d).forEach((a) => li.appendChild(crear('div', 'alerta ' + a.nivel, a.texto)));
    ul.appendChild(li);
  });

  actualizarAvisoClima();
}

// Aviso arriba: alertas de hoy y los siguientes 2 días
function actualizarAvisoClima() {
  const banner = $('avisoClima');
  const c = leerClima();
  const partes = [];
  let roja = false;
  if (c && horasDesde(c.momento) < HORAS_VIGENTE) {
    c.dias.forEach((d) => {
      const n = diasHasta(d.fecha);
      if (n < 0 || n > 2) return;
      alertasDelDia(d).forEach((a) => {
        partes.push(`${a.texto} (${textoDias(n).toLowerCase()})`);
        if (a.nivel === 'roja') roja = true;
      });
    });
  }
  const viendoClima = vistaActual === 'campo' && seccionCampo === 'clima';
  banner.hidden = partes.length === 0 || viendoClima;
  banner.textContent = 'Clima: ' + partes.join(' · ') + '  ›';
  banner.classList.toggle('urgente', roja);
}

// ---------- Pestaña Campo ----------
let seccionCampo = 'aplicaciones';

function mostrarSeccionCampo(nombre) {
  seccionCampo = nombre;
  ['aplicaciones', 'riego', 'clima'].forEach((s) => {
    $('campo-' + s).hidden = s !== nombre;
  });
  document.querySelectorAll('.subpestanas button').forEach((b) => {
    b.classList.toggle('activo', b.dataset.seccion === nombre);
    b.setAttribute('aria-pressed', b.dataset.seccion === nombre);
  });
  $('filtrosCampo').hidden = nombre === 'clima';
  if (nombre === 'clima') renovarClimaSiHaceFalta();
  actualizarAvisoClima();
}

function mostrarCampo() {
  llenarSelectParcelas($('aplParcela'), 'Elige una parcela');
  llenarSelectParcelas($('riegoParcela'), 'Elige una parcela');
  llenarSelectParcelas($('campoFiltroParcela'), 'Todas las parcelas');

  const filtro = $('campoFiltroCiclo');
  const anterior = filtro.value;
  filtro.innerHTML = '';
  filtro.appendChild(crearOpcion('', 'Todas las fechas'));
  ciclosOrdenados().forEach((c) => filtro.appendChild(crearOpcion(c.id, c.nombre)));
  if (buscarCiclo(anterior)) filtro.value = anterior;

  document.querySelectorAll('.sin-parcelas').forEach((p) => { p.hidden = parcelas().length > 0; });
  mostrarAplicaciones();
  mostrarRiegos();
}

function iniciarCampo() {
  TIPOS_INSUMO.forEach((t) => $('aplTipo').appendChild(crearOpcion(t, t)));
  UNIDADES_DOSIS.forEach((u) => $('aplUnidad').appendChild(crearOpcion(u.v, u.v)));
  $('aplFecha').value = hoy();
  $('riegoFecha').value = hoy();

  document.querySelectorAll('.subpestanas button').forEach((b) => {
    b.addEventListener('click', () => mostrarSeccionCampo(b.dataset.seccion));
  });
  $('campoFiltroParcela').addEventListener('change', mostrarCampo);
  $('campoFiltroCiclo').addEventListener('change', mostrarCampo);

  // Al elegir parcela, sugerir su superficie completa
  $('aplParcela').addEventListener('change', () => {
    const c = buscarCuenta($('aplParcela').value);
    $('aplSuperficie').value = c && c.tamano ? c.tamano : '';
  });
  $('formAplicacion').addEventListener('submit', guardarAplicacion);
  $('formRiego').addEventListener('submit', guardarRiego);
  $('riegoCaudal').addEventListener('input', mostrarCalculoAgua);
  $('riegoHoras').addEventListener('input', mostrarCalculoAgua);

  $('csvAplicaciones').addEventListener('click', () => {
    const regs = filtrarCampo(datos.aplicaciones).sort((a, b) => a.fecha.localeCompare(b.fecha));
    if (!regs.length) { alert('No hay aplicaciones para exportar.'); return; }
    const filas = [['Fecha', 'Parcela', 'Titular', 'Tipo', 'Producto', 'Dosis', 'Unidad de dosis',
      'Superficie (ha)', 'Total aplicado', 'Quién aplicó', 'Nota']];
    regs.forEach((a) => {
      const c = buscarCuenta(a.cuentaId) || {};
      filas.push([a.fecha, c.nombre, c.titular, a.tipo, a.producto, a.dosis, a.dosisUnidad,
        a.superficie || '', totalAplicado(a), a.quien, a.nota]);
    });
    descargarCSV(filas, 'aplicaciones.csv');
  });

  $('csvRiegos').addEventListener('click', () => {
    const regs = filtrarCampo(datos.riegos).sort((a, b) => a.fecha.localeCompare(b.fecha));
    if (!regs.length) { alert('No hay riegos para exportar.'); return; }
    const filas = [['Fecha', 'Parcela', 'Titular', 'Estado', 'Hora de inicio', 'Horas',
      'Caudal (L/s)', 'Agua (m³)', 'Regador', 'Nota']];
    regs.forEach((r) => {
      const c = buscarCuenta(r.cuentaId) || {};
      filas.push([r.fecha, c.nombre, c.titular, r.hecho ? 'Regado' : 'Programado', r.hora,
        r.horas || '', r.caudal || '', aguaRiego(r) || '', r.quien, r.nota]);
    });
    descargarCSV(filas, 'riegos.csv');
  });

  $('formLugar').addEventListener('submit', buscarLugar);
  $('btnMiUbicacion').addEventListener('click', ubicacionDelCelular);
  $('btnClima').addEventListener('click', actualizarClima);
  $('avisoClima').addEventListener('click', () => {
    mostrarVista('campo');
    mostrarSeccionCampo('clima');
  });
  window.addEventListener('online', renovarClimaSiHaceFalta);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    mostrarCampo();
    mostrarClima();
    renovarClimaSiHaceFalta();
  });
}
