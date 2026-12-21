/**
 * Lo que muestra el calendario de la cuenta (el del icono de arriba). Funciones puras: cada fuente (citas, compras, documentos,
 * mantenciones, encargos) se convierte en eventos de un día, y la agenda del taller en su jornada hora por hora.
 */
import { formatAgendaDateLong, getAgendaSlotsForDate, getAppointmentStartDate, minutesToTime, parseIsoDate, timeToMinutes, toIsoDate, weekdayIndexFromDate } from '../data/agendaConfig';
import { estadoPedido } from '../data/etapasPedido';
import { activeOrderItems, orderNumberRef } from '../data/orderIdentity';
import { isStorePickupOrder, normalizeOrderStatus } from '../data/orderStatusFlow';
import { auctionDetailPath, garagePath, profileOrderPath } from '../routes/paths';
import { describeAppointment, isAppointmentCurrent } from './appointmentHistory';
import { etiquetaAuto } from './autoCita';
import { etapaEncargo } from './encargos';
import { servicioDeCita, TONO_CITA } from './textosCita';

/** Los tipos en el orden en que se leen dentro de un día. `color` es la clase `es-…` de calendario.css. */
export const TIPOS = [
  { id: 'cita', texto: 'Citas', uno: 'cita' },
  { id: 'compra', texto: 'Compras', uno: 'compra' },
  { id: 'documento', texto: 'Documentos', uno: 'documento del auto' },
  { id: 'mantencion', texto: 'Mantenciones', uno: 'mantención' },
  { id: 'encargo', texto: 'Encargos', uno: 'encargo' },
];
const ORDEN_TIPO = Object.fromEntries(TIPOS.map((t, i) => [t.id, i]));
/** Días de aviso previo: lo que vence dentro de un mes va arriba, a la vista. */
const AVISO_DIAS = 30;
const NO_PAGADOS = ['PENDIENTE', 'CANCELADO', 'CANCELLED', 'RECHAZADO', 'REEMBOLSADO'];

const FECHA_CHILE = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit' });
const HORA_CHILE = new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** El día y la hora en Chile de un momento del servidor. Uno sin zona horaria ya viene en hora de Chile. */
export function momentoEnChile(valor) {
  const texto = String(valor ?? '');
  if (!/^\d{4}-\d{2}-\d{2}/.test(texto)) return { fecha: '', hora: '' };
  if (!/(Z|[+-]\d{2}:?\d{2})$/.test(texto.slice(10))) return { fecha: texto.slice(0, 10), hora: texto.length > 10 ? texto.slice(11, 16) : '' };
  const momento = new Date(texto);
  if (Number.isNaN(momento.getTime())) return { fecha: '', hora: '' };
  return { fecha: FECHA_CHILE.format(momento), hora: HORA_CHILE.format(momento) };
}

export const sumarDias = (iso, dias) => {
  const base = parseIsoDate(iso);
  return base ? toIsoDate(new Date(base.getFullYear(), base.getMonth(), base.getDate() + dias)) : '';
};
/** Días de calendario entre dos fechas (negativo si `hasta` ya pasó). */
export const diasEntre = (desde, hasta) => Math.round((parseIsoDate(hasta) - parseIsoDate(desde)) / 86_400_000);

