import { expect, it } from 'vitest';
import { normalizeChassis } from './cartVehicleForm';
import { serieOculta } from './serieVehiculo';

it('reconoce la serie que el servidor entrega en parte y no la manda como chasis', () => {
  expect(serieOculta('JTD••••••••••••17')).toBe(true);
  expect(serieOculta('JTDBT9231L0048217')).toBe(false);
  expect(normalizeChassis('JTD••••••••••••17')).toBe('');
  expect(normalizeChassis('jtdbt9231l0048217')).toBe('JTDBT9231L0048217');
});
