import type { DocumentoVehiculo, GarageMantencion, GarageRegistro, GarageVehiculo } from '../../services/garageApi';
import { faltanteLabel, ordenarPorUrgencia, vehiculoTitulo } from './garage';
import { piezaDe, vidaUtil, ZONAS, type ZonaId } from './piezas';
import { respuestaRepuestin, saludoRepuestin } from './repuestin';
import type { Declaracion } from './declaracion';

/**
 * La conversación con Repuestín dentro del Garage. No es IA: reconoce palabras clave de lo que escribe el dueño
 * (síntomas, documentos, venta, repuestos...) y responde con los datos reales del auto y botones para actuar.
 * Lo que no entiende lo dice y ofrece temas.
 */

export type AccionRepuestin =
  | { tipo: 'inspeccionar'; zona?: ZonaId; codigo?: string }
  | { tipo: 'buscar'; repuesto?: string }
  | { tipo: 'encargar'; repuesto?: string }
  | { tipo: 'falla'; titulo?: string }
  | { tipo: 'talleres'; codigo?: string }
  | { tipo: 'documentos' }
  | { tipo: 'traspaso' }
  | { tipo: 'kilometraje' }
  | { tipo: 'historial' }
  | { tipo: 'llave' };

export type BotonRepuestin = { label: string; accion: AccionRepuestin };

export type RespuestaRepuestin = {
  texto: string;
  botones: BotonRepuestin[];
  /** Pide buscar talleres para esta mantención y mostrarlos bajo el mensaje. */
  talleresPara?: string;
};

export type ContextoRepuestin = {
  vehiculo: Pick<GarageVehiculo, 'alias' | 'marca' | 'modelo' | 'anio' | 'kmActual' | 'saludPuntaje' | 'combustible'>;
  mantenciones: GarageMantencion[];
  documentos: DocumentoVehiculo[];
  /** Lo que el dueño declaró (uso, choques, estacionamiento…) y los arreglos que anotó: afinan sus consejos. */
  declaracion?: Declaracion | null;
  arreglos?: GarageRegistro[];
};

/** Funciones de Repuestín que se ofrecen como botones (y como temas cuando no entiende). */
export const FUNCIONES_REPUESTIN: { id: string; label: string; icono: string; mensaje: string }[] = [
  { id: 'sintoma', label: 'Diagnosticar un síntoma', icono: 'pulse', mensaje: 'Mi auto hace algo raro' },
  { id: 'prioridad', label: '¿Qué hago primero?', icono: 'list', mensaje: '¿Qué hago primero?' },
  { id: 'estado', label: '¿Cómo ves mi auto?', icono: 'heart', mensaje: '¿Cómo ves mi auto?' },
  { id: 'taller', label: '¿Dónde lo llevo?', icono: 'construct', mensaje: '¿A qué taller lo llevo?' },
  { id: 'buscar', label: 'Buscar un repuesto', icono: 'search', mensaje: 'Quiero comprar un repuesto' },
  { id: 'encargar', label: 'Encargar un repuesto', icono: 'megaphone', mensaje: 'No encuentro un repuesto, quiero encargarlo' },
  { id: 'falla', label: 'Registrar una falla', icono: 'warning', mensaje: 'Quiero registrar una falla' },
  { id: 'documentos', label: 'Revisión técnica y papeles', icono: 'document-text', mensaje: '¿Cuándo vence la revisión técnica?' },
  { id: 'vender', label: 'Transferir mi auto', icono: 'key', mensaje: 'Voy a transferir mi auto' },
  { id: 'ahorro', label: 'Trucos para ahorrar', icono: 'cash', mensaje: '¿Cómo ahorro en mantención?' },
  { id: 'aprender', label: 'Enséñame de mi auto', icono: 'school', mensaje: 'Enséñame algo de mi auto' },
];

