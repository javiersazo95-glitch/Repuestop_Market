export function montoCLP(valor) {
  return `$${Math.round(Number(valor || 0)).toLocaleString('es-CL')}`;
}

/**
 * "30 de mayo de 2027" a partir de "2027-05-30", sin correrse de dia por la zona horaria. Tambien acepta fecha con hora
 * ("2027-01-10T13:47:00-03:00", p. ej. el vencimiento del banner): muestra el dia de Chile; antes salia "Invalid Date".
 */
export function fechaLarga(iso) {
  if (!iso) return '';
  const texto = String(iso);
  const formato = { day: 'numeric', month: 'long', year: 'numeric' };
  if (texto.includes('T')) {
    const fecha = new Date(texto);
    return Number.isNaN(fecha.getTime()) ? '' : fecha.toLocaleDateString('es-CL', { ...formato, timeZone: 'America/Santiago' });
  }
  const [anio, mes, dia] = texto.split('-').map(Number);
  return new Date(anio, mes - 1, dia).toLocaleDateString('es-CL', formato);
}

/** Dias que faltan desde hoy hasta una fecha "2027-05-30"; 0 si ya llego. */
export function diasHasta(iso, hoy = new Date()) {
  if (!iso) return 0;
  const [anio, mes, dia] = String(iso).split('-').map(Number);
  const inicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  return Math.max(0, Math.round((new Date(anio, mes - 1, dia) - inicio) / 86400000));
}

/** Diferencia en minutos entre la hora de Chile y UTC en un instante (varía con el horario de verano). */
function desfaseChile(fecha) {
  const p = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Santiago', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(fecha);
  const n = (tipo) => Number(p.find((x) => x.type === tipo).value);
  return (Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second')) - fecha.getTime()) / 60000;
}

/** Instante en que empieza ese día ("2027-01-15") en Chile, que es la hora que usa el cobro. */
export function inicioDiaChile(iso) {
  const [anio, mes, dia] = String(iso).split('-').map(Number);
  const utc = Date.UTC(anio, mes - 1, dia);
  // Dos pasadas: el desfase se mide en el instante buscado, no en el de partida.
  const primero = utc - desfaseChile(new Date(utc)) * 60000;
  return new Date(utc - desfaseChile(new Date(primero)) * 60000);
}

/**
 * Tiempo que falta hasta el comienzo de un día de Chile. Con `incluirDia` cuenta hasta el final de ese
 * día (para un plazo «hasta el 22», que vale todo el 22). Sin tiempo restante devuelve ceros.
 */
export function tiempoRestante(iso, { incluirDia = false, ahora = new Date() } = {}) {
  if (!iso) return { dias: 0, horas: 0, minutos: 0, termino: true };
  const meta = inicioDiaChile(iso).getTime() + (incluirDia ? 86400000 : 0);
  const minutos = Math.max(0, Math.floor((meta - ahora.getTime()) / 60000));
  return { dias: Math.floor(minutos / 1440), horas: Math.floor((minutos % 1440) / 60), minutos: minutos % 60, termino: minutos === 0 };
}

/** "40 días y 5 horas"; con menos de un día, "5 horas y 12 minutos". */
export function textoRestante({ dias, horas, minutos }) {
  const un = (n, s, p) => `${n} ${n === 1 ? s : p}`;
  if (dias > 0) return `${un(dias, 'día', 'días')} y ${un(horas, 'hora', 'horas')}`;
  return `${un(horas, 'hora', 'horas')} y ${un(minutos, 'minuto', 'minutos')}`;
}

/** «Mi plan» aparece en el menú con plan nuevo, o en una tienda actual que ya puede (o debe) inscribir su tarjeta. */
export function tieneMiPlan(datos) {
  if (!datos) return false;
  if (datos.modelo === 'SUSCRIPCION') return true;
  return Boolean(datos.finGratis && (datos.inscripcionAbierta || datos.estadoSuscripcion));
}

const ESTADOS_COBRO ={ PAGADO: 'Pagado', PENDIENTE: 'En proceso', RECHAZADO: 'Sin pagar', ANULADO: 'Anulado' };

/** Cobros para la lista de «Mi plan». Un intento de implementacion rechazado no es una deuda: no se muestra. */
export function historialCobros(cobros = []) {
  return cobros
    // El pago de entrada rechazado no queda como deuda (implementacion de la tienda, inscripcion del taller).
    .filter((c) => !(['IMPLEMENTACION', 'INSCRIPCION'].includes(c.concepto) && c.estado === 'RECHAZADO'))
    .map((c, i) => ({
      clave: `${c.concepto}-${c.periodoDesde || c.pagadoAt || i}`,
      id: c.id,
      // Solo hay documento cuando RepuesTop ya lo emitio: aparece tipo y folio, y el archivo se pide aparte.
      documento: c.documentoFolio ? `${c.documentoTipo === 'BOLETA' ? 'Boleta' : 'Factura'} N.º ${c.documentoFolio}` : '',
      concepto: { IMPLEMENTACION: 'Implementación', INSCRIPCION: 'Inscripción', DIFERENCIA: 'Diferencia de plan' }[c.concepto] || 'Mensualidad',
      fecha: c.periodoDesde ? fechaLarga(c.periodoDesde) : c.pagadoAt ? fechaLarga(String(c.pagadoAt).slice(0, 10)) : '',
      monto: montoCLP(c.monto),
      estado: ESTADOS_COBRO[c.estado] || c.estado,
    }));
}

/** El taller tiene un plan contratado, aunque deba una mensualidad o esté en pausa. `datos`: `GET /taller/suscripcion`. */
export const conPlanActivo = (datos) => ['PRUEBA', 'ACTIVA', 'IMPAGA', 'PAUSADA'].includes(datos?.estadoSuscripcion);

/** Próximo cobro del plan del taller, como lo calcula el backend: fin del periodo sin mensualidad o del último mes pagado. */
export function proximoCobroTaller(datos) {
  if (datos?.estadoSuscripcion === 'PRUEBA') return datos.primerCobro || null;
  const hasta = (datos?.cobros || []).filter((c) => c.estado === 'PAGADO' && c.periodoHasta).map((c) => c.periodoHasta).sort().pop();
  if (!hasta) return null;
  const dia = new Date(`${hasta}T12:00:00`);
  dia.setDate(dia.getDate() + 1);
  return dia.toISOString().slice(0, 10);
}
