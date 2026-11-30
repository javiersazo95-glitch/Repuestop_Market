import { describe, expect, it } from 'vitest';
import { esNoPublicado } from './publicacion';

describe('cuándo una ficha deja de existir', () => {
  it('el servidor lo dice con 404, 410 o 400', () => {
    expect(esNoPublicado({ status: 404 })).toBe(true);
    expect(esNoPublicado({ status: 410 })).toBe(true);
    expect(esNoPublicado({ status: 400 })).toBe(true);
  });

  it('un fallo pasajero no saca la página de Google', () => {
    // status 0: sin conexión o tiempo agotado (ver fetchApi).
    [0, 401, 403, 408, 429, 500, 502, 503].forEach((status) => {
      expect(esNoPublicado({ status })).toBe(false);
    });
    expect(esNoPublicado(new TypeError('Failed to fetch'))).toBe(false);
    expect(esNoPublicado(null)).toBe(false);
    expect(esNoPublicado(undefined)).toBe(false);
  });
});
