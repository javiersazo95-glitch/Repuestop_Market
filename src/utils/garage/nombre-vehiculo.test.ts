import { describe, it, expect } from 'vitest';
import { nombreVehiculo } from './garage';

describe('nombreVehiculo', () => {
  it('pasa a mayúscula inicial sin romper siglas ni modelos con números', () => {
    expect(nombreVehiculo('HYUNDAI', 'ACCENT')).toBe('Hyundai Accent');
    expect(nombreVehiculo('MERCEDES-BENZ', 'GLA 200')).toBe('Mercedes-Benz GLA 200');
    expect(nombreVehiculo('KIA', 'RIO')).toBe('KIA RIO');
    expect(nombreVehiculo('MITSUBISHI', 'L200 KATANA')).toBe('Mitsubishi L200 Katana');
    expect(nombreVehiculo('MAZDA', 'CX-5')).toBe('Mazda CX-5');
  });

  it('sin datos usa el respaldo', () => {
    expect(nombreVehiculo(null, null)).toBe('tu vehículo');
    expect(nombreVehiculo(null, '', 'Vehículo')).toBe('Vehículo');
  });
});
