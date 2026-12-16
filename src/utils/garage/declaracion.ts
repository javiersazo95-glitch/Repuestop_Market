import type { GarageRegistro } from '../../services/garageApi';

/**
 * Lo que el dueño declara de su vehículo al estacionarlo (y puede editar después en el historial). No es un dato
 * verificado: en la vista de invitado y en el informe va siempre como "declarado por el dueño".
 */
export type Declaracion = {
  duenos: 'PRIMERO' | 'UNO' | 'DOS_O_MAS' | 'NO_SE' | null;
  origen: 'NUEVO' | 'USADO' | 'IMPORTADO' | null;
  choques: 'NUNCA' | 'LEVE' | 'MAYOR' | 'NO_SE' | null;
  uso: 'PARTICULAR' | 'TRABAJO' | 'FLOTA' | null;
  mantencionEn: 'CONCESIONARIO' | 'TALLER' | 'MIXTO' | 'PROPIO' | null;
  comprobantes: 'TODOS' | 'ALGUNOS' | 'NINGUNO' | null;
  garantia: 'VIGENTE' | 'NO' | 'NO_SE' | null;
  estacionamiento: 'TECHADO' | 'EXTERIOR' | null;
  llaves: 'DOS' | 'UNA' | null;
  modificaciones: string | null;
  notas: string | null;
  /** Cuándo la guardó; null si nunca contestó. */
  actualizadoEn?: string | null;
};

export type CampoOpcion = Exclude<keyof Declaracion, 'modificaciones' | 'notas' | 'actualizadoEn'>;

export const DECLARACION_VACIA: Declaracion = {
  duenos: null,
  origen: null,
  choques: null,
  uso: null,
  mantencionEn: null,
  comprobantes: null,
  garantia: null,
  estacionamiento: null,
  llaves: null,
  modificaciones: null,
  notas: null,
};

/** Cómo pesa cada respuesta para quien piensa comprar: suma, resta o solo informa. */
export type Tono = 'bien' | 'ojo' | 'neutro';

type Opcion = { valor: string; label: string; tono: Tono };

export type PreguntaDeclaracion = {
  campo: CampoOpcion;
  titulo: string;
  /** Rótulo corto para la ficha y el informe. */
  rotulo: string;
  /** Nombre de MaterialCommunityIcons. */
  icono: string;
  /** Identidad de color de la pregunta (`colors.garageDeclaracion`). */
  color: ColorDeclaracion;
  opciones: Opcion[];
};

export type ColorDeclaracion = 'azul' | 'turquesa' | 'rojo' | 'verde' | 'naranjo' | 'violeta' | 'ambar' | 'marino' | 'rosa';

