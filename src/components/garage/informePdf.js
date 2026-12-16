import { armarPuntos, consultadoEl, fechaCorta, PUNTOS } from '../../utils/garage/documentacion';
import { formatCLP } from '../../utils/garage/base';

const NOTA = 'Informe informativo de RepuesTop. No reemplaza a los certificados oficiales: confirma en el Registro Civil, tu municipalidad o la planta de revisión técnica.';

/** Descarga el estado de los papeles del auto en un PDF de una o dos hojas. */
export async function descargarInforme(vehiculo, documentacion) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const puntos = Object.values(armarPuntos(documentacion));
  const ancho = 182;
  let y = 46;
  const espacio = (alto) => { if (y + alto > 278) { doc.addPage(); y = 20; } };
  const escribir = (texto, x, opciones = {}) => {
    const { tamano = 10, estilo = 'normal', color = [40, 52, 74], max = ancho } = opciones;
    doc.setFont('helvetica', estilo).setFontSize(tamano).setTextColor(...color);
    const lineas = doc.splitTextToSize(String(texto), max);
    const alto = lineas.length * tamano * 0.42;
    espacio(alto);
    doc.text(lineas, x, y);
    return alto;
  };

  doc.setFillColor(6, 48, 122).rect(0, 0, 210, 34, 'F');
  doc.setFont('helvetica', 'bold').setFontSize(18).setTextColor(255, 255, 255).text('Papeles de tu auto', 14, 15);
  doc.setFont('helvetica', 'normal').setFontSize(11).text([vehiculo.marca, vehiculo.modelo, vehiculo.anio, `patente ${vehiculo.patente}`].filter(Boolean).join(' · '), 14, 23);
  doc.setFontSize(9).text(`Al ${fechaCorta(new Date().toISOString())}`, 14, 29);

  for (const p of puntos) {
    espacio(13);
    const color = { green: [18, 148, 90], amber: [160, 100, 0], red: [214, 22, 29] }[p.tono] || [90, 102, 122];
    doc.setFillColor(...color).circle(16, y - 1.2, 1.5, 'F');
    const arriba = y;
    escribir(PUNTOS[p.id].titulo, 21, { estilo: 'bold', max: 92 });
    y = arriba;
    escribir([p.id === 'CAV' && p.grupo === 'adjuntar' ? 'Sin adjuntar' : p.etiqueta, p.ejemplo && '(dato de ejemplo)'].filter(Boolean).join(' '), 118, { color, max: 78 });
    y = arriba + 4.6;
    if (p.pie) escribir(`${p.pie.rotulo}: ${p.pie.valor}`, 118, { tamano: 9, color: [90, 102, 122], max: 78 });
    y += 4;
    doc.setDrawColor(226, 232, 240).line(14, y, 196, y);
    y += 6;
  }

  for (const a of documentacion.antecedentes.filter((x) => x.items?.length)) {
    y += 4;
    espacio(16);
    y += escribir(PUNTOS[a.tipo]?.titulo || 'Antecedentes', 14, { tamano: 12, estilo: 'bold', color: [6, 48, 122] }) + 2;
    for (const it of a.items) y += escribir(`• ${[it.titulo, it.detalle, fechaCorta(it.fecha), it.monto != null && formatCLP(it.monto), it.estado].filter(Boolean).join(' · ')}`, 16, { max: 176 }) + 1.5;
  }

  y += 6;
  const consulta = consultadoEl(documentacion);
  escribir([consulta && `Antecedentes consultados el ${consulta}.`, NOTA].filter(Boolean).join(' '), 14, { tamano: 8.5, color: [90, 102, 122] });
  doc.save(`Documentacion-${vehiculo.patente}.pdf`);
}
