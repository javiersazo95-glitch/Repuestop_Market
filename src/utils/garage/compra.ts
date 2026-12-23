import type { Antecedente, DocumentoVehiculo, FichaGarage, GarageMantencion, LecturaKm } from '../../services/garageApi';
import { faltanteLabel, formatKm } from './garage';
import { formatCLP } from './base';
import { arreglosDelDueno, revisionPorDeclaracion } from './declaracion';

/**
 * Lo que necesita quien piensa comprar un vehículo que vio en el Garage de otro: un semáforo por área (mecánica, legal y
 * valor), un veredicto general y la lista de lo que conviene revisar antes de pagar. Solo usa datos reales: lo que aún
 * no se puede saber queda "sin información", nunca se supone.
 */

export type Semaforo = 'bien' | 'ojo' | 'riesgo' | 'sinInfo';
export type AreaId = 'mecanica' | 'legal' | 'valor';

/** `corto`: lo que más importa del área en una o dos líneas, para la tarjeta del resumen. */
export type Area = { id: AreaId; titulo: string; estado: Semaforo; resumen: string; corto: string };

export type Veredicto = { estado: Semaforo; titulo: string; texto: string; areas: Area[] };

export type Pendiente = { nivel: 'riesgo' | 'ojo' | 'info'; texto: string };

/** Kilómetros que recorre un auto particular en Chile en un año, como referencia. */
export const KM_ANUAL_REFERENCIA = 15_000;

const documento = (ficha: FichaGarage, tipo: DocumentoVehiculo['tipo']) =>
  ficha.compra?.documentos?.find((d) => d.tipo === tipo) ?? null;

/** Un antecedente de la ficha (multas, robo, recall); undefined si el dueño aún no lo tiene consultado. */
export const antecedente = (ficha: FichaGarage, tipo: Antecedente['tipo']): Antecedente | undefined =>
  ficha.compra?.antecedentes?.find((a) => a.tipo === tipo);

/** Verdadero si la fuente respondió (con o sin registros): `SIN_CONSULTA` nunca equivale a "sin multas". */
export const consultado = (a: Antecedente | undefined): a is Antecedente => !!a && a.estado !== 'SIN_CONSULTA';

export type VistaAntecedente = { estado: Semaforo; etiqueta: string; texto: string };

const DEUDA = 'multas por pagar';

/**
 * Cómo se muestra un antecedente al comprador. null si no está consultado: la pantalla dice "Próximamente" o "Sin
 * consultar" y no supone que no haya nada.
 */
export function vistaAntecedente(a: Antecedente | undefined, tipo: 'MULTAS_TRANSITO' | 'MULTAS_TAG' | 'MULTAS_IMPAGAS' | 'ENCARGO_ROBO' | 'RECALL'): VistaAntecedente | null {
  if (!consultado(a)) return null;
  const ejemplo = a.fuente === 'ejemplo' ? ' (dato de ejemplo)' : '';
  if (a.estado === 'SIN_REGISTROS') {
    const limpio = { ENCARGO_ROBO: 'No registra encargo por robo', RECALL: 'Sin llamados a revisión del fabricante', MULTAS_IMPAGAS: 'Sin multas por pagar', MULTAS_TAG: 'Sin multas por TAG', MULTAS_TRANSITO: 'Sin multas de tránsito' }[tipo];
    return { estado: 'bien', etiqueta: 'Sin registros', texto: `${limpio}${ejemplo}.` };
  }
  const n = a.registros ?? a.items?.length ?? 0;
  switch (tipo) {
    case 'ENCARGO_ROBO':
      return { estado: 'riesgo', etiqueta: 'Con encargo', texto: `Tiene un encargo por robo vigente${ejemplo}. No compres hasta que se resuelva.` };
    case 'MULTAS_IMPAGAS':
      return { estado: 'riesgo', etiqueta: 'Con deuda', texto: `${a.monto ? `${formatCLP(a.monto)} en ${DEUDA}` : `Tiene ${DEUDA}`}${ejemplo}. Deben pagarse antes de transferir.` };
    case 'RECALL':
      return { estado: 'ojo', etiqueta: n === 1 ? '1 llamado' : `${n} llamados`, texto: `El fabricante convocó a revisión este modelo${ejemplo}. Pide la constancia de que se hizo la reparación.` };
    default:
      return { estado: 'ojo', etiqueta: n === 1 ? '1 multa' : `${n} multas`, texto: `${n === 1 ? 'Una multa registrada' : `${n} multas registradas`}${ejemplo}.` };
  }
}

export const piezasPorCambiar = (mantenciones: GarageMantencion[]) =>
  mantenciones.filter((m) => m.estado === 'VENCIDO' || m.estado === 'TOCA');

export const fallasRegistradas = (ficha: FichaGarage) => ficha.registros.filter((r) => r.tipo === 'FALLA');

