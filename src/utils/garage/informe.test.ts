import { describe, it, expect } from 'vitest';
import type { FichaGarage, LecturaKm } from '../../services/garageApi';
import { construirInformeHtml } from './informe';

const ficha = (lecturasKm: LecturaKm[], registros: FichaGarage['registros'] = []): FichaGarage => ({
  patente: 'ABCD12', marca: 'TOYOTA', modelo: 'RAV4', anio: 2020, version: null, color: null, carroceria: 'SUV',
  combustible: 'Bencina', kmActual: 86420, saludPuntaje: 68, nivel: 'FICHA_HISTORIAL', via: 'PERMISO',
  mantenciones: [], registros,
  compra: { documentos: [], lecturasKm, tasacion: null, comparables: null },
} as FichaGarage);

describe('historial de kilometraje del informe web', () => {
  it('con dos lecturas o más dibuja el gráfico, con su leyenda y la bajada en rojo', () => {
    const html = construirInformeHtml(ficha([
      { fecha: '2025-01-01', km: 50000, fuente: 'TALLER' },
      { fecha: '2026-01-01', km: 40000, fuente: 'DUENIO' },
    ]), new Date(2026, 11, 20));
    expect(html).toContain('data-lecturas="2"');
    expect(html).toContain('aria-label="Gráfico del kilometraje"');
    expect(html).toContain('Verificado: revisión técnica o taller');
    expect(html).toContain('Bajó 10.000 km entre el 1 ene 2025 y el 1 ene 2026');
    expect(html).not.toContain('<th>Fuente</th>');
  });

  it('con una sola lectura queda la tabla, con el origen en palabras', () => {
    const html = construirInformeHtml(ficha([{ fecha: '2026-03-01', km: 48000, fuente: 'REVISION_TECNICA' }]), new Date(2026, 11, 20));
    expect(html).not.toContain('class="km-grafico"');
    expect(html).toContain('<th>Fuente</th>');
    expect(html).toContain('Revisión técnica');
  });

  it('muestra las correcciones que hizo el dueño', () => {
    const correccion = {
      id: 1, tipo: 'NOTA', titulo: 'Kilometraje corregido', detalle: 'De 150380 a 50400 km. Lo corrigió el dueño.', km: 50400,
      fecha: '2026-12-20', costo: null, itemsMantencion: [], origen: 'SISTEMA', verificado: false, tallerId: null, tallerNombre: null,
    } as unknown as FichaGarage['registros'][number];
    const html = construirInformeHtml(ficha([
      { fecha: '2026-11-01', km: 48000, fuente: 'REVISION_TECNICA' },
      { fecha: '2026-12-20', km: 50400, fuente: 'USUARIO' },
    ], [correccion]), new Date(2026, 11, 20));
    expect(html).toContain('Corregido el 20 dic 2026: de 150.380 a 50.400 km. Lo corrigió el dueño.');
  });
});
