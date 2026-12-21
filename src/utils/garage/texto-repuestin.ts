import type { GarageMantencion, GarageVehiculo } from '../../services/garageApi';
import { faltanteLabel, vehiculoTitulo } from './garage';

/** Un trozo de una línea de Repuestín: texto normal o en negrita. */
export type TrozoRepuestin = { texto: string; negrita: boolean };
/** Una línea de la respuesta: título («## »), viñeta («- », «1. ») o párrafo. */
export type LineaRepuestin = { tipo: 'titulo' | 'vineta' | 'parrafo'; trozos: TrozoRepuestin[] };

/** Las negritas («**así**») de una línea; las marcas sueltas se limpian. */
export function trozosNegrita(linea: string): TrozoRepuestin[] {
  return linea
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((t) => (/^\*\*.+\*\*$/.test(t) ? { texto: t.slice(2, -2), negrita: true } : { texto: t.replace(/\*\*/g, ''), negrita: false }))
    .filter((t) => t.texto);
}

/** La respuesta de Repuestín lista para dibujar: título, viñetas y negritas; cualquier otra marca se limpia (`TextoRepuestin`). */
export function lineasRepuestin(texto: string): LineaRepuestin[] {
  return texto
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((linea) => {
      const titulo = linea.match(/^#{1,6}\s+(.+)$/);
      if (titulo) return { tipo: 'titulo', trozos: [{ texto: titulo[1].replace(/\*\*/g, ''), negrita: false }] };
      const vineta = linea.match(/^(?:[-*•]|\d+[.)])\s+(.+)$/);
      return { tipo: vineta ? 'vineta' : 'parrafo', trozos: trozosNegrita(vineta ? vineta[1] : linea) };
    });
}

const cosas = (n: number) => `${n} ${n === 1 ? 'cosa' : 'cosas'}`;

/**
 * El saludo de la app: la pieza en negrita y sin mandar a tocar el auto. `ordenadas` van de la más urgente a la menos;
 * `texto` es el saludo de siempre, si no hay nada que decir.
 */
export function saludoCorto(vehiculo: Pick<GarageVehiculo, 'alias' | 'marca' | 'modelo'>, ordenadas: GarageMantencion[], texto: string): string {
  const urgentes = ordenadas.filter((m) => m.estado === 'TOCA' || m.estado === 'VENCIDO');
  const nombre = vehiculoTitulo(vehiculo);
  if (urgentes.length) return `Le eché un ojo a tu ${nombre}: **${urgentes[0].nombre.toLowerCase()}** necesita atención (${faltanteLabel(urgentes[0]).toLowerCase()})${urgentes.length > 1 ? ` y ${cosas(urgentes.length - 1)} más` : ''}.`;
  const pronto = ordenadas.find((m) => m.estado === 'PRONTO');
  return pronto ? `Tu ${nombre} anda bien. Lo próximo es **${pronto.nombre.toLowerCase()}**: ${faltanteLabel(pronto).toLowerCase()}. Te aviso cuando toque.` : texto;
}