/** Km promedio por año desde que es nuevo; null sin año o sin km. */
export function kmPorAnio(ficha: Pick<FichaGarage, 'anio' | 'kmActual'>, hoy: Date = new Date()): number | null {
  if (!ficha.anio || ficha.kmActual == null) return null;
  const anios = Math.max(1, hoy.getFullYear() - ficha.anio);
  return Math.round(ficha.kmActual / anios);
}

/** El odómetro nunca debería bajar: si una lectura es menor que la anterior, algo no cuadra. */
export function kilometrajeBajo(lecturas: LecturaKm[]): boolean {
  return lecturas.some((l, i) => i > 0 && l.km < lecturas[i - 1].km);
}

// ------------------------------------------------------------------ áreas

/** Un dato del informe pagado (multas, robo, TAG, SOAP…). */
export type DatoLegal = { seccion: string; tono: 'ALERTA' | 'OK' | 'SIN_DATO'; titulo: string; detalle: string | null };
type FichaConLegal = FichaGarage & { legalPagado?: DatoLegal[] };

/**
 * La ficha con el informe pagado como única fuente de lo legal: reemplaza los documentos y antecedentes del Garage, para que
 * el puntaje, el veredicto, las señales y los costos nunca digan «al día» de algo que el informe trae con problemas.
 */
export function conLegalPagado(ficha: FichaGarage, datos: DatoLegal[]): FichaGarage {
  const compra = ficha.compra && { ...ficha.compra, documentos: [], antecedentes: [] };
  return { ...ficha, compra, legalPagado: datos } as FichaConLegal;
}

/** Lo que trae problemas en el informe pagado; null si esta persona no lo tiene. */
export function alertasPagadas(ficha: FichaGarage): DatoLegal[] | null {
  return (ficha as FichaConLegal).legalPagado?.filter((d) => d.tono === 'ALERTA') ?? null;
}

const conDetalle = (d: DatoLegal) => (d.detalle ? `${d.titulo}: ${d.detalle}` : d.titulo);
const tieneRobo = (ficha: FichaGarage) => !!alertasPagadas(ficha)?.some((d) => d.seccion === 'encargo-robo');
/** El llamado del fabricante se repara gratis: es para revisarlo, no un riesgo. */
export const semaforoLegal = (d: DatoLegal): Semaforo =>
  d.tono === 'OK' ? 'bien' : d.tono === 'SIN_DATO' ? 'sinInfo' : d.seccion === 'recall' ? 'ojo' : 'riesgo';

/** Lo que alguien tendría que pagar para dejarlo en regla. */
const CON_COSTO = ['multas', 'pasadas-sin-tag', 'permiso', 'soap', 'revisiones', 'ultima-revision'];
export const costosLegales = (ficha: FichaGarage): string[] =>
  (alertasPagadas(ficha) ?? []).filter((d) => CON_COSTO.includes(d.seccion)).map(conDetalle);

export function evaluarMecanica(ficha: FichaGarage): Area {
  const conDato = ficha.mantenciones.filter((m) => m.estado !== 'SIN_DATO');
  const urgentes = piezasPorCambiar(ficha.mantenciones);
  const rt = documento(ficha, 'REVISION_TECNICA');
  const fallas = fallasRegistradas(ficha);
  const salud = ficha.saludPuntaje;
  const recallPendiente = antecedente(ficha, 'RECALL')?.estado === 'CON_REGISTROS';
  const base = { id: 'mecanica' as const, titulo: 'Mecánica' };

  if (conDato.length === 0 && ficha.registros.length === 0 && (!rt || rt.estado === 'SIN_DATO')) {
    return { ...base, estado: 'sinInfo', resumen: 'El dueño aún no registra el estado de sus piezas.', corto: 'Sin registros del dueño' };
  }
  const motivos = [
    salud != null ? `Salud ${salud}/100` : null,
    urgentes.length > 0 ? `${urgentes.length} ${urgentes.length === 1 ? 'pieza' : 'piezas'} por cambiar` : 'Sin piezas vencidas',
    rt?.estado === 'VENCIDO' ? 'Revisión técnica vencida' : rt?.estado === 'PRONTO' ? 'Revisión técnica por vencer' : null,
    fallas.length > 0 ? `${fallas.length} ${fallas.length === 1 ? 'falla registrada' : 'fallas registradas'}` : null,
    recallPendiente ? 'Llamado a revisión del fabricante' : null,
  ].filter(Boolean);
  const resumen = motivos.join(' · ');
  // Lo más grave primero; en la tarjeta van solo los dos datos que más pesan.
  const claves = [
    rt?.estado === 'VENCIDO' ? 'Revisión técnica vencida' : null,
    urgentes.length > 0 ? `${urgentes.length} ${urgentes.length === 1 ? 'pieza' : 'piezas'} por cambiar` : null,
    fallas.length > 0 ? `${fallas.length} ${fallas.length === 1 ? 'falla registrada' : 'fallas registradas'}` : null,
    recallPendiente ? 'Llamado del fabricante' : null,
    rt?.estado === 'PRONTO' ? 'Revisión técnica por vencer' : null,
    salud != null ? `Salud ${salud}/100` : null,
  ].filter((x): x is string => !!x);
  const corto = (claves.length ? claves : ['Sin piezas vencidas']).slice(0, 2).join('\n');
  if ((salud != null && salud < 40) || urgentes.length >= 2 || rt?.estado === 'VENCIDO') return { ...base, estado: 'riesgo', resumen, corto };
  if ((salud != null && salud < 70) || urgentes.length === 1 || fallas.length > 0 || rt?.estado === 'PRONTO' || recallPendiente) {
    return { ...base, estado: 'ojo', resumen, corto };
  }
  return { ...base, estado: 'bien', resumen, corto };
}