/** Las preguntas que se ofrecen al entrar, cada una con su explicación y la zona del auto de la que habla. */
export const PREGUNTAS_EJEMPLO: { id: string; pregunta: string; icono: string; zona: ZonaId; respuesta: string }[] = [
  {
    id: 'aceite',
    pregunta: '¿Cuándo debo cambiar el aceite?',
    icono: 'oil',
    zona: 'MOTOR',
    respuesta: 'Como guía, cada 10.000 km o una vez al año, lo que ocurra primero. Manda lo que diga el manual de tu auto.',
  },
  {
    id: 'frenos',
    pregunta: '¿Qué señales indican desgaste de frenos?',
    icono: 'car-brake-alert',
    zona: 'FRENOS',
    respuesta: 'Chirrido al frenar, el pedal más largo o blando, vibración en el volante, que el auto tarde más en detenerse o se vaya hacia un lado.',
  },
  {
    id: 'bateria',
    pregunta: '¿Por qué se descarga la batería?',
    icono: 'car-battery',
    zona: 'ELECTRICO',
    respuesta: 'Lo más común: luces o accesorios encendidos con el motor apagado, trayectos muy cortos, una batería con varios años o un alternador que no carga bien.',
  },
  {
    id: 'recalienta',
    pregunta: '¿Qué hacer si mi auto se recalienta?',
    icono: 'coolant-temperature',
    zona: 'REFRIGERACION',
    respuesta: 'Detente en un lugar seguro y apaga el motor. No abras el radiador en caliente. Espera a que enfríe, revisa el refrigerante y no sigas si la aguja vuelve al rojo.',
  },
];

const normalizar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/** Síntomas que suenan a cada zona del auto. */
const SINTOMAS: { zona: ZonaId; patron: RegExp }[] = [
  { zona: 'FRENOS', patron: /fren|chirr|rechin|pedal|pastilla|disco/ },
  { zona: 'REFRIGERACION', patron: /temperatura|calienta|recalient|hierv|vapor|refrigerante|radiador|agua/ },
  { zona: 'ELECTRICO', patron: /no parte|no arranca|no enciende|bateria|arranque|luces debil|electric/ },
  { zona: 'CABINA', patron: /aire acondicionado|\bac\b|olor|ventilacion|empan|polen|calefaccion/ },
  { zona: 'NEUMATICOS', patron: /neumatic|rueda|pinch|llanta|vibra|tira hacia|alineac|balanceo/ },
  { zona: 'MOTOR', patron: /motor|aceite|humo|tiron|consumo|bencina|ralenti|tiembla|ruido|golpeteo|check engine|bujia|correa/ },
];

function zonaDelSintoma(texto: string): ZonaId | null {
  return SINTOMAS.find((s) => s.patron.test(texto))?.zona ?? null;
}

/** La mantención del catálogo que se nombra en el texto ("pastillas", "aceite"...). */
function piezaNombrada(texto: string, mantenciones: GarageMantencion[]): GarageMantencion | null {
  return (
    mantenciones.find((m) => {
      const nombre = normalizar(m.nombre);
      const clave = nombre.split(' ')[0];
      return texto.includes(nombre) || (clave.length > 4 && texto.includes(clave.slice(0, -1)));
    }) ?? null
  );
}

const fechaCorta = (iso: string) => {
  const [a, m, d] = iso.split('-').map(Number);
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  return a && m && d ? `${d} ${meses[m - 1]} ${a}` : iso;
};

function textoDocumento(d: DocumentoVehiculo): string {
  if (!d.vence || d.dias == null) return `${d.nombre}: no tengo la fecha.`;
  const cuando = d.dias < 0 ? `venció hace ${-d.dias} días` : d.dias === 0 ? 'vence hoy' : `vence en ${d.dias} días`;
  return `${d.nombre}: ${cuando} (${fechaCorta(d.vence)}${d.estimado ? ', estimado' : ''}).`;
}

const ETIQUETA_ACCION: Record<string, string> = {
  inspeccionar: 'Ver mi auto',
  buscar: 'Buscar el repuesto',
  encargar: 'Encargar el repuesto',
  falla: 'Registrar la falla',
  talleres: 'Ver talleres',
  documentos: 'Ver mis papeles',
  traspaso: 'Transferir mi auto',
  kilometraje: 'Anotar kilometraje',
  historial: 'Ver historial',
  llave: 'Compartir mi Garage',
};

/** El botón que corresponde a la acción que eligió la IA; ninguno si solo conversa o la acción no existe. */
export function botonesDeAccion(accion: string | null | undefined, repuesto?: string | null): BotonRepuestin[] {
  if (!accion || !ETIQUETA_ACCION[accion]) return [];
  const nombre = repuesto?.trim() || undefined;
  const sufijo = nombre && (accion === 'buscar' || accion === 'encargar') ? `: ${nombre}` : '';
  const label = `${ETIQUETA_ACCION[accion]}${sufijo}`;
  switch (accion) {
    case 'buscar':
    case 'encargar':
      return [{ label, accion: { tipo: accion, repuesto: nombre } }];
    case 'inspeccionar':
    case 'talleres':
      return [{ label, accion: { tipo: accion } }];
    default:
      return [{ label, accion: { tipo: accion } as AccionRepuestin }];
  }
}

