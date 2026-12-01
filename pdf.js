// pdf.js
// Mini generador de PDF hecho a mano: no usa librerías externas,
// así funciona sin internet. Usa la letra Helvetica que ya trae todo PDF.

// Ancho de cada letra de Helvetica (de la letra 32 a la 126), en milésimas.
// Sirve para saber cuánto mide un texto y poder alinearlo o partirlo en líneas.
const ANCHOS_HELVETICA = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556,
  278, 278, 584, 584, 584, 556, 1015,
  667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667,
  778, 722, 667, 611, 722, 667, 944, 667, 667, 611,
  278, 278, 278, 469, 556, 333,
  556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556,
  556, 333, 500, 278, 556, 500, 722, 500, 500, 500,
  334, 260, 334, 584
];

class DocumentoPDF {
  constructor() {
    this.ancho = 595;  // hoja A4, en puntos
    this.alto = 842;
    this.margen = 40;
    this.paginas = [];
    this.cerrado = false;
    this.nuevaPagina();
  }

  nuevaPagina() {
    this.ops = [];
    this.paginas.push(this.ops);
    this.y = this.alto - this.margen;  // "cursor": va bajando mientras escribimos
  }

  // Si ya no cabe "alto" más en la hoja, pasa a una nueva.
  // Devuelve true si cambió de hoja.
  asegurar(alto) {
    if (this.y - alto < this.margen + 20) {
      this.nuevaPagina();
      return true;
    }
    return false;
  }

