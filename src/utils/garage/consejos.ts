import type { GarageMantencion, GarageVehiculo } from '../../services/garageApi';
import { faltanteLabel, ordenarPorUrgencia, vehiculoTitulo } from './garage';

/**
 * "Consejo del mecánico": el catálogo de consejos de Repuestín (texto propio, vive en la app) y la lógica que elige
 * cuál mostrar según cómo están los vehículos del Garage.
 */

export type CategoriaId =
  | 'preventivas'
  | 'aceite'
  | 'frenos'
  | 'bateria'
  | 'neumaticos'
  | 'luces'
  | 'diagnostico'
  | 'compra'
  | 'seguridad'
  | 'modificaciones'
  | 'estetica';

export type FotoConsejoId =
  | 'revision'
  | 'aceite'
  | 'neumaticos'
  | 'luces'
  | 'vial'
  | 'frenos'
  | 'liquidoFrenos'
  | 'bateria'
  | 'testigos'
  | 'recalentamiento'
  | 'compra'
  | 'modificaciones'
  | 'pintura';

export type Consejo = {
  id: string;
  categoria: CategoriaId;
  tipo: 'Guía práctica' | 'Consejo';
  titulo: string;
  resumen: string;
  pasos: string[];
  /** Mantenciones del Garage a las que responde. */
  codigos?: string[];
  foto: FotoConsejoId;
};

