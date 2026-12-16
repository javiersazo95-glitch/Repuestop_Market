import { colors } from './base';

import type { EstadoMantencion, GarageMantencion } from '../../services/garageApi';
import type { BodyKind } from './garage';

/**
 * Lo que el Garage enseña de cada pieza: en qué zona del auto está, cómo encontrarla, qué hace y cómo avisa que se
 * gasta. Es contenido fijo (no depende del servidor): las mantenciones del catálogo se agrupan en seis zonas que se
 * pueden tocar en la vista de inspección.
 */

export type ZonaId = 'MOTOR' | 'REFRIGERACION' | 'ELECTRICO' | 'CABINA' | 'FRENOS' | 'NEUMATICOS';

type Icono = string;

export type Zona = {
  id: ZonaId;
  nombre: string;
  /** Dónde mirar, en palabras de alguien que no es mecánico. */
  ubicacion: string;
  icono: Icono;
};

export const ZONAS: Record<ZonaId, Zona> = {
  MOTOR: {
    id: 'MOTOR',
    nombre: 'Motor',
    ubicacion: 'Bajo el capó, en la parte delantera. Es el corazón del auto.',
    icono: 'cog',
  },
  REFRIGERACION: {
    id: 'REFRIGERACION',
    nombre: 'Refrigeración',
    ubicacion: 'Al frente, detrás de la parrilla: el radiador y su depósito de líquido.',
    icono: 'thermometer',
  },
  ELECTRICO: {
    id: 'ELECTRICO',
    nombre: 'Batería',
    ubicacion: 'Bajo el capó, a un costado del motor (en algunos autos va en el maletero o bajo un asiento).',
    icono: 'battery-charging',
  },
  CABINA: {
    id: 'CABINA',
    nombre: 'Cabina',
    ubicacion: 'Dentro del auto, normalmente detrás de la guantera.',
    icono: 'leaf',
  },
  FRENOS: {
    id: 'FRENOS',
    nombre: 'Frenos',
    ubicacion: 'Detrás de cada rueda. Se ven mirando entre los rayos de la llanta.',
    icono: 'disc',
  },
  NEUMATICOS: {
    id: 'NEUMATICOS',
    nombre: 'Neumáticos',
    ubicacion: 'Las cuatro ruedas. Revisa el dibujo y la presión una vez al mes.',
    icono: 'ellipse',
  },
};

export const ORDEN_ZONAS: ZonaId[] = ['MOTOR', 'REFRIGERACION', 'ELECTRICO', 'CABINA', 'FRENOS', 'NEUMATICOS'];

export type Pieza = {
  zona: ZonaId;
  /** Qué hace, en una frase. */
  queHace: string;
  /** Cómo avisa que se está gastando. */
  senales: string[];
  /** Lo que diría un mecánico amigo. */
  consejo: string;
};