  // Deja solo letras que el PDF puede mostrar (las demás salen como "?")
  static limpiar(t) {
    return String(t)
      .replace(/[\u00a0\t\r\n]/g, ' ')
      .replace(/[\u2013\u2014]/g, '-')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201c\u201d]/g, '"')
      .replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
  }

  static escapar(t) {
    return t.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  }

  // Cuánto mide un texto, en puntos
  static medir(t, tam, negrita) {
    let suma = 0;
    for (const ch of DocumentoPDF.limpiar(t)) {
      const c = ch.charCodeAt(0);
      suma += (c >= 32 && c <= 126) ? ANCHOS_HELVETICA[c - 32] : 556;
    }
    return (suma * tam / 1000) * (negrita ? 1.06 : 1);
  }

  texto(t, x, y, { tam = 10, negrita = false, der = false, color = [0, 0, 0] } = {}) {
    t = DocumentoPDF.limpiar(t);
    if (der) x -= DocumentoPDF.medir(t, tam, negrita);
    const [r, g, b] = color;
    this.ops.push(
      `${r} ${g} ${b} rg BT /${negrita ? 'F2' : 'F1'} ${tam} Tf ` +
      `${x.toFixed(2)} ${y.toFixed(2)} Td (${DocumentoPDF.escapar(t)}) Tj ET`
    );
  }

  linea(x1, y1, x2, y2, gris = 0.7, grosor = 0.5) {
    this.ops.push(`${gris} G ${grosor} w ${x1} ${y1} m ${x2} ${y2} l S`);
  }

  caja(x, y, w, h, [r, g, b]) {
    this.ops.push(`${r} ${g} ${b} rg ${x} ${y} ${w} ${h} re f`);
  }

  // Parte un texto largo en varias líneas que quepan en "anchoMax"
  partir(t, anchoMax, tam, negrita) {
    const lineas = [];
    let actual = '';
    for (const palabra of DocumentoPDF.limpiar(t).split(' ')) {
      const prueba = actual ? actual + ' ' + palabra : palabra;
      if (DocumentoPDF.medir(prueba, tam, negrita) <= anchoMax) {
        actual = prueba;
        continue;
      }
      if (actual) lineas.push(actual);
      actual = palabra;
      // Si una sola palabra es más larga que la línea, la cortamos
      while (DocumentoPDF.medir(actual, tam, negrita) > anchoMax && actual.length > 1) {
        let corte = actual.length - 1;
        while (corte > 1 && DocumentoPDF.medir(actual.slice(0, corte), tam, negrita) > anchoMax) corte--;
        lineas.push(actual.slice(0, corte));
        actual = actual.slice(corte);
      }
    }
    lineas.push(actual);
    return lineas;
  }

  // Arma el archivo PDF y lo devuelve como bytes
  bytes() {
    if (!this.cerrado) {
      // Pie de página en todas las hojas
      const total = this.paginas.length;
      this.paginas.forEach((ops, i) => {
        this.ops = ops;
        this.linea(this.margen, 36, this.ancho - this.margen, 36, 0.8);
        this.texto('Cuentas del Campo', this.margen, 24, { tam: 8, color: [0.4, 0.4, 0.4] });
        this.texto(`Página ${i + 1} de ${total}`, this.ancho - this.margen, 24,
          { tam: 8, der: true, color: [0.4, 0.4, 0.4] });
      });
      this.cerrado = true;
    }

    // Objetos del PDF: 1 catálogo, 2 páginas, 3 y 4 las letras, luego cada hoja
    const objs = [];
    const n = this.paginas.length;
    const hijos = this.paginas.map((_, i) => `${5 + 2 * i} 0 R`).join(' ');
    objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    objs[2] = `<< /Type /Pages /Kids [${hijos}] /Count ${n} >>`;
    objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    this.paginas.forEach((ops, i) => {
      const contenido = ops.join('\n');
      objs[5 + 2 * i] =
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.ancho} ${this.alto}] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + 2 * i} 0 R >>`;
      objs[6 + 2 * i] = `<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream`;
    });

    let salida = '%PDF-1.4\n';
    const posiciones = [];
    for (let i = 1; i < objs.length; i++) {
      posiciones[i] = salida.length;
      salida += `${i} 0 obj\n${objs[i]}\nendobj\n`;
    }
    const inicioXref = salida.length;
    salida += `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
    for (let i = 1; i < objs.length; i++) {
      salida += String(posiciones[i]).padStart(10, '0') + ' 00000 n \n';
    }
    salida += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${inicioXref}\n%%EOF`;

    const datos = new Uint8Array(salida.length);
    for (let i = 0; i < salida.length; i++) datos[i] = salida.charCodeAt(i) & 255;
    return datos;
  }

  descargar(nombreArchivo) {
    const blob = new Blob([this.bytes()], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombreArchivo;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
}

// ---------------------------------------------------------------
// Arma el reporte de compras y costos.
//   periodo : texto, ej. "Noviembre 2026"
//   grupos  : [{ titulo, titular, tamano, indicadores: [texto],
//                movs: [{ fecha, tipo, detalle, monto }] }]
//   formato : función que convierte un número en dinero ($1,200.00)
//   emisor  : datos del dueño de la app { nombre, telefono, rfc, direccion }
//             (si no hay nombre, el reporte sale sin la presentación formal)
// ---------------------------------------------------------------
function reportePDF({ periodo, grupos, formato, emisor = {} }) {
  const pdf = new DocumentoPDF();

  const VERDE = [0.18, 0.42, 0.23];
  const VERDE_OSCURO = [0.12, 0.29, 0.16];
  const ROJO = [0.70, 0.25, 0.18];
  const GRIS = [0.4, 0.4, 0.4];
  const BLANCO = [1, 1, 1];
  const FONDO = [0.93, 0.95, 0.91];

  const izq = pdf.margen;
  const der = pdf.ancho - pdf.margen;
  const colFecha = izq + 8;
  const colTipo = izq + 68;
  const colDetalle = izq + 125;
  const colMonto = der - 8;
  const anchoDetalle = 285;

  function totales(movs) {
    let gastos = 0;
    let ingresos = 0;
    movs.forEach((m) => {
      if (m.tipo === 'gasto') gastos += m.monto;
      else ingresos += m.monto;
    });
    return { gastos: gastos, ingresos: ingresos, balance: ingresos - gastos };
  }

  function textoTotales(t) {
    return `Gastos: ${formato(t.gastos)}     Ingresos: ${formato(t.ingresos)}     Balance: ${formato(t.balance)}`;
  }

  function encabezadoColumnas() {
    const base = pdf.y - 9;
    pdf.texto('Fecha', colFecha, base, { tam: 9, negrita: true, color: GRIS });
    pdf.texto('Tipo', colTipo, base, { tam: 9, negrita: true, color: GRIS });
    pdf.texto('Detalle', colDetalle, base, { tam: 9, negrita: true, color: GRIS });
    pdf.texto('Monto', colMonto, base, { tam: 9, negrita: true, color: GRIS, der: true });
    pdf.y -= 14;
    pdf.linea(izq, pdf.y, der, pdf.y, 0.6);
    pdf.y -= 4;
  }

  // Título
  pdf.caja(izq, pdf.y - 30, der - izq, 30, VERDE);
  pdf.texto('Cuentas del Campo - Reporte de compras y costos', izq + 10, pdf.y - 20,
    { tam: 14, negrita: true, color: BLANCO });
  pdf.y -= 46;
  pdf.texto('Periodo: ' + periodo, izq, pdf.y, { tam: 10 });
  pdf.texto('Generado: ' + new Date().toLocaleDateString('es-MX'), der, pdf.y,
    { tam: 10, der: true, color: GRIS });
  pdf.y -= 20;

  // ¿A quién se entrega? Si todas las secciones tienen el mismo titular, es él.
  const titulares = Array.from(new Set(grupos.map((g) => g.titular).filter(Boolean)));
  const receptor = titulares.length === 1 ? titulares[0] : '';

  // Presentación formal (solo si el dueño puso su nombre en Configuración)
  if (emisor.nombre) {
    const anchoCol = 235;
    const xDer = izq + 270;

    const izqLineas = [{ t: 'PRESENTADO POR', tam: 8, negrita: true, color: GRIS }];
    pdf.partir(emisor.nombre, anchoCol, 11, true).forEach((l) => {
      izqLineas.push({ t: l, tam: 11, negrita: true, color: VERDE_OSCURO });
    });
    if (emisor.telefono) izqLineas.push({ t: 'Tel.: ' + emisor.telefono, tam: 10 });
    if (emisor.rfc) izqLineas.push({ t: 'RFC: ' + emisor.rfc, tam: 10 });
    if (emisor.direccion) {
      pdf.partir('Domicilio: ' + emisor.direccion, anchoCol, 10, false).forEach((l) => {
        izqLineas.push({ t: l, tam: 10 });
      });
    }

    const derLineas = [];
    if (titulares.length > 0) {
      derLineas.push({ t: 'ENTREGADO A', tam: 8, negrita: true, color: GRIS });
      if (receptor) {
        pdf.partir(receptor, anchoCol, 11, true).forEach((l) => {
          derLineas.push({ t: l, tam: 11, negrita: true, color: VERDE_OSCURO });
        });
      } else {
        derLineas.push({ t: 'Titulares indicados en cada sección', tam: 10 });
      }
    }

    const filas = Math.max(izqLineas.length, derLineas.length);
    const altoBloque = filas * 14 + 14;
    pdf.asegurar(altoBloque + 70);
    pdf.caja(izq, pdf.y - altoBloque, der - izq, altoBloque, FONDO);
    izqLineas.forEach((l, i) => {
      pdf.texto(l.t, izq + 10, pdf.y - 18 - i * 14, l);
    });
    derLineas.forEach((l, i) => {
      pdf.texto(l.t, xDer, pdf.y - 18 - i * 14, l);
    });
    pdf.y -= altoBloque + 14;

    const parrafo = receptor
      ? `Por medio del presente, ${emisor.nombre} hace entrega a ${receptor} del reporte de compras y costos, con el detalle de los gastos e ingresos registrados en las parcelas y/o ganado que se indican a continuación.`
      : `Por medio del presente, ${emisor.nombre} hace entrega del reporte de compras y costos, con el detalle de los gastos e ingresos registrados en las parcelas y/o ganado que se indican a continuación.`;
    pdf.partir(parrafo, der - izq, 10, false).forEach((l) => {
      pdf.texto(l, izq, pdf.y - 10);
      pdf.y -= 14;
    });
    pdf.y -= 4;
  }

  // Una sección por parcela o ganado
  grupos.forEach((g) => {
    pdf.asegurar(90);
    pdf.y -= 6;

    const altoCaja = g.titular ? 36 : 24;
    pdf.caja(izq, pdf.y - altoCaja, der - izq, altoCaja, FONDO);
    pdf.texto(g.titulo, izq + 8, pdf.y - 16, { tam: 12, negrita: true, color: VERDE_OSCURO });
    if (g.titular) {
      pdf.texto('Titular: ' + g.titular + (g.tamano ? '   |   ' + g.tamano : ''),
        izq + 8, pdf.y - 30, { tam: 10 });
    }
    pdf.y -= altoCaja + 10;

    encabezadoColumnas();

    g.movs.forEach((m) => {
      const lineas = pdf.partir(m.detalle, anchoDetalle, 10, false);
      const altoFila = lineas.length * 12 + 6;
      if (pdf.asegurar(altoFila)) encabezadoColumnas();

      const base = pdf.y - 10;
      const esGasto = m.tipo === 'gasto';
      pdf.texto(m.fecha, colFecha, base);
      pdf.texto(esGasto ? 'Gasto' : 'Ingreso', colTipo, base);
      lineas.forEach((l, i) => pdf.texto(l, colDetalle, base - i * 12));
      pdf.texto((esGasto ? '-' : '+') + formato(m.monto), colMonto, base,
        { negrita: true, der: true, color: esGasto ? ROJO : VERDE });

      pdf.y -= altoFila;
      pdf.linea(izq, pdf.y + 2, der, pdf.y + 2, 0.9);
    });

    pdf.asegurar(34);
    pdf.y -= 6;
    pdf.texto(textoTotales(totales(g.movs)), colMonto, pdf.y - 10,
      { tam: 10, negrita: true, der: true });
    pdf.y -= 16;
    (g.indicadores || []).forEach((linea) => {
      pdf.partir(linea, der - izq - 16, 9, false).forEach((l) => {
        pdf.asegurar(12);
        pdf.texto(l, colMonto, pdf.y - 10, { tam: 9, der: true, color: GRIS });
        pdf.y -= 12;
      });
    });
    pdf.y -= 14;
  });

  // Total general (solo si hay más de una sección)
  if (grupos.length > 1) {
    pdf.asegurar(60);
    const todos = [];
    grupos.forEach((g) => g.movs.forEach((m) => todos.push(m)));
    pdf.caja(izq, pdf.y - 44, der - izq, 44, VERDE);
    pdf.texto('TOTAL GENERAL', izq + 10, pdf.y - 17, { tam: 11, negrita: true, color: BLANCO });
    pdf.texto(textoTotales(totales(todos)), der - 10, pdf.y - 34,
      { tam: 10, negrita: true, der: true, color: BLANCO });
    pdf.y -= 54;
  }

  // Firmas: quien entrega y quien recibe
  if (emisor.nombre) {
    pdf.asegurar(130);
    pdf.y -= 16;
    const mitad = (der - izq) / 2;
    const x1 = izq + 10;
    const x2 = izq + mitad + 10;
    const ancho = mitad - 30;

    pdf.texto('Entrega', x1, pdf.y, { tam: 9, negrita: true, color: GRIS });
    pdf.texto('Recibí conforme', x2, pdf.y, { tam: 9, negrita: true, color: GRIS });
    pdf.y -= 48;
    pdf.linea(x1, pdf.y, x1 + ancho, pdf.y, 0.4, 0.8);
    pdf.linea(x2, pdf.y, x2 + ancho, pdf.y, 0.4, 0.8);
    pdf.y -= 14;

    const izqNombre = pdf.partir(emisor.nombre, ancho, 10, true);
    const derNombre = pdf.partir(receptor || 'Nombre y firma del titular', ancho, 10, !!receptor);
    izqNombre.forEach((l, i) => pdf.texto(l, x1, pdf.y - i * 12, { tam: 10, negrita: true }));
    derNombre.forEach((l, i) => pdf.texto(l, x2, pdf.y - i * 12, { tam: 10, negrita: !!receptor }));
    pdf.y -= Math.max(izqNombre.length, derNombre.length) * 12;
    if (emisor.telefono) {
      pdf.texto('Tel.: ' + emisor.telefono, x1, pdf.y, { tam: 9, color: GRIS });
      pdf.y -= 12;
    }
  }

  return pdf;
}