/**
 * Cuándo se muestra la tarjeta que invita a ver los planes. Son las mismas reglas de la app (`utils/tarjeta-planes.ts`)
 * y se recuerdan por cuenta en este navegador.
 */
export type MemoriaTarjeta = {
  /** Primer día en que entró al lugar de la tarjeta: ese día todavía no se le ofrece nada. */
  desde?: number;
  /** Última vez que empezó a mostrarse. */
  visto?: number;
  /** Se cerró, o se abrieron los planes: no vuelve hasta la próxima vuelta. */
  cerrada?: boolean;
  /** Cierres seguidos con la X. Abrir los planes los deja en cero. */
  cierres?: number;
};

export type ReglasTarjeta = { dias: number; cierres: number; diasTrasCierres: number };

// Sin el prefijo `repuestop_` para que cerrar la sesión no la borre (`sessionCleanup`).
const CLAVE = 'repuestopTarjetaPlanes';

/** Días de calendario entre dos momentos, en la hora del navegador. */
function diasEntre(antes: number, ahora: number): number {
  const dia = (t: number) => {
    const f = new Date(t);
    return Date.UTC(f.getFullYear(), f.getMonth(), f.getDate());
  };
  return Math.round((dia(ahora) - dia(antes)) / 86_400_000);
}

/** El primer día no; después, una vez cada `dias` y durante ese día completo si no la cierra. Tras varios cierres, se espacia. */
export function tocaTarjeta(m: MemoriaTarjeta, reglas: ReglasTarjeta, ahora: number): boolean {
  if (!(reglas.dias > 0) || m.desde == null || diasEntre(m.desde, ahora) < 1) return false;
  if (m.visto == null) return true;
  const pasaron = diasEntre(m.visto, ahora);
  if (pasaron === 0) return !m.cerrada;
  const espera = (m.cierres ?? 0) >= reglas.cierres ? Math.max(reglas.dias, reglas.diasTrasCierres) : reglas.dias;
  return pasaron >= espera;
}

function leer(usuario: string): MemoriaTarjeta {
  try {
    const dato: unknown = JSON.parse(localStorage.getItem(`${CLAVE}:${usuario}`) ?? '{}');
    return dato && typeof dato === 'object' ? (dato as MemoriaTarjeta) : {};
  } catch {
    return {};
  }
}

function guardar(usuario: string, cambio: MemoriaTarjeta) {
  try {
    localStorage.setItem(`${CLAVE}:${usuario}`, JSON.stringify({ ...leer(usuario), ...cambio }));
  } catch {
    // Sin almacenamiento, la tarjeta puede repetirse: no es motivo para fallar.
  }
}

/** Entró al Garage o a su panel: anota el primer día y dice si toca mostrar la tarjeta. */
export function visitarTarjeta(usuario: string, reglas: ReglasTarjeta, ahora = Date.now()): boolean {
  const m = leer(usuario);
  if (m.desde == null) {
    guardar(usuario, { desde: ahora });
    return false;
  }
  if (!tocaTarjeta(m, reglas, ahora)) return false;
  if (m.visto == null || diasEntre(m.visto, ahora) > 0) guardar(usuario, { visto: ahora, cerrada: false });
  return true;
}

export const cerrarTarjeta = (usuario: string) => guardar(usuario, { cerrada: true, cierres: (leer(usuario).cierres ?? 0) + 1 });

export const abrirPlanesDesdeTarjeta = (usuario: string) => guardar(usuario, { cerrada: true, cierres: 0 });
