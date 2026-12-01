// ---------- Datos ----------
const CLAVE = 'cuentas-campo-v2';
const CLAVE_VIEJA = 'cuentas-campo-v1'; // versión anterior (solo movimientos)

const CATEGORIAS = {
  gasto: [
    'Semillas',
    'Fertilizante',
    'Agroquímicos',
    'Combustible',
    'Mano de obra',
    'Riego / agua',
    'Maquinaria y reparaciones',
    'Transporte',
    'Alimento y forraje',
    'Veterinario y medicinas',
    'Compra de animales',
    'Otros gastos'
  ],
  ingreso: [
    'Venta de cosecha',
    'Venta de ganado',
    'Apoyos / subsidios',
    'Otros ingresos'
  ]
};

// En estas categorías se pide escribir el concepto
const CATEGORIAS_CON_CONCEPTO = ['Otros gastos', 'Otros ingresos'];

// Unidades para la cantidad vendida
const UNIDADES = ['ton', 'kg', 'cabezas', 'litros', 'piezas'];

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
];

// Datos del dueño de la aplicación (aparecen en el PDF)
const CONFIG_VACIA = { nombre: '', telefono: '', rfc: '', direccion: '' };

// datos.config      = datos del dueño: { nombre, telefono, rfc, direccion }
// datos.cuentas     = parcelas y ganado: { id, tipo, nombre, titular, tamano }
//                     (tamano = hectáreas si es parcela, número de cabezas si es ganado; 0 = sin dato)
// datos.movimientos = gastos e ingresos: { id, tipo, cuentaId, monto, categoria, concepto, cantidad, unidad, fecha, nota,
//                       pendiente, contraparte, vence, pagadoEn }
//                     (pendiente = true si falta cobrar/pagar; los movimientos viejos sin este campo se toman como pagados;
//                      los pendientes SÍ cuentan en ingresos, gastos y costos: lo pendiente solo se muestra aparte)
//                     (cantidad 0 / sin definir = sin dato)
// datos.labores    = agenda: { id, titulo, fecha, cuentaId, nota, hecha, hechaEn }
// datos.ciclos     = temporadas: { id, nombre, inicio, fin }  (fechas AAAA-MM-DD; los movimientos entran por su fecha)
// datos.aplicaciones = insumos: { id, cuentaId, fecha, tipo, producto, dosis, dosisUnidad, superficie, quien, nota }
// datos.riegos     = { id, cuentaId, fecha, hora, horas, caudal (L/s), volumen (m³), quien, nota, hecho }
// datos.ubicacion  = para el clima: { nombre, lat, lon } (no existe hasta que se elige)
// Un movimiento con cuentaId '' es "General" (no es de ninguna parcela ni ganado).
let datos = cargar();

function cargar() {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE));
    if (guardado && Array.isArray(guardado.cuentas) && Array.isArray(guardado.movimientos)) {
      guardado.config = { ...CONFIG_VACIA, ...(guardado.config || {}) };
      if (!Array.isArray(guardado.labores)) guardado.labores = [];
      if (!Array.isArray(guardado.ciclos)) guardado.ciclos = [];
      if (!Array.isArray(guardado.aplicaciones)) guardado.aplicaciones = [];
      if (!Array.isArray(guardado.riegos)) guardado.riegos = [];
      return guardado;
    }
    // Si venía de la versión anterior, rescatamos sus movimientos
    const viejos = JSON.parse(localStorage.getItem(CLAVE_VIEJA));
    if (Array.isArray(viejos)) {
      return {
        config: { ...CONFIG_VACIA },
        cuentas: [],
        labores: [],
        ciclos: [],
        aplicaciones: [],
        riegos: [],
        movimientos: viejos.map((m) => ({ ...m, cuentaId: '', concepto: '' }))
      };
    }
  } catch (e) {
    // si hay un error, empezamos vacío
  }
  return { config: { ...CONFIG_VACIA }, cuentas: [], movimientos: [], labores: [], ciclos: [], aplicaciones: [], riegos: [] };
}

function guardar() {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(datos));
  } catch (e) {
    alert('No se pudo guardar en este dispositivo.');
  }
}

// ---------- Elementos ----------
const $ = (id) => document.getElementById(id);

const formulario = $('formulario');
const selectCuenta = $('cuenta');
const inputMonto = $('monto');
const selectCategoria = $('categoria');
const campoConcepto = $('campoConcepto');
const inputConcepto = $('concepto');
const campoCantidad = $('campoCantidad');
const inputCantidad = $('cantidad');
const selectUnidad = $('unidad');
const textoPrecio = $('precioUnidad');
const inputFecha = $('fecha');
const inputNota = $('nota');
const textoAviso = $('aviso');

const filtroMes = $('filtroMes');
const filtroCuenta = $('filtroCuenta');
const filtroCiclo = $('filtroCiclo');
const lista = $('lista');
const vacio = $('vacio');
const listaPorCuenta = $('listaPorCuenta');
const vacioPorCuenta = $('vacioPorCuenta');

const formConfig = $('formConfig');
const avisoConfig = $('avisoConfig');

const formCuenta = $('formCuenta');
const listaCuentas = $('listaCuentas');
const vacioCuentas = $('vacioCuentas');

// ---------- Utilidades ----------
const moneda = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN'
});