/** Por código de mantención del catálogo. Una mantención nueva sin ficha cae en la zona Motor con texto genérico. */
export const PIEZAS: Record<string, Pieza> = {
  ACEITE_MOTOR: {
    zona: 'MOTOR',
    queHace: 'Lubrica las piezas del motor para que no se desgasten por el roce y lo mantiene frío por dentro.',
    senales: ['Luz de aceite en el tablero', 'Motor más ruidoso', 'Aceite negro y espeso en la varilla'],
    consejo: 'Revisa el nivel con la varilla cada 2 semanas, con el motor frío. Es lo más barato que alarga la vida del motor.',
  },
  FILTRO_ACEITE: {
    zona: 'MOTOR',
    queHace: 'Atrapa la suciedad y las limaduras del aceite antes de que vuelvan al motor.',
    senales: ['Se cambia junto con el aceite', 'Presión de aceite baja'],
    consejo: 'Cámbialo siempre junto con el aceite: aceite nuevo con filtro viejo se ensucia al tiro.',
  },
  FILTRO_AIRE: {
    zona: 'MOTOR',
    queHace: 'Limpia el aire que respira el motor. Un filtro sucio lo ahoga y gasta más bencina.',
    senales: ['Más consumo de combustible', 'El auto acelera con menos fuerza', 'Filtro gris o negro'],
    consejo: 'Si manejas por caminos de tierra, revísalo el doble de seguido.',
  },
  BUJIAS: {
    zona: 'MOTOR',
    queHace: 'Hacen la chispa que enciende el combustible dentro del motor.',
    senales: ['Cuesta partir en frío', 'Tirones al acelerar', 'Motor que "tiembla" en ralentí'],
    consejo: 'Los motores diésel no llevan bujías. En bencineros, cámbialas todas juntas.',
  },
  DISTRIBUCION: {
    zona: 'MOTOR',
    queHace: 'Sincroniza las piezas internas del motor. Si se corta con el motor andando, el daño es caro.',
    senales: ['Chirrido en la parte delantera del motor', 'Normalmente no avisa: se cambia por kilometraje'],
    consejo: 'Es de las que no conviene estirar. Revisa en el manual el intervalo exacto de tu modelo.',
  },
  REFRIGERANTE: {
    zona: 'REFRIGERACION',
    queHace: 'Saca el calor del motor y evita que se congele en invierno o hierva en verano.',
    senales: ['Aguja de temperatura subiendo', 'Manchas verdes o rosadas bajo el auto', 'Olor dulce'],
    consejo: 'Nunca abras el depósito con el motor caliente: sale a presión y quema.',
  },
  BATERIA: {
    zona: 'ELECTRICO',
    queHace: 'Da la energía para partir el auto y alimenta las luces y la radio con el motor apagado.',
    senales: ['El motor de arranque gira lento', 'Luces débiles al partir', 'Sulfato blanco en los bornes'],
    consejo: 'Dura unos 3 años. Si el auto pasa mucho tiempo parado, dale una vuelta de 20 minutos a la semana.',
  },
  FILTRO_POLEN: {
    zona: 'CABINA',
    queHace: 'Limpia el aire que entra a la cabina por la ventilación y el aire acondicionado.',
    senales: ['Mal olor al prender el aire', 'Ventilación con poca fuerza', 'Vidrios que se empañan'],
    consejo: 'Si alguien en la familia tiene alergia, este filtro hace la diferencia.',
  },
  PASTILLAS: {
    zona: 'FRENOS',
    queHace: 'Aprietan el disco para frenar la rueda. Son la pieza que más se gasta del freno.',
    senales: ['Chirrido metálico al frenar', 'El auto se va hacia un lado', 'Pedal que baja más'],
    consejo: 'Su desgaste depende de cómo manejas: en ciudad duran menos. Pide que te las midan en cada mantención.',
  },
  DISCOS: {
    zona: 'FRENOS',
    queHace: 'Giran con la rueda; las pastillas los aprietan para detener el auto.',
    senales: ['Vibración en el volante al frenar', 'Surcos o bordes en el disco'],
    consejo: 'Por cada dos cambios de pastillas, normalmente toca un cambio de discos.',
  },
  LIQUIDO_FRENOS: {
    zona: 'FRENOS',
    queHace: 'Transmite la fuerza del pedal hasta cada rueda. Con los años absorbe humedad y pierde efecto.',
    senales: ['Pedal esponjoso', 'Nivel bajo en el depósito', 'Líquido oscuro'],
    consejo: 'Se cambia por tiempo aunque no lo uses: cada 2 años, aunque el auto ande poco.',
  },
  SUSPENSION: {
    zona: 'NEUMATICOS',
    queHace: 'Mantiene las ruedas pegadas al camino y absorbe los golpes; la dirección lleva el auto hacia donde giras.',
    senales: ['Golpes o crujidos al pasar lomos de toro', 'El auto rebota o se balancea', 'Volante suelto o que vibra'],
    consejo: 'Pide que revisen amortiguadores y terminales al alinear: un terminal gastado come neumáticos.',
  },
  NEUMATICOS: {
    zona: 'NEUMATICOS',
    queHace: 'Son lo único que toca el camino: de ellos dependen el frenado y el agarre en lluvia.',
    senales: ['Dibujo bajo 1,6 mm (el testigo queda al ras)', 'Desgaste disparejo', 'Grietas en el costado'],
    consejo: 'Con la presión correcta duran más y gastas menos bencina. La presión va en el marco de la puerta del conductor.',
  },
};

export function piezaDe(codigo: string): Pieza {
  return (
    PIEZAS[codigo] ?? {
      zona: 'MOTOR',
      queHace: 'Parte del mantenimiento periódico de tu vehículo.',
      senales: ['Revisa el manual de tu auto'],
      consejo: 'Pregúntale al taller en tu próxima visita cómo está.',
    }
  );
}

const PEOR: Record<EstadoMantencion, number> = { VENCIDO: 4, TOCA: 3, PRONTO: 2, OK: 1, SIN_DATO: 0 };

