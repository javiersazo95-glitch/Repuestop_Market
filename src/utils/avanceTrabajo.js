import { toIsoDate } from '../data/agendaConfig';
import { normalizePlate } from './quoteFlow';

/**
 * Avance del trabajo por fases: la checklist que el taller marca mientras atiende el auto y que su dueño sigue desde el Garage.
 * Son cuatro fases, las que le dicen algo al dueño: llegó, saben qué tiene, lo están reparando y está listo para retirar.
 * Antes de la hora de la cita se prepara (pasos propios, fases que no aplican), pero no se marca: el auto aún no llega.
 * Las fases y sus pasos sugeridos salen de aquí; el taller puede agregar pasos propios, dejar una nota en cada fase para el
 * cliente o marcar que una fase no aplica. Las horas las pone el backend (`PUT /agendamientos/{id}/avance`).
 */
export const FASES_TRABAJO = [
  { id: 'recepcion', nombre: 'Recepción', cliente: 'Tu auto llegó al taller', enCurso: 'Están recibiendo tu auto',
    pasos: ['Recibí el auto', 'Anoté el kilometraje y cómo viene'] },
  { id: 'diagnostico', nombre: 'Diagnóstico', cliente: 'Ya saben qué tiene', enCurso: 'Están revisando qué tiene',
    pasos: ['Revisé lo que pidió el dueño', 'Le expliqué al dueño qué tiene y qué haremos'] },
  { id: 'reparacion', nombre: 'Reparación', cliente: 'Terminaron la reparación', enCurso: 'Están reparando tu auto',
    pasos: ['Hice el trabajo acordado', 'Probé que quedó funcionando'] },
  { id: 'entrega', nombre: 'Listo para retirar', cliente: 'Tu auto está listo para retirar', enCurso: 'Están dejando listo tu auto',
    pasos: ['Dejé el auto listo para entregar'] },
];
const POR_ID = Object.fromEntries(FASES_TRABAJO.map((f) => [f.id, f]));
export const TOPE_AVANCE = { paso: 120, pasos: 15, nota: 300 };

const paso = (texto, propio = false) => ({ texto, hecho: false, hechoEn: null, propio });
const recortar = (texto, max) => (texto.length > max ? `${texto.slice(0, max - 1).trimEnd()}…` : texto);

/** Las fases que se proponen para esta cita, según a qué viene el auto. No se guardan hasta que el taller marca algo. */
export function avanceSugerido(cita = {}) {
  const servicios = (cita.services?.length ? cita.services : [cita.service]).filter((s) => s && !/^cita general$/i.test(s)).slice(0, 3);
  const pasos = (id) => {
    const base = POR_ID[id].pasos.map((t) => paso(t));
    if (id === 'diagnostico' && cita.stage === 'ARREGLO') return [paso('Confirmé el diagnóstico anterior')];
    if (id === 'diagnostico' && cita.fallaTitle) return [paso(recortar(`Revisé la falla: ${cita.fallaTitle}`, TOPE_AVANCE.paso)), base[1]];
    if (id === 'reparacion') {
      const hechos = servicios.length ? servicios.map((s) => paso(recortar(`Hice: ${s}`, TOPE_AVANCE.paso))) : [base[0]];
      return [...(cita.parts?.length ? [paso('Instalé los repuestos que trajo el dueño')] : []), ...hechos, base[1]];
    }
    return base;
  };
  return { actualizadoEn: null, fases: FASES_TRABAJO.map((f) => ({ id: f.id, nombre: f.nombre, omitida: false, completada: false, completadaEn: null, nota: '', pasos: pasos(f.id) })) };
}

/** El avance de la cita, o el sugerido si el taller aún no anota nada. */
export const avanceDeCita = (cita) => cita?.progress || avanceSugerido(cita);

/** Cuánto lleva: fases que cuentan, hechas, la que sigue, si ya terminó y el porcentaje (por pasos dentro de cada fase). */
export function estadoDelAvance(avance) {
  const vigentes = (avance?.fases || []).filter((f) => !f.omitida);
  const hechas = vigentes.filter((f) => f.completada).length;
  const actual = vigentes.find((f) => !f.completada) || null;
  const parte = (f) => (f.completada ? 1 : f.pasos.length ? f.pasos.filter((p) => p.hecho).length / f.pasos.length : 0);
  const porcentaje = vigentes.length ? Math.round((vigentes.reduce((s, f) => s + parte(f), 0) / vigentes.length) * 100) : 0;
  const empezado = (avance?.fases || []).some((f) => f.completada || f.pasos.some((p) => p.hecho));
  return { total: vigentes.length, hechas, actual, indice: actual ? vigentes.indexOf(actual) : vigentes.length, listo: vigentes.length > 0 && !actual, porcentaje, empezado };
}