export function evaluarLegal(ficha: FichaGarage): Area {
  const base = { id: 'legal' as const, titulo: 'Legal' };
  const alertas = alertasPagadas(ficha);
  if (alertas) {
    const datos = (ficha as FichaConLegal).legalPagado ?? [];
    if (alertas.length) {
      const estado = alertas.some((d) => semaforoLegal(d) === 'riesgo') ? 'riesgo' : 'ojo';
      return { ...base, estado, resumen: alertas.map((d) => d.titulo).join(' · '), corto: alertas.slice(0, 2).map((d) => d.titulo).join('\n') };
    }
    return datos.some((d) => d.tono === 'OK')
      ? { ...base, estado: 'bien', resumen: 'Sin alertas en lo consultado', corto: 'Sin alertas' }
      : { ...base, estado: 'sinInfo', resumen: 'No pudimos consultar lo legal', corto: 'Sin datos' };
  }
  const permiso = documento(ficha, 'PERMISO_CIRCULACION');
  const soap = documento(ficha, 'SOAP');
  const conocidos = [permiso, soap].filter((d): d is DocumentoVehiculo => !!d && d.estado !== 'SIN_DATO');
  const vistas = (['ENCARGO_ROBO', 'MULTAS_IMPAGAS', 'MULTAS_TRANSITO', 'MULTAS_TAG'] as const).map((t) => ({ t, v: vistaAntecedente(antecedente(ficha, t), t) }));
  const hayAntecedentes = vistas.some((x) => x.v !== null);
  const problemas = vistas.filter((x) => x.v && x.v.estado !== 'bien');
  const falta = 'Multas y encargo por robo: aún sin información';
  const multasYRobo = !hayAntecedentes
    ? falta
    : problemas.length > 0
      ? problemas.map((x) => x.v!.etiqueta === 'Con encargo' ? 'Encargo por robo vigente' : x.v!.etiqueta === 'Con deuda' ? 'Multas por pagar' : x.v!.etiqueta.toLowerCase()).join(', ')
      : vistas.every((x) => x.v) ? 'Sin multas ni encargo por robo' : 'Sin registros en lo consultado';

  const vencidos = conocidos.filter((d) => d.estado === 'VENCIDO');
  const pronto = conocidos.filter((d) => d.estado === 'PRONTO');
  const documentos = conocidos.length === 0
    ? 'Sin datos del permiso ni del SOAP'
    : vencidos.length > 0
      ? `${vencidos.map((d) => nombreCorto(d)).join(' y ')} ${vencidos.length === 1 ? 'vencido' : 'vencidos'}`
      : pronto.length > 0
        ? `${pronto.map((d) => nombreCorto(d)).join(' y ')} por vencer`
        : 'Permiso y SOAP al día';
  const resumen = conocidos.length === 0 && !hayAntecedentes ? `${documentos}. ${falta}.` : `${documentos} · ${multasYRobo}`;
  // En la tarjeta: primero un problema (robo, deudas, vencidos) y después cómo están los documentos o las multas.
  const lineaProblema = problemas.find((x) => x.v!.etiqueta === 'Con encargo')
    ? 'Encargo por robo'
    : problemas.find((x) => x.v!.etiqueta === 'Con deuda')
      ? 'Multas por pagar'
      : problemas.length > 0
        ? `Con ${problemas[0].v!.etiqueta.toLowerCase()}`
        : null;
  const lineaDocumentos = conocidos.length === 0 ? 'Documentos sin datos' : documentos;
  const lineaMultas = !hayAntecedentes ? 'Multas sin consultar' : problemas.length === 0 ? 'Sin multas ni encargo' : null;
  const corto = [lineaProblema, lineaDocumentos, lineaMultas].filter((x): x is string => !!x).slice(0, 2).join('\n');

  if (vencidos.length > 0 || problemas.some((x) => x.v!.estado === 'riesgo')) return { ...base, estado: 'riesgo', resumen, corto };
  if (pronto.length > 0 || problemas.length > 0) return { ...base, estado: 'ojo', resumen, corto };
  if (conocidos.length === 0) return { ...base, estado: 'sinInfo', resumen, corto };
  return { ...base, estado: 'bien', resumen, corto };
}

