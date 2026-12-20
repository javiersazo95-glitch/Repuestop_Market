/**
 * Lo que el taller va anotando sobre un auto en su mesa de trabajo: qué pieza instaló, cuál hay que comprar y qué encontró.
 * El servidor acepta un solo registro por cita, así que el avance se guarda en este navegador hasta cerrar el trabajo.
 */
import { getAppointmentStartDate } from '../data/agendaConfig';
import { isAppointmentCurrent } from './appointmentHistory';

export const INSTALADA = 'instalada';
export const COMPRAR = 'comprar';
/** Topes del servidor (`AgendamientoResultadoRequestDTO`). */
export const TOPE = { texto: 1000, observaciones: 500, pieza: 120, nota: 200, piezas: 20, km: 2_000_000 };
const MINIMO = 10;
const LISTAS = ['EN_CARRO', 'COMPRADO', 'LO_TENGO'];

const clave = (citaId) => `rt-trabajo-${citaId}`;
const limpio = (texto) => String(texto ?? '').trim();
const unidades = (n) => Math.min(99, Math.max(1, Number.parseInt(n, 10) || 1));
const enLista = (piezas) => piezas.map((p) => (p.cantidad > 1 ? `${p.nombre} (${p.cantidad})` : p.nombre)).join(', ');

/**
 * En qué está la cita para el taller: 'responder' la solicitud, 'preparar' (confirmada, aún no llega la hora), 'trabajar'
 * (en curso), 'cerrar' (terminó y falta registrar) o 'cerrada'.
 */
export function momentoDeCita(cita, ahora = new Date()) {
  if (cita.result || cita.resultAvailable) return 'cerrada';
  if (cita.resultPending) return 'cerrar';
  if (!isAppointmentCurrent(cita, ahora)) return 'cerrada';
  if (cita.status === 'pending') return 'responder';
  const inicio = getAppointmentStartDate(cita.date, cita.time);
  return cita.canFinish || (inicio && inicio <= ahora) ? 'trabajar' : 'preparar';
}

/** Solo una cita de diagnóstico puede terminar en una lista de compras; la del arreglo cierra el trabajo. */
export const puedePedirRepuestos = (cita) => cita.stage === 'DIAGNOSTICO';

/** Con qué parte la mesa: lo que el cliente ya compró y trae viene marcado como instalado; el taller lo corrige. */
export function borradorNuevo(cita) {
  const piezas = {};
  const otras = [];
  const sumar = (codigo, nombre, cantidad) => {
    if (codigo) piezas[codigo] = piezas[codigo] || { hecho: INSTALADA, cantidad: unidades(cantidad), nota: '' };
    else if (!otras.some((o) => o.nombre === nombre)) otras.push({ id: `origen-${otras.length}`, nombre, hecho: INSTALADA, cantidad: unidades(cantidad), nota: '' });
  };
  const delDiagnostico = cita.stage === 'ARREGLO' ? (cita.diagnosis?.items || []).filter((i) => LISTAS.includes(i.estado)) : [];
  delDiagnostico.forEach((i) => sumar(i.mantencionCodigo, i.nombre, i.cantidad));
  (cita.parts || []).forEach((p) => {
    const codigos = p.maintenanceCodes || [];
    if (codigos.length) codigos.forEach((c) => sumar(c, p.name, p.quantity));
    else if (!delDiagnostico.length) sumar(null, p.name, p.quantity);
  });
  return { piezas, otras, diagnostico: '', recomendaciones: '', detalle: '', km: '', nota: 0, resultado: 'REALIZADA' };
}

export function leerBorrador(cita) {
  try {
    const guardado = JSON.parse(localStorage.getItem(clave(cita.id)));
    if (guardado?.piezas && Array.isArray(guardado.otras)) return { ...borradorNuevo(cita), ...guardado };
  } catch { /* sin borrador o ilegible: parte de cero */ }
  return borradorNuevo(cita);
}
export function guardarBorrador(citaId, borrador) {
  try { localStorage.setItem(clave(citaId), JSON.stringify(borrador)); return true; } catch { return false; }
}
export function borrarBorrador(citaId) {
  try { localStorage.removeItem(clave(citaId)); } catch { /* navegación privada */ }
}

/** Marca una pieza del catálogo; tocar la misma marca la quita. */
export function marcarPieza(borrador, codigo, hecho) {
  const { [codigo]: antes, ...resto } = borrador.piezas;
  return { ...borrador, piezas: antes?.hecho === hecho ? resto : { ...resto, [codigo]: { cantidad: 1, nota: '', ...antes, hecho } } };
}
export const cambiarPieza = (borrador, codigo, cambio) => ({ ...borrador, piezas: { ...borrador.piezas, [codigo]: { ...borrador.piezas[codigo], ...cambio } } });

/** Todo lo marcado, con nombre: `{ instaladas, porComprar }`. */
export function listasDeTrabajo(borrador, catalogo = []) {
  const nombres = new Map(catalogo.map((c) => [c.codigo, c.nombre]));
  const todas = [
    ...Object.entries(borrador.piezas).map(([codigo, p]) => ({ ...p, codigo, nombre: nombres.get(codigo) || codigo })),
    ...borrador.otras.map((o) => ({ ...o, codigo: null })),
  ];
  return { instaladas: todas.filter((p) => p.hecho === INSTALADA), porComprar: todas.filter((p) => p.hecho === COMPRAR) };
}

