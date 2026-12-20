import { describe, expect, it } from 'vitest';
import { trabajosNuevos } from './trabajoNuevo';

const ahora = new Date('2026-12-20T15:00:00');
const auto = { id: 1, patente: 'ABCD12' };
const nombres = new Map([['PASTILLAS', 'Pastillas de freno'], ['DISCOS', 'Discos de freno'], ['BATERIA', 'Batería']]);
const registro = (cambio) => ({ id: 1, origen: 'TALLER', fecha: '2026-12-19', tallerNombre: 'Taller Sur', titulo: 'Frenos', detalle: 'Listo', itemsMantencion: ['PASTILLAS', 'DISCOS'], ...cambio });
const diagnostico = (cambio) => ({ id: 5, patente: 'ABCD12', fecha: '2026-12-20T10:00:00', estado: 'ABIERTO', tallerNombre: 'Taller Sur', diagnostico: 'Batería agotada', items: [{ mantencionCodigo: 'BATERIA', nombre: 'Batería', estado: 'PENDIENTE' }], ...cambio });
const ver = (cosas) => trabajosNuevos({ auto, nombres, ahora, ...cosas });

describe('trabajosNuevos', () => {
  it('marca una sola vez la zona de las piezas que cambió el taller', () => {
    const [t] = ver({ registros: [registro()] });
    expect(t.marcas).toEqual([{ zona: 'FRENOS', tono: 'verde' }]);
    expect(t.titulo).toBe('Cambio listo: pastillas de freno y discos de freno');
  });
  it('deja fuera lo anotado por el dueño, lo antiguo y lo ya visto', () => {
    expect(ver({ registros: [registro({ origen: 'USUARIO' }), registro({ id: 2, fecha: '2026-10-01' }), registro({ id: 3 })], vistos: ['r3'] })).toEqual([]);
  });
  it('avisa los repuestos que faltan solo del auto que corresponde', () => {
    const lista = ver({ diagnosticos: [diagnostico(), diagnostico({ id: 6, patente: 'ZZZZ99' }), diagnostico({ id: 7, estado: 'PIEZAS_LISTAS' })] });
    expect(lista.map((t) => t.clave)).toEqual(['d5']);
    expect(lista[0].marcas).toEqual([{ zona: 'ELECTRICO', tono: 'rojo' }]);
  });
  it('un trabajo sin piezas del catálogo se muestra igual, sin puntos', () => {
    expect(ver({ registros: [registro({ itemsMantencion: null })] })[0]).toMatchObject({ marcas: [], titulo: 'Taller Sur trabajó en tu auto' });
  });
});
