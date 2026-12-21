import { describe, expect, it } from 'vitest';
import { servicioDeCita } from './textosCita';

describe('servicioDeCita', () => {
  it('con servicios elegidos, los nombra', () => {
    expect(servicioDeCita({ service: 'Perfil del taller', services: ['Cambio de aceite', 'Frenos'], stage: 'DIAGNOSTICO' })).toBe('Cambio de aceite, Frenos');
  });

  it('sin servicio, dice el motivo de la reserva', () => {
    expect(servicioDeCita({ service: 'Perfil del taller', services: [], stage: 'DIAGNOSTICO' })).toBe('Diagnóstico');
    expect(servicioDeCita({ service: 'Perfil del taller', services: [], stage: 'ARREGLO' })).toBe('Instalar mis repuestos');
    expect(servicioDeCita({ service: 'Perfil del taller', services: [], stage: 'ARREGLO', diagnosisId: '7' })).toBe('Trabajo del diagnóstico');
  });

  it('las antiguas, sin motivo, siguen como «Cita general»', () => {
    expect(servicioDeCita({ service: 'Perfil del taller', services: [] })).toBe('Cita general');
    expect(servicioDeCita({ service: '', services: [] })).toBe('Servicio no informado');
    expect(servicioDeCita({ service: 'Alineación', services: [], stage: 'DIAGNOSTICO' })).toBe('Alineación');
  });
});