const nombreCorto = (d: DocumentoVehiculo) => (d.tipo === 'PERMISO_CIRCULACION' ? 'Permiso' : d.tipo === 'SOAP' ? 'SOAP' : 'Revisión técnica');

export type RangoPrecio = { referencia: number; minimo: number; maximo: number; fuente: 'mercado' | 'comunidad' };

/** El rango de precio justo: el de mercado (GetAPI) o, si no hay, el de vehículos parecidos de la comunidad. */
export function rangoDePrecio(ficha: FichaGarage): RangoPrecio | null {
  const t = ficha.compra?.tasacion;
  if (t?.precioVenta) {
    return {
      referencia: t.precioVenta,
      minimo: t.precioVentaMin ?? Math.round(t.precioVenta * 0.92),
      maximo: t.precioVentaMax ?? Math.round(t.precioVenta * 1.08),
      fuente: 'mercado',
    };
  }
  const c = ficha.compra?.comparables;
  if (c && c.cantidad > 0 && c.promedio) {
    return { referencia: c.promedio, minimo: c.minimo ?? c.promedio, maximo: c.maximo ?? c.promedio, fuente: 'comunidad' };
  }
  return null;
}

export type JuicioPrecio = { estado: Semaforo; titulo: string; texto: string };

/** Qué tal es lo que piden frente al rango de mercado. */
export function juzgarPrecio(pedido: number, rango: RangoPrecio): JuicioPrecio {
  const diferencia = Math.round(((pedido - rango.referencia) / rango.referencia) * 100);
  if (pedido > rango.maximo * 1.1) {
    return { estado: 'riesgo', titulo: 'Precio alto', texto: `Te piden ${diferencia}% más que el precio de referencia. Negocia o busca otra opción.` };
  }
  if (pedido > rango.maximo) {
    return { estado: 'ojo', titulo: 'Algo sobre el mercado', texto: `Está ${diferencia}% sobre la referencia: hay espacio para negociar.` };
  }
  if (pedido < rango.minimo * 0.85) {
    return {
      estado: 'ojo',
      titulo: 'Sospechosamente barato',
      texto: `Está ${Math.abs(diferencia)}% bajo la referencia. Un precio muy bajo puede esconder deudas o fallas: revisa todo antes de pagar.`,
    };
  }
  if (pedido < rango.minimo) {
    return { estado: 'bien', titulo: 'Buen precio', texto: `Está ${Math.abs(diferencia)}% bajo la referencia.` };
  }
  return { estado: 'bien', titulo: 'Precio justo', texto: 'Está dentro del rango de mercado.' };
}

export function evaluarValor(ficha: FichaGarage, pedido: number | null): Area {
  const base = { id: 'valor' as const, titulo: 'Valor' };
  const rango = rangoDePrecio(ficha);
  if (!rango) return { ...base, estado: 'sinInfo', resumen: 'Aún no tenemos el precio de mercado de este modelo.', corto: 'Sin precio de mercado' };
  if (pedido == null) {
    return {
      ...base,
      estado: 'sinInfo',
      resumen: `Referencia ${formatCLP(rango.referencia)}. Ingresa cuánto te piden para compararlo.`,
      corto: `Referencia ${formatCLP(rango.referencia)}\nIngresa cuánto te piden`,
    };
  }
  const juicio = juzgarPrecio(pedido, rango);
  return { ...base, estado: juicio.estado, resumen: `${juicio.titulo}: ${juicio.texto}`, corto: `${juicio.titulo}\nRef. ${formatCLP(rango.referencia)}` };
}

// ------------------------------------------------------------------ veredicto

/**
 * `sinLegal`: el Garage se abrió desde un aviso de venta y lo legal va en el informe de pago; el veredicto se arma solo
 * con la mecánica y el valor, sin pedir documentos que aquí no se muestran.
 */