function hoy() {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mes}-${dia}`;
}

function formatearFecha(texto) {
  // texto viene como AAAA-MM-DD
  const [a, m, d] = texto.split('-');
  return `${d}/${m}/${a}`;
}

function nombreDelMes(textoMes) {
  // textoMes viene como AAAA-MM
  const [a, m] = textoMes.split('-');
  const nombre = MESES[parseInt(m, 10) - 1];
  return nombre.charAt(0).toUpperCase() + nombre.slice(1) + ' ' + a;
}

function crear(etiqueta, clase, texto) {
  const el = document.createElement(etiqueta);
  if (clase) el.className = clase;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

function tipoSeleccionado() {
  return document.querySelector('input[name="tipo"]:checked').value;
}

function tipoCuentaSeleccionado() {
  return document.querySelector('input[name="tipoCuenta"]:checked').value;
}

function buscarCuenta(id) {
  return datos.cuentas.find((c) => c.id === id);
}

function etiquetaCuenta(c) {
  return (c.tipo === 'parcela' ? 'Parcela: ' : 'Ganado: ') + c.nombre;
}

function nombreCuenta(id) {
  const c = buscarCuenta(id);
  return c ? etiquetaCuenta(c) : 'General';
}

// Texto principal de un movimiento: categoría + concepto si lo tiene
function textoDetalle(m) {
  return m.concepto ? `${m.categoria}: ${m.concepto}` : m.categoria;
}

const SINGULAR = { cabezas: 'cabeza', litros: 'litro', piezas: 'pieza' };
function unidadSing(u) { return SINGULAR[u] || u; }

// "20 ton a $4,000.00/ton" (o '' si no tiene cantidad)
function textoCantidad(m) {
  if (!m.cantidad) return '';
  return `${m.cantidad} ${m.unidad} a ${moneda.format(m.monto / m.cantidad)}/${unidadSing(m.unidad)}`;
}

// "12.5 ha" o "40 cabezas"
function textoTamano(c) {
  if (!c || !c.tamano) return '';
  if (c.tipo === 'parcela') return `${c.tamano} ha`;
  return `${c.tamano} ${c.tamano === 1 ? 'cabeza' : 'cabezas'}`;
}

// Costo por ha/cabeza, producción vendida y costo por unidad de una cuenta
function indicadores(c, movs) {
  let gastos = 0, ingresos = 0;
  const prod = {};
  movs.forEach((m) => {
    if (m.tipo === 'gasto') gastos += m.monto;
    else {
      ingresos += m.monto;
      if (m.cantidad > 0) prod[m.unidad] = (prod[m.unidad] || 0) + m.cantidad;
    }
  });

  const lineas = [];
  if (c && c.tamano > 0) {
    const u = c.tipo === 'parcela' ? 'ha' : 'cabeza';
    if (gastos > 0) {
      lineas.push(`Costo por ${u}: ${moneda.format(gastos / c.tamano)}`);
      if (ingresos > 0) {
        lineas.push(`Ganancia por ${u}: ${moneda.format((ingresos - gastos) / c.tamano)}`);
      }
    } else {
      lineas.push('Sin gastos registrados: no se puede calcular el costo por ' + u);
    }
  }
  const unidades = Object.keys(prod);
  unidades.forEach((un) => {
    const q = prod[un];
    let t = `Vendido: ${q} ${un}`;
    if (c && c.tipo === 'parcela' && c.tamano > 0) {
      t += ` (${(q / c.tamano).toFixed(2)} ${un}/ha)`;
    }
    // Costo por unidad solo si hay una sola unidad y hay gastos
    if (unidades.length === 1 && gastos > 0) {
      t += ` · Costo por ${unidadSing(un)}: ${moneda.format(gastos / q)}`;
    }
    lineas.push(t);
  });
  return lineas;
}

let temporizadorAviso;
function avisar(texto) {
  textoAviso.textContent = texto;
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => { textoAviso.textContent = ''; }, 2500);
}

// ---------- Pestañas ----------
document.querySelectorAll('.menu button').forEach((boton) => {
  boton.addEventListener('click', () => mostrarVista(boton.dataset.vista));
});

let vistaActual = 'registrar';

function mostrarVista(nombre) {
  vistaActual = nombre;
  document.querySelectorAll('.vista').forEach((v) => {
    v.hidden = v.id !== 'vista-' + nombre;
  });
  document.querySelectorAll('.menu button').forEach((b) => {
    b.classList.toggle('activo', b.dataset.vista === (nombre === 'ciclos' ? 'resumen' : nombre));
  });
  window.scrollTo(0, 0);
  actualizarAvisoAgenda();
  if (nombre === 'campo') {
    mostrarCampo();
    mostrarSeccionCampo(seccionCampo);
  } else {
    actualizarAvisoClima();
  }
}

// ---------- Listas desplegables de parcelas y ganado ----------
function crearOpcion(valor, texto) {
  const op = document.createElement('option');
  op.value = valor;
  op.textContent = texto;
  return op;
}

// opcionesFijas: opciones que van siempre arriba, como [['', 'General'], ...]
function llenarSelectCuentas(select, opcionesFijas) {
  const anterior = select.value;
  select.innerHTML = '';

  opcionesFijas.forEach(([valor, texto]) => select.appendChild(crearOpcion(valor, texto)));

  [['parcela', 'Parcelas'], ['ganado', 'Ganado']].forEach(([tipo, titulo]) => {
    const delTipo = datos.cuentas.filter((c) => c.tipo === tipo);
    if (delTipo.length === 0) return;
    const grupo = document.createElement('optgroup');
    grupo.label = titulo;
    delTipo.forEach((c) => {
      grupo.appendChild(crearOpcion(c.id, c.nombre + ' (' + c.titular + ')'));
    });
    select.appendChild(grupo);
  });

  // Mantener lo que estaba elegido, si todavía existe
  const sigueExistiendo = Array.from(select.options).some((o) => o.value === anterior);
  if (sigueExistiendo) select.value = anterior;
}

function llenarSelects() {
  llenarSelectCuentas(selectCuenta, [['', 'General (sin parcela ni ganado)']]);
  llenarSelectCuentas(filtroCuenta, [
    ['todas', 'Todas'],
    ['', 'General (sin parcela ni ganado)']
  ]);
  llenarSelectCuentas($('laborCuenta'), [['', 'Ninguna (general)']]);
  llenarFiltroCiclo();
}

// ---------- Categorías, concepto y cantidad ----------
function actualizarCategorias() {
  selectCategoria.innerHTML = '';
  CATEGORIAS[tipoSeleccionado()].forEach((nombre) => {
    selectCategoria.appendChild(crearOpcion(nombre, nombre));
  });
  actualizarConcepto();
  actualizarCantidad();
  actualizarPendiente();
}

function actualizarConcepto() {
  const necesita = CATEGORIAS_CON_CONCEPTO.includes(selectCategoria.value);
  campoConcepto.hidden = !necesita;
  inputConcepto.required = necesita;
  if (!necesita) inputConcepto.value = '';
}

function actualizarCantidad() {
  const esIngreso = tipoSeleccionado() === 'ingreso';
  campoCantidad.hidden = !esIngreso;
  if (!esIngreso) inputCantidad.value = '';
  mostrarPrecioUnidad();
}

// Suma días a una fecha AAAA-MM-DD
function sumarDias(fecha, dias) {
  const [a, m, d] = fecha.split('-').map(Number);
  const f = new Date(a, m - 1, d + dias);
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
}

function actualizarPendiente() {
  const esIngreso = tipoSeleccionado() === 'ingreso';
  const pendiente = $('esPendiente').checked;
  $('etiquetaPendiente').textContent = esIngreso ? 'Queda pendiente de cobrar' : 'Queda pendiente de pagar';
  $('etiquetaContraparte').textContent = esIngreso ? '¿Quién debe? (cliente)' : '¿A quién se le debe? (proveedor)';
  $('campoPendiente').hidden = !pendiente;
  $('contraparte').required = pendiente;
  if (pendiente && !$('vence').value && inputFecha.value) {
    $('vence').value = sumarDias(inputFecha.value, 30); // sugerencia: 30 días
  }
  if (!pendiente) {
    $('contraparte').value = '';
    $('vence').value = '';
  }
}
$('esPendiente').addEventListener('change', actualizarPendiente);

function mostrarPrecioUnidad() {
  const m = parseFloat(inputMonto.value);
  const c = parseFloat(inputCantidad.value);
  textoPrecio.textContent = (m > 0 && c > 0)
    ? `Precio: ${moneda.format(m / c)} por ${unidadSing(selectUnidad.value)}`
    : '';
}

UNIDADES.forEach((u) => selectUnidad.appendChild(crearOpcion(u, u)));
inputMonto.addEventListener('input', mostrarPrecioUnidad);
inputCantidad.addEventListener('input', mostrarPrecioUnidad);
selectUnidad.addEventListener('change', mostrarPrecioUnidad);

document.querySelectorAll('input[name="tipo"]').forEach((radio) => {
  radio.addEventListener('change', actualizarCategorias);
});
selectCategoria.addEventListener('change', actualizarConcepto);

// ---------- Guardar movimiento ----------
formulario.addEventListener('submit', (e) => {
  e.preventDefault();

  const monto = parseFloat(inputMonto.value);
  if (!monto || monto <= 0) {
    inputMonto.focus();
    return;
  }

  const concepto = inputConcepto.value.trim();
  if (CATEGORIAS_CON_CONCEPTO.includes(selectCategoria.value) && !concepto) {
    inputConcepto.focus();
    return;
  }

  const cantidad = tipoSeleccionado() === 'ingreso' ? (parseFloat(inputCantidad.value) || 0) : 0;

  const pendiente = $('esPendiente').checked;
  const contraparte = $('contraparte').value.trim();
  const vence = $('vence').value;
  if (pendiente && !contraparte) {
    $('contraparte').focus();
    return;
  }
  if (pendiente && vence && vence < inputFecha.value) {
    alert('La fecha límite no puede ser antes de la fecha del movimiento.');
    $('vence').focus();
    return;
  }

  const movimiento = {
    id: Date.now(),
    tipo: tipoSeleccionado(),
    cuentaId: selectCuenta.value,
    monto: monto,
    categoria: selectCategoria.value,
    concepto: concepto,
    cantidad: cantidad,
    unidad: cantidad > 0 ? selectUnidad.value : '',
    fecha: inputFecha.value,
    nota: inputNota.value.trim(),
    pendiente: pendiente,
    contraparte: pendiente ? contraparte : '',
    vence: pendiente ? vence : '',
    pagadoEn: ''
  };

  datos.movimientos.push(movimiento);
  guardar();

  inputMonto.value = '';
  inputConcepto.value = '';
  inputNota.value = '';
  inputCantidad.value = '';
  mostrarPrecioUnidad();
  $('esPendiente').checked = false;
  actualizarPendiente();
  inputMonto.focus();

  // Si los filtros ocultan este movimiento, los ajustamos para que aparezca en el Resumen
  const cicloActivo = cicloSeleccionado();
  if (cicloActivo && !enCiclo(movimiento, cicloActivo)) {
    filtroCiclo.value = '';
    filtroMes.value = movimiento.fecha.slice(0, 7);
  }
  if (filtroMes.value && !movimiento.fecha.startsWith(filtroMes.value)) {
    filtroMes.value = movimiento.fecha.slice(0, 7);
  }
  if (filtroCuenta.value !== 'todas' && filtroCuenta.value !== movimiento.cuentaId) {
    filtroCuenta.value = 'todas';
  }

  mostrarResumen();
  mostrarCuentas();
  avisar('Guardado');
});

// ---------- Resumen ----------
function movimientosFiltrados() {
  const mes = filtroMes.value;
  const cuenta = filtroCuenta.value;
  const ciclo = cicloSeleccionado();

  return datos.movimientos
    .filter((m) => ciclo ? enCiclo(m, ciclo) : (!mes || m.fecha.startsWith(mes)))
    .filter((m) => cuenta === 'todas' || m.cuentaId === cuenta)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id); // más recientes primero
}

function mostrarResumen() {
  const movs = movimientosFiltrados();

  // Totales
  let ingresos = 0;
  let gastos = 0;
  movs.forEach((m) => {
    if (m.tipo === 'ingreso') ingresos += m.monto;
    else gastos += m.monto;
  });
  const saldo = ingresos - gastos;

  $('totalIngresos').textContent = moneda.format(ingresos);
  $('totalGastos').textContent = moneda.format(gastos);
  $('balance').textContent = moneda.format(saldo);
  document.querySelector('.tarjeta.balance').classList.toggle('negativo', saldo < 0);

  const cicloVisto = cicloSeleccionado();
  $('textoCiclo').hidden = !cicloVisto;
  if (cicloVisto) $('textoCiclo').textContent = 'Del ' + rangoCiclo(cicloVisto);

  // Por parcela y ganado
  const totalesPorCuenta = new Map();
  movs.forEach((m) => {
    if (!totalesPorCuenta.has(m.cuentaId)) {
      totalesPorCuenta.set(m.cuentaId, { gastos: 0, ingresos: 0 });
    }
    const t = totalesPorCuenta.get(m.cuentaId);
    if (m.tipo === 'gasto') t.gastos += m.monto;
    else t.ingresos += m.monto;
  });

  const ids = Array.from(totalesPorCuenta.keys())
    .sort((a, b) => nombreCuenta(a).localeCompare(nombreCuenta(b)));

  listaPorCuenta.innerHTML = '';
  ids.forEach((id) => {
    const t = totalesPorCuenta.get(id);
    const c = buscarCuenta(id);

    const li = crear('li', 'fila-cuenta');
    const info = crear('div');
    info.appendChild(crear('div', 'nombre', nombreCuenta(id)));
    if (c) info.appendChild(crear('div', 'sub', 'Titular: ' + c.titular));
    if (textoTamano(c)) info.appendChild(crear('div', 'sub', textoTamano(c)));
    indicadores(c, movs.filter((m) => m.cuentaId === id)).forEach((l) => {
      info.appendChild(crear('div', 'sub', l));
    });

    const cifras = crear('div', 'cifras');
    cifras.appendChild(crear('div', 'g', 'Gastos ' + moneda.format(t.gastos)));
    if (t.ingresos > 0) {
      cifras.appendChild(crear('div', 'i', 'Ingresos ' + moneda.format(t.ingresos)));
    }

    li.append(info, cifras);
    listaPorCuenta.appendChild(li);
  });
  vacioPorCuenta.hidden = ids.length > 0;

  // Movimientos
  lista.innerHTML = '';
  movs.forEach((m) => {
    const li = crear('li', 'item ' + m.tipo);

    const info = crear('div');
    const cat = crear('div', 'cat', textoDetalle(m));
    if (m.pendiente) {
      cat.appendChild(crear('span', 'tag pend', m.tipo === 'ingreso' ? 'Por cobrar' : 'Por pagar'));
    }
    info.appendChild(cat);
    const partes = [formatearFecha(m.fecha), nombreCuenta(m.cuentaId)];
    if (m.contraparte) partes.push(m.contraparte);
    if (m.cantidad) partes.push(textoCantidad(m));
    if (m.pendiente && m.vence) partes.push('Vence ' + formatearFecha(m.vence));
    if (m.pagadoEn) partes.push((m.tipo === 'ingreso' ? 'Cobrado ' : 'Pagado ') + formatearFecha(m.pagadoEn));
    if (m.nota) partes.push(m.nota);
    info.appendChild(crear('div', 'detalle', partes.join(' · ')));

    const monto = crear('div', 'monto',
      (m.tipo === 'gasto' ? '-' : '+') + moneda.format(m.monto));

    const btn = crear('button', 'btn-borrar', '×');
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Borrar movimiento');
    btn.addEventListener('click', () => borrarMovimiento(m.id));

    li.append(info, monto, btn);
    lista.appendChild(li);
  });
  vacio.hidden = movs.length > 0;

  mostrarPendientes();
  mostrarComparacion();
  mostrarAgenda();
}

function borrarMovimiento(id) {
  if (!confirm('¿Borrar este movimiento?')) return;
  datos.movimientos = datos.movimientos.filter((m) => m.id !== id);
  guardar();
  mostrarResumen();
  mostrarCuentas();
}

$('btnBorrar').addEventListener('click', () => {
  if (datos.movimientos.length === 0) return;
  if (!confirm('Se borrarán TODOS los movimientos (las parcelas y el ganado se quedan). ¿Seguro?')) return;
  datos.movimientos = [];
  guardar();
  mostrarResumen();
  mostrarCuentas();
});

// Mes y ciclo son excluyentes: elegir uno limpia el otro
filtroMes.addEventListener('change', () => {
  if (filtroMes.value) filtroCiclo.value = '';
  mostrarResumen();
});
filtroCiclo.addEventListener('change', () => {
  if (filtroCiclo.value) filtroMes.value = '';
  mostrarResumen();
});
filtroCuenta.addEventListener('change', mostrarResumen);

$('btnTodo').addEventListener('click', () => {
  filtroMes.value = '';
  filtroCiclo.value = '';
  mostrarResumen();
});

$('btnCiclos').addEventListener('click', () => mostrarVista('ciclos'));
$('btnVolverResumen').addEventListener('click', () => mostrarVista('resumen'));

// ---------- Parcelas y ganado ----------
document.querySelectorAll('input[name="tipoCuenta"]').forEach((radio) => {
  radio.addEventListener('change', () => {
    $('etiquetaTamano').textContent = tipoCuentaSeleccionado() === 'parcela'
      ? 'Superficie (hectáreas)' : 'Número de cabezas';
  });
});

formCuenta.addEventListener('submit', (e) => {
  e.preventDefault();

  const nombre = $('cuentaNombre').value.trim();
  const titular = $('cuentaTitular').value.trim();
  if (!nombre || !titular) return;

  const nueva = {
    id: String(Date.now()),
    tipo: tipoCuentaSeleccionado(),
    nombre: nombre,
    titular: titular,
    tamano: parseFloat($('cuentaTamano').value) || 0
  };
  datos.cuentas.push(nueva);
  guardar();

  $('cuentaNombre').value = '';
  $('cuentaTitular').value = '';
  $('cuentaTamano').value = '';

  mostrarTodo();
  selectCuenta.value = nueva.id; // queda elegida para el próximo movimiento
});

// Para buscar sin importar mayúsculas ni acentos ("maria" encuentra "María")
function normalizar(t) {
  return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function coincideBusqueda(c, consulta) {
  const palabras = normalizar(consulta).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return true;
  const texto = normalizar(`${c.tipo} ${c.nombre} ${c.titular}`);
  return palabras.every((p) => texto.includes(p));
}

$('buscarCuenta').addEventListener('input', () => mostrarCuentas());

function mostrarCuentas() {
  listaCuentas.innerHTML = '';

  const consulta = $('buscarCuenta').value;
  const ordenadas = datos.cuentas
    .filter((c) => coincideBusqueda(c, consulta))
    .sort((a, b) => etiquetaCuenta(a).localeCompare(etiquetaCuenta(b)));

  ordenadas.forEach((c) => {
    const movs = datos.movimientos.filter((m) => m.cuentaId === c.id);
    const gastos = movs
      .filter((m) => m.tipo === 'gasto')
      .reduce((suma, m) => suma + m.monto, 0);

    const li = crear('li', 'cuenta-item');
    li.appendChild(crear('div', 'nombre', etiquetaCuenta(c)));
    li.appendChild(crear('div', 'sub',
      'Titular: ' + c.titular + (textoTamano(c) ? ' · ' + textoTamano(c) : '')));
    li.appendChild(crear('div', 'sub',
      movs.length + (movs.length === 1 ? ' movimiento' : ' movimientos') +
      ' · Gastos totales: ' + moneda.format(gastos)));

    const botones = crear('div', 'botones');
    const btnEditar = crear('button', 'btn-mini', 'Editar');
    btnEditar.type = 'button';
    btnEditar.addEventListener('click', () => editarCuenta(c));
    const btnBorrar = crear('button', 'btn-mini rojo', 'Borrar');
    btnBorrar.type = 'button';
    btnBorrar.addEventListener('click', () => borrarCuenta(c));
    botones.append(btnEditar, btnBorrar);

    li.appendChild(botones);
    listaCuentas.appendChild(li);
  });

  vacioCuentas.hidden = datos.cuentas.length > 0;
  $('sinResultadosCuentas').hidden = !(datos.cuentas.length > 0 && ordenadas.length === 0);
  $('buscarCuenta').hidden = datos.cuentas.length === 0;
}

function editarCuenta(c) {
  const nombre = prompt('Nombre:', c.nombre);
  if (nombre === null) return;
  const titular = prompt('Titular:', c.titular);
  if (titular === null) return;
  const tam = prompt(c.tipo === 'parcela' ? 'Hectáreas:' : 'Número de cabezas:', c.tamano || '');
  if (tam === null) return;

  if (nombre.trim()) c.nombre = nombre.trim();
  if (titular.trim()) c.titular = titular.trim();
  c.tamano = parseFloat(tam) || 0;
  guardar();
  mostrarTodo();
}

function borrarCuenta(c) {
  const cantidad = datos.movimientos.filter((m) => m.cuentaId === c.id).length;
  let mensaje = `¿Borrar "${c.nombre}"?`;
  if (cantidad > 0) {
    mensaje += ` Se borrarán también sus ${cantidad} movimientos.`;
  }
  const nApl = datos.aplicaciones.filter((a) => a.cuentaId === c.id).length;
  const nRiegos = datos.riegos.filter((r) => r.cuentaId === c.id).length;
  if (nApl + nRiegos > 0) {
    mensaje += ` También se borrarán sus registros de aplicaciones (${nApl}) y de riego (${nRiegos}).`;
  }
  if (!confirm(mensaje)) return;

  datos.cuentas = datos.cuentas.filter((x) => x.id !== c.id);
  datos.movimientos = datos.movimientos.filter((m) => m.cuentaId !== c.id);
  datos.aplicaciones = datos.aplicaciones.filter((a) => a.cuentaId !== c.id);
  datos.riegos = datos.riegos.filter((r) => r.cuentaId !== c.id);
  datos.labores.forEach((l) => { if (l.cuentaId === c.id) l.cuentaId = ''; });
  guardar();
  mostrarTodo();
}

// ---------- Ciclos o temporadas ----------
function buscarCiclo(id) {
  return datos.ciclos.find((c) => c.id === id);
}

function cicloSeleccionado() {
  return buscarCiclo(filtroCiclo.value);
}

function ciclosOrdenados() {
  return datos.ciclos.slice().sort((a, b) => b.inicio.localeCompare(a.inicio));
}

function rangoCiclo(c) {
  return formatearFecha(c.inicio) + ' al ' + formatearFecha(c.fin);
}

// ¿El movimiento cae dentro de las fechas del ciclo? (AAAA-MM-DD se compara como texto)
function enCiclo(m, c) {
  return m.fecha >= c.inicio && m.fecha <= c.fin;
}

// Texto del periodo para el PDF
function textoPeriodo() {
  const c = cicloSeleccionado();
  if (c) return c.nombre + ' (' + rangoCiclo(c) + ')';
  return filtroMes.value ? nombreDelMes(filtroMes.value) : 'Todos los periodos';
}

// Parte del nombre de archivo para PDF y CSV
function nombreArchivoPeriodo() {
  const c = cicloSeleccionado();
  if (c) return normalizar(c.nombre).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ciclo';
  return filtroMes.value || 'todo';
}

function llenarFiltroCiclo() {
  const anterior = filtroCiclo.value;
  filtroCiclo.innerHTML = '';
  filtroCiclo.appendChild(crearOpcion('', 'Ninguno (usar mes)'));
  ciclosOrdenados().forEach((c) => {
    filtroCiclo.appendChild(crearOpcion(c.id, c.nombre + ' (' + rangoCiclo(c) + ')'));
  });
  if (Array.from(filtroCiclo.options).some((o) => o.value === anterior)) {
    filtroCiclo.value = anterior;
  }
}

// Ciclos agrícolas habituales en México: Otoño-Invierno (1 oct - 31 mar)
// y Primavera-Verano (1 abr - 30 sep). Sugiere el ciclo actual o el próximo.
function sugerenciaCiclo(tipo) {
  const d = new Date();
  const y = d.getFullYear();
  const mes = d.getMonth() + 1;
  if (tipo === 'oi') {
    const y0 = mes <= 3 ? y - 1 : y;
    return {
      nombre: 'Otoño-Invierno ' + y0 + '-' + String(y0 + 1).slice(2),
      inicio: y0 + '-10-01',
      fin: (y0 + 1) + '-03-31'
    };
  }
  const y0 = mes >= 10 ? y + 1 : y;
  return { nombre: 'Primavera-Verano ' + y0, inicio: y0 + '-04-01', fin: y0 + '-09-30' };
}

function aplicarSugerencia(tipo) {
  const s = sugerenciaCiclo(tipo);
  $('cicloNombre').value = s.nombre;
  $('cicloInicio').value = s.inicio;
  $('cicloFin').value = s.fin;
}
$('sugOI').addEventListener('click', () => aplicarSugerencia('oi'));
$('sugPV').addEventListener('click', () => aplicarSugerencia('pv'));

let cicloEditando = null;

function terminarEdicionCiclo() {
  cicloEditando = null;
  $('cicloNombre').value = '';
  $('cicloInicio').value = '';
  $('cicloFin').value = '';
  $('tituloCiclo').textContent = 'Nuevo ciclo o temporada';
  $('btnGuardarCiclo').textContent = 'Agregar ciclo';
  $('btnCancelarCiclo').hidden = true;
}
$('btnCancelarCiclo').addEventListener('click', terminarEdicionCiclo);

$('formCiclo').addEventListener('submit', (e) => {
  e.preventDefault();

  const nombre = $('cicloNombre').value.trim();
  const inicio = $('cicloInicio').value;
  const fin = $('cicloFin').value;
  if (!nombre || !inicio || !fin) return;

  if (fin < inicio) {
    alert('La fecha en que termina no puede ser antes de la fecha en que inicia.');
    $('cicloFin').focus();
    return;
  }

  const existente = cicloEditando ? buscarCiclo(cicloEditando) : null;
  if (existente) {
    existente.nombre = nombre;
    existente.inicio = inicio;
    existente.fin = fin;
  } else {
    datos.ciclos.push({ id: String(Date.now()), nombre: nombre, inicio: inicio, fin: fin });
  }
  guardar();
  terminarEdicionCiclo();
  mostrarTodo();
});

function editarCiclo(c) {
  cicloEditando = c.id;
  $('cicloNombre').value = c.nombre;
  $('cicloInicio').value = c.inicio;
  $('cicloFin').value = c.fin;
  $('tituloCiclo').textContent = 'Editar ciclo';
  $('btnGuardarCiclo').textContent = 'Guardar cambios';
  $('btnCancelarCiclo').hidden = false;
  window.scrollTo(0, 0);
}

function borrarCiclo(c) {
  if (!confirm(`¿Borrar el ciclo "${c.nombre}"? Los movimientos NO se borran.`)) return;
  datos.ciclos = datos.ciclos.filter((x) => x.id !== c.id);
  guardar();
  if (cicloEditando === c.id) terminarEdicionCiclo();
  if (filtroCiclo.value === c.id) {
    filtroCiclo.value = '';
    filtroMes.value = hoy().slice(0, 7);
  }
  mostrarTodo();
}

function mostrarCiclos() {
  const ul = $('listaCiclos');
  ul.innerHTML = '';
  const t = hoy();

  ciclosOrdenados().forEach((c) => {
    const n = datos.movimientos.filter((m) => enCiclo(m, c)).length;

    const li = crear('li', 'cuenta-item');
    const nombre = crear('div', 'nombre', c.nombre);
    if (t >= c.inicio && t <= c.fin) nombre.appendChild(crear('span', 'tag', 'Actual'));
    li.appendChild(nombre);
    li.appendChild(crear('div', 'sub', rangoCiclo(c)));
    li.appendChild(crear('div', 'sub', n + (n === 1 ? ' movimiento' : ' movimientos')));

    const botones = crear('div', 'botones');
    const btnVer = crear('button', 'btn-mini verde', 'Ver resumen');
    btnVer.type = 'button';
    btnVer.addEventListener('click', () => {
      filtroCiclo.value = c.id;
      filtroMes.value = '';
      mostrarVista('resumen');
      mostrarResumen();
    });
    const btnEditar = crear('button', 'btn-mini', 'Editar');
    btnEditar.type = 'button';
    btnEditar.addEventListener('click', () => editarCiclo(c));
    const btnBorrar = crear('button', 'btn-mini rojo', 'Borrar');
    btnBorrar.type = 'button';
    btnBorrar.addEventListener('click', () => borrarCiclo(c));
    botones.append(btnVer, btnEditar, btnBorrar);

    li.appendChild(botones);
    ul.appendChild(li);
  });

  $('vacioCiclos').hidden = datos.ciclos.length > 0;
}

// Compara los ciclos (respeta el filtro de parcela o ganado, no el de mes)
function mostrarComparacion() {
  const panel = $('panelComparar');
  const ul = $('listaComparar');
  ul.innerHTML = '';

  const ciclos = ciclosOrdenados();
  panel.hidden = ciclos.length < 2;
  if (ciclos.length < 2) return;

  const sel = filtroCuenta.value;
  const cuenta = sel === 'todas' ? undefined : buscarCuenta(sel);
  const delaCuenta = datos.movimientos.filter((m) => sel === 'todas' || m.cuentaId === sel);

  ciclos.forEach((ciclo) => {
    const movs = delaCuenta.filter((m) => enCiclo(m, ciclo));
    let gastos = 0;
    let ingresos = 0;
    movs.forEach((m) => {
      if (m.tipo === 'gasto') gastos += m.monto;
      else ingresos += m.monto;
    });

    const li = crear('li', 'fila-cuenta');
    const info = crear('div');
    info.appendChild(crear('div', 'nombre', ciclo.nombre));
    info.appendChild(crear('div', 'sub', rangoCiclo(ciclo)));
    if (movs.length === 0) {
      info.appendChild(crear('div', 'sub', 'Sin movimientos'));
    } else {
      indicadores(cuenta, movs).forEach((l) => info.appendChild(crear('div', 'sub', l)));
    }

    const cifras = crear('div', 'cifras');
    if (movs.length > 0) {
      cifras.appendChild(crear('div', 'g', 'Gastos ' + moneda.format(gastos)));
      cifras.appendChild(crear('div', 'i', 'Ingresos ' + moneda.format(ingresos)));
      cifras.appendChild(crear('div', ingresos - gastos >= 0 ? 'i' : 'g',
        'Balance ' + moneda.format(ingresos - gastos)));
    }

    li.append(info, cifras);
    ul.appendChild(li);
  });
}

// ---------- Cuentas por cobrar y por pagar ----------
// "Cobrar a Don Pedro" / "Pagar a Agroinsumos" (o "Cobrar: Venta de cosecha" si no hay nombre)
function tituloCobro(m) {
  const verbo = m.tipo === 'ingreso' ? 'Cobrar' : 'Pagar';
  return m.contraparte ? `${verbo} a ${m.contraparte}` : `${verbo}: ${m.categoria}`;
}

// Texto para el PDF: estado de un movimiento pendiente o ya cobrado/pagado
function textoEstado(m) {
  if (m.pendiente) {
    const quien = m.contraparte
      ? (m.tipo === 'ingreso' ? 'cobrar a ' : 'pagar a ') + m.contraparte
      : (m.tipo === 'ingreso' ? 'por cobrar' : 'por pagar');
    return '(Pendiente: ' + quien + (m.vence ? ', vence ' + formatearFecha(m.vence) : '') + ')';
  }
  if (m.pagadoEn) {
    return '(' + (m.tipo === 'ingreso' ? 'Cobrado' : 'Pagado') + ' el ' + formatearFecha(m.pagadoEn) + ')';
  }
  return '';
}

// Líneas "Pendiente de cobro / de pago" para el final de cada sección del PDF
function lineasPendientes(movs) {
  let cobrar = 0, pagar = 0;
  movs.forEach((m) => {
    if (!m.pendiente) return;
    if (m.tipo === 'ingreso') cobrar += m.monto;
    else pagar += m.monto;
  });
  const lineas = [];
  if (cobrar > 0) lineas.push('Pendiente de cobro: ' + moneda.format(cobrar));
  if (pagar > 0) lineas.push('Pendiente de pago: ' + moneda.format(pagar));
  return lineas;
}

function marcarPagado(m) {
  const palabra = m.tipo === 'ingreso' ? 'cobrado' : 'pagado';
  const quien = m.contraparte ? ' (' + m.contraparte + ')' : '';
  if (!confirm(`¿Marcar como ${palabra} ${moneda.format(m.monto)}${quien}?`)) return;
  m.pendiente = false;
  m.pagadoEn = hoy();
  guardar();
  mostrarResumen();
}

function mostrarPendientes() {
  const sel = filtroCuenta.value;
  const pend = datos.movimientos
    .filter((m) => m.pendiente && (sel === 'todas' || m.cuentaId === sel))
    .sort((a, b) => (a.vence || '9999-99-99').localeCompare(b.vence || '9999-99-99') || a.id - b.id);

  let porCobrar = 0;
  let porPagar = 0;
  pend.forEach((m) => {
    if (m.tipo === 'ingreso') porCobrar += m.monto;
    else porPagar += m.monto;
  });
  $('totalPorCobrar').textContent = moneda.format(porCobrar);
  $('totalPorPagar').textContent = moneda.format(porPagar);

  const ul = $('listaPendientes');
  ul.innerHTML = '';
  pend.forEach((m) => {
    const n = m.vence ? diasHasta(m.vence) : null;
    const li = crear('li', 'fila-cuenta' + (n !== null && n < 0 ? ' atrasada' : ''));

    const info = crear('div');
    info.appendChild(crear('div', 'nombre', tituloCobro(m)));
    const partes = [m.categoria];
    if (m.cuentaId && buscarCuenta(m.cuentaId)) partes.push(nombreCuenta(m.cuentaId));
    partes.push(m.vence ? 'Vence ' + formatearFecha(m.vence) + ' · ' + textoDias(n) : 'Sin fecha límite');
    info.appendChild(crear('div', 'sub', partes.join(' · ')));

    const botones = crear('div', 'botones');
    const btn = crear('button', 'btn-mini verde', m.tipo === 'ingreso' ? 'Marcar cobrado' : 'Marcar pagado');
    btn.type = 'button';
    btn.addEventListener('click', () => marcarPagado(m));
    botones.appendChild(btn);
    info.appendChild(botones);

    const cifras = crear('div', 'cifras');
    cifras.appendChild(crear('div', m.tipo === 'ingreso' ? 'i' : 'g', moneda.format(m.monto)));

    li.append(info, cifras);
    ul.appendChild(li);
  });
  $('vacioPendientes').hidden = pend.length > 0;
}

// Elemento de la agenda para un cobro o pago con fecha límite
function crearCobro(m) {
  const n = diasHasta(m.vence);
  const li = crear('li', 'labor' + (n < 0 ? ' atrasada' : ''));

  const cat = crear('div', 'cat', tituloCobro(m));
  cat.appendChild(crear('span', 'tag pend', m.tipo === 'ingreso' ? 'Cobro' : 'Pago'));
  li.appendChild(cat);

  const partes = [formatearFecha(m.vence) + ' · ' + textoDias(n), moneda.format(m.monto), m.categoria];
  if (m.cuentaId && buscarCuenta(m.cuentaId)) partes.push(nombreCuenta(m.cuentaId));
  li.appendChild(crear('div', 'detalle', partes.join(' · ')));

  const botones = crear('div', 'botones');
  const btn = crear('button', 'btn-mini verde', m.tipo === 'ingreso' ? 'Cobrado' : 'Pagado');
  btn.type = 'button';
  btn.addEventListener('click', () => marcarPagado(m));
  botones.appendChild(btn);
  li.appendChild(botones);
  return li;
}

// ---------- Agenda de labores ----------
const LABORES_COMUNES = [
  'Preparar terreno', 'Sembrar', 'Fertilizar', 'Fumigar', 'Regar',
  'Cosechar', 'Vacunar', 'Desparasitar', 'Pagar riego', 'Pagar jornaleros'
];

// Días que faltan para una fecha AAAA-MM-DD (negativo = ya pasó)
function diasHasta(fecha) {
  const [a, m, d] = fecha.split('-').map(Number);
  const [ha, hm, hd] = hoy().split('-').map(Number);
  return Math.round((new Date(a, m - 1, d) - new Date(ha, hm - 1, hd)) / 86400000);
}

function textoDias(n) {
  if (n === 0) return 'Hoy';
  if (n === 1) return 'Mañana';
  if (n === -1) return 'Ayer';
  if (n > 1) return `En ${n} días`;
  return `Hace ${-n} días`;
}

LABORES_COMUNES.forEach((nombre) => {
  const chip = crear('button', 'chip', nombre);
  chip.type = 'button';
  chip.addEventListener('click', () => {
    $('laborTitulo').value = nombre;
    $('laborTitulo').focus();
  });
  $('chipsLabor').appendChild(chip);
});

$('formLabor').addEventListener('submit', (e) => {
  e.preventDefault();
  const titulo = $('laborTitulo').value.trim();
  const fecha = $('laborFecha').value;
  if (!titulo || !fecha) return;

  datos.labores.push({
    id: String(Date.now()),
    titulo: titulo,
    fecha: fecha,
    cuentaId: $('laborCuenta').value,
    nota: $('laborNota').value.trim(),
    hecha: false,
    hechaEn: ''
  });
  guardar();

  $('laborTitulo').value = '';
  $('laborNota').value = '';
  mostrarAgenda();
});

function crearLabor(l) {
  const n = diasHasta(l.fecha);
  const atrasada = !l.hecha && n < 0;
  const li = crear('li', 'labor' + (atrasada ? ' atrasada' : '') + (l.hecha ? ' hecha' : ''));

  li.appendChild(crear('div', 'cat', l.titulo));
  const partes = [formatearFecha(l.fecha) + ' · ' + textoDias(n)];
  if (l.cuentaId && buscarCuenta(l.cuentaId)) partes.push(nombreCuenta(l.cuentaId));
  if (l.nota) partes.push(l.nota);
  li.appendChild(crear('div', 'detalle', partes.join(' · ')));

  const botones = crear('div', 'botones');
  const btnHecha = crear('button', l.hecha ? 'btn-mini' : 'btn-mini verde', l.hecha ? 'Deshacer' : 'Hecha');
  btnHecha.type = 'button';
  btnHecha.addEventListener('click', () => {
    l.hecha = !l.hecha;
    l.hechaEn = l.hecha ? hoy() : '';
    guardar();
    mostrarAgenda();
  });
  const btnBorrar = crear('button', 'btn-mini rojo', 'Borrar');
  btnBorrar.type = 'button';
  btnBorrar.addEventListener('click', () => {
    if (!confirm(`¿Borrar la labor "${l.titulo}"?`)) return;
    datos.labores = datos.labores.filter((x) => x.id !== l.id);
    guardar();
    mostrarAgenda();
  });
  botones.append(btnHecha, btnBorrar);
  li.appendChild(botones);
  return li;
}

function mostrarAgenda() {
  // Labores pendientes + cobros y pagos con fecha límite, todo en orden de fecha
  const items = [];
  datos.labores.filter((l) => !l.hecha).forEach((l) => {
    items.push({ fecha: l.fecha, clave: l.id, crear: () => crearLabor(l) });
  });
  datos.movimientos.filter((m) => m.pendiente && m.vence).forEach((m) => {
    items.push({ fecha: m.vence, clave: String(m.id), crear: () => crearCobro(m) });
  });
  datos.riegos.filter((r) => !r.hecho).forEach((r) => {
    items.push({ fecha: r.fecha, clave: r.id, crear: () => crearRiego(r) });
  });
  items.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.clave.localeCompare(b.clave));

  const grupos = [
    { titulo: 'Atrasadas', clase: 'atrasadas', filtro: (n) => n < 0 },
    { titulo: 'Hoy', clase: '', filtro: (n) => n === 0 },
    { titulo: 'Próximos 7 días', clase: '', filtro: (n) => n >= 1 && n <= 7 },
    { titulo: 'Más adelante', clase: '', filtro: (n) => n > 7 }
  ];

  const contenedor = $('agendaGrupos');
  contenedor.innerHTML = '';
  grupos.forEach((g) => {
    const delGrupo = items.filter((it) => g.filtro(diasHasta(it.fecha)));
    if (delGrupo.length === 0) return;
    const panel = crear('div', 'panel grupo-labores');
    panel.appendChild(crear('h2', g.clase, `${g.titulo} (${delGrupo.length})`));
    const ul = crear('ul', 'lista');
    delGrupo.forEach((it) => ul.appendChild(it.crear()));
    panel.appendChild(ul);
    contenedor.appendChild(panel);
  });
  $('vacioAgenda').hidden = items.length > 0;

  // Últimas 5 labores hechas
  const hechas = datos.labores
    .filter((l) => l.hecha)
    .sort((a, b) => (b.hechaEn || '').localeCompare(a.hechaEn || '') || b.id.localeCompare(a.id))
    .slice(0, 5);
  $('listaHechas').innerHTML = '';
  hechas.forEach((l) => $('listaHechas').appendChild(crearLabor(l)));
  $('panelHechas').hidden = hechas.length === 0;

  actualizarAvisoAgenda();
}

// Aviso arriba y número rojo en el botón Agenda
function actualizarAvisoAgenda() {
  let atrasadas = 0, deHoy = 0, deManana = 0;
  const fechas = datos.labores.filter((l) => !l.hecha).map((l) => l.fecha)
    .concat(datos.movimientos.filter((m) => m.pendiente && m.vence).map((m) => m.vence))
    .concat(datos.riegos.filter((r) => !r.hecho).map((r) => r.fecha));
  fechas.forEach((f) => {
    const n = diasHasta(f);
    if (n < 0) atrasadas++;
    else if (n === 0) deHoy++;
    else if (n === 1) deManana++;
  });

  const urgentes = atrasadas + deHoy;
  const insignia = $('insignia');
  insignia.textContent = urgentes;
  insignia.hidden = urgentes === 0;

  const partes = [];
  if (atrasadas) partes.push(`${atrasadas} atrasada${atrasadas === 1 ? '' : 's'}`);
  if (deHoy) partes.push(`${deHoy} para hoy`);
  if (deManana) partes.push(`${deManana} para mañana`);

  const aviso = $('avisoAgenda');
  aviso.hidden = partes.length === 0 || vistaActual === 'agenda';
  aviso.textContent = 'Agenda: ' + partes.join(' · ') + '  ›';
  aviso.classList.toggle('urgente', atrasadas > 0);
}

$('avisoAgenda').addEventListener('click', () => mostrarVista('agenda'));

// Al volver a la app (otro día, por ejemplo), recalcular los avisos
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') mostrarAgenda();
});

// ---------- Configuración (datos del dueño) ----------
function llenarConfig() {
  $('confNombre').value = datos.config.nombre;
  $('confTelefono').value = datos.config.telefono;
  $('confRfc').value = datos.config.rfc;
  $('confDireccion').value = datos.config.direccion;
}

formConfig.addEventListener('submit', (e) => {
  e.preventDefault();

  const rfc = $('confRfc').value.replace(/\s/g, '').toUpperCase();

  // RFC: 3 o 4 letras, 6 números (fecha) y 3 caracteres de homoclave
  if (rfc && !/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(rfc)) {
    alert('El RFC no parece válido. Debe tener 12 o 13 caracteres, por ejemplo: PEPJ800101AB1. Si no lo quieres poner, déjalo vacío.');
    $('confRfc').focus();
    return;
  }

  datos.config = {
    nombre: $('confNombre').value.trim(),
    telefono: $('confTelefono').value.trim(),
    rfc: rfc,
    direccion: $('confDireccion').value.trim()
  };
  guardar();
  llenarConfig();

  avisoConfig.textContent = 'Datos guardados';
  setTimeout(() => { avisoConfig.textContent = ''; }, 2500);
});

// ---------- PDF ----------
$('btnPDF').addEventListener('click', () => {
  const movs = movimientosFiltrados();
  if (movs.length === 0) {
    alert('No hay movimientos para el PDF.');
    return;
  }

  // Sin datos del dueño, el PDF sale sin la presentación formal
  if (!datos.config.nombre) {
    const sinDatos = confirm(
      'Todavía no llenaste los datos del dueño en Ajustes.\n\n' +
      'Aceptar: descargar el PDF sin presentación.\n' +
      'Cancelar: ir a Ajustes para llenarlos.'
    );
    if (!sinDatos) {
      mostrarVista('config');
      return;
    }
  }

  // Una sección por parcela o ganado
  const ids = Array.from(new Set(movs.map((m) => m.cuentaId)));
  const grupos = ids.map((id) => {
    const c = buscarCuenta(id);
    const delGrupo = movs.filter((m) => m.cuentaId === id);
    return {
      titulo: c ? etiquetaCuenta(c) : 'General (sin parcela ni ganado)',
      titular: c ? c.titular : '',
      tamano: textoTamano(c),
      indicadores: indicadores(c, delGrupo).concat(lineasPendientes(delGrupo)),
      movs: delGrupo
        .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id - b.id) // más antiguos primero
        .map((m) => ({
          fecha: formatearFecha(m.fecha),
          tipo: m.tipo,
          detalle: textoDetalle(m) +
            (m.cantidad ? ' (' + textoCantidad(m) + ')' : '') +
            (m.nota ? ' - ' + m.nota : '') +
            (textoEstado(m) ? ' ' + textoEstado(m) : ''),
          monto: m.monto
        }))
    };
  }).sort((a, b) => a.titulo.localeCompare(b.titulo));

  const pdf = reportePDF({
    periodo: textoPeriodo(),
    grupos: grupos,
    formato: (n) => moneda.format(n),
    emisor: datos.config
  });

  pdf.descargar('cuentas-campo-' + nombreArchivoPeriodo() + '.pdf');
});

// ---------- Exportar CSV ----------
$('btnExportar').addEventListener('click', () => {
  const movs = movimientosFiltrados();
  if (movs.length === 0) {
    alert('No hay movimientos para exportar.');
    return;
  }

  const comillas = (t) => '"' + String(t).replace(/"/g, '""') + '"';
  const filas = [
    ['Fecha', 'Tipo', 'Parcela o ganado', 'Titular', 'Categoría', 'Concepto', 'Monto', 'Cantidad', 'Unidad', 'Precio por unidad', 'Nota', 'Estado', 'Contraparte', 'Vence'].join(',')
  ];

  movs.forEach((m) => {
    const c = buscarCuenta(m.cuentaId);
    filas.push([
      m.fecha,
      m.tipo,
      comillas(c ? etiquetaCuenta(c) : 'General'),
      comillas(c ? c.titular : ''),
      comillas(m.categoria),
      comillas(m.concepto || ''),
      m.monto.toFixed(2),
      m.cantidad || '',
      comillas(m.unidad || ''),
      m.cantidad ? (m.monto / m.cantidad).toFixed(2) : '',
      comillas(m.nota),
      m.pendiente ? 'Pendiente' : 'Pagado',
      comillas(m.contraparte || ''),
      m.vence || ''
    ].join(','));
  });

  // \uFEFF para que Excel muestre bien los acentos
  const blob = new Blob(['\uFEFF' + filas.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'cuentas-campo-' + nombreArchivoPeriodo() + '.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

// ---------- Inicio ----------
function mostrarTodo() {
  llenarSelects();
  mostrarResumen();
  mostrarCuentas();
  mostrarAgenda();
  mostrarCiclos();
  mostrarCampo();
  mostrarClima();
}

inputFecha.value = hoy();
$('laborFecha').value = hoy();
filtroMes.value = hoy().slice(0, 7);
llenarConfig();
actualizarCategorias();
iniciarCampo();
mostrarTodo();
renovarClimaSiHaceFalta();

// ---------- Service worker (para que funcione sin internet) ----------
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}