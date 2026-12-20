import { describe, it, expect } from 'vitest';
import { bajadasKm, correccionesKm, fuenteKm, graficoKm, kmVerificado, puntosUnicos, textoBajada } from './km-grafico';

const l = (fecha: string, km: number, fuente = 'USUARIO') => ({ fecha, km, fuente });

describe('gráfico del kilometraje', () => {
  it('solo cuenta como verificado lo que leyó un tercero', () => {
    expect(['TALLER', 'REVISION_TECNICA'].every(kmVerificado)).toBe(true);
    expect(['USUARIO', 'FALLA', 'VIAJE', 'ENTREGA', null].some(kmVerificado)).toBe(false);
    expect(fuenteKm('VIAJE')).toBe('Viaje medido');
    expect(fuenteKm('ENTREGA')).toBe('Cambio de dueño');
  });

  it('el tiempo avanza a la derecha, el km hacia arriba y nada se sale del dibujo', () => {
    const { puntos, lineas, anios } = graficoKm([l('2025-02-10', 18200, 'TALLER'), l('2025-08-05', 24900), l('2026-12-17', 35240, 'TALLER')], 320, 150);
    expect(puntos.map((p) => p.verificado)).toEqual([true, false, true]);
    expect(puntos[0].x).toBeLessThan(puntos[1].x);
    expect(puntos[2].y).toBeLessThan(puntos[1].y);
    puntos.forEach((p) => {
      expect(p.x).toBeGreaterThanOrEqual(54);
      expect(p.x).toBeLessThanOrEqual(306);
      expect(p.y).toBeGreaterThanOrEqual(24);
      expect(p.y).toBeLessThanOrEqual(126);
    });
    expect(lineas.map((x) => x.texto)).toEqual(['10 mil', '20 mil', '30 mil', '40 mil']);
    expect(anios.map((a) => a.texto)).toEqual(['2025', '2026']);
  });

  it('con pocos km o todo el mismo día también se puede dibujar', () => {
    const cerca = graficoKm([l('2026-12-10', 35000), l('2026-12-17', 35240)], 320, 150);
    expect(cerca.lineas.map((x) => x.texto)).toEqual(['35.000', '35.100', '35.200', '35.300']);
    const mismoDia = graficoKm([l('2026-12-10', 35000), l('2026-12-10', 35240)], 320, 150);
    expect(mismoDia.puntos.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true);
    const plano = graficoKm([l('2026-12-10', 35000), l('2026-12-17', 35000)], 320, 150);
    expect(new Set(plano.lineas.map((x) => x.texto)).size).toBe(plano.lineas.length);
    expect(graficoKm([], 320, 150).puntos).toEqual([]);
  });

  it('dos lecturas iguales del mismo día son un punto, y queda la verificada', () => {
    expect(puntosUnicos([l('2026-12-17', 35240, 'TALLER'), l('2026-12-17', 35240, 'ENTREGA')])).toEqual([l('2026-12-17', 35240, 'TALLER')]);
    expect(puntosUnicos([l('2026-12-17', 35240), l('2026-12-17', 35240, 'TALLER')])).toEqual([l('2026-12-17', 35240, 'TALLER')]);
  });

  it('dice cuánto bajó y entre qué fechas', () => {
    const b = bajadasKm([l('2025-08-05', 34900), l('2026-02-12', 29300, 'TALLER')]);
    expect(b).toHaveLength(1);
    expect(textoBajada(b[0])).toBe('Bajó 5.600 km entre el 5 ago 2025 y el 12 feb 2026');
  });

  it('las correcciones salen de la nota del sistema, no de lo que escriba el dueño', () => {
    const nota = { tipo: 'NOTA' as const, origen: 'SISTEMA' as const, titulo: 'Kilometraje corregido', detalle: 'De 43100 a 33100 km. Lo corrigió el dueño.', fecha: '2026-09-03' };
    expect(correccionesKm([nota, { ...nota, origen: 'USUARIO' as const }])).toEqual(['Corregido el 3 sep 2026: de 43.100 a 33.100 km. Lo corrigió el dueño.']);
  });
});