export function veredicto(ficha: FichaGarage, pedido: number | null, sinLegal = false): Veredicto {
  const areas = sinLegal
    ? [evaluarMecanica(ficha), evaluarValor(ficha, pedido)]
    : [evaluarMecanica(ficha), evaluarLegal(ficha), evaluarValor(ficha, pedido)];
  const estados = areas.map((a) => a.estado);
  if (tieneRobo(ficha)) {
    return {
      estado: 'riesgo',
      titulo: 'No lo compres sin aclarar el robo',
      texto: 'Tiene un encargo por robo. No pagues ni firmes nada hasta confirmar con Carabineros que está resuelto.',
      areas,
    };
  }
  if (estados.includes('riesgo')) {
    return {
      estado: 'riesgo',
      titulo: 'Revisa con cuidado antes de comprar',
      texto: 'Hay puntos importantes que pueden costarte plata o problemas. Míralos abajo y conversa con el vendedor.',
      areas,
    };
  }
  if (estados.includes('ojo')) {
    return {
      estado: 'ojo',
      titulo: 'Se ve bien, con observaciones',
      texto: 'No vemos señales graves, pero hay cosas que conviene aclarar o negociar antes de pagar.',
      areas,
    };
  }
  if (estados.every((e) => e === 'bien')) {
    return {
      estado: 'bien',
      titulo: 'Buena señal para comprar',
      texto: sinLegal
        ? 'La mecánica y el precio se ven en orden. Igual pide una inspección precompra y el certificado de anotaciones antes de pagar.'
        : 'Mecánica, documentos y precio se ven en orden. Igual pide una inspección precompra antes de pagar.',
      areas,
    };
  }
  const conocidas = estados.filter((e) => e !== 'sinInfo').length;
  return {
    estado: 'sinInfo',
    titulo: conocidas > 0 ? 'Va bien, pero falta información' : 'Aún hay poca información',
    texto: sinLegal
      ? 'Completa lo que falta (por ejemplo, cuánto te piden) para decidir con todo a la vista.'
      : 'Completa lo que falta (por ejemplo, cuánto te piden) y pide al vendedor los documentos para decidir con todo a la vista.',
    areas,
  };
}

// ------------------------------------------------------------------ antes de comprar

/** Lo que conviene revisar o preguntar antes de pagar, de lo más grave a lo menos. */
export function antesDeComprar(ficha: FichaGarage, pedido: number | null, hoy: Date = new Date()): Pendiente[] {
  const lista: Pendiente[] = (alertasPagadas(ficha) ?? []).map((d) => ({ nivel: semaforoLegal(d) === 'riesgo' ? 'riesgo' : 'ojo', texto: conDetalle(d) }));
  const urgentes = piezasPorCambiar(ficha.mantenciones);
  for (const m of urgentes) lista.push({ nivel: 'riesgo', texto: `Toca cambiar ${m.nombre.toLowerCase()} (${faltanteLabel(m).toLowerCase()}): considéralo en el precio.` });

  const rt = documento(ficha, 'REVISION_TECNICA');
  if (rt?.estado === 'VENCIDO') lista.push({ nivel: 'riesgo', texto: 'La revisión técnica está vencida: no puede circular hasta aprobarla.' });
  else if (rt?.estado === 'PRONTO') lista.push({ nivel: 'ojo', texto: 'La revisión técnica vence pronto: pregunta quién la paga.' });

  for (const d of [documento(ficha, 'PERMISO_CIRCULACION'), documento(ficha, 'SOAP')]) {
    if (d?.estado === 'VENCIDO') lista.push({ nivel: 'riesgo', texto: `${d.nombre} vencido: debe pagarse antes de transferir.` });
  }

  for (const t of ['ENCARGO_ROBO', 'MULTAS_IMPAGAS', 'MULTAS_TRANSITO', 'MULTAS_TAG', 'RECALL'] as const) {
    const v = vistaAntecedente(antecedente(ficha, t), t);
    if (v && v.estado !== 'bien') lista.push({ nivel: v.estado === 'riesgo' ? 'riesgo' : 'ojo', texto: v.texto });
  }

  const lecturas = ficha.compra?.lecturasKm ?? [];
  if (kilometrajeBajo(lecturas)) {
    lista.push({ nivel: 'riesgo', texto: 'El kilometraje bajó entre dos lecturas: pide una explicación (podría estar adulterado).' });
  }

  const precio = rangoDePrecio(ficha);
  if (pedido != null && precio) {
    const juicio = juzgarPrecio(pedido, precio);
    if (juicio.estado !== 'bien') lista.push({ nivel: juicio.estado === 'riesgo' ? 'riesgo' : 'ojo', texto: `${juicio.titulo}: ${juicio.texto}` });
  }

  const fallas = fallasRegistradas(ficha);
  if (fallas.length > 0) {
    lista.push({ nivel: 'ojo', texto: `Tiene ${fallas.length === 1 ? 'una falla registrada' : `${fallas.length} fallas registradas`}: pregunta si se repararon y pide la boleta.` });
  }

  const anual = kmPorAnio(ficha, hoy);
  if (anual != null && anual > KM_ANUAL_REFERENCIA * 1.4) {
    lista.push({ nivel: 'ojo', texto: `Recorre unos ${formatKm(anual)} al año, más que un auto promedio (${formatKm(KM_ANUAL_REFERENCIA)}).` });
  }

  const sinConsultar = !alertasPagadas(ficha) && !(['ENCARGO_ROBO', 'MULTAS_IMPAGAS'] as const).every((t) => consultado(antecedente(ficha, t)));
  lista.push({
    nivel: 'info',
    texto: sinConsultar
      ? 'Pide el certificado de anotaciones vigentes en el Registro Civil: muestra multas, prendas y si tiene encargo por robo.'
      : 'Confirma con el certificado de anotaciones vigentes del Registro Civil: muestra además las prendas y es la prueba oficial.',
  });
  lista.push({ nivel: 'info', texto: 'Haz una inspección precompra en un taller de confianza antes de pagar.' });
  return lista;
}

