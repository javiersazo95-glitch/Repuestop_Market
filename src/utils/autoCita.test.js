import { describe, expect, it } from 'vitest';
import { errorVehiculoCita, etiquetaAuto, leerAutoCita, queryAutoCita } from './autoCita';

describe('autoCita', () => {
  it('arma el nombre del auto sin año vacío', () => {
    expect(etiquetaAuto({ marca: 'Toyota', modelo: 'Yaris', anio: 2020 })).toBe('Toyota Yaris 2020');
    expect(etiquetaAuto({ marca: 'Kia', modelo: 'Rio', anio: 0 })).toBe('Kia Rio');
  });

  it('lleva el auto del Garage por id y el consultado por patente', () => {
    expect(queryAutoCita({ garageVehicleId: 7, patente: 'ABCD12' })).toBe('?vehiculo=7');
    expect(queryAutoCita({ patente: 'ab-cd-12' })).toBe('?patente=ABCD12');
    expect(queryAutoCita({ patente: 'X' })).toBe('');
    expect(queryAutoCita(null)).toBe('');
  });

  it('lee lo que viene en la dirección', () => {
    expect(leerAutoCita(new URLSearchParams('vehiculo=7'))).toEqual({ garageVehicleId: 7, patente: '' });
    expect(leerAutoCita(new URLSearchParams('patente=abcd12'))).toEqual({ garageVehicleId: null, patente: 'ABCD12' });
    expect(leerAutoCita(new URLSearchParams('vehiculo=x&patente=1'))).toEqual({ garageVehicleId: null, patente: '' });
  });

  it('con el auto puesto solo pide su nombre', () => {
    expect(errorVehiculoCita({ consultar: false, modelo: 'Toyota Yaris' })).toBe('');
    expect(errorVehiculoCita({ consultar: false, modelo: '' })).not.toBe('');
  });

  it('fuera del Garage exige la patente y espera la consulta', () => {
    expect(errorVehiculoCita({ consultar: true, patente: '', modelo: 'Toyota Yaris' })).toMatch(/patente/);
    expect(errorVehiculoCita({ consultar: true, patente: 'ABCD12', consulta: 'searching' })).toMatch(/consultando/);
    expect(errorVehiculoCita({ consultar: true, patente: 'ABCD12', consulta: 'found', modelo: 'Toyota Yaris 2020' })).toBe('');
    expect(errorVehiculoCita({ consultar: true, patente: 'ABCD12', consulta: 'not-found', modelo: '' })).toMatch(/No encontramos/);
    expect(errorVehiculoCita({ consultar: true, patente: 'ABCD12', consulta: 'not-found', modelo: 'Chery Tiggo' })).toBe('');
  });
});