export const CONSEJOS: Consejo[] = [
  {
    id: 'revision-preventiva',
    categoria: 'preventivas',
    tipo: 'Guía práctica',
    titulo: 'Revisión preventiva: la clave para evitar fallas costosas',
    resumen: 'Conoce qué revisar, cada cuánto y cómo mantener tu auto en óptimas condiciones.',
    pasos: [
      'Una vez al mes revisa aceite, refrigerante y líquido de frenos con el motor frío y el auto en un lugar plano.',
      'Mira la presión y el desgaste de los neumáticos, incluido el de repuesto.',
      'Prueba todas las luces y los limpiaparabrisas.',
      'Sigue la pauta de mantención del manual: los plazos cambian según el modelo y el uso.',
    ],
    codigos: ['FILTRO_AIRE', 'FILTRO_POLEN', 'BUJIAS', 'DISTRIBUCION'],
    foto: 'revision',
  },
  {
    id: 'cambio-aceite',
    categoria: 'aceite',
    tipo: 'Guía práctica',
    titulo: 'Cambio de aceite: ¿cuándo, cómo y cuál elegir?',
    resumen: 'El aceite correcto y a tiempo es lo que más protege tu motor.',
    pasos: [
      'Usa la viscosidad y la norma que indica el manual de tu auto.',
      'Cambia el filtro de aceite junto con el aceite.',
      'El plazo es en kilómetros o en meses: manda lo que se cumpla primero.',
      'Con trayectos cortos, mucho taco o caminos de tierra, adelanta el cambio.',
    ],
    codigos: ['ACEITE_MOTOR', 'FILTRO_ACEITE'],
    foto: 'aceite',
  },
  {
    id: 'presion-neumaticos',
    categoria: 'neumaticos',
    tipo: 'Consejo',
    titulo: 'Revisa la presión de tus neumáticos cada mes',
    resumen: '¡Mejora la seguridad, el rendimiento y la vida útil de tus llantas!',
    pasos: [
      'Mide con los neumáticos fríos, antes de manejar.',
      'La presión recomendada está en el manual o en la etiqueta del marco de la puerta.',
      'Si vas cargado o a carretera, usa el valor para carga completa.',
      'No olvides el neumático de repuesto.',
    ],
    foto: 'neumaticos',
  },
  {
    id: 'desgaste-neumaticos',
    categoria: 'neumaticos',
    tipo: 'Guía práctica',
    titulo: '¿Cuándo cambiar los neumáticos?',
    resumen: 'El dibujo gastado alarga la frenada, sobre todo con lluvia.',
    pasos: [
      'El dibujo no debe bajar de 1,6 mm; las marcas de desgaste del propio neumático te avisan.',
      'Cámbialo si tiene cortes, globos o grietas en el costado.',
      'Un desgaste disparejo suele indicar mala presión, alineación o amortiguadores.',
      'Rota los neumáticos según el manual para que se gasten parejo.',
    ],
    codigos: ['NEUMATICOS'],
    foto: 'neumaticos',
  },
  {
    id: 'senales-frenos',
    categoria: 'frenos',
    tipo: 'Guía práctica',
    titulo: 'Señales de que tus frenos necesitan revisión',
    resumen: 'Un chirrido o un pedal distinto son avisos que no conviene dejar pasar.',
    pasos: [
      'Chirridos o roce metálico al frenar.',
      'Vibración en el pedal o en el volante.',
      'El auto se carga hacia un lado.',
      'Pedal más largo o esponjoso, o testigo de frenos encendido: revísalo cuanto antes.',
    ],
    codigos: ['PASTILLAS', 'DISCOS'],
    foto: 'frenos',
  },
  {
    id: 'liquido-frenos',
    categoria: 'frenos',
    tipo: 'Consejo',
    titulo: 'El líquido de frenos también se cambia',
    resumen: 'Absorbe humedad con el tiempo y pierde capacidad de frenado.',
    pasos: [
      'Respeta el plazo del manual aunque el nivel se vea bien.',
      'Usa solo el tipo de líquido que indica el fabricante.',
      'Si el nivel baja, revisa fugas y desgaste de pastillas antes de rellenar.',
    ],
    codigos: ['LIQUIDO_FRENOS'],
    foto: 'liquidoFrenos',
  },
  {
    id: 'bateria',
    categoria: 'bateria',
    tipo: 'Consejo',
    titulo: 'Batería: evita quedarte en pana',
    resumen: 'El arranque lento y las luces débiles suelen avisar antes de que falle.',
    pasos: [
      'Mantén los bornes limpios y bien apretados.',
      'No dejes luces o accesorios encendidos con el motor apagado.',
      'Si el auto pasa mucho detenido, hazlo andar un buen rato cada semana.',
      'Pide una prueba de carga si tiene varios años o cuesta que parta.',
    ],
    codigos: ['BATERIA'],
    foto: 'bateria',
  },
  {
    id: 'luces',
    categoria: 'luces',
    tipo: 'Consejo',
    titulo: 'Revisa tus luces antes de salir',
    resumen: 'Ver y que te vean: dos minutos que evitan accidentes y multas.',
    pasos: [
      'Prueba bajas, altas, intermitentes, freno, retroceso y patente.',
      'Limpia los focos: la suciedad les quita alcance.',
      'Cambia las ampolletas de a pares para que alumbren igual.',
      'Si encandilas a otros, pide que regulen la altura de los focos.',
    ],
    foto: 'luces',
  },
  {
    id: 'testigos',
    categoria: 'diagnostico',
    tipo: 'Guía práctica',
    titulo: 'Testigos del tablero que no debes ignorar',
    resumen: 'El color dice la urgencia: rojo es detenerse, ámbar es revisar pronto.',
    pasos: [
      'Presión de aceite en rojo: detente y apaga el motor.',
      'Temperatura en rojo: detente en un lugar seguro.',
      'Carga de batería encendida: revisa el sistema antes de seguir un viaje largo.',
      'Motor en ámbar: agenda un diagnóstico; si parpadea, evita exigirlo.',
    ],
    foto: 'testigos',
  },
  {
    id: 'recalentamiento',
    categoria: 'diagnostico',
    tipo: 'Consejo',
    titulo: 'Motor recalentado: qué hacer',
    resumen: 'Detenerte a tiempo evita un daño mucho más caro.',
    pasos: [
      'Detente en un lugar seguro y apaga el motor.',
      'No abras la tapa del depósito ni del radiador en caliente.',
      'Cuando enfríe, revisa el nivel de refrigerante y busca fugas.',
      'Si vuelve a pasar, no sigas manejando: pide revisión.',
    ],
    codigos: ['REFRIGERANTE'],
    foto: 'recalentamiento',
  },
  {
    id: 'compra-usado',
    categoria: 'compra',
    tipo: 'Guía práctica',
    titulo: 'Antes de comprar un usado, revisa esto',
    resumen: 'Los papeles y el historial dicen tanto como la prueba de manejo.',
    pasos: [
      'Pide el certificado de anotaciones vigentes en el Registro Civil.',
      'Revisa permiso de circulación, revisión técnica, SOAP y multas.',
      'Pídele al dueño que te abra su Garage para ver el historial.',
      'Llévalo a un taller antes de pagar.',
    ],
    foto: 'compra',
  },
  {
    id: 'seguridad-vial',
    categoria: 'seguridad',
    tipo: 'Guía práctica',
    titulo: 'Seguridad vial: 10 consejos que todo conductor debe seguir',
    resumen: 'Hábitos simples que protegen a todos en el camino.',
    pasos: [
      'Usa siempre cinturón, todos los ocupantes.',
      'No uses el teléfono mientras manejas.',
      'No manejes si bebiste alcohol.',
      'Respeta los límites de velocidad.',
      'Guarda distancia con el vehículo de adelante.',
      'Señaliza antes de virar o cambiar de pista.',
      'Descansa en viajes largos.',
      'Reduce la velocidad con lluvia, neblina o de noche.',
      'Lleva a los niños en su silla correspondiente.',
      'Cede el paso a peatones y ciclistas.',
    ],
    foto: 'vial',
  },
  {
    id: 'modificaciones',
    categoria: 'modificaciones',
    tipo: 'Consejo',
    titulo: 'Antes de modificar tu auto',
    resumen: 'Confirma que el cambio sea legal y no te complique la revisión técnica.',
    pasos: [
      'Revisa la normativa antes de cambiar luces, escape, vidrios o altura.',
      'Pregunta si afecta la garantía de fábrica.',
      'Respeta las medidas de llantas y neumáticos compatibles.',
      'Instala con un especialista, sobre todo lo eléctrico.',
    ],
    foto: 'modificaciones',
  },
  {
    id: 'cuidado-pintura',
    categoria: 'estetica',
    tipo: 'Consejo',
    titulo: 'Lavado que cuida la pintura',
    resumen: 'Lavar bien evita rayas y mantiene el valor del auto.',
    pasos: [
      'Lava a la sombra y con la carrocería fría.',
      'Usa champú para autos y paños de microfibra.',
      'Enjuaga la tierra antes de pasar el paño.',
      'Quita pronto la resina y los restos de aves.',
    ],
    foto: 'pintura',
  },
];

