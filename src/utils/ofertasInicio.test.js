import { expect, it } from 'vitest';
import { ofertasInicio } from './ofertasInicio';

const ids = (lista) => lista.map((p) => `${p.id}${p.pagado ? '*' : ''}`);
const p = (...n) => n.map((id) => ({ id }));

it('los pagados van primero, sin repetirse, y siempre queda un puesto para una oferta', () => {
  expect(ids(ofertasInicio(p(9), p(1, 9, 2, 3, 4), 4))).toEqual(['9*', '1', '2', '3']);
  expect(ids(ofertasInicio(p(5, 6, 7, 8), p(1, 2), 4))).toEqual(['5*', '6*', '7*', '1']);
  expect(ids(ofertasInicio(undefined, p(1, 2), 4))).toEqual(['1', '2']);
});
