import { describe, expect, it } from 'vitest';
import { diaAntes, explicarCambio, explicarCancelacion } from './cambioPlan';
import { avanceTienda, borradorDe, estadoSecciones } from './estudioTienda';
import { avanceConfiguracion, estadoFunciones, funcionesQueFaltan } from './configuracionTienda';

const datos = { plan: { codigo: 'MEDIO', nombre: 'Medio' }, estadoSuscripcion: 'ACTIVA', primerCobro: '2026-11-01' };

describe('cambiar de plan', () => {
  it('subir rige hoy y cobra la diferencia; bajar espera al próximo cobro', () => {
    const subir = explicarCambio({ datos, destino: { nombre: 'Avanzado', precio: 99990 }, sube: true, cargo: 50000 });
    expect(subir.filas).toEqual([['Hoy pagas', '$50.000'], ['Desde tu próximo cobro', '$99.990 al mes']]);
    const bajar = explicarCambio({ datos: { ...datos, estadoSuscripcion: 'PRUEBA', primerCobro: '2027-01-31' }, destino: { nombre: 'Básico', precio: 9990 }, sube: false, cargo: 0 });
    expect(bajar.filas).toEqual([['Hoy pagas', 'Nada'], ['Desde el 31 de enero de 2027', '$9.990 al mes']]);
    expect(bajar.nota).toBe('');
  });

  it('cancelar deja la tienda en el Gratis y no borra nada', () => {
    expect(explicarCancelacion(datos, { tope: 50 }).puntos[0]).toBe('Quedan a la vista hasta 50 repuestos. El resto se pausa, no se borra.');
    // El último día pagado solo se conoce durante el mes sin mensualidad.
    expect(explicarCancelacion(datos, null).hasta).toBe('');
    expect(explicarCancelacion({ ...datos, estadoSuscripcion: 'PRUEBA' }, null).hasta).toBe('2026-10-31');
    expect(diaAntes('2027-03-01')).toBe('2027-02-28');
  });
});

describe('lo que el plan no trae no se le pide a la tienda', () => {
  const guardado = { fotos: [], maximoDestacados: 6, maximoFotos: 4, avisoPermitido: true };
  const secciones = (permitido) => estadoSecciones({ datos: guardado, borrador: borradorDe(guardado), promociones: [], logo: '', tienda: {}, permitido });

  it('sin editar perfil quedan abiertos los datos, el horario y compartir', () => {
    const estados = secciones((clave) => !['perfil.editar', 'promociones.max'].includes(clave));
    expect(Object.keys(estados).filter((id) => estados[id] === 'bloqueada').sort()).toEqual(['aviso', 'confianza', 'destacados', 'fotos', 'historia', 'portada', 'promociones']);
    expect(estados.identidad).toBe('opcional');
    expect(avanceTienda(estados)).toBeGreaterThanOrEqual(0);
    expect(secciones(() => true).identidad).toBe('falta');
    expect(Object.values(secciones(() => true))).not.toContain('bloqueada');
  });

  it('Repuestín y las marcas no cuentan como pendientes en Configuración', () => {
    const estados = estadoFunciones({ tienda: { shippingMethods: '', marcasEspecialistas: [] }, cuentaLeida: true, cuentaCompleta: false, permitido: (clave) => clave !== 'repuestin.configurar' });
    expect([estados.tienda_asistente.estado, estados.tienda_marcas.estado, estados.tienda_redes.estado]).toEqual(['bloqueada', 'bloqueada', 'opcional']);
    expect(funcionesQueFaltan(estados)).toEqual(['tienda_bancarios', 'tienda_envios']);
    expect(avanceConfiguracion(estados)).toBe(0);
  });

  it('las redes puestas se ven listas con cualquier plan, y sin «Editar perfil» no se propone agregarlas', () => {
    const redes = (tienda) => estadoFunciones({ tienda, cuentaLeida: true, permitido: (clave) => clave !== 'perfil.editar' }).tienda_redes.estado;
    expect(redes({ marcasEspecialistas: [] })).toBe('neutro');
    expect(redes({ marcasEspecialistas: [], instagramUrl: 'https://www.instagram.com/mitienda' })).toBe('listo');
  });
});
