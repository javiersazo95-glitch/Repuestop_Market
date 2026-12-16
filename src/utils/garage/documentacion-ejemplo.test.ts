import { describe, it, expect } from 'vitest';
import type { Documentacion } from '../../services/garageApi';
import { armarPuntos, resumirPuntos } from './documentacion';

const ant = (tipo: string, fuente: string | null, estado: string, monto: number | null = null, registros: number | null = null) =>
  ({ tipo, estado, monto, registros, consultadoAt: '2026-12-09T12:00:00Z', fuente, nota: null, portalUrl: null, items: [] }) as unknown as Documentacion['antecedentes'][number];

const doc = (antecedentes: Documentacion['antecedentes']): Documentacion => ({ documentos: [], antecedentes, archivos: [], historial: [], actualizando: false });

describe('datos de ejemplo en la documentación', () => {
  it('marca como ejemplo los puntos que vienen de la maqueta y avisa en el resumen', () => {
    const puntos = armarPuntos(
      doc([ant('MULTAS_TAG', 'ejemplo', 'CON_REGISTROS', 57400, 2), ant('MULTAS_TRANSITO', 'ejemplo', 'CON_REGISTROS', 99000, 2), ant('ENCARGO_ROBO', 'ejemplo', 'SIN_REGISTROS')]),
    );
    expect(puntos.MULTAS_TAG.ejemplo).toBe(true);
    expect(puntos.MULTAS_TAG.etiqueta).toBe('Con deuda');
    expect(puntos.MULTAS_TRANSITO.pie?.valor).toBe('$99.000');
    expect(puntos.ENCARGO_ROBO.ejemplo).toBe(true);
    expect(resumirPuntos(puntos).conEjemplo).toBe(true);
  });

  it('un dato real de la fuente no se marca como ejemplo', () => {
    const puntos = armarPuntos(doc([ant('MULTAS_TAG', 'placapi', 'SIN_REGISTROS')]));
    expect(puntos.MULTAS_TAG.ejemplo).toBeUndefined();
    expect(resumirPuntos(puntos).conEjemplo).toBe(false);
  });
});
