import type { BodyKind } from './garage';
import type { ZonaId } from './piezas';

/**
 * El vehículo de la inspección como un modelo de alambre en 3D (sin librerías 3D): unas pocas secciones a lo largo
 * del auto, las ruedas y lo que va adentro (motor, batería, radiador, discos). Se gira con el dedo y se proyecta a la
 * pantalla con perspectiva, así se ve desde cualquier ángulo.
 *
 * Ejes: x a lo largo del auto (frente en x negativo), y hacia arriba (suelo en 0), z a lo ancho. Unidades ~metros.
 */

export type P3 = readonly [number, number, number];
export type Arista = readonly [P3, P3];
export type Modelo = {
  /** Carrocería y ruedas. */
  cuerpo: Arista[];
  /** Lo que se ve "por rayos X": motor, batería, radiador, discos de freno. */
  interior: Arista[];
  /** Dónde va cada zona tocable. */
  zonas: Record<ZonaId, P3>;
  /** Altura del centro del auto: la cámara apunta ahí. */
  centroY: number;
  /** Radio que envuelve al vehículo (para encuadrarlo a cualquier ángulo). */
  radio: number;
};

/** Una sección transversal: posición en el largo, medio ancho, piso, línea de cintura y techo (o capó). */
type Seccion = readonly [x: number, w: number, abajo: number, cintura: number, arriba: number];

type Forma = {
  secciones: Seccion[];
  ejes: readonly [number, number];
  rueda: number;
  /** Medio ancho de trocha (dónde va la rueda). */
  trocha: number;
};

const FORMAS: Record<Exclude<BodyKind, 'moto'>, Forma> = {
  sedan: {
    secciones: [
      [-2.25, 0.74, 0.36, 0.6, 0.66],
      [-1.75, 0.88, 0.3, 0.78, 0.84],
      [-0.95, 0.9, 0.3, 0.86, 0.96],
      [-0.3, 0.9, 0.3, 0.9, 1.42],
      [0.75, 0.9, 0.3, 0.9, 1.42],
      [1.45, 0.88, 0.3, 0.9, 1.0],
      [2.2, 0.78, 0.38, 0.86, 0.94],
    ],
    ejes: [-1.38, 1.38],
    rueda: 0.32,
    trocha: 0.86,
  },
  hatchback: {
    secciones: [
      [-2.0, 0.72, 0.36, 0.6, 0.66],
      [-1.5, 0.86, 0.3, 0.8, 0.86],
      [-0.75, 0.88, 0.3, 0.88, 0.98],
      [-0.1, 0.88, 0.3, 0.92, 1.46],
      [1.15, 0.87, 0.3, 0.92, 1.42],
      [1.75, 0.83, 0.33, 0.92, 1.16],
      [1.95, 0.8, 0.36, 0.9, 1.0],
    ],
    ejes: [-1.25, 1.25],
    rueda: 0.31,
    trocha: 0.84,
  },
  suv: {
    secciones: [
      [-2.3, 0.8, 0.45, 0.78, 0.86],
      [-1.75, 0.92, 0.4, 0.98, 1.06],
      [-0.95, 0.94, 0.4, 1.04, 1.16],
      [-0.25, 0.94, 0.4, 1.06, 1.72],
      [1.65, 0.92, 0.4, 1.06, 1.7],
      [2.25, 0.86, 0.48, 1.04, 1.22],
    ],
    ejes: [-1.42, 1.42],
    rueda: 0.38,
    trocha: 0.9,
  },
  pickup: {
    secciones: [
      [-2.6, 0.82, 0.45, 0.8, 0.88],
      [-2.05, 0.94, 0.42, 1.0, 1.08],
      [-1.2, 0.95, 0.42, 1.06, 1.18],
      [-0.55, 0.95, 0.42, 1.08, 1.78],
      [0.55, 0.95, 0.42, 1.08, 1.78],
      [0.7, 0.95, 0.42, 1.08, 1.08],
      [2.55, 0.92, 0.48, 1.08, 1.08],
    ],
    ejes: [-1.65, 1.55],
    rueda: 0.38,
    trocha: 0.9,
  },
  van: {
    secciones: [
      [-2.45, 0.86, 0.4, 0.78, 0.92],
      [-1.95, 0.96, 0.36, 1.0, 1.24],
      [-1.35, 0.98, 0.36, 1.12, 1.98],
      [2.45, 0.98, 0.36, 1.12, 1.98],
    ],
    ejes: [-1.6, 1.65],
    rueda: 0.34,
    trocha: 0.9,
  },
};