/** "$12.345.678" a partir de lo que escribe la persona ("12.345.678", "12345678", "$ 12 mill"). null si no es un monto. */
export function leerMonto(texto: string): number | null {
  const digitos = texto.replace(/[^0-9]/g, '');
  if (!digitos) return null;
  const valor = Number(digitos);
  return Number.isFinite(valor) && valor > 0 ? valor : null;
}

// ------------------------------------------------------------------ puntaje RepuesTop

/** Cuánto aporta cada estado de un área al puntaje (sin información no cuenta). */
const PUNTOS_AREA: Record<Semaforo, number | null> = { bien: 100, ojo: 60, riesgo: 25, sinInfo: null };

export type PuntajeRepuestop = { valor: number; etiqueta: 'Bueno' | 'Regular' | 'Atención'; estado: Semaforo };

/**
 * Puntaje del vehículo para quien piensa comprarlo, de 0 a 100: el promedio de la mecánica (la salud de sus piezas o, si
 * no hay, su semáforo), lo legal y el valor. Lo que no tiene información no entra; sin nada, null (no se inventa).
 */
export function puntajeRepuestop(ficha: FichaGarage, pedido: number | null, sinLegal = false): PuntajeRepuestop | null {
  const v = veredicto(ficha, pedido, sinLegal);
  const partes: number[] = [];
  for (const a of v.areas) {
    const p = a.id === 'mecanica' && ficha.saludPuntaje != null ? ficha.saludPuntaje : PUNTOS_AREA[a.estado];
    if (p != null) partes.push(p);
  }
  if (partes.length === 0) return null;
  const promedio = Math.round(partes.reduce((s, p) => s + p, 0) / partes.length);
  // Con encargo por robo, una buena mecánica no sube el puntaje.
  const valor = tieneRobo(ficha) ? Math.min(promedio, 25) : promedio;
  if (valor >= 75) return { valor, etiqueta: 'Bueno', estado: 'bien' };
  if (valor >= 50) return { valor, etiqueta: 'Regular', estado: 'ojo' };
  return { valor, etiqueta: 'Atención', estado: 'riesgo' };
}

export type Indicador = { id: 'documentos' | 'mantenciones' | 'fallas' | 'precio'; estado: Semaforo; texto: string; ir: AreaId };

/** Las cuatro señales rápidas bajo el puntaje: documentos, mantenciones, fallas y precio. */
export function indicadoresResumen(ficha: FichaGarage, pedido: number | null, sinLegal = false): Indicador[] {
  const docs = (['REVISION_TECNICA', 'PERMISO_CIRCULACION', 'SOAP'] as const)
    .map((t) => documento(ficha, t))
    .filter((d): d is DocumentoVehiculo => !!d && d.estado !== 'SIN_DATO');
  const alertas = alertasPagadas(ficha);
  const documentos: Indicador = alertas
    ? { id: 'documentos', estado: evaluarLegal(ficha).estado, texto: alertas.length ? `Legal: ${alertas.length} por revisar` : evaluarLegal(ficha).estado === 'bien' ? 'Legal: sin alertas' : 'Legal: sin datos', ir: 'legal' }
    : sinLegal
    ? { id: 'documentos', estado: 'sinInfo', texto: 'Revisa la situación legal', ir: 'legal' }
    : docs.length === 0
    ? { id: 'documentos', estado: 'sinInfo', texto: 'Documentos sin datos', ir: 'legal' }
    : docs.some((d) => d.estado === 'VENCIDO')
      ? { id: 'documentos', estado: 'riesgo', texto: 'Documentos vencidos', ir: 'legal' }
      : docs.some((d) => d.estado === 'PRONTO')
        ? { id: 'documentos', estado: 'ojo', texto: 'Documentos por vencer', ir: 'legal' }
        : { id: 'documentos', estado: 'bien', texto: 'Documentos al día', ir: 'legal' };

  const conDato = ficha.mantenciones.some((m) => m.estado !== 'SIN_DATO');
  const atrasadas = piezasPorCambiar(ficha.mantenciones).length;
  const mantenciones: Indicador = !conDato
    ? { id: 'mantenciones', estado: 'sinInfo', texto: 'Sin mantenciones registradas', ir: 'mecanica' }
    : atrasadas > 0
      ? { id: 'mantenciones', estado: 'ojo', texto: 'Mantención atrasada', ir: 'mecanica' }
      : { id: 'mantenciones', estado: 'bien', texto: 'Mantención al día', ir: 'mecanica' };

  const n = fallasRegistradas(ficha).length;
  const fallas: Indicador = n > 0
    ? { id: 'fallas', estado: 'riesgo', texto: n === 1 ? '1 falla registrada' : `${n} fallas registradas`, ir: 'mecanica' }
    : { id: 'fallas', estado: 'bien', texto: 'Sin fallas registradas', ir: 'mecanica' };

  const rango = rangoDePrecio(ficha);
  let precio: Indicador;
  if (!rango) precio = { id: 'precio', estado: 'sinInfo', texto: 'Precio sin datos', ir: 'valor' };
  else if (pedido == null) precio = { id: 'precio', estado: 'sinInfo', texto: `Referencia ${formatCLP(rango.referencia)}`, ir: 'valor' };
  else {
    const j = juzgarPrecio(pedido, rango);
    precio = { id: 'precio', estado: j.estado, texto: j.estado === 'bien' ? 'Precio competitivo' : j.titulo, ir: 'valor' };
  }
  return [documentos, mantenciones, fallas, precio];
}