/** Cómo se lee cada fase para el dueño del auto. */
export function textoCliente(fase, enCurso) {
  const base = POR_ID[fase.id];
  if (!base) return fase.nombre;
  return enCurso ? base.enCurso : base.cliente;
}

const conFase = (avance, id, cambio) => ({ ...avance, fases: avance.fases.map((f) => (f.id === id ? { ...f, ...cambio(f) } : f)) });

/** Marca o desmarca un paso. Con el último paso hecho la fase queda lista; al desmarcar uno, vuelve a estar en curso. */
export const marcarPaso = (avance, id, indice, hecho) => conFase(avance, id, (f) => {
  const pasos = f.pasos.map((p, i) => (i === indice ? { ...p, hecho } : p));
  return { pasos, completada: pasos.length > 0 && pasos.every((p) => p.hecho) };
});
export const terminarFase = (avance, id) => conFase(avance, id, (f) => ({ completada: true, omitida: false, pasos: f.pasos.map((p) => ({ ...p, hecho: true })) }));
export const reabrirFase = (avance, id) => conFase(avance, id, () => ({ completada: false }));
export const omitirFase = (avance, id, omitida) => conFase(avance, id, () => ({ omitida, completada: false }));
export const notaDeFase = (avance, id, nota) => conFase(avance, id, () => ({ nota: nota.slice(0, TOPE_AVANCE.nota) }));
export const quitarPaso = (avance, id, indice) => conFase(avance, id, (f) => {
  const pasos = f.pasos.filter((p, i) => i !== indice || !p.propio);
  return { pasos, completada: f.completada && pasos.length > 0 && pasos.every((p) => p.hecho) };
});

/** Agrega un paso propio; `null` si está vacío, repetido o la fase ya tiene el máximo. */
export function agregarPaso(avance, id, texto) {
  const limpio = texto.trim().replace(/\s+/g, ' ').slice(0, TOPE_AVANCE.paso);
  const fase = avance.fases.find((f) => f.id === id);
  if (!limpio || !fase || fase.pasos.length >= TOPE_AVANCE.pasos || fase.pasos.some((p) => p.texto.toLowerCase() === limpio.toLowerCase())) return null;
  return conFase(avance, id, (f) => ({ pasos: [...f.pasos, paso(limpio, true)], completada: false }));
}

/** El cuerpo de `PUT /agendamientos/{id}/avance`. */
export const avanceParaGuardar = (avance) => ({
  fases: avance.fases.map((f) => ({ id: f.id, nombre: f.nombre, omitida: f.omitida, completada: f.completada, nota: f.nota?.trim() || null, pasos: f.pasos.map((p) => ({ texto: p.texto, hecho: p.hecho, propio: p.propio })) })),
});

/** "Hoy 10:32", "Ayer 18:05" o "18 dic, 09:10". */
export function horaDeAvance(iso, ahora = new Date()) {
  if (!iso) return '';
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return '';
  const hora = fecha.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false });
  const dia = toIsoDate(fecha);
  if (dia === toIsoDate(ahora)) return `Hoy ${hora}`;
  const ayer = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - 1);
  if (dia === toIsoDate(ayer)) return `Ayer ${hora}`;
  return `${fecha.toLocaleDateString('es-CL', { day: 'numeric', month: 'short' }).replace('.', '')}, ${hora}`;
}

/**
 * Para el dueño: sus citas confirmadas y sin cerrar en que su auto está o estará pronto en el taller, con el auto de su
 * Garage que corresponde (por patente). Vale desde 24 horas antes de la hora y hasta 14 días después, o si ya hay avance.
 */
export function autosEnElTaller(citas = [], autos = [], yo, ahora = new Date()) {
  if (!yo) return [];
  const porPatente = new Map(autos.filter((a) => a?.patente).map((a) => [normalizePlate(a.patente), a]));
  const manana = new Date(ahora.getTime() + 24 * 3600_000);
  const desde = toIsoDate(new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - 14));
  return citas.flatMap((cita) => {
    if (String(cita.customerUserId || '') !== String(yo) || cita.status !== 'accepted' || cita.resultAvailable || cita.result) return [];
    const auto = porPatente.get(normalizePlate(cita.vehiclePatent || ''));
    if (!auto) return [];
    const inicio = new Date(`${cita.date}T${String(cita.time).split('-')[0].trim()}:00`);
    const conAvance = estadoDelAvance(cita.progress).empezado;
    if (!conAvance && (inicio > manana || cita.date < desde)) return [];
    return [{ cita, auto, avance: avanceDeCita(cita), llego: conAvance || inicio <= ahora }];
  }).sort((a, b) => String(b.cita.progress?.actualizadoEn || '').localeCompare(String(a.cita.progress?.actualizadoEn || '')));
}