export const consejoPorId = (id: string | null | undefined) => CONSEJOS.find((c) => c.id === id) ?? null;

export const consejoDeCodigo = (codigo: string) => CONSEJOS.find((c) => c.codigos?.includes(codigo)) ?? CONSEJOS[0];

export type NivelAviso = 'urgente' | 'pronto' | 'sinDato' | 'ok' | 'general';

export type AvisoConsejo = {
  clave: string;
  nivel: NivelAviso;
  titulo: string;
  texto: string;
  consejo: Consejo;
  vehiculoId: number | null;
  /** Mantención que lo provocó (para abrir sus repuestos y talleres). */
  codigo: string | null;
};

/** Un vehículo con las mantenciones que se conocen de él (en el inicio basta la que va más avanzada). */
export type VehiculoConMantenciones = { vehiculo: GarageVehiculo; mantenciones: GarageMantencion[] };

export const soloProxima = (vehiculos: GarageVehiculo[]): VehiculoConMantenciones[] =>
  vehiculos.map((vehiculo) => ({ vehiculo, mantenciones: vehiculo.proxima ? [vehiculo.proxima] : [] }));

const esAlerta = (m: GarageMantencion) => m.estado === 'VENCIDO' || m.estado === 'TOCA' || m.estado === 'PRONTO';

const TITULO_ESTADO: Record<string, string> = { VENCIDO: 'vencido', TOCA: 'toca ahora', PRONTO: 'se acerca' };

/** Cambia el consejo "general" de un día a otro. */
function consejoDelDia(hoy: Date): Consejo {
  const dia = Math.floor(Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()) / 86_400_000);
  return CONSEJOS[dia % CONSEJOS.length];
}

