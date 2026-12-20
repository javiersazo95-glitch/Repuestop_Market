import { piezaDe } from './piezas';

/** Cuántos días se sigue mostrando lo que hizo un taller, si nadie lo abre ni lo descarta. */
const DIAS = 30;
const VISTOS = 'rt-trabajos-vistos';
const CONSEGUIDA = ['EN_CARRO', 'COMPRADO', 'LO_TENGO'];

export const leerVistos = () => { try { const v = JSON.parse(localStorage.getItem(VISTOS)); return Array.isArray(v) ? v : []; } catch { return []; } };
export function guardarVisto(clave) {
  const todos = [...new Set([...leerVistos(), clave])].slice(-200);
  try { localStorage.setItem(VISTOS, JSON.stringify(todos)); } catch { /* sin espacio o en privado: vuelve a aparecer */ }
  return todos;
}

const reciente = (fecha, ahora) => {
  const dias = (ahora - new Date(`${String(fecha || '').slice(0, 10)}T12:00:00`)) / 86_400_000;
  return dias > -1 && dias <= DIAS;
};
const enFrase = (nombres) => {
  const n = nombres.map((x) => x.charAt(0).toLowerCase() + x.slice(1));
  return n.length > 1 ? `${n.slice(0, -1).join(', ')} y ${n.at(-1)}` : n[0] || '';
};
const zonasDe = (codigos, tono) => [...new Set(codigos.map((c) => piezaDe(c).zona))].map((zona) => ({ zona, tono }));

/**
 * Lo que los talleres hicieron hace poco en un auto y su dueño aún no ve: piezas cambiadas (de su historial) y repuestos por
 * conseguir (de un diagnóstico). Cada una: { clave, tipo, taller, codigos, nombres, piezas (código → nombre), marcas, titulo, detalle, diagnosticoId }.
 */
export function trabajosNuevos({ auto, registros = [], diagnosticos = [], nombres = new Map(), vistos = [], ahora = new Date() }) {
  const deRegistros = registros.filter((r) => r.origen === 'TALLER' && reciente(r.fecha, ahora)).map((r) => {
    const codigos = (r.itemsMantencion || []).filter((c) => nombres.has(c));
    const lista = codigos.map((c) => nombres.get(c));
    const taller = r.tallerNombre || 'Tu taller';
    return {
      clave: `r${r.id}`, tipo: 'trabajo', fecha: r.fecha, taller, codigos, nombres: lista, piezas: new Map(codigos.map((c) => [c, nombres.get(c)])), marcas: zonasDe(codigos, 'verde'),
      titulo: lista.length ? `Cambio listo: ${enFrase(lista)}` : `${taller} trabajó en tu auto`, detalle: lista.length && /^Se instaló: [^.]*\.$/.test(r.detalle || '') ? '' : r.detalle || r.titulo || '',
    };
  });
  const deDiagnosticos = diagnosticos.filter((d) => d.patente === auto.patente && d.estado === 'ABIERTO' && reciente(d.fecha, ahora)).map((d) => {
    const faltan = (d.items || []).filter((i) => !CONSEGUIDA.includes(i.estado));
    const codigos = [...new Set(faltan.map((i) => i.mantencionCodigo).filter(Boolean))];
    return {
      clave: `d${d.id}`, tipo: 'diagnostico', fecha: d.fecha, taller: d.tallerNombre || 'Tu taller', diagnosticoId: d.id, codigos, nombres: faltan.map((i) => i.nombre), piezas: new Map(faltan.map((i) => [i.mantencionCodigo, i.nombre])), marcas: zonasDe(codigos, 'rojo'),
      titulo: `Hay que comprar: ${enFrase(faltan.map((i) => i.nombre))}`, detalle: d.diagnostico,
    };
  }).filter((d) => d.nombres.length);
  return [...deDiagnosticos, ...deRegistros].filter((t) => !vistos.includes(t.clave)).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
}