export type IndicadorMecanica = { id: 'piezas' | 'fallas' | 'revision' | 'km'; estado: Semaforo; rotulo: string; valor: string };

/** Las cuatro señales de la pestaña Mecánica: piezas, fallas, revisión técnica y kilometraje. */
export function indicadoresMecanica(ficha: FichaGarage, hoy: Date = new Date(), sinLegal = false): IndicadorMecanica[] {
  const conDato = ficha.mantenciones.some((m) => m.estado !== 'SIN_DATO');
  const urgentes = piezasPorCambiar(ficha.mantenciones).length;
  const piezas: IndicadorMecanica = !conDato
    ? { id: 'piezas', estado: 'sinInfo', rotulo: 'Piezas', valor: 'Sin registros' }
    : urgentes > 0
      ? { id: 'piezas', estado: urgentes >= 2 ? 'riesgo' : 'ojo', rotulo: 'Piezas', valor: `${urgentes} por cambiar` }
      : { id: 'piezas', estado: 'bien', rotulo: 'Piezas', valor: 'Al día' };

  const nFallas = fallasRegistradas(ficha).length;
  const fallas: IndicadorMecanica = ficha.nivel !== 'FICHA_HISTORIAL'
    ? { id: 'fallas', estado: 'sinInfo', rotulo: 'Fallas', valor: 'No compartidas' }
    : nFallas > 0
      ? { id: 'fallas', estado: 'riesgo', rotulo: 'Fallas', valor: nFallas === 1 ? '1 registrada' : `${nFallas} registradas` }
      : { id: 'fallas', estado: 'bien', rotulo: 'Fallas', valor: 'Sin fallas' };

  const rt = documento(ficha, 'REVISION_TECNICA');
  const revision: IndicadorMecanica = !rt || rt.estado === 'SIN_DATO'
    ? { id: 'revision', estado: 'sinInfo', rotulo: 'Rev. técnica', valor: 'Sin datos' }
    : rt.estado === 'VENCIDO'
      ? { id: 'revision', estado: 'riesgo', rotulo: 'Rev. técnica', valor: 'Vencida' }
      : rt.estado === 'PRONTO'
        ? { id: 'revision', estado: 'ojo', rotulo: 'Rev. técnica', valor: 'Por vencer' }
        : { id: 'revision', estado: 'bien', rotulo: 'Rev. técnica', valor: 'Al día' };

  const lecturas = ficha.compra?.lecturasKm ?? [];
  const anual = kmPorAnio(ficha, hoy);
  const km: IndicadorMecanica = kilometrajeBajo(lecturas)
    ? { id: 'km', estado: 'riesgo', rotulo: 'Kilometraje', valor: 'Bajó: revisar' }
    : anual == null
      ? { id: 'km', estado: 'sinInfo', rotulo: 'Kilometraje', valor: 'Sin datos' }
      : { id: 'km', estado: anual > KM_ANUAL_REFERENCIA * 1.4 ? 'ojo' : 'bien', rotulo: 'Kilometraje', valor: `${formatKm(anual)}/año` };

  // Desde un aviso, o con el informe pagado, la revisión técnica va en la situación legal.
  return sinLegal || alertasPagadas(ficha) ? [piezas, fallas, km] : [piezas, fallas, revision, km];
}

// ------------------------------------------------------------------ compra segura y revisión en terreno

/** Los pasos para comprar seguro (la pestaña Valor y compra y el informe usan los mismos). */
export const PASOS_COMPRA_SEGURA = [
  'Haz una inspección precompra en un taller de confianza.',
  'Pide el certificado de anotaciones vigentes y revisa multas y TAG.',
  'Acuerda el precio y quién paga lo que esté por vencer.',
  'Firma la transferencia en el Registro Civil o una notaría.',
  'Paga con transferencia bancaria, nunca en efectivo, y guarda el comprobante.',
];

export type GrupoRevision = { titulo: string; items: string[] };

/**
 * Qué revisar en terreno al ir a ver el vehículo (la colilla del informe). Lo general sirve para cualquier auto; arriba
 * van los puntos propios de ESTE vehículo según sus datos (piezas por cambiar, fallas, recall, kilometraje, documentos).
 */