/** Las preguntas en el orden en que se hacen y se muestran. */
export const PREGUNTAS_DECLARACION: PreguntaDeclaracion[] = [
  {
    campo: 'duenos',
    titulo: '¿Cuántos dueños tuvo antes que tú?',
    rotulo: 'Dueños anteriores',
    icono: 'account-multiple-outline',
    color: 'azul',
    opciones: [
      { valor: 'PRIMERO', label: 'Soy el primer dueño', tono: 'bien' },
      { valor: 'UNO', label: 'Uno', tono: 'neutro' },
      { valor: 'DOS_O_MAS', label: 'Dos o más', tono: 'ojo' },
      { valor: 'NO_SE', label: 'No sé', tono: 'neutro' },
    ],
  },
  {
    campo: 'origen',
    titulo: '¿Cómo lo compraste?',
    rotulo: 'Origen',
    icono: 'storefront-outline',
    color: 'turquesa',
    opciones: [
      { valor: 'NUEVO', label: 'Nuevo', tono: 'bien' },
      { valor: 'USADO', label: 'Usado', tono: 'neutro' },
      { valor: 'IMPORTADO', label: 'Importado por particular', tono: 'ojo' },
    ],
  },
  {
    campo: 'choques',
    titulo: '¿Ha tenido choques?',
    rotulo: 'Choques',
    icono: 'car-emergency',
    color: 'rojo',
    opciones: [
      { valor: 'NUNCA', label: 'Nunca', tono: 'bien' },
      { valor: 'LEVE', label: 'Leve (rayones, topones)', tono: 'neutro' },
      { valor: 'MAYOR', label: 'Mayor, ya reparado', tono: 'ojo' },
      { valor: 'NO_SE', label: 'No sé', tono: 'neutro' },
    ],
  },
  {
    campo: 'uso',
    titulo: '¿Para qué se usa?',
    rotulo: 'Uso',
    icono: 'steering',
    color: 'naranjo',
    opciones: [
      { valor: 'PARTICULAR', label: 'Particular', tono: 'bien' },
      { valor: 'TRABAJO', label: 'Trabajo (app, taxi, reparto)', tono: 'ojo' },
      { valor: 'FLOTA', label: 'Flota de empresa', tono: 'neutro' },
    ],
  },
  {
    campo: 'mantencionEn',
    titulo: '¿Dónde se hacen las mantenciones?',
    rotulo: 'Mantenciones en',
    icono: 'wrench-outline',
    color: 'violeta',
    opciones: [
      { valor: 'CONCESIONARIO', label: 'Concesionario', tono: 'bien' },
      { valor: 'TALLER', label: 'Taller independiente', tono: 'neutro' },
      { valor: 'MIXTO', label: 'De los dos', tono: 'neutro' },
      { valor: 'PROPIO', label: 'Las hago yo', tono: 'ojo' },
    ],
  },
  {
    campo: 'comprobantes',
    titulo: '¿Guardas boletas o facturas de lo que se le ha hecho?',
    rotulo: 'Boletas y facturas',
    icono: 'receipt-text-outline',
    color: 'ambar',
    opciones: [
      { valor: 'TODOS', label: 'Sí, de todo', tono: 'bien' },
      { valor: 'ALGUNOS', label: 'De algunas cosas', tono: 'neutro' },
      { valor: 'NINGUNO', label: 'No', tono: 'ojo' },
    ],
  },
  {
    campo: 'garantia',
    titulo: '¿Tiene garantía de fábrica vigente?',
    rotulo: 'Garantía de fábrica',
    icono: 'shield-check-outline',
    color: 'verde',
    opciones: [
      { valor: 'VIGENTE', label: 'Sí', tono: 'bien' },
      { valor: 'NO', label: 'No', tono: 'neutro' },
      { valor: 'NO_SE', label: 'No sé', tono: 'neutro' },
    ],
  },
  {
    campo: 'estacionamiento',
    titulo: '¿Dónde duerme?',
    rotulo: 'Estacionamiento',
    icono: 'garage-variant',
    color: 'marino',
    opciones: [
      { valor: 'TECHADO', label: 'Bajo techo', tono: 'bien' },
      { valor: 'EXTERIOR', label: 'Al aire libre', tono: 'neutro' },
    ],
  },
  {
    campo: 'llaves',
    titulo: '¿Cuántas llaves tiene?',
    rotulo: 'Llaves',
    icono: 'key-outline',
    color: 'rosa',
    opciones: [
      { valor: 'DOS', label: 'Dos o más', tono: 'bien' },
      { valor: 'UNA', label: 'Solo una', tono: 'ojo' },
    ],
  },
];

export const MAX_MODIFICACIONES = 300;
export const MAX_NOTAS = 500;

export type FilaDeclarada = { campo: string; rotulo: string; valor: string; tono: Tono; icono: string; color: ColorDeclaracion };

/** Lo contestado, listo para mostrar: una fila por respuesta (las sin contestar no aparecen). */
export function filasDeclaracion(d: Declaracion | null | undefined): FilaDeclarada[] {
  if (!d) return [];
  const filas: FilaDeclarada[] = [];
  for (const p of PREGUNTAS_DECLARACION) {
    const opcion = p.opciones.find((o) => o.valor === d[p.campo]);
    if (opcion) filas.push({ campo: p.campo, rotulo: p.rotulo, valor: opcion.label, tono: opcion.tono, icono: p.icono, color: p.color });
  }
  if (d.modificaciones?.trim()) {
    filas.push({ campo: 'modificaciones', rotulo: 'Modificaciones', valor: d.modificaciones.trim(), tono: 'ojo', icono: 'tune-variant', color: 'violeta' });
  }
  return filas;
}

/** Cuántas preguntas tienen respuesta (las de opciones; los textos son opcionales). */
export function respondidas(d: Declaracion | null | undefined): number {
  return d ? PREGUNTAS_DECLARACION.filter((p) => d[p.campo] != null).length : 0;
}

export const hayDeclaracion = (d: Declaracion | null | undefined) =>
  respondidas(d) > 0 || !!d?.modificaciones?.trim() || !!d?.notas?.trim();

/** Arreglos que anotó el propio dueño (no los de talleres): lo que aportó al registrar su vehículo y después. */
export function arreglosDelDueno(registros: GarageRegistro[]): GarageRegistro[] {
  return registros.filter((r) => r.origen === 'USUARIO' && r.tipo === 'REPARACION');
}

