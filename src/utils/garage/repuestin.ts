import type { EstadoMantencion, GarageMantencion, GarageVehiculo } from '../../services/garageApi';
import { faltanteLabel, ordenarPorUrgencia, vehiculoTitulo } from './garage';
import { piezaDe, vidaUtil, ZONAS } from './piezas';

/**
 * Repuestín en el Garage: un mecánico amigo que lee el estado real del auto (lo que manda el servidor) y lo cuenta
 * en palabras simples. Son reglas fijas, sin inventar datos: si algo no se sabe, lo dice y pide el dato.
 */

/** Mismos pesos que el servidor (GarageProgreso.puntajeSalud). */
const PESO_SALUD: Partial<Record<EstadoMantencion, number>> = { OK: 100, PRONTO: 70, TOCA: 40, VENCIDO: 0 };

export function puntajeSalud(estados: EstadoMantencion[]): number | null {
  const conDato = estados.filter((e) => e !== 'SIN_DATO');
  if (conDato.length === 0) return null;
  return Math.round(conDato.reduce((s, e) => s + (PESO_SALUD[e] ?? 0), 0) / conDato.length);
}

/** Cuántos puntos de salud sube el auto si esa pieza queda al día. 0 si no tiene dato o ya está al día. */
export function gananciaSalud(mantenciones: GarageMantencion[], codigo: string): number {
  const actual = puntajeSalud(mantenciones.map((m) => m.estado));
  const objetivo = mantenciones.find((m) => m.codigo === codigo);
  if (actual == null || !objetivo || objetivo.estado === 'SIN_DATO' || objetivo.estado === 'OK') return 0;
  const despues = puntajeSalud(mantenciones.map((m) => (m.codigo === codigo ? 'OK' : m.estado)));
  return Math.max(0, (despues ?? 0) - actual);
}

export type Mision = {
  codigo: string;
  titulo: string;
  detalle: string;
  /** "+12 salud" o "Desbloquea su barra". */
  premio: string;
  tipo: 'urgente' | 'pronto' | 'dato';
};

/** Lo que hay que hacer, como misiones: primero lo urgente, después lo que viene y al final los datos que faltan. */
export function misiones(mantenciones: GarageMantencion[], max = 4): Mision[] {
  const lista: Mision[] = [];
  for (const m of ordenarPorUrgencia(mantenciones)) {
    if (m.estado === 'TOCA' || m.estado === 'VENCIDO') {
      lista.push({
        codigo: m.codigo,
        titulo: `Cambiar ${m.nombre.toLowerCase()}`,
        detalle: faltanteLabel(m),
        premio: `+${gananciaSalud(mantenciones, m.codigo)} salud`,
        tipo: 'urgente',
      });
    } else if (m.estado === 'PRONTO') {
      lista.push({
        codigo: m.codigo,
        titulo: `Agendar ${m.nombre.toLowerCase()}`,
        detalle: faltanteLabel(m),
        premio: `+${gananciaSalud(mantenciones, m.codigo)} salud`,
        tipo: 'pronto',
      });
    } else if (m.estado === 'SIN_DATO') {
      lista.push({
        codigo: m.codigo,
        titulo: `Cuéntame de ${m.nombre.toLowerCase()}`,
        detalle: '¿Cuándo lo cambiaste por última vez?',
        premio: 'Desbloquea su barra',
        tipo: 'dato',
      });
    }
  }
  return lista.slice(0, max);
}

