import { toIsoDate } from '../data/agendaConfig';
import { normalizeSearchText } from './tallerSearch';
import { autoDeCita, momentoDeCita } from './trabajoTaller';

/**
 * El Espacio de trabajo del taller: los autos que tiene entre manos, por dónde va cada uno. Las solicitudes de hora no
 * son trabajo todavía (se responden en «Citas del taller») ni lo que se canceló sin atenderse.
 * `revisar`: está en el taller ahora · `registrar`: pasó la hora y falta anotar qué se hizo · `llegar`: confirmado,
 * viene · `registrado`: el trabajo quedó anotado.
 */
export const ESTADOS_TRABAJO = [
  { id: 'revisar', texto: 'Por revisar', detalle: 'Están en tu taller', tono: 'verde' },
  { id: 'registrar', texto: 'Por registrar', detalle: 'Falta anotar qué se hizo', tono: 'rojo' },
  { id: 'llegar', texto: 'Por llegar', detalle: 'Confirmados que vienen', tono: 'azul' },
  { id: 'registrado', texto: 'Registrados', detalle: 'Trabajos ya anotados', tono: 'gris' },
];
const DE_MOMENTO = { trabajar: 'revisar', cerrar: 'registrar', preparar: 'llegar' };
const URGENCIA = { revisar: 0, registrar: 1, llegar: 2, registrado: 3 };

export const ORIGENES_TRABAJO = [
  { id: 'todos', texto: 'Todos' }, { id: 'perfil', texto: 'Pidió hora' }, { id: 'falla', texto: 'Por una falla' }, { id: 'arreglo', texto: 'Vuelve al arreglo' },
];
export const CUANDO_TRABAJO = [{ id: 'todos', texto: 'Cualquier día' }, { id: 'hoy', texto: 'Hoy' }, { id: 'semana', texto: 'Esta semana' }];
export const ORDEN_TRABAJO = [{ id: 'urgente', texto: 'Lo más urgente' }, { id: 'reciente', texto: 'Más recientes' }, { id: 'antiguo', texto: 'Más antiguos' }];
export const FILTROS_TRABAJO = { texto: '', estado: null, origen: 'todos', cuando: 'todos', orden: 'urgente' };

/** Cada cita que es trabajo del taller, con su estado y lo que se busca de ella. */
export function trabajosDelTaller(citas = [], ahora = new Date()) {
  return citas.flatMap((cita) => {
    const momento = momentoDeCita(cita, ahora);
    const estado = DE_MOMENTO[momento] || (momento === 'cerrada' && cita.result ? 'registrado' : null);
    if (!estado) return [];
    const auto = autoDeCita(cita);
    const origen = cita.stage === 'ARREGLO' ? 'arreglo' : cita.fallaId || cita.fallaTitle ? 'falla' : 'perfil';
    const busca = normalizeSearchText([auto.nombre, auto.anio, auto.patente, cita.customerName, cita.customerPhone, cita.service, ...(cita.services || []), cita.fallaTitle, cita.notes].filter(Boolean).join(' '));
    return [{ cita, estado, origen, auto, busca, cuando: `${cita.date} ${String(cita.time).split('-')[0].trim()}` }];
  });
}

export const contarTrabajos = (items) => Object.fromEntries(ESTADOS_TRABAJO.map(({ id }) => [id, items.filter((i) => i.estado === id).length]));

/** Lunes y domingo de la semana de `ahora`, en ISO. */
function semanaDe(ahora) {
  const lunes = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - ((ahora.getDay() + 6) % 7));
  return [toIsoDate(lunes), toIsoDate(new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 6))];
}

/** Lo que se ve con la búsqueda y los filtros puestos. Sin estado elegido ni texto, los registrados no se mezclan. */
export function filtrarTrabajos(items, filtros = FILTROS_TRABAJO, ahora = new Date()) {
  const f = { ...FILTROS_TRABAJO, ...filtros };
  const palabras = normalizeSearchText(f.texto).split(/\s+/).filter(Boolean);
  const hoy = toIsoDate(ahora);
  const [lunes, domingo] = semanaDe(ahora);
  const lista = items.filter((i) => (f.estado ? i.estado === f.estado : palabras.length > 0 || i.estado !== 'registrado')
    && (f.origen === 'todos' || i.origen === f.origen)
    && (f.cuando === 'todos' || (f.cuando === 'hoy' ? i.cita.date === hoy : i.cita.date >= lunes && i.cita.date <= domingo))
    && palabras.every((p) => i.busca.includes(p)));
  const porFecha = (a, b) => a.cuando.localeCompare(b.cuando);
  return lista.sort(f.orden === 'reciente' ? (a, b) => porFecha(b, a) : f.orden === 'antiguo' ? porFecha
    : (a, b) => URGENCIA[a.estado] - URGENCIA[b.estado] || (a.estado === 'registrado' ? porFecha(b, a) : porFecha(a, b)));
}

/** Los autos distintos con trabajo abierto, para buscarles o encargarles repuestos. El primero es el más urgente. */
export function autosConTrabajo(items) {
  const vistos = new Set();
  return filtrarTrabajos(items).filter(({ auto, cita }) => {
    const clave = auto.patente || `cita-${cita.id}`;
    if (vistos.has(clave)) return false;
    vistos.add(clave);
    return true;
  }).map(({ auto, cita }) => ({ id: String(cita.id), auto, cliente: cita.customerName || '' }));
}