/**
 * Qué conviene revisar en la visita por lo que declaró el dueño: se suma a la colilla del informe. Solo lo que la
 * declaración vuelve importante; sin declaración, nada.
 */
export function revisionPorDeclaracion(d: Declaracion | null | undefined, arreglos: GarageRegistro[]): string[] {
  const lista: string[] = [];
  if (!d && arreglos.length === 0) return lista;
  if (arreglos.length > 0) {
    lista.push(`Pide las boletas de los ${arreglos.length === 1 ? 'arreglos declarados' : `${arreglos.length} arreglos declarados`} y revisa que se vean bien hechos.`);
  }
  if (d?.choques === 'MAYOR' || d?.choques === 'LEVE') {
    lista.push('Declara choques: revisa diferencias de tono en la pintura, luces entre paneles y soldaduras bajo el capó y la maleta.');
  }
  if (d?.choques === 'NUNCA') lista.push('Declara que nunca chocó: confírmalo mirando la pintura y la separación entre paneles.');
  if (d?.uso === 'TRABAJO' || d?.uso === 'FLOTA') {
    lista.push('Se usó para trabajar: revisa con más cuidado el embrague, la suspensión y el desgaste de asientos y volante.');
  }
  if (d?.llaves) lista.push(d.llaves === 'DOS' ? 'Pide ver las dos llaves y prueba que ambas abran y enciendan.' : 'Tiene una sola llave: considera el costo de hacer una copia al negociar.');
  if (d?.garantia === 'VIGENTE') lista.push('Garantía vigente: pide el libro de servicio con los timbres del concesionario.');
  if (d?.comprobantes === 'TODOS' || d?.comprobantes === 'ALGUNOS') lista.push('Dice tener boletas: pídelas y compara fechas y kilometraje con el historial.');
  if (d?.modificaciones?.trim()) lista.push('Tiene modificaciones: verifica que estén bien instaladas y que no afecten la revisión técnica ni el seguro.');
  return lista;
}

/** Arreglos frecuentes, para elegir con un toque al registrarlos. */
export const ARREGLOS_COMUNES: { titulo: string; icono: string; color: ColorDeclaracion }[] = [
  { titulo: 'Embrague', icono: 'car-clutch', color: 'naranjo' },
  { titulo: 'Caja de cambios', icono: 'car-shift-pattern', color: 'violeta' },
  { titulo: 'Ajuste de motor', icono: 'engine-outline', color: 'rojo' },
  { titulo: 'Culata o empaquetadura', icono: 'engine-off-outline', color: 'rojo' },
  { titulo: 'Radiador', icono: 'radiator', color: 'turquesa' },
  { titulo: 'Alternador', icono: 'flash-outline', color: 'ambar' },
  { titulo: 'Motor de partida', icono: 'car-key', color: 'ambar' },
  { titulo: 'Bomba de agua', icono: 'water-pump', color: 'turquesa' },
  { titulo: 'Aire acondicionado', icono: 'snowflake', color: 'azul' },
  { titulo: 'Escape', icono: 'smoke', color: 'marino' },
  { titulo: 'Dirección', icono: 'steering', color: 'verde' },
  { titulo: 'Desabolladura y pintura', icono: 'spray', color: 'rosa' },
];

/** Un arreglo que el dueño agrega al estacionar su auto, antes de guardarlo como registro del historial. */
export type ArregloNuevo = {
  titulo: string;
  /** Meses desde que se hizo (punto medio del rango elegido). */
  meses: number;
  costo: number | null;
  detalle: string;
};

/** Hace cuánto se hizo un arreglo (aquí no hay "no me acuerdo": se pide una fecha aproximada). */
export const OPCIONES_HACE: { label: string; value: string }[] = [
  { label: '< 3 meses', value: '1' },
  { label: '3 a 6 meses', value: '4' },
  { label: '6 a 12 meses', value: '9' },
  { label: '1 a 2 años', value: '18' },
  { label: '2 a 4 años', value: '36' },
  { label: '+ de 4 años', value: '54' },
];

export function validarArreglo(a: { titulo: string; meses: string; costo: string }): string | null {
  const titulo = a.titulo.trim();
  if (titulo.length < 3) return 'Escribe o elige qué arreglo se hizo.';
  if (titulo.length > 120) return 'El nombre del arreglo puede tener hasta 120 caracteres.';
  if (!a.meses) return 'Elige hace cuánto se hizo.';
  const costo = a.costo.replace(/\D/g, '');
  if (costo && Number(costo) > 100_000_000) return 'El costo no es válido.';
  return null;
}