/** El catálogo como lo pinta el auto en 3D: verde lo instalado, rojo lo que hay que comprar y gris lo demás. */
export const piezasParaElAuto = (borrador, catalogo = []) => catalogo.map((c) => {
  const hecho = borrador.piezas[c.codigo]?.hecho;
  return { ...c, estado: hecho === INSTALADA ? 'OK' : hecho === COMPRAR ? 'TOCA' : 'SIN_DATO', porcentaje: hecho === COMPRAR ? 100 : 0 };
});

/** Con algo por comprar, la visita queda como diagnóstico y el trabajo se cierra en la próxima cita. */
export const quedaEnDiagnostico = (borrador, cita) => borrador.resultado === 'REALIZADA' && puedePedirRepuestos(cita) && listasDeTrabajo(borrador).porComprar.length > 0;

const detalleHecho = (borrador, instaladas) => {
  const escrito = limpio(borrador.detalle);
  const piezas = instaladas.length ? `Se instaló: ${enLista(instaladas)}.` : '';
  // Lo que no está en el catálogo solo queda por escrito: va siempre, aunque el taller cuente el trabajo con sus palabras.
  const fuera = instaladas.filter((p) => !p.codigo);
  return escrito ? [escrito, fuera.length && `Se instaló: ${enLista(fuera)}.`].filter(Boolean).join(' ') : piezas;
};
const observacionesDeDiagnostico = (borrador, instaladas) => [instaladas.length && `Ya instalado en esta visita: ${enLista(instaladas)}.`, limpio(borrador.recomendaciones)].filter(Boolean).join(' ');

/** Lo que falta para poder cerrar: `[{ ver, texto }]`, con la sección de la mesa donde se arregla. */
export function pendientesDeCierre(borrador, cita, catalogo = []) {
  const faltan = [];
  const { instaladas, porComprar } = listasDeTrabajo(borrador, catalogo);
  if (borrador.resultado !== 'REALIZADA') {
    if (limpio(borrador.detalle).length < MINIMO) faltan.push({ ver: 'cerrar', texto: 'Cuenta en una frase qué pasó.' });
    return faltan;
  }
  const km = Number(String(borrador.km).replace(/\D/g, ''));
  if (km > TOPE.km) faltan.push({ ver: 'cerrar', texto: 'Revisa el kilometraje: es demasiado alto.' });
  if (quedaEnDiagnostico(borrador, cita)) {
    if (limpio(borrador.diagnostico).length < MINIMO) faltan.push({ ver: 'diagnostico', texto: 'Escribe qué encontraste, para que tu cliente sepa por qué compra esas piezas.' });
    if (porComprar.length > TOPE.piezas) faltan.push({ ver: 'trabajo', texto: `Puedes pedir hasta ${TOPE.piezas} piezas.` });
    if (observacionesDeDiagnostico(borrador, instaladas).length > TOPE.observaciones) faltan.push({ ver: 'diagnostico', texto: 'Acorta tus recomendaciones: no caben completas.' });
    return faltan;
  }
  const detalle = detalleHecho(borrador, instaladas);
  if (detalle.length < MINIMO) faltan.push({ ver: 'trabajo', texto: 'Marca la pieza que instalaste o escribe qué hiciste.' });
  if (detalle.length > TOPE.texto) faltan.push({ ver: 'cerrar', texto: 'Acorta lo que escribiste del trabajo: no cabe completo.' });
  if (!borrador.nota) faltan.push({ ver: 'cerrar', texto: 'Ponle nota a tu cliente.' });
  return faltan;
}

/** Lo que se manda a `registerAppointmentResult`. Llamar solo cuando `pendientesDeCierre` viene vacío. */
export function datosDeCierre(borrador, cita, catalogo = []) {
  const { instaladas, porComprar } = listasDeTrabajo(borrador, catalogo);
  if (borrador.resultado !== 'REALIZADA') return { outcome: borrador.resultado, detail: limpio(borrador.detalle), customerRating: borrador.nota || null };
  const digitos = String(borrador.km).replace(/\D/g, '');
  const comun = { outcome: 'REALIZADA', km: digitos ? Number(digitos) : null, diagnosis: limpio(borrador.diagnostico) || null };
  if (quedaEnDiagnostico(borrador, cita)) {
    return {
      ...comun, mode: 'DIAGNOSTICO', detail: `Diagnóstico listo. Por comprar: ${enLista(porComprar)}.`.slice(0, TOPE.texto),
      notes: observacionesDeDiagnostico(borrador, instaladas) || null,
      partsToBuy: porComprar.map((p) => ({ mantencionCodigo: p.codigo, nombre: p.nombre.slice(0, TOPE.pieza), cantidad: unidades(p.cantidad), nota: limpio(p.nota).slice(0, TOPE.nota) || null })),
    };
  }
  return {
    ...comun, mode: 'RESUELTO', detail: detalleHecho(borrador, instaladas), notes: limpio(borrador.recomendaciones) || null, customerRating: borrador.nota,
    maintenanceItems: instaladas.filter((p) => p.codigo).map((p) => p.codigo),
  };
}

/** Cómo se llama el auto de la cita: lo que sabemos de él o, si no, lo que escribió el cliente. */
export function autoDeCita(cita) {
  const v = cita.vehicle;
  const nombre = [v?.marca, v?.modelo].filter(Boolean).join(' ') || limpio(cita.vehicleModel) || 'Auto sin identificar';
  return { ...v, nombre, anio: v?.anio ?? null, patente: cita.vehiclePatent || '' };
}
