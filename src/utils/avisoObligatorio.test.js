import { describe, expect, it } from 'vitest';
import { hayAvisoObligatorio, marcarAvisoObligatorio } from './avisoObligatorio';

describe('aviso obligatorio', () => {
  it('el aviso de Repuestín espera mientras quede uno obligatorio abierto', () => {
    expect(hayAvisoObligatorio()).toBe(false);
    marcarAvisoObligatorio('contrato-adhesion', true);
    marcarAvisoObligatorio('declaracion-iva', true);
    expect(hayAvisoObligatorio()).toBe(true);
    marcarAvisoObligatorio('contrato-adhesion', false);
    expect(hayAvisoObligatorio()).toBe(true);
    marcarAvisoObligatorio('declaracion-iva', false);
    expect(hayAvisoObligatorio()).toBe(false);
  });

  it('marcar dos veces el mismo aviso no lo cuenta doble', () => {
    marcarAvisoObligatorio('terminos', true);
    marcarAvisoObligatorio('terminos', true);
    marcarAvisoObligatorio('terminos', false);
    expect(hayAvisoObligatorio()).toBe(false);
  });
});