/**
 * Lo que debe llamar la atención en la tarjeta del inicio, de lo más grave a lo menos: mantenciones vencidas o por
 * tocar de cualquier auto; si no hay, los autos sin ningún dato; y si todo está bien, un consejo del día. Nunca
 * devuelve una lista vacía.
 */
export function avisosDelGarage(entradas: VehiculoConMantenciones[], hoy: Date = new Date()): AvisoConsejo[] {
  const alertas = ordenarPorUrgencia(
    entradas.flatMap(({ vehiculo, mantenciones }) =>
      mantenciones.filter(esAlerta).map((m) => ({ estado: m.estado, porcentaje: m.porcentaje, vehiculo, m })),
    ),
  );
  if (alertas.length > 0) {
    return alertas.map(({ vehiculo, m }) => ({
      clave: `${vehiculo.id}-${m.codigo}`,
      nivel: m.estado === 'PRONTO' ? 'pronto' : 'urgente',
      titulo: `${m.nombre}: ${TITULO_ESTADO[m.estado]}`,
      texto: `${vehiculoTitulo(vehiculo)} · ${faltanteLabel(m)}`,
      consejo: consejoDeCodigo(m.codigo),
      vehiculoId: vehiculo.id,
      codigo: m.codigo,
    }));
  }

  const sinDato = entradas.filter(({ mantenciones }) => mantenciones.every((m) => m.estado === 'SIN_DATO'));
  if (sinDato.length > 0) {
    return sinDato.map(({ vehiculo }) => ({
      clave: `${vehiculo.id}-sin-dato`,
      nivel: 'sinDato',
      titulo: `Faltan datos de tu ${vehiculoTitulo(vehiculo)}`,
      texto: 'Cuéntanos tu último cambio de aceite y te avisamos a tiempo.',
      consejo: consejoDeCodigo('ACEITE_MOTOR'),
      vehiculoId: vehiculo.id,
      codigo: null,
    }));
  }

  const consejo = consejoDelDia(hoy);
  const unico = entradas.length === 1 ? entradas[0].vehiculo : null;
  return [
    {
      clave: `general-${consejo.id}`,
      nivel: entradas.length > 0 ? 'ok' : 'general',
      titulo: consejo.titulo,
      texto: unico
        ? `${vehiculoTitulo(unico)} está al día. ${consejo.resumen}`
        : consejo.resumen,
      consejo,
      vehiculoId: null,
      codigo: null,
    },
  ];
}

/** Cuántas recomendaciones se muestran a la vez en el inicio del Garage. */
export const MAX_RECOMENDACIONES = 3;

/**
 * Hasta 3 recomendaciones según cómo están las piezas, de lo más grave a lo menos: primero lo vencido o por tocar y
 * lo que se acerca (de cualquier auto), luego los autos sin datos que hay que completar y, si aún sobra lugar, consejos
 * del mecánico (los que responden a las piezas en alerta primero, y el resto rotando por día). Cambia sola cuando
 * cambia el estado de las piezas y nunca repite un mismo consejo.
 */