export type EstadoZona = {
  zona: Zona;
  mantenciones: GarageMantencion[];
  /** El peor estado de sus piezas con dato; SIN_DATO si ninguna tiene. */
  estado: EstadoMantencion;
  /** La pieza que manda en la zona (la peor, o la primera sin dato). */
  principal: GarageMantencion | null;
};

/** Agrupa las mantenciones por zona; las zonas sin piezas en el catálogo no aparecen. */
export function zonasDelVehiculo(mantenciones: GarageMantencion[]): EstadoZona[] {
  return ORDEN_ZONAS.map((id) => {
    const deZona = mantenciones.filter((m) => piezaDe(m.codigo).zona === id);
    const ordenadas = [...deZona].sort((a, b) => PEOR[b.estado] - PEOR[a.estado] || b.porcentaje - a.porcentaje);
    const principal = ordenadas[0] ?? null;
    return { zona: ZONAS[id], mantenciones: ordenadas, estado: principal?.estado ?? 'SIN_DATO', principal };
  }).filter((z) => z.mantenciones.length > 0);
}

/** Vida útil que le queda (100 = recién cambiada, 0 = toca). Sin dato no se inventa. */
export function vidaUtil(m: Pick<GarageMantencion, 'estado' | 'porcentaje'>): number | null {
  if (m.estado === 'SIN_DATO') return null;
  return Math.max(0, Math.min(100, 100 - m.porcentaje));
}

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mezclar = (a: string, b: string, t: number) => {
  const [x, y] = [hex(a), hex(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
};

/**
 * Color de una barra de vida útil según lo que queda, en degradé: verde con mucha vida, ámbar a la mitad y rojo cuando
 * se acaba. Así dos piezas "al día" se distinguen si a una le queda el 90% y a la otra el 35%.
 */
export function colorPorVida(vida: number | null | undefined): string {
  if (vida == null) return colors.borderStrong;
  const v = Math.max(0, Math.min(100, vida));
  return v >= 50 ? mezclar(colors.warning, colors.success, (v - 50) / 50) : mezclar(colors.error, colors.warning, v / 50);
}

/** Hacia dónde mira cada silueta: los autos y la camioneta con el frente a la izquierda; la van y la moto, a la derecha. */
export function frenteALaDerecha(kind: BodyKind): boolean {
  return kind === 'van' || kind === 'moto';
}

type Punto = { x: number; y: number };

const POSICIONES: Record<'auto' | 'van' | 'moto', Record<ZonaId, Punto>> = {
  // Sedán, hatchback, SUV y camioneta: capó a la izquierda, ruedas en x=62 y x=178.
  auto: {
    REFRIGERACION: { x: 20, y: 68 },
    MOTOR: { x: 44, y: 54 },
    ELECTRICO: { x: 76, y: 48 },
    CABINA: { x: 118, y: 42 },
    FRENOS: { x: 62, y: 84 },
    NEUMATICOS: { x: 178, y: 84 },
  },
  // Van: trompa corta a la derecha.
  van: {
    REFRIGERACION: { x: 222, y: 70 },
    MOTOR: { x: 204, y: 56 },
    ELECTRICO: { x: 170, y: 48 },
    CABINA: { x: 110, y: 44 },
    FRENOS: { x: 178, y: 84 },
    NEUMATICOS: { x: 62, y: 84 },
  },
  // Moto: manubrio a la derecha, ruedas en x=55 y x=185.
  moto: {
    REFRIGERACION: { x: 142, y: 60 },
    MOTOR: { x: 118, y: 70 },
    ELECTRICO: { x: 98, y: 46 },
    CABINA: { x: 168, y: 34 },
    FRENOS: { x: 185, y: 78 },
    NEUMATICOS: { x: 55, y: 78 },
  },
};

/**
 * Dónde va el punto de cada zona sobre el plano del vehículo (lienzo 240x110, mismo dibujo que la silueta): el motor
 * bajo el capó, los frenos en la rueda delantera y los neumáticos en la trasera.
 */
export function posicionZona(zona: ZonaId, kind: BodyKind): Punto {
  const grupo = kind === 'van' ? 'van' : kind === 'moto' ? 'moto' : 'auto';
  const p = POSICIONES[grupo][zona];
  // La SUV es más alta: su capó queda un poco más arriba.
  if (kind === 'suv' && (zona === 'MOTOR' || zona === 'ELECTRICO')) return { x: p.x, y: p.y - 4 };
  return p;
}
