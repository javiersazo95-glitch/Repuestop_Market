import { describe, expect, it } from 'vitest';
import type { EstadoDueno } from '../../services/garageApi';
import { faltanPapeles, revisarArchivo } from './papeles';

const estado = (listos: boolean, obligatorios = true): EstadoDueno => ({ verificado: false, exento: true, enRevision: false, papeles: { obligatorios, listos, subidosAt: null, certificadoFecha: null, declaracion: '' } });

describe('papeles del auto', () => {
  it('solo se le exigen a una automotora que no los tiene', () => {
    expect(faltanPapeles(estado(false))).toBe(true);
    expect(faltanPapeles(estado(true))).toBe(false);
    expect(faltanPapeles(estado(false, false))).toBe(false);
    expect(faltanPapeles({ ...estado(false), papeles: null })).toBe(false);
    expect(faltanPapeles(undefined)).toBe(false);
  });

  it('acepta foto o PDF de hasta 10 MB; el certificado, solo en PDF', () => {
    expect(revisarArchivo({ type: 'image/jpeg', size: 1 })).toBe('');
    expect(revisarArchivo({ type: 'application/pdf', size: 1 })).toBe('');
    expect(revisarArchivo({ type: 'image/gif', size: 1 })).not.toBe('');
    expect(revisarArchivo({ type: 'image/jpeg', size: 1 }, true)).not.toBe('');
    expect(revisarArchivo({ type: 'application/pdf', size: 11 * 1024 * 1024 })).not.toBe('');
  });
});