export function recomendacionesDelGarage(
  entradas: VehiculoConMantenciones[],
  hoy: Date = new Date(),
  max: number = MAX_RECOMENDACIONES,
): AvisoConsejo[] {
  const alertas = ordenarPorUrgencia(
    entradas.flatMap(({ vehiculo, mantenciones }) =>
      mantenciones.filter(esAlerta).map((m) => ({ estado: m.estado, porcentaje: m.porcentaje, vehiculo, m })),
    ),
  ).map(({ vehiculo, m }): AvisoConsejo => ({
    clave: `${vehiculo.id}-${m.codigo}`,
    nivel: m.estado === 'PRONTO' ? 'pronto' : 'urgente',
    titulo: `${m.nombre}: ${TITULO_ESTADO[m.estado]}`,
    texto: `${vehiculoTitulo(vehiculo)} · ${faltanteLabel(m)}`,
    consejo: consejoDeCodigo(m.codigo),
    vehiculoId: vehiculo.id,
    codigo: m.codigo,
  }));

  const sinDato = entradas
    .filter(({ mantenciones }) => mantenciones.every((m) => m.estado === 'SIN_DATO'))
    .map(({ vehiculo }): AvisoConsejo => ({
      clave: `${vehiculo.id}-sin-dato`,
      nivel: 'sinDato',
      titulo: `Faltan datos de tu ${vehiculoTitulo(vehiculo)}`,
      texto: 'Cuéntanos tu último cambio de aceite y te avisamos a tiempo.',
      consejo: consejoDeCodigo('ACEITE_MOTOR'),
      vehiculoId: vehiculo.id,
      codigo: null,
    }));

  const lista = [...alertas, ...sinDato].slice(0, max);
  if (lista.length >= max) return lista;

  // Sobra lugar: consejos del mecánico. Sin alertas todo está al día ('ok'); con alertas son simples sugerencias.
  const usados = new Set(lista.map((a) => a.consejo.id));
  const dia = Math.floor(Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()) / 86_400_000);
  const unico = entradas.length === 1 ? entradas[0].vehiculo : null;
  const alDia = alertas.length === 0 && sinDato.length === 0 && entradas.length > 0;
  for (let i = 0; i < CONSEJOS.length && lista.length < max; i++) {
    const consejo = CONSEJOS[(dia + i) % CONSEJOS.length];
    if (usados.has(consejo.id)) continue;
    usados.add(consejo.id);
    lista.push({
      clave: `general-${consejo.id}`,
      nivel: alDia ? 'ok' : 'general',
      titulo: consejo.titulo,
      texto: alDia && unico ? `${vehiculoTitulo(unico)} está al día. ${consejo.resumen}` : consejo.resumen,
      consejo,
      vehiculoId: null,
      codigo: null,
    });
  }
  return lista;
}

export type FiltroConsejos = 'paraTi' | 'recientes' | 'populares' | 'guardados';

export type ConsejoListado = Consejo & {
  /** "Para tu Kia Sportage": por qué se recomienda. */
  para: string | null;
  urgente: boolean;
};

const sinTildes = (texto: string) =>
  texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * La lista del panel. "Para ti" pone primero lo que los autos necesitan; "Más recientes" va del último consejo
 * agregado al primero; "Más populares" queda vacío porque todavía no se mide qué se lee.
 */
export function listarConsejos(opciones: {
  entradas: VehiculoConMantenciones[];
  filtro: FiltroConsejos;
  categoria: CategoriaId | 'todo';
  busqueda: string;
  guardados: string[];
  soloMisVehiculos: boolean;
}): ConsejoListado[] {
  const { entradas, filtro, categoria, busqueda, guardados, soloMisVehiculos } = opciones;
  if (filtro === 'populares') return [];

  const motivos = new Map<string, { para: string; urgente: boolean; orden: number }>();
  avisosDelGarage(entradas)
    .filter((a) => a.nivel === 'urgente' || a.nivel === 'pronto')
    .forEach((a, orden) => {
      if (motivos.has(a.consejo.id)) return;
      const vehiculo = entradas.find((e) => e.vehiculo.id === a.vehiculoId)!.vehiculo;
      motivos.set(a.consejo.id, { para: `Para tu ${vehiculoTitulo(vehiculo)}`, urgente: a.nivel === 'urgente', orden });
    });

  const q = sinTildes(busqueda.trim());
  const lista = CONSEJOS.filter((c) => categoria === 'todo' || c.categoria === categoria)
    .filter((c) => !q || sinTildes([c.titulo, c.resumen, ...c.pasos].join(' ')).includes(q))
    .filter((c) => filtro !== 'guardados' || guardados.includes(c.id))
    .filter((c) => !soloMisVehiculos || motivos.has(c.id))
    .map((c) => ({ ...c, para: motivos.get(c.id)?.para ?? null, urgente: motivos.get(c.id)?.urgente ?? false }));

  if (filtro === 'recientes') return lista.reverse();
  if (filtro === 'paraTi') {
    return lista.sort((a, b) => (motivos.get(a.id)?.orden ?? Infinity) - (motivos.get(b.id)?.orden ?? Infinity) || 0);
  }
  return lista;
}