/** Lo que responde Repuestín a lo que escribió el dueño. */
export function responderRepuestin(mensaje: string, ctx: ContextoRepuestin, hoy: Date = new Date()): RespuestaRepuestin {
  const t = normalizar(mensaje).trim();
  const { vehiculo, mantenciones, documentos } = ctx;
  const ordenadas = ordenarPorUrgencia(mantenciones);
  const urgente = ordenadas.find((m) => m.estado === 'TOCA' || m.estado === 'VENCIDO') ?? ordenadas.find((m) => m.estado === 'PRONTO');
  const nombreAuto = vehiculoTitulo(vehiculo);
  const pieza = piezaNombrada(t, mantenciones);

  const ejemplo = PREGUNTAS_EJEMPLO.find((p) => normalizar(p.pregunta) === t);
  if (ejemplo) {
    const estado = ordenadas
      .filter((m) => piezaDe(m.codigo).zona === ejemplo.zona)
      .map((m) => {
        const vida = vidaUtil(m);
        return `• ${m.nombre}: ${vida == null ? 'sin datos' : `${vida}% de vida útil`}`;
      });
    return {
      texto: [ejemplo.respuesta, estado.length ? `En tu ${nombreAuto}:\n${estado.join('\n')}` : ''].filter(Boolean).join('\n'),
      botones: [{ label: 'Inspeccionar esa zona', accion: { tipo: 'inspeccionar', zona: ejemplo.zona } }],
    };
  }

  if (!t || /^(hola|buenas|hey|que tal|ola)\b/.test(t)) {
    return {
      texto: `¡Hola! ${saludoRepuestin(vehiculo, mantenciones)} ¿En qué te ayudo?`,
      botones: urgente ? [{ label: `Ver ${urgente.nombre.toLowerCase()}`, accion: { tipo: 'inspeccionar', codigo: urgente.codigo } }] : [],
    };
  }

  if (/vend|venta|traspas|transfer|nuevo dueno|comprador|entregar la llave/.test(t)) {
    return {
      texto:
        'Cuando lo vendas, entrégale la llave digital al comprador: genero un código de un solo uso y, cuando él lo ingresa con la patente, el auto pasa a su Garage con todo el historial de mantenciones y arreglos verificados. Tus notas, tu PIN y los accesos que diste no se traspasan. Un auto con historial vale más.',
      botones: [
        { label: 'Entregar la llave', accion: { tipo: 'traspaso' } },
        { label: 'Ver el historial', accion: { tipo: 'historial' } },
      ],
    };
  }

  if (/revision tecnica|revision|permiso|soap|documento|papeles|multa|seguro obligatorio/.test(t)) {
    const lineas = documentos.map(textoDocumento);
    const vencido = documentos.find((d) => d.estado === 'VENCIDO');
    return {
      texto: [
        lineas.length ? lineas.join('\n') : 'Todavía no tengo los datos de tus documentos.',
        vencido
          ? `Ojo: ${vencido.nombre.toLowerCase()} está vencido. Regularízalo para evitar multas.`
          : 'Si ya hiciste alguno, anota la fecha y te aviso antes del próximo vencimiento.',
      ].join('\n'),
      botones: [{ label: 'Ver mis documentos', accion: { tipo: 'documentos' } }],
    };
  }

  if (/encarg|no encuentro|no hay|cotiz/.test(t)) {
    return {
      texto: `Si no aparece publicado, lo encargamos: las tiendas te cotizan${pieza ? ` ${pieza.nombre.toLowerCase()}` : ' el repuesto'} con los datos de tu ${nombreAuto} y eliges la mejor oferta.`,
      botones: [{ label: 'Encargar repuesto', accion: { tipo: 'encargar', repuesto: pieza?.nombre } }],
    };
  }

  if (/registr.*falla|falla|averia|panne|se echo a perder|diagnost/.test(t) && !zonaDelSintoma(t)) {
    return {
      texto:
        'Registra la falla y los talleres acreditados te mandan su diagnóstico. Cuéntales qué notas, cuándo pasa y desde cuándo: mientras más detalle, mejor diagnóstico. Ya te dejo cargados la patente y el kilometraje.',
      botones: [{ label: 'Registrar una falla', accion: { tipo: 'falla' } }],
    };
  }

  if (/compr|buscar|necesito|precio|cuanto cuesta|cuanto vale|repuesto/.test(t)) {
    return {
      texto: pieza
        ? `Te muestro ${pieza.nombre.toLowerCase()} compatibles con tu ${nombreAuto}. ${pieza.estado === 'OK' ? 'Igual te cuento que todavía está sana.' : `Ahora va: ${faltanteLabel(pieza).toLowerCase()}.`}`
        : `Busquemos con los datos de tu ${nombreAuto}, así solo ves lo que le sirve. ¿Qué repuesto necesitas?`,
      botones: [
        { label: pieza ? `Ver ${pieza.nombre.toLowerCase()}` : 'Buscar repuestos', accion: { tipo: 'buscar', repuesto: pieza?.nombre } },
        { label: 'Encargarlo', accion: { tipo: 'encargar', repuesto: pieza?.nombre } },
      ],
    };
  }

  if (/taller|donde lo llevo|llevar|mecanico|agendar|hora/.test(t)) {
    const objetivo = pieza ?? urgente ?? ordenadas[0];
    return {
      texto: objetivo
        ? `Para ${objetivo.nombre.toLowerCase()} te busco talleres acreditados que hacen ese servicio${vehiculo.marca ? ` o son especialistas en ${vehiculo.marca}` : ''}:`
        : 'Cuando haya algo que hacer te digo a dónde llevarlo.',
      botones: objetivo ? [{ label: 'Ver todos los talleres', accion: { tipo: 'talleres', codigo: objetivo.codigo } }] : [],
      talleresPara: objetivo?.codigo,
    };
  }

  const zona = zonaDelSintoma(t);
  if (zona || /raro|sintoma|suena|ruido/.test(t)) {
    if (!zona) {
      return {
        texto:
          'Cuéntame qué notas y lo revisamos juntos: ¿hace ruido al frenar, sube la temperatura, le cuesta partir, huele raro, vibra el volante...?',
        botones: [],
      };
    }
    const deZona = ordenadas.filter((m) => piezaDe(m.codigo).zona === zona);
    const sospechosa = deZona.find((m) => m.estado !== 'OK') ?? deZona[0];
    const estado = deZona
      .map((m) => {
        const vida = vidaUtil(m);
        return `• ${m.nombre}: ${vida == null ? 'sin datos' : `${vida}% de vida útil`}`;
      })
      .join('\n');
    return {
      texto: [
        `Eso suele venir de la zona ${ZONAS[zona].nombre.toLowerCase()} (${ZONAS[zona].ubicacion.charAt(0).toLowerCase()}${ZONAS[zona].ubicacion.slice(1)})`,
        estado ? `Así están sus piezas:\n${estado}` : '',
        sospechosa && sospechosa.estado !== 'OK'
          ? `Lo primero que revisaría: ${sospechosa.nombre.toLowerCase()}.`
          : 'Según lo que tengo registrado sus piezas están bien: conviene que un taller lo diagnostique.',
        'Si no es urgente, registra la falla y los talleres te mandan su diagnóstico. Si hay humo, olor a quemado o la temperatura en rojo, detén el auto.',
      ]
        .filter(Boolean)
        .join('\n'),
      botones: [
        { label: `Inspeccionar ${ZONAS[zona].nombre.toLowerCase()}`, accion: { tipo: 'inspeccionar', zona, codigo: sospechosa?.codigo } },
        { label: 'Registrar la falla', accion: { tipo: 'falla', titulo: mensaje.trim().slice(0, 120) } },
      ],
      talleresPara: sospechosa?.codigo,
    };
  }

  if (/kilometr|\bkm\b|odometro|tablero/.test(t)) {
    return {
      texto:
        vehiculo.kmActual != null
          ? `Estimo que va en ${vehiculo.kmActual.toLocaleString('es-CL')} km. Anótalo una vez al mes y mis cálculos quedan exactos.`
          : 'Todavía no sé su kilometraje. Anótalo y empiezo a medir cada pieza.',
      botones: [{ label: 'Anotar kilometraje', accion: { tipo: 'kilometraje' } }],
    };
  }

  if (/primero|prioridad|que hago|pendiente|urgente|toca/.test(t)) {
    return { texto: respuestaRepuestin('prioridad', vehiculo, mantenciones, hoy), botones: urgente ? [{ label: `Ver ${urgente.nombre.toLowerCase()}`, accion: { tipo: 'inspeccionar', codigo: urgente.codigo } }] : [] };
  }
  if (/como (ves|esta)|salud|estado|percep|opinion/.test(t)) {
    const extra = consejosPorHistoria(ctx.declaracion, ctx.arreglos ?? []);
    return { texto: [respuestaRepuestin('percepcion', vehiculo, mantenciones, hoy), ...extra].join(' '), botones: [] };
  }
  if (/ahorr|barato|economiz|plata|gastar menos/.test(t)) {
    return { texto: respuestaRepuestin('ahorro', vehiculo, mantenciones, hoy), botones: [{ label: 'Buscar repuestos', accion: { tipo: 'buscar' } }] };
  }
  if (/ensena|aprend|sabias|donde esta|para que sirve/.test(t)) {
    if (pieza) {
      const ficha = piezaDe(pieza.codigo);
      return {
        texto: `${pieza.nombre}: ${ficha.queHace} Está en ${ZONAS[ficha.zona].nombre.toLowerCase()}: ${ZONAS[ficha.zona].ubicacion.charAt(0).toLowerCase()}${ZONAS[ficha.zona].ubicacion.slice(1)}`,
        botones: [{ label: 'Verla en el auto', accion: { tipo: 'inspeccionar', zona: ficha.zona, codigo: pieza.codigo } }],
      };
    }
    return { texto: respuestaRepuestin('aprender', vehiculo, mantenciones, hoy), botones: [{ label: 'Inspeccionar el auto', accion: { tipo: 'inspeccionar' } }] };
  }
  if (/llave|permiso|acceso|compartir|qr|pin/.test(t)) {
    return {
      texto: 'Con la llave digital decides quién ve tu Garage: puedes darle acceso a un taller por unos días, mostrar un código QR o dejar un PIN. Siempre te aviso quién lo miró.',
      botones: [{ label: 'Abrir la llave digital', accion: { tipo: 'llave' } }],
    };
  }
  if (pieza) {
    return {
      texto: `${pieza.nombre}: ${faltanteLabel(pieza)}. ${piezaDe(pieza.codigo).consejo}`,
      botones: [
        { label: 'Verla en el auto', accion: { tipo: 'inspeccionar', codigo: pieza.codigo } },
        { label: 'Buscar repuesto', accion: { tipo: 'buscar', repuesto: pieza.nombre } },
      ],
    };
  }
  return {
    texto:
      'Mmm, no te entendí del todo. Soy tu mecánico del Garage: puedo revisar un síntoma, decirte qué hacer primero, buscarte un repuesto o un taller, avisarte de la revisión técnica o ayudarte a transferir el auto.',
    botones: [],
  };
}

/**
 * Lo que la historia que contó el dueño cambia en los consejos: cómo se usa, dónde duerme, si chocó y qué se le ha
 * arreglado. Sin historia, nada.
 */
export function consejosPorHistoria(d: Declaracion | null | undefined, arreglos: GarageRegistro[]): string[] {
  const lista: string[] = [];
  if (d?.uso === 'TRABAJO' || d?.uso === 'FLOTA') lista.push('Como lo usas para trabajar, revisaría el embrague y la suspensión más seguido que el plan normal.');
  if (d?.estacionamiento === 'EXTERIOR') lista.push('Duerme al aire libre: cuida la pintura, las gomas de las puertas y la batería en invierno.');
  if (d?.choques === 'MAYOR') lista.push('Como tuvo un choque fuerte, en cada mantención pide revisar la alineación y el tren delantero.');
  if (arreglos.length > 0) {
    const ultimo = [...arreglos].sort((a, b) => (a.fecha < b.fecha ? 1 : -1))[0];
    lista.push(`Tengo anotado${arreglos.length > 1 ? `s ${arreglos.length} arreglos` : ' un arreglo'}; el último, ${ultimo.titulo.toLowerCase()}. Lo considero al recomendarte.`);
  }
  return lista;
}
