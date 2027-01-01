import { afterEach, describe, expect, it } from 'vitest';
import { alLlegarAlLimite, avisarSiEsLimite, campoDelError, permisoDelLimite, yaSeAvisoDelPlan } from './limitePlan';
import { leerPermisos, pedirPermisos } from './permisosTienda';

const limite = { error: 'LIMITE_PLAN_TIENDA:promociones.max', message: 'Tu plan Medio permite 1 promoción a la vez.' };

// Los avisos viajan por `window`, que no existe fuera del navegador.
globalThis.window ??= new EventTarget();

describe('el tope del plan', () => {
  let soltar = [];
  afterEach(() => { soltar.forEach((s) => s()); soltar = []; });
  const oir = () => { const vistos = []; soltar.push(alLlegarAlLimite((l) => vistos.push(l))); return vistos; };

  it('los cuatro perfiles abren la misma ventana, con el permiso que frenó el servidor', () => {
    const vistos = oir();
    avisarSiEsLimite('POST', 422, limite);
    ['TALLER:diagnosticos.registrar', 'AUTOMOTORA:flota.max', 'GARAGE:venta.avisos'].forEach((c) => avisarSiEsLimite('POST', 422, { error: `LIMITE_PLAN_${c}`, message: 'No está.' }));
    expect(vistos).toEqual([
      { clave: 'promociones.max', mensaje: limite.message },
      ...['diagnosticos.registrar', 'flota.max', 'venta.avisos'].map((clave) => ({ clave, mensaje: 'No está.' })),
    ]);
  });

  it('una lectura, otro estado u otro error no interrumpen', () => {
    const tienda = oir();
    avisarSiEsLimite('GET', 422, limite);
    avisarSiEsLimite('POST', 400, limite);
    avisarSiEsLimite('POST', 422, { error: 'VALIDACION', message: 'Falta el precio.' });
    expect(tienda).toEqual([]);
    // Mirar el Garage de un auto sí: la persona lo pidió y gasta una consulta.
    avisarSiEsLimite('GET', 422, { error: 'LIMITE_PLAN_AUTOMOTORA:garage.consultas_mes', message: 'Ya usaste tus consultas.' });
    expect(tienda).toEqual([{ clave: 'garage.consultas_mes', mensaje: 'Ya usaste tus consultas.' }]);
  });

  it('si es por lo que escribió en un campo no abre la ventana: la pantalla lo dice junto a él', () => {
    const vistos = oir();
    const data = { error: 'LIMITE_PLAN_TALLER:contacto.telefono', message: 'La descripción no puede incluir un número de teléfono.', campo: 'descripcion' };
    avisarSiEsLimite('PUT', 422, data);
    expect(vistos).toEqual([]);
    expect(yaSeAvisoDelPlan({ status: 422, data })).toBe(false);
    expect(campoDelError({ status: 422, data })).toBe('descripcion');
    expect(campoDelError(new Error('x'))).toBe('');
  });

  it('quien muestra errores propios no repite el de ningún plan', () => {
    expect(yaSeAvisoDelPlan({ status: 422, data: limite })).toBe(true);
    expect(yaSeAvisoDelPlan({ status: 422, data: { error: 'LIMITE_PLAN_GARAGE:autos.max' } })).toBe(true);
    expect(permisoDelLimite({ status: 422, data: { error: 'LIMITE_PLAN_AUTOMOTORA:garage.consultas_mes' } })).toBe('garage.consultas_mes');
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

  it('un servidor antiguo (404) solo sabe de tiendas; al resto no se le cierra nada', async () => {
    const no = async () => { throw Object.assign(new Error('No existe'), { status: 404 }); };
    const tienda = { sinRestricciones: false, permisos };
    expect(await pedirPermisos(no, async () => tienda)).toBe(tienda);
    expect(leerPermisos(await pedirPermisos(no, null)).permitido('garage.acceso')).toBe(true);
    await expect(pedirPermisos(async () => { throw Object.assign(new Error('Caído'), { status: 500 }); }, null)).rejects.toThrow('Caído');
  });

  it('un cupo usado no es un candado: el plan lo trae', () => {
    const cupo = { clave: 'informes.mes', permitido: true, maximo: 8, usados: 8 };
    const cerrado = { clave: 'citas.max_mes', permitido: false, maximo: 0, usados: 0 };
    const { permitido } = leerPermisos({ sinRestricciones: false, permisos: [cupo, cerrado] });
    expect([permitido('informes.mes'), permitido('citas.max_mes')]).toEqual([true, false]);
  });
});
