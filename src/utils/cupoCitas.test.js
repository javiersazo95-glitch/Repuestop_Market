import { describe, expect, it, vi } from 'vitest';
import { fetchCupoCitas } from '../services/talleresStorage';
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

it('el cupo del taller se pide al servidor', async () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
  const pedir = vi.fn(async () => new Response(JSON.stringify({ activo: true, usadas: 12, tope: 15 }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
  vi.stubGlobal('fetch', pedir);
  await expect(fetchCupoCitas()).resolves.toMatchObject({ usadas: 12, tope: 15 });
  expect(String(pedir.mock.calls[0][0])).toContain('/agendamientos/cupo');
  vi.unstubAllGlobals();
});
