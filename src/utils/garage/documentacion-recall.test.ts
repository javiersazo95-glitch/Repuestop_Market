import { describe, it, expect } from 'vitest';
import type { Documentacion } from '../../services/garageApi';
import { armarPuntos, FILAS } from './documentacion';

const vacia: Documentacion = { documentos: [], antecedentes: [], archivos: [], historial: [] };

describe('recalls en la documentación', () => {
  it('es un punto de la pantalla', () => {
    expect(FILAS.flat()).toContain('RECALL');
  });

  it('sin consulta dice «Sin consultar» y nunca «Sin llamados»', () => {
    expect(armarPuntos(vacia).RECALL.etiqueta).toBe('Sin consultar');
    const sinVin: Documentacion = { ...vacia, antecedentes: [{ tipo: 'RECALL', estado: 'SIN_CONSULTA', monto: null, registros: null, consultadoAt: null, fuente: 'getapi', nota: 'No pudimos consultar' }] };
    expect(armarPuntos(sinVin).RECALL.etiqueta).toBe('Sin confirmar');
  });

  it('con llamados es un problema; sin llamados consultados, al día', () => {
    const con: Documentacion = { ...vacia, antecedentes: [{ tipo: 'RECALL', estado: 'CON_REGISTROS', monto: null, registros: 1, consultadoAt: null, fuente: 'getapi' }] };
    expect(armarPuntos(con).RECALL).toMatchObject({ etiqueta: 'Con llamado', grupo: 'problema' });
    const sin: Documentacion = { ...vacia, antecedentes: [{ tipo: 'RECALL', estado: 'SIN_REGISTROS', monto: null, registros: 0, consultadoAt: null, fuente: 'getapi' }] };
    expect(armarPuntos(sin).RECALL).toMatchObject({ etiqueta: 'Sin llamados', grupo: 'alDia' });
  });
});
