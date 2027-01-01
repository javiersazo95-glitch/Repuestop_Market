import { describe, expect, it } from 'vitest';
import { talleresParaReservar } from './cupoCitas';

const t = (id, extra = {}) => ({ id, region: 'Ñuble', commune: 'Chillán', hasOnlineBooking: true, agendaConfig: {}, ...extra });
const ids = (lista) => lista.map((x) => x.taller.id);

describe('otros talleres cuando uno completó sus citas', () => {
  it('el más cercano primero, sin él mismo ni los que tampoco reciben', () => {
    const lleno = t(1, { latitude: -36.6, longitude: -72.1 });
    const lista = [lleno, t(2, { latitude: -36.9, longitude: -72.1 }), t(3, { latitude: -36.61, longitude: -72.1 }), t(4, { hasOnlineBooking: false }), t(5, { region: 'Maule' })];
    expect(ids(talleresParaReservar(lista, lleno))).toEqual([3, 2]);
  });
  it('sin mapa van primero los de su comuna, y muestra tres', () => {
    expect(ids(talleresParaReservar([t(2, { commune: 'Bulnes' }), t(3), t(4), t(5)], t(1)))).toEqual([3, 4, 5]);
  });
});
