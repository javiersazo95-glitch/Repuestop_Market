import { describe, expect, it } from 'vitest';
import { errorClaveNueva, tokenDelFragmento } from './enlaceClave';
import { scrubUrl } from '../sentry';

describe('enlace para crear una contraseña nueva', () => {
  it('lee el token solo del fragmento', () => {
    expect(tokenDelFragmento('#t=aB3_-x')).toBe('aB3_-x');
    expect(tokenDelFragmento('')).toBe('');
    expect(tokenDelFragmento('#otra=1')).toBe('');
  });

  it('el token no viaja a Sentry', () => {
    expect(scrubUrl('https://repuestop.cl/restablecer-clave#t=secreto')).toBe('https://repuestop.cl/restablecer-clave');
    expect(scrubUrl('/restablecer-clave#t=secreto')).toBe('/restablecer-clave');
  });

  it('valida la contraseña y su confirmación', () => {
    expect(errorClaveNueva('        ', '        ')).toMatch(/Escribe/);
    expect(errorClaveNueva('corta', 'corta')).toMatch(/al menos 8/);
    expect(errorClaveNueva('clave-nueva-1', 'clave-nueva-2')).toMatch(/no coinciden/);
    expect(errorClaveNueva('clave-nueva-1', 'clave-nueva-1')).toBe('');
  });
});