/** «Hoy», «Mañana», «En 5 días», «Hace 3 días». */
export function cuandoEs(iso, hoy) {
  const dias = diasEntre(hoy, iso);
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Mañana';
  if (dias === -1) return 'Ayer';
  return dias > 0 ? `En ${dias} días` : `Hace ${-dias} días`;
}
/** «Jueves 24 de diciembre». */
export const diaLargo = (iso) => {
  const texto = formatAgendaDateLong(iso).split(' de ').slice(0, 2).join(' de ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};
const inicioDe = (cita) => String(cita.time || '').split('-')[0].trim();

// ------------------------------------------------------------- Eventos del comprador

export function eventosDeCitas(citas = [], ahora = new Date()) {
  return citas.filter((c) => c.date).map((cita) => {
    const { tone, label, longLabel } = describeAppointment(cita, 'customer', ahora);
    return {
      id: `cita-${cita.id}`, tipo: 'cita', fecha: cita.date, hora: inicioDe(cita), titulo: cita.tallerName || 'Taller', detalle: servicioDeCita(cita),
      tono: TONO_CITA[tone] || 'gris', estado: label, frase: longLabel, vigente: isAppointmentCurrent(cita, ahora),
      // Una cita que no se hará no marca el día: solo se lee al abrirlo.
      apagado: cita.status === 'rejected' || cita.status === 'cancelled', dato: cita,
    };
  });
}

/** Cada compra marca el día en que se pidió y, si ya llegó, el día en que se recibió. La llegada futura no se inventa. */
export function eventosDeCompras(pedidos = []) {
  return pedidos.flatMap((pedido) => {
    const { fecha, hora } = momentoEnChile(pedido.createdAt);
    if (!fecha) return [];
    const estado = normalizeOrderStatus(pedido);
    const items = activeOrderItems(pedido);
    const primero = items[0] || pedido.items?.[0];
    const { texto, tono } = estadoPedido(estado, isStorePickupOrder(pedido));
    const nombre = primero?.nombre || primero?.productoNombre || 'Compra';
    const base = {
      tipo: 'compra', titulo: items.length > 1 ? `${nombre} y ${items.length - 1} más` : nombre,
      tiendas: [...new Set((items.length ? items : pedido.items || []).map((i) => i.proveedorNombre).filter(Boolean))].join(', '),
      foto: primero?.imagenUrl || null, tono, estado: texto, ir: profileOrderPath(orderNumberRef(pedido)), dato: pedido,
    };
    const eventos = [{ ...base, id: `compra-${pedido.id}`, fecha, hora, clase: 'pedido', total: Number(pedido.total) || 0, pagado: !NO_PAGADOS.includes(estado), apagado: ['CANCELADO', 'CANCELLED', 'RECHAZADO'].includes(estado) }];
    // Un pedido de varias tiendas llega por partes: un evento por día, no uno por tienda.
    const llegadas = new Set([pedido.entregadoAt, ...(pedido.subordenes || []).map((s) => s.entregadoAt)].map((m) => momentoEnChile(m).fecha).filter(Boolean));
    llegadas.forEach((dia) => eventos.push({ ...base, id: `recibida-${pedido.id}-${dia}`, fecha: dia, hora: '', clase: 'recibida', tono: 'verde', estado: 'Recibido', total: 0, pagado: false }));
    return eventos;
  });
}

const nombreDe = (auto) => auto.alias || etiquetaAuto(auto) || auto.patente;

/** `autos`: [{ auto, documentos, mantenciones }]. Los documentos por fecha de vencimiento; las mantenciones, solo si la fecha se puede calcular. */
export function eventosDeAutos(autos = [], hoy = toIsoDate(new Date())) {
  return autos.flatMap(({ auto, documentos = [], mantenciones = [] }) => [
    ...documentos.filter((d) => d.vence).map((d) => {
      const dias = diasEntre(hoy, d.vence);
      return {
        id: `documento-${auto.id}-${d.tipo}`, tipo: 'documento', fecha: d.vence, hora: '', titulo: d.nombre, detalle: nombreDe(auto), dias,
        frase: `${dias < 0 ? 'Venció' : 'Vence'} este día${d.estimado ? ' (fecha estimada)' : ''}`, estimado: Boolean(d.estimado),
        estado: dias < 0 ? 'Vencido' : dias <= AVISO_DIAS ? 'Por vencer' : 'Al día', tono: dias < 0 ? 'rojo' : dias <= AVISO_DIAS ? 'ambar' : 'verde',
        ir: garagePath(auto.id, 'documentos'), dato: auto,
      };
    }),
    ...mantenciones.filter((m) => Number.isFinite(m.diasRestantes)).map((m) => ({
      id: `mantencion-${auto.id}-${m.codigo}`, tipo: 'mantencion', fecha: sumarDias(hoy, m.diasRestantes), hora: '', titulo: m.nombre, detalle: nombreDe(auto), dias: m.diasRestantes,
      frase: 'Fecha estimada según el uso de tu auto', estimado: true, estado: m.diasRestantes < 0 ? 'Ya toca' : m.diasRestantes <= AVISO_DIAS ? 'Se acerca' : 'Programada',
      tono: m.diasRestantes < 0 ? 'rojo' : m.diasRestantes <= AVISO_DIAS ? 'ambar' : 'azul', ir: garagePath(auto.id, 'mantencion'), dato: auto,
    })),
  ]);
}

export function eventosDeEncargos(encargos = [], ahora = new Date()) {
  return encargos.flatMap((encargo) => {
    const { fecha, hora } = momentoEnChile(encargo.fechaLimite);
    if (!fecha) return [];
    const etapa = etapaEncargo(encargo, ahora.getTime());
    return [{
      id: `encargo-${encargo.id}`, tipo: 'encargo', fecha, hora, titulo: encargo.repuestoSolicitado || 'Encargo de repuestos', detalle: etapa.abierto ? 'Cierra a esta hora' : 'Cerró este día',
      estado: etapa.texto, tono: etapa.tono, vigente: etapa.abierto, ir: auctionDetailPath(encargo.id), dato: encargo,
    }];
  });
}

/** Los eventos por día, cada día por hora (lo que no tiene hora va al final, por tipo). */
export function agruparPorDia(eventos) {
  const dias = new Map();
  eventos.forEach((e) => { if (!dias.has(e.fecha)) dias.set(e.fecha, []); dias.get(e.fecha).push(e); });
  dias.forEach((lista) => lista.sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99') || ORDEN_TIPO[a.tipo] - ORDEN_TIPO[b.tipo] || a.id.localeCompare(b.id)));
  return dias;
}

/** Los tipos que marcan un día en el mes: lo cancelado no marca. */
export const marcasDelDia = (eventos = []) => TIPOS.map((t) => t.id).filter((id) => eventos.some((e) => e.tipo === id && !e.apagado));

/** Las cifras del mes ('AAAA-MM'). Gastado = lo pagado y no devuelto, por el día de la compra. */
export function resumenDelMes(eventos, mes) {
  const del = eventos.filter((e) => e.fecha.startsWith(mes) && !e.apagado);
  const compras = del.filter((e) => e.clase === 'pedido' && e.pagado);
  return { citas: del.filter((e) => e.tipo === 'cita').length, compras: compras.length, gastado: compras.reduce((suma, e) => suma + e.total, 0) };
}

/** `cita`: la próxima vigente. `avisos`: documentos y mantenciones vencidos o por vencer. `sigue`: lo próximo de cualquier tipo. */
export function loQueViene(eventos, hoy) {
  const orden = (a, b) => `${a.fecha} ${a.hora || '99'}`.localeCompare(`${b.fecha} ${b.hora || '99'}`);
  const cita = eventos.filter((e) => e.tipo === 'cita' && e.vigente).sort(orden)[0] || null;
  const avisos = eventos.filter((e) => ['documento', 'mantencion'].includes(e.tipo) && e.dias <= AVISO_DIAS).sort(orden);
  const sigue = eventos.filter((e) => e.fecha > hoy && !e.apagado).sort(orden)[0] || null;
  return { cita, avisos, sigue };
}

/** Los talleres donde ya pidió hora, del más reciente al más antiguo, para volver a pedir de un toque. */
export function talleresAnteriores(citas = [], tope = 4) {
  const vistos = new Map();
  [...citas].sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)).forEach((c) => {
    if (c.tallerId && c.tallerId !== 'undefined' && !vistos.has(c.tallerId)) vistos.set(c.tallerId, { id: c.tallerId, nombre: c.tallerName || 'Taller', ultima: c.date, servicio: servicioDeCita(c) });
  });
  return [...vistos.values()].slice(0, tope);
}

// ------------------------------------------------------------- La jornada del taller

const tramo = (inicio, termino) => {
  const desde = timeToMinutes(inicio);
  const hasta = timeToMinutes(termino);
  return { desde, hasta: hasta > desde ? hasta : desde + 60 };
};
const seCruzan = (a, b) => a.desde < b.hasta && b.desde < a.hasta;

/** Varias horas seguidas del mismo cliente (o del mismo bloqueo) se leen como una sola. `ids` son las que la componen. */
export function unirHoras(horas = []) {
  const igual = (a, b) => ['tipo', 'nombre', 'telefono', 'patente', 'vehiculo', 'nota'].every((k) => (a[k] || '') === (b[k] || ''));
  return [...horas].sort((a, b) => a.hora.localeCompare(b.hora)).reduce((salida, hora) => {
    const anterior = salida[salida.length - 1];
    if (anterior && anterior.termino === hora.hora && igual(anterior, hora)) { anterior.termino = hora.termino; anterior.ids.push(hora.id); } else salida.push({ ...hora, ids: [hora.id] });
    return salida;
  }, []);
}

/**
 * Un día del taller, hora por hora. `filas`: cada una con `clase` 'cita' | 'solicitud' | 'sinRespuesta' | 'anotada' | 'bloqueada' | 'libre',
 * `inicio` y `termino`. `cerrado`: 'feriado' | 'dia' | 'sinHorario' | null. Las horas libres que ya pasaron no se muestran.
 */
export function jornadaDelDia({ config, iso, citas = [], horas = [], ahora = new Date() }) {
  const bloques = config ? getAgendaSlotsForDate(config, iso) : [];
  const cerrado = !config ? 'sinHorario' : config.feriados?.includes(iso) ? 'feriado' : bloques.length ? null : 'dia';
  const filas = citas.filter((c) => c.date === iso && (c.status === 'accepted' || c.status === 'pending')).map((cita) => {
    const [inicio, termino] = String(cita.time).split('-').map((t) => t.trim());
    const t = tramo(inicio, termino);
    const vencida = cita.status === 'pending' && !isAppointmentCurrent(cita, ahora);
    return { id: `cita-${cita.id}`, clase: cita.status === 'accepted' ? 'cita' : vencida ? 'sinRespuesta' : 'solicitud', inicio, termino: minutesToTime(t.hasta), t, cita };
  });
  unirHoras(horas.filter((h) => h.fecha === iso)).forEach((hora) => filas.push({
    id: `propia-${hora.ids[0]}`, clase: hora.tipo === 'CLIENTE' ? 'anotada' : 'bloqueada', inicio: hora.hora, termino: hora.termino, t: tramo(hora.hora, hora.termino), hora,
  }));
  const tomadas = filas.filter((f) => f.clase !== 'sinRespuesta');
  let ocupados = 0;
  let libres = 0;
  bloques.forEach(({ start, end }) => {
    const t = tramo(start, end);
    if (tomadas.some((f) => seCruzan(f.t, t))) { ocupados += 1; return; }
    // Un cliente puede llegar con el bloque ya empezado: sigue libre mientras no termine.
    if (getAppointmentStartDate(iso, end) <= ahora) return;
    libres += 1;
    filas.push({ id: `libre-${start}`, clase: 'libre', inicio: start, termino: end, t });
  });
  filas.sort((a, b) => a.t.desde - b.t.desde || a.t.hasta - b.t.hasta);
  return { cerrado, filas, total: bloques.length, ocupados, libres, solicitudes: filas.filter((f) => f.clase === 'solicitud').length, autos: filas.filter((f) => f.clase === 'cita' || f.clase === 'anotada').length };
}

/** Los bloques libres seguidos desde `inicio`: cuánto puede durar lo que se anota ahí. */
export function libresSeguidas(filas, inicio) {
  const libres = filas.filter((f) => f.clase === 'libre');
  const seguidas = [];
  let espera = inicio;
  libres.forEach((f) => { if (f.inicio === espera) { seguidas.push(f); espera = f.termino; } });
  return seguidas;
}

/** Las cifras del mes del taller, sumando cada día: atendidas (con hora ya cumplida), horas ocupadas y libres por venir. */
export function resumenDelTaller(jornadas, ahora = new Date()) {
  const lista = [...jornadas.entries()];
  return lista.reduce((suma, [iso, j]) => ({
    atendidas: suma.atendidas + j.filas.filter((f) => (f.clase === 'cita' || f.clase === 'anotada') && getAppointmentStartDate(iso, f.termino) <= ahora).length,
    ocupadas: suma.ocupadas + j.ocupados,
    libres: suma.libres + j.libres,
  }), { atendidas: 0, ocupadas: 0, libres: 0 });
}

// ------------------------------------------------------------- El mes

/** Las semanas del mes, de lunes a domingo, con los huecos de los días de otros meses en `null`. */
export function semanasDelMes(mes) {
  const [anio, numero] = mes.split('-').map(Number);
  const dias = Array.from({ length: weekdayIndexFromDate(new Date(anio, numero - 1, 1)) }, () => null);
  for (let n = 1; n <= new Date(anio, numero, 0).getDate(); n += 1) dias.push(`${mes}-${String(n).padStart(2, '0')}`);
  while (dias.length % 7) dias.push(null);
  return Array.from({ length: dias.length / 7 }, (_, i) => dias.slice(i * 7, i * 7 + 7));
}
export const mesDe = (iso) => iso.slice(0, 7);
/** Corre el mes conservando el día; si el mes nuevo es más corto, cae en su último día. */
export function correrMes(iso, cuantos) {
  const f = parseIsoDate(iso);
  const ultimo = new Date(f.getFullYear(), f.getMonth() + cuantos + 1, 0).getDate();
  return toIsoDate(new Date(f.getFullYear(), f.getMonth() + cuantos, Math.min(f.getDate(), ultimo)));
}
