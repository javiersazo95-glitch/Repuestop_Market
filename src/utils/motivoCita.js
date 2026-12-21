import { isValidPlate, normalizePlate } from './quoteFlow';

/**
 * «¿Para qué es esta cita?», igual que en la app (`components/talleres/MotivoCita.tsx`): que revisen el auto, hacer un
 * trabajo con los repuestos en mano, o el trabajo de un diagnóstico anterior de este taller (`d:<id>`).
 */
export const MOTIVO_DIAGNOSTICO = 'DIAGNOSTICO';
export const MOTIVO_REPUESTOS = 'REPUESTOS';

const diaMes = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().slice(0, 2).join('-') : '');

/** Lo que este taller diagnosticó y sigue sin hacerse; con una patente válida, solo los de ese auto. */
export function diagnosticosAbiertos(lista, tallerId, patente = '') {
  const placa = normalizePlate(patente);
  return (Array.isArray(lista) ? lista : []).filter((d) => String(d.tallerId) === String(tallerId)
    && !d.citaArregloId && d.estado !== 'CERRADO'
    && (!isValidPlate(placa) || !d.patente || normalizePlate(d.patente) === placa));
}

export function tituloDiagnostico(d) {
  return `Hacer el trabajo del diagnóstico del ${diaMes(d.fecha)}`;
}

export function detalleDiagnostico(d) {
  const items = Array.isArray(d.items) ? d.items : [];
  const tiene = items.filter((i) => i.estado === 'COMPRADO' || i.estado === 'LO_TENGO').length;
  const nombres = items.map((i) => i.nombre).join(', ');
  return `${d.patente ? `${d.patente} · ` : ''}Tienes ${tiene} de ${d.total ?? items.length} repuestos${nombres ? `: ${nombres}` : ''}`;
}

/**
 * Lo que viaja en la reserva. Sin etapa la cita es de diagnóstico; un diagnóstico anterior o «ya tengo los repuestos» la
 * hacen de arreglo. Los repuestos comprados viajan solo si la cita sigue siendo con ellos.
 */
export function datosDelMotivo({ motivo, diagnosisId = null, diagnosticos = [], repuestos = [] }) {
  const elegido = diagnosticos.find((d) => motivo === `d:${d.id}`);
  const id = diagnosisId || elegido?.id || null;
  const llevar = motivo === MOTIVO_REPUESTOS ? (repuestos || []) : [];
  return {
    stage: id || motivo === MOTIVO_REPUESTOS ? 'ARREGLO' : undefined,
    diagnosisId: id ? Number(id) : undefined,
    parts: llevar.length ? llevar.map((p) => ({ orderId: Number(p.orderId), productId: Number(p.productId) })) : undefined,
  };
}

/** Si ya se puede seguir: con la pregunta a la vista, hay que contestarla. */
export function motivoListo({ preguntar, motivo, diagnosticos = [] }) {
  if (!preguntar) return true;
  return motivo === MOTIVO_DIAGNOSTICO || motivo === MOTIVO_REPUESTOS || diagnosticos.some((d) => motivo === `d:${d.id}`);
}

/** Cómo se lee en el resumen y en el comprobante. */
export function etiquetaMotivo({ motivo, diagnosisId = null, diagnosticos = [] }) {
  if (diagnosisId || diagnosticos.some((d) => motivo === `d:${d.id}`)) return 'Hacer el trabajo del diagnóstico';
  if (motivo === MOTIVO_REPUESTOS) return 'Trabajo con mis repuestos';
  return motivo === MOTIVO_DIAGNOSTICO ? 'Diagnóstico' : null;
}

/**
 * Lo comprado que se elige en el Garage para instalar: la cita parte con el motivo «Ya tengo los repuestos» y esas piezas,
 * como en la app (`guardarRepuestosDelGarage`). Sin esto el taller no veía qué llevaba el cliente.
 */
export function contextoCompraGarage(compras = []) {
  const parts = compras.filter((c) => c.pedidoId && c.proveedorProductoId).map((c) => ({
    orderId: Number(c.pedidoId), productId: Number(c.proveedorProductoId), name: c.nombre, quantity: c.cantidad || 1, store: c.tienda || undefined,
  }));
  return parts.length ? { motivo: MOTIVO_REPUESTOS, parts } : null;
}