/** Lo primero que dice Repuestín al entrar al Garage del auto. */
export function saludoRepuestin(v: Pick<GarageVehiculo, 'alias' | 'marca' | 'modelo' | 'saludPuntaje'>, mantenciones: GarageMantencion[]): string {
  const nombre = vehiculoTitulo(v);
  const ordenadas = ordenarPorUrgencia(mantenciones);
  const urgentes = ordenadas.filter((m) => m.estado === 'TOCA' || m.estado === 'VENCIDO');
  const sinDato = ordenadas.filter((m) => m.estado === 'SIN_DATO');
  if (urgentes.length > 0) {
    const primera = urgentes[0];
    const extra = urgentes.length > 1 ? ` y ${urgentes.length - 1} cosa${urgentes.length > 2 ? 's' : ''} más` : '';
    return `Le eché un ojo a tu ${nombre}: ${primera.nombre.toLowerCase()} necesita atención (${faltanteLabel(primera).toLowerCase()})${extra}. Toca la zona en rojo y te muestro dónde está.`;
  }
  const pronto = ordenadas.find((m) => m.estado === 'PRONTO');
  if (pronto) {
    return `${(v.saludPuntaje ?? 100) >= 75 ? `Tu ${nombre} anda bien` : `Nada urgente en tu ${nombre}, pero se acercan cambios`}. Lo próximo es ${pronto.nombre.toLowerCase()}: ${faltanteLabel(pronto).toLowerCase()}. Te aviso cuando toque.`;
  }
  if (sinDato.length === mantenciones.length) {
    return `¡Hola! Soy Repuestín, tu mecánico. Todavía no sé nada de las mantenciones de tu ${nombre}: cuéntame cuándo cambiaste el aceite y empiezo a cuidarlo.`;
  }
  if (sinDato.length > 0) {
    return `Tu ${nombre} está al día en lo que sé. Me faltan ${sinDato.length} pieza${sinDato.length > 1 ? 's' : ''} por conocer: completa los datos y te cuido el auto entero.`;
  }
  return `¡Impecable! Tu ${nombre} está al día en todo. Sigue anotando el kilometraje y yo vigilo el resto.`;
}

export type TemaRepuestin = 'prioridad' | 'percepcion' | 'ahorro' | 'aprender';

export const TEMAS_REPUESTIN: { id: TemaRepuestin; label: string }[] = [
  { id: 'prioridad', label: '¿Qué hago primero?' },
  { id: 'percepcion', label: '¿Cómo ves mi auto?' },
  { id: 'ahorro', label: '¿Cómo ahorro?' },
  { id: 'aprender', label: 'Enséñame algo' },
];

/** Años del auto según su año de fabricación (null si no se sabe). */
export function edadVehiculo(anio: number | null | undefined, hoy: Date = new Date()): number | null {
  if (!anio || anio < 1950) return null;
  return Math.max(0, hoy.getFullYear() - anio);
}

/** Respuesta de Repuestín a un tema, armada solo con lo que se sabe del auto. */
export function respuestaRepuestin(
  tema: TemaRepuestin,
  v: Pick<GarageVehiculo, 'alias' | 'marca' | 'modelo' | 'anio' | 'kmActual' | 'saludPuntaje' | 'combustible'>,
  mantenciones: GarageMantencion[],
  hoy: Date = new Date(),
): string {
  const ordenadas = ordenarPorUrgencia(mantenciones);
  switch (tema) {
    case 'prioridad': {
      const pendientes = ordenadas.filter((m) => m.estado !== 'OK' && m.estado !== 'SIN_DATO').slice(0, 3);
      if (pendientes.length === 0) {
        const sinDato = ordenadas.find((m) => m.estado === 'SIN_DATO');
        return sinDato
          ? `Nada urgente. Lo que más me ayudaría es saber cuándo cambiaste ${sinDato.nombre.toLowerCase()}: así no se me pasa.`
          : 'Nada urgente por ahora. Lo único: anota el kilometraje cada mes para que mis cálculos sigan exactos.';
      }
      const lista = pendientes.map((m, i) => `${i + 1}. ${m.nombre} (${faltanteLabel(m).toLowerCase()})`).join('\n');
      return `Yo lo haría en este orden:\n${lista}\nLo primero es lo que más pesa en la seguridad y en el bolsillo si se deja pasar.`;
    }
    case 'percepcion': {
      const partes: string[] = [];
      const edad = edadVehiculo(v.anio, hoy);
      if (edad != null && v.kmActual != null && edad > 0) {
        const porAnio = Math.round(v.kmActual / edad / 1000) * 1000;
        const uso = porAnio > 20000 ? 'harto uso' : porAnio < 8000 ? 'poco uso' : 'un uso normal';
        partes.push(`Tiene ${edad} año${edad > 1 ? 's' : ''} y unos ${porAnio.toLocaleString('es-CL')} km por año: ${uso}.`);
      } else if (v.kmActual == null) {
        partes.push('Todavía no sé su kilometraje: anótalo y te digo cómo lo veo.');
      }
      if (v.saludPuntaje != null) {
        partes.push(
          v.saludPuntaje >= 70
            ? `Su salud está en ${v.saludPuntaje}/100: lo veo sano.`
            : v.saludPuntaje >= 40
              ? `Su salud está en ${v.saludPuntaje}/100: tiene cosas pendientes, nada que no se arregle.`
              : `Su salud está en ${v.saludPuntaje}/100: le hace falta una visita al taller pronto.`,
        );
      }
      if (edad != null && edad >= 8) {
        partes.push('A esa edad conviene mirar mangueras, correas y suspensión en cada mantención.');
      }
      if ((v.combustible ?? '').toLowerCase().includes('diesel') || (v.combustible ?? '').toLowerCase().includes('diésel')) {
        partes.push('Como es diésel, el filtro de combustible y el de aire son clave.');
      }
      return partes.join(' ') || 'Necesito un par de datos más para darte mi opinión.';
    }
    case 'ahorro':
      return [
        'Tres trucos de mecánico:',
        '• Cambia aceite y filtro juntos en el mismo servicio: pagas una sola mano de obra.',
        '• Neumáticos con la presión correcta gastan menos bencina y duran más.',
        '• No estires las piezas en rojo: un freno o una correa a tiempo cuesta mucho menos que la reparación.',
        'En "Ver repuestos" te muestro precios de tiendas que tienen la pieza para tu auto.',
      ].join('\n');
    case 'aprender': {
      const conocida = ordenadas.find((m) => m.estado !== 'SIN_DATO') ?? ordenadas[0];
      if (!conocida) return 'Toca cualquier zona brillante del auto y te cuento qué hay ahí.';
      const pieza = piezaDe(conocida.codigo);
      return `¿Sabías? ${conocida.nombre}: ${pieza.queHace} Está en ${ZONAS[pieza.zona].nombre.toLowerCase()}: ${ZONAS[pieza.zona].ubicacion.charAt(0).toLowerCase()}${ZONAS[pieza.zona].ubicacion.slice(1)}`;
    }
  }
}

