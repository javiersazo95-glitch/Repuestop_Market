import { beforeEach, describe, expect, it, vi } from 'vitest';

let parametros: Record<string, string> = {};
vi.mock('../remoteConfig/remoteConfig', () => ({ remoteConfig: { parametro: (clave: string, fallback: string) => parametros[clave] ?? fallback } }));

import { datosInforme, enLista, frase } from './datosInforme';
import { informeLegalProximamente } from './ventaValor';

describe('datos encendidos del informe', () => {
  beforeEach(() => { parametros = {}; });

  it('sin respuesta del servidor no hay ninguno', () => {
    expect(datosInforme()).toEqual({ hay: [], informe: false });
    expect(informeLegalProximamente().incluye).toEqual([]);
  });

  it('el informe existe solo a la venta y con multas y robo', () => {
    parametros = { 'garage.informe.encendidos': 'recall,multas,encargo-robo' };
    expect(datosInforme().informe).toBe(false);
    parametros['venta.informe-legal.estado'] = 'DISPONIBLE';
    expect(datosInforme()).toEqual({ hay: ['recall', 'multas', 'encargo-robo'], informe: true });
    parametros['garage.informe.encendidos'] = 'multas';
    expect(datosInforme().informe).toBe(false);
  });

  it('los nombra en una frase y salta lo que no conoce', () => {
    expect(frase(['recall', 'multas', 'encargo-robo', 'soap'])).toBe('Multas, encargo por robo y SOAP');
    expect(enLista(['multas'])).toBe('multas');
    expect(frase(['multas', 'soap', 'remates'], ['soap', 'remates'])).toBe('SOAP y remates');
    expect(frase([])).toBe('');
  });
});
