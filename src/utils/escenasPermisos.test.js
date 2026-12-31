import { describe, expect, it } from 'vitest';
import { ANIMACIONES, escenaDe, LIENZO, MOMENTO_QUIETO } from './escenasPermisos';
import { PERMISOS_RESPALDO } from './planesTienda';

/** Las que nombran los permisos de cada perfil en el servidor. */
const DEL_SERVIDOR = {
  TIENDA: ['comision', 'repuestos', 'panel', 'perfil', 'encargos', 'retiros', 'destacados', 'cotizar', 'configurar', 'recomendado', 'carga', 'garage', 'promociones', 'soporte'],
  TALLER: ['citas', 'garage-taller', 'espacio', 'contacto', 'diagnostico', 'sugerido', 'soporte', 'servicios', 'perfil-taller'],
  AUTOMOTORA: ['publicaciones', 'flota', 'informes', 'consultas'],
  GARAGE: ['mi-garage', 'autos', 'vender', 'multas', 'valor', 'viajes', 'repuestin', 'informes'],
};
const PROPIEDADES = ['o', 'dx', 'dy', 's', 'ancho'];
/** Cuánto se ve en ese momento de la vuelta. */
const opacidadEn = (m, t) => {
  if (!m?.o) return 1;
  const i = m.en.findIndex((x) => x >= t);
  const [a, b] = [m.en[i - 1] ?? m.en[i], m.en[i]];
  return a === b ? m.o[i] : m.o[i - 1] + ((m.o[i] - m.o[i - 1]) * (t - a)) / (b - a);
};

describe('las animaciones de Repuestín', () => {
  it('cada permiso tiene la suya', () => {
    PERMISOS_RESPALDO.forEach((p) => expect([p.clave, Boolean(escenaDe(p.animacion, [7, 5, 3]))]).toEqual([p.clave, true]));
  });

  it('están las de los cuatro perfiles, y ninguna de más', () => {
    expect([...ANIMACIONES].sort()).toEqual([...new Set(Object.values(DEL_SERVIDOR).flat())].sort());
  });

  it.each(ANIMACIONES)('%s se cuenta en palabras, cabe en el lienzo y sus momentos avanzan', (animacion) => {
    const escena = escenaDe(animacion, [7, 7, 5, 3]);
    expect(escena.cuenta).toMatch(/^[A-ZÁÉÍÓÚ].+\.$/);
    escena.piezas.forEach((p) => {
      if (p.texto) expect(p.tam ?? 11).toBeGreaterThanOrEqual(p.texto === 'Promocionado' ? 9 : 10);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.x + p.w).toBeLessThanOrEqual(LIENZO.ancho);
      expect(p.y + p.h).toBeLessThanOrEqual(LIENZO.alto);
      if (!p.mueve) return;
      const { en } = p.mueve;
      expect([en[0], en[en.length - 1]]).toEqual([0, 1]);
      en.slice(1).forEach((t, i) => expect(t).toBeGreaterThan(en[i]));
      PROPIEDADES.forEach((k) => { if (p.mueve?.[k]) expect(p.mueve[k]).toHaveLength(en.length); });
    });
    // Con «reducir movimiento» se ve este momento: la historia ya está contada.
    expect(escena.piezas.filter((p) => opacidadEn(p.mueve, MOMENTO_QUIETO) > 0.9).length).toBeGreaterThan(2);
  });

  it('la de la comisión usa los porcentajes del servidor', () => {
    expect(escenaDe('comision', [7, 7, 5, 3]).cuenta).toBe('En una venta de $100.000: con 7 % pagas $8.330, con 5 % pagas $5.950, con 3 % pagas $3.570, IVA incluido.');
  });

  it('una que no existe no rompe la ventana', () => { expect(escenaDe('otra', [])).toBeNull(); });
});