const SEGMENTOS_RUEDA = 14;

function circulo(cx: number, cy: number, z: number, r: number, segmentos = SEGMENTOS_RUEDA): Arista[] {
  const salida: Arista[] = [];
  for (let i = 0; i < segmentos; i++) {
    const a = (i / segmentos) * Math.PI * 2;
    const b = ((i + 1) / segmentos) * Math.PI * 2;
    salida.push([
      [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z],
      [cx + Math.cos(b) * r, cy + Math.sin(b) * r, z],
    ]);
  }
  return salida;
}

/** Las 12 aristas de una caja. */
function caja(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Arista[] {
  const v = (x: number, y: number, z: number): P3 => [x, y, z];
  const a = [v(x0, y0, z0), v(x1, y0, z0), v(x1, y0, z1), v(x0, y0, z1)];
  const b = [v(x0, y1, z0), v(x1, y1, z0), v(x1, y1, z1), v(x0, y1, z1)];
  const aristas: Arista[] = [];
  for (let i = 0; i < 4; i++) {
    aristas.push([a[i], a[(i + 1) % 4]], [b[i], b[(i + 1) % 4]], [a[i], b[i]]);
  }
  return aristas;
}

/** Contorno de una sección (de lado a lado, por arriba). Sobre la cintura los costados se recogen hacia el techo. */
function anillo([x, w, abajo, cintura, arriba]: Seccion): P3[] {
  const techo = arriba - cintura > 0.2 ? w * 0.74 : w * 0.95;
  return [
    [x, abajo, -w],
    [x, cintura, -w],
    [x, arriba, -techo],
    [x, arriba, techo],
    [x, cintura, w],
    [x, abajo, w],
  ];
}

function modeloAuto(kind: Exclude<BodyKind, 'moto'>): Modelo {
  const forma = FORMAS[kind];
  const anillos = forma.secciones.map(anillo);
  const cuerpo: Arista[] = [];
  anillos.forEach((r, i) => {
    for (let k = 0; k < r.length - 1; k++) cuerpo.push([r[k], r[k + 1]]);
    // El piso solo en los extremos (parachoques); por debajo no se dibuja para no ensuciar.
    if (i === 0 || i === anillos.length - 1) cuerpo.push([r[r.length - 1], r[0]]);
    const siguiente = anillos[i + 1];
    if (siguiente) for (let k = 0; k < r.length; k++) cuerpo.push([r[k], siguiente[k]]);
  });

  const { ejes, rueda, trocha } = forma;
  const interior: Arista[] = [];
  for (const ex of ejes) {
    for (const lado of [-1, 1]) {
      const z = lado * trocha;
      cuerpo.push(...circulo(ex, rueda, z, rueda), ...circulo(ex, rueda, z, rueda * 0.55, 10));
      // Disco de freno, un poco hacia adentro de la llanta.
      interior.push(...circulo(ex, rueda, z - lado * 0.12, rueda * 0.62, 12));
    }
  }

  const frente = forma.secciones[0][0];
  const capo = forma.secciones[1][4];
  const piso = forma.secciones[1][2];
  // Motor, batería y radiador bajo el capó; filtro de cabina tras el tablero.
  const mx0 = frente + 0.45;
  const mx1 = frente + 1.1;
  interior.push(...caja(mx0, mx1, piso + 0.15, capo - 0.12, -0.36, 0.36));
  interior.push(...caja(mx1 + 0.02, mx1 + 0.3, capo - 0.34, capo - 0.12, 0.42, 0.7));
  const rx = frente + 0.18;
  interior.push(...caja(rx, rx + 0.05, piso + 0.08, capo - 0.12, -0.62, 0.62));
  for (let i = 1; i < 6; i++) {
    const z = -0.62 + i * (1.24 / 6);
    interior.push([[rx, piso + 0.08, z], [rx, capo - 0.12, z]]);
  }
  const tablero = forma.secciones[2][0] + 0.1;
  interior.push(...caja(tablero, tablero + 0.18, capo - 0.05, capo + 0.08, 0.05, 0.4));

  const centroY = Math.max(...forma.secciones.map((s) => s[4])) / 2;
  const largo = forma.secciones[forma.secciones.length - 1][0] - frente;
  return {
    cuerpo,
    interior,
    centroY,
    radio: Math.hypot(largo / 2, 1, centroY + 0.4),
    zonas: {
      REFRIGERACION: [rx, (piso + capo) / 2, 0],
      MOTOR: [(mx0 + mx1) / 2, capo + 0.05, -0.1],
      ELECTRICO: [mx1 + 0.16, capo + 0.02, 0.56],
      CABINA: [tablero + 0.09, capo + 0.2, 0.22],
      FRENOS: [ejes[0], rueda, trocha],
      NEUMATICOS: [ejes[1], rueda, trocha],
    },
  };
}

function modeloMoto(): Modelo {
  const r = 0.32;
  const cuerpo: Arista[] = [
    ...circulo(-0.72, r, 0, r, 18),
    ...circulo(0.72, r, 0, r, 18),
    // Horquilla, chasis, estanque, asiento y manubrio.
    [[-0.72, r, 0], [-0.5, 0.95, 0]],
    [[-0.5, 0.95, 0], [0.1, 0.78, 0]],
    [[0.1, 0.78, 0], [0.72, r, 0]],
    [[0.1, 0.78, 0], [-0.1, 0.42, 0]],
    [[-0.1, 0.42, 0], [-0.5, 0.95, 0]],
    [[0.72, r, 0], [0.55, 0.82, 0]],
    [[0.55, 0.82, 0], [0.1, 0.78, 0]],
    [[-0.5, 1.0, -0.36], [-0.5, 1.0, 0.36]],
    [[-0.5, 0.95, 0], [-0.5, 1.0, 0]],
  ];
  const tanque = caja(-0.42, 0.0, 0.78, 0.98, -0.16, 0.16);
  const asiento = caja(0.0, 0.5, 0.82, 0.9, -0.13, 0.13);
  const interior: Arista[] = [
    ...caja(-0.28, 0.12, 0.34, 0.66, -0.15, 0.15),
    ...circulo(-0.72, r, 0.08, r * 0.6, 12),
    ...circulo(0.72, r, 0.08, r * 0.6, 12),
    ...caja(0.12, 0.3, 0.6, 0.74, -0.08, 0.08),
  ];
  cuerpo.push(...tanque, ...asiento);
  return {
    cuerpo,
    interior,
    centroY: 0.55,
    radio: 1.35,
    zonas: {
      REFRIGERACION: [-0.32, 0.6, 0],
      MOTOR: [-0.08, 0.5, 0.16],
      ELECTRICO: [0.21, 0.67, 0.1],
      CABINA: [-0.5, 1.04, 0],
      FRENOS: [-0.72, r, 0.1],
      NEUMATICOS: [0.72, r, 0.1],
    },
  };
}

const cache = new Map<BodyKind, Modelo>();

export function modeloDe(kind: BodyKind): Modelo {
  let m = cache.get(kind);
  if (!m) {
    m = kind === 'moto' ? modeloMoto() : modeloAuto(kind);
    cache.set(kind, m);
  }
  return m;
}

/** Ángulo de la cámara: giro alrededor del auto (yaw) y altura (pitch), en radianes. */
export type Camara = { yaw: number; pitch: number };

/** Las vistas fijas del juego. El 3/4 es el mismo ángulo de las fotos genéricas (frente a la izquierda). */
export const VISTAS = {
  tresCuartos: { yaw: 0.62, pitch: 0.22 },
  lado: { yaw: 0, pitch: 0.06 },
  frente: { yaw: Math.PI / 2, pitch: 0.12 },
  atras: { yaw: -Math.PI / 2, pitch: 0.12 },
  arriba: { yaw: 0, pitch: 1.45 },
} as const satisfies Record<string, Camara>;

export type VistaId = keyof typeof VISTAS;

export const PITCH_MIN = -0.05;
export const PITCH_MAX = 1.5;

export const limitarPitch = (p: number) => Math.max(PITCH_MIN, Math.min(PITCH_MAX, p));

/** Lleva un ángulo a (-π, π]: así una animación va por el camino corto. */
export function normalizarAngulo(a: number): number {
  const dos = Math.PI * 2;
  const r = ((((a + Math.PI) % dos) + dos) % dos) - Math.PI;
  return r === -Math.PI ? Math.PI : r;
}

export type Proyectado = { x: number; y: number; /** Más grande = más cerca de la cámara. */ z: number; escala: number };

export type Proyector = (p: P3) => Proyectado;

/**
 * Proyección en perspectiva a un lienzo de `ancho` x `alto`, encuadrando el vehículo completo. Con yaw positivo el
 * frente se acerca a la cámara.
 */
export function proyector(modelo: Modelo, camara: Camara, ancho: number, alto: number): Proyector {
  const { yaw, pitch } = camara;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const distancia = modelo.radio * 3.2;
  // Deja aire abajo para la barra de vistas y arriba para el anillo de piezas.
  const foco = (Math.min(ancho, alto * 1.6) * 0.43 * distancia) / modelo.radio;
  const centroX = ancho / 2;
  const centroPantallaY = alto * 0.49;
  return ([x, y, z]) => {
    const X = x * cy + z * sy;
    const Z = -x * sy + z * cy;
    const y0 = y - modelo.centroY;
    const Y = y0 * cp - Z * sp;
    const Zc = y0 * sp + Z * cp;
    const escala = foco / (distancia - Zc);
    return { x: centroX + X * escala, y: centroPantallaY - Y * escala, z: Zc, escala };
  };
}

/** Las aristas proyectadas en `capas` grupos por profundidad (de la más lejana a la más cercana) como paths SVG. */
export function pathsPorProfundidad(aristas: Arista[], p: Proyector, capas = 3): string[] {
  const lineas = aristas.map(([a, b]) => {
    const pa = p(a);
    const pb = p(b);
    return { z: (pa.z + pb.z) / 2, d: `M${pa.x.toFixed(1)} ${pa.y.toFixed(1)}L${pb.x.toFixed(1)} ${pb.y.toFixed(1)}` };
  });
  if (lineas.length === 0) return Array.from({ length: capas }, () => '');
  const zs = lineas.map((l) => l.z);
  const min = Math.min(...zs);
  const rango = Math.max(...zs) - min || 1;
  const salida = Array.from({ length: capas }, () => [] as string[]);
  for (const l of lineas) {
    const capa = Math.min(capas - 1, Math.floor(((l.z - min) / rango) * capas));
    salida[capa].push(l.d);
  }
  return salida.map((s) => s.join(''));
}

/** Qué tanto se parece la vista al ángulo de las fotos (1 = igual, 0 = lejos): ahí la foto se transparenta. */
export function parecidoAFoto(c: Camara): number {
  const dYaw = Math.abs(normalizarAngulo(c.yaw - VISTAS.tresCuartos.yaw));
  const dPitch = Math.abs(c.pitch - VISTAS.tresCuartos.pitch);
  return Math.max(0, 1 - dYaw / 0.55 - dPitch / 0.5);
}

/** Caja que ocupa el vehículo en pantalla con esta cámara. */
export function encuadre(modelo: Modelo, p: Proyector) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [a, b] of modelo.cuerpo) {
    for (const q of [p(a), p(b)]) {
      x0 = Math.min(x0, q.x);
      y0 = Math.min(y0, q.y);
      x1 = Math.max(x1, q.x);
      y1 = Math.max(y1, q.y);
    }
  }
  return { x: x0, y: y0, ancho: x1 - x0, alto: y1 - y0 };
}