/** Lo que diría Repuestín al mirar una pieza puntual. */
export function consejoPieza(m: GarageMantencion): string {
  const pieza = piezaDe(m.codigo);
  const vida = vidaUtil(m);
  switch (m.estado) {
    case 'VENCIDO':
      return `Esta ya se pasó (${faltanteLabel(m).toLowerCase()}). Yo no la estiraría más: ${pieza.consejo.charAt(0).toLowerCase()}${pieza.consejo.slice(1)}`;
    case 'TOCA':
      return `Le queda poco (${vida ?? 0}% de vida útil). Es buen momento para cambiarla. ${pieza.consejo}`;
    case 'PRONTO':
      return `Va bien, pero ya se está gastando (${vida ?? 0}% de vida útil). ${pieza.consejo}`;
    case 'OK':
      return `Está sana (${vida ?? 100}% de vida útil). ${pieza.consejo}`;
    default:
      return `No sé cuándo la cambiaste. Cuéntame y te digo cuánto le queda. ${pieza.consejo}`;
  }
}

/** Lo que dice Repuestín en la portada, según cómo están los autos. */
export function saludoPortada(vehiculos: GarageVehiculo[]): string {
  if (vehiculos.length === 0) {
    return '¡Hola! Soy Repuestín, tu mecánico. Estaciona tu primer auto con la patente y yo me encargo de recordarte cada mantención.';
  }
  const urgentes = vehiculos.filter((v) => v.proxima?.estado === 'TOCA' || v.proxima?.estado === 'VENCIDO');
  if (urgentes.length > 0) {
    const v = urgentes[0];
    return `Ojo con tu ${vehiculoTitulo(v)}: ${v.proxima?.nombre.toLowerCase()} necesita atención. Entra a su box y te muestro dónde está.`;
  }
  const sinDatos = vehiculos.filter((v) => v.proxima == null);
  if (sinDatos.length > 0) {
    return `Cuéntame cuándo cambiaste el aceite de tu ${vehiculoTitulo(sinDatos[0])} y empiezo a cuidarlo.`;
  }
  return vehiculos.length === 1 ? 'Tu auto está en buenas manos. Nada urgente por ahora.' : 'Tus autos están en buenas manos. Nada urgente por ahora.';
}
