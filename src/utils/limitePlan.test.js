import { afterEach, describe, expect, it } from 'vitest';
import { alLlegarAlLimite, avisarSiEsLimite, yaSeAvisoDelPlan } from './limitePlan';
import { leerPermisos } from './permisosTienda';

const limite = { error: 'LIMITE_PLAN_TIENDA:promociones.max', message: 'Tu plan Medio permite 1 promoción a la vez.' };

// Los avisos viajan por `window`, que no existe fuera del navegador.
globalThis.window ??= new EventTarget();

describe('el tope del plan', () => {
  let soltar = [];
  afterEach(() => { soltar.forEach((s) => s()); soltar = []; });
  const oir = (cual) => { const vistos = []; soltar.push(alLlegarAlLimite((l) => vistos.push(l), cual)); return vistos; };

  it('abre la ventana de la tienda y no la del Garage', () => {
    const tienda = oir('tienda');
    const garage = oir('garage');
    avisarSiEsLimite('POST', 422, limite);
    expect(tienda).toEqual([{ clave: 'promociones.max', mensaje: limite.message }]);
    expect(garage).toEqual([]);
    avisarSiEsLimite('POST', 422, { error: 'LIMITE_PLAN_GARAGE:autos', message: 'No caben más autos.' });
    expect(garage).toEqual([{ clave: 'autos', mensaje: 'No caben más autos.' }]);
    expect(tienda).toHaveLength(1);
  });

  it('una lectura, otro estado u otro error no interrumpen', () => {
    const tienda = oir('tienda');
    avisarSiEsLimite('GET', 422, limite);
    avisarSiEsLimite('POST', 400, limite);
    avisarSiEsLimite('POST', 422, { error: 'VALIDACION', message: 'Falta el precio.' });
    expect(tienda).toEqual([]);
  });

  it('quien muestra errores propios no repite el de la tienda', () => {
    expect(yaSeAvisoDelPlan({ status: 422, data: limite })).toBe(true);
    expect(yaSeAvisoDelPlan({ status: 422, data: { error: 'LIMITE_PLAN_GARAGE:autos' } })).toBe(false);
    expect(yaSeAvisoDelPlan({ status: 400, data: { error: 'OTRO' } })).toBe(false);
    expect(yaSeAvisoDelPlan(undefined)).toBe(false);
  });
});

describe('lo que permite el plan', () => {
  const permisos = [{ clave: 'perfil.editar', permitido: false }, { clave: 'panel.acceso', permitido: true }];
  it('cierra solo lo que el servidor dice que no; sin respuesta o sin plan, todo abierto', () => {
    const { permitido } = leerPermisos({ sinRestricciones: false, permisos });
    expect(['perfil.editar', 'panel.acceso', 'otra'].map(permitido)).toEqual([false, true, true]);
    expect(leerPermisos({ sinRestricciones: true, permisos }).permitido('perfil.editar')).toBe(true);
    expect(leerPermisos(undefined).permitido('perfil.editar')).toBe(true);
  });
});