export function revisionEnTerreno(ficha: FichaGarage, hoy: Date = new Date()): GrupoRevision[] {
  const propios: string[] = (alertasPagadas(ficha) ?? []).map((d) => `${d.titulo}: pregunta por qué y pide el comprobante si ya se resolvió.`);
  for (const m of piezasPorCambiar(ficha.mantenciones)) {
    propios.push(`${m.nombre}: toca cambiarla. Pide la boleta si ya se hizo o descuéntalo del precio.`);
  }
  const fallas = fallasRegistradas(ficha);
  for (const f of fallas.slice(0, 3)) propios.push(`Falla registrada "${f.titulo}": pregunta si se reparó, pide la boleta y pruébalo en la prueba de manejo.`);
  if (antecedente(ficha, 'RECALL')?.estado === 'CON_REGISTROS') propios.push('Llamado del fabricante (recall): pide la constancia de que se hizo la reparación.');
  if (kilometrajeBajo(ficha.compra?.lecturasKm ?? [])) propios.push('El kilometraje bajó entre dos lecturas: compara el tablero con boletas y revisiones técnicas anteriores.');
  const rt = documento(ficha, 'REVISION_TECNICA');
  if (rt?.estado === 'VENCIDO' || rt?.estado === 'PRONTO') propios.push('La revisión técnica está vencida o por vencer: acuerda quién la paga y si se compra con ella aprobada.');
  for (const d of [documento(ficha, 'PERMISO_CIRCULACION'), documento(ficha, 'SOAP')]) {
    if (d?.estado === 'VENCIDO') propios.push(`${d.nombre} vencido: debe pagarse antes de transferir.`);
  }
  if (ficha.kmActual != null) propios.push(`Confirma que el tablero marque cerca de ${formatKm(ficha.kmActual)} (lo registrado).`);
  const anual = kmPorAnio(ficha, hoy);
  if (anual != null && anual > KM_ANUAL_REFERENCIA * 1.4) propios.push('Uso alto: revisa con más cuidado embrague, suspensión y desgaste de asientos y volante.');
  // Lo que declaró el dueño (choques, uso, llaves, arreglos) vuelve importantes otros puntos; sin repetir el de uso alto.
  const usoAlto = anual != null && anual > KM_ANUAL_REFERENCIA * 1.4;
  for (const item of revisionPorDeclaracion(ficha.compra?.declaracion, arreglosDelDueno(ficha.registros))) {
    if (usoAlto && item.startsWith('Se usó para trabajar')) continue;
    propios.push(item);
  }

  const grupos: GrupoRevision[] = [];
  if (propios.length) grupos.push({ titulo: 'Propio de este vehículo', items: propios });
  grupos.push(
    {
      titulo: 'Documentos',
      items: [
        `La patente y el número de chasis (VIN) del auto coinciden con el padrón${ficha.patente ? ` (patente ${ficha.patente})` : ''}.`,
        'Quien vende es el dueño que aparece en el padrón (o trae un poder notarial).',
        'Certificado de anotaciones vigentes del día: sin prendas, multas ni encargo por robo.',
        'Revisión técnica, permiso de circulación y SOAP originales y vigentes.',
      ],
    },
    {
      titulo: 'Exterior',
      items: [
        'Pintura pareja y sin diferencias de tono entre piezas (señal de choque).',
        'Separación pareja entre puertas, capó y maletero.',
        'Sin óxido en bajos, pasos de rueda ni zócalos.',
        'Vidrios con la patente grabada y sin trizaduras.',
        'Neumáticos con desgaste parejo (si es disparejo, revisar alineación) y repuesto en buen estado.',
      ],
    },
    {
      titulo: 'Motor (con el motor frío)',
      items: [
        'Arranca bien en frío y sin ruidos metálicos.',
        'Sin fugas de aceite ni de refrigerante bajo el auto ni en el motor.',
        'Aceite y refrigerante en nivel y limpios (sin espuma ni color lechoso).',
        'El escape no bota humo azul (aceite), blanco espeso (refrigerante) ni negro (mezcla).',
      ],
    },
    {
      titulo: 'Interior',
      items: [
        'Al dar contacto se encienden todos los testigos y se apagan al arrancar.',
        'Desgaste de volante, pedales y asiento acorde al kilometraje.',
        'Funcionan aire acondicionado, luces, alzavidrios, bocina y cierre centralizado.',
        'Sin olor a humedad ni manchas de agua en alfombras.',
      ],
    },
    {
      titulo: 'Prueba de manejo',
      items: [
        'Frena derecho y sin vibraciones en el pedal ni en el volante.',
        'La dirección no tira hacia un lado y vuelve sola al centro.',
        'Los cambios entran suaves y el embrague no patina.',
        'La suspensión no golpea ni rechina en baches o lomos de toro.',
      ],
    },
  );
  return grupos;
}
