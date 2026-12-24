import { describe, expect, it } from 'vitest';
import { notificationTargetPath } from './notificationTargets';

describe('avisos de fallas automotrices', () => {
  it('un aviso con diagnóstico abre la falla en ese diagnóstico', () => {
    const path = notificationTargetPath({ targetRoute: '/fallas/10', targetParams: { id: '10', viewMode: 'buyer', diagnostico: '77' } });
    expect(path).toMatch(/\?diagnostico=77$/);
  });

  it('un aviso sin diagnóstico abre solo la falla', () => {
    const path = notificationTargetPath({ targetRoute: '/fallas/10', targetParams: { id: '10' } });
    expect(path).not.toContain('?');
  });

  it('ignora un diagnóstico que no es un número', () => {
    const path = notificationTargetPath({ targetRoute: '/fallas/10', targetParams: { id: '10', diagnostico: 'x' } });
    expect(path).not.toContain('?');
  });
});

describe('avisos de la Comunidad y el Garage', () => {
  const ir = (targetRoute, targetParams = {}) => notificationTargetPath({ targetRoute, targetParams });

  it('un aviso de un auto en venta abre su chat o su sección', () => {
    expect(ir('/comunidad/venta/9', { chat: '4' })).toBe('/comunidad/vehiculos/9?chat=4');
    expect(ir('/comunidad/venta/9', { seccion: 'ofertas' })).toBe('/comunidad/vehiculos/9?seccion=ofertas');
  });

  it('cada aviso del Garage abre lo suyo', () => {
    expect(ir('/garage/7')).toBe('/garage/7');
    expect(ir('/garage/documentos', { vehiculoId: '7' })).toBe('/garage/7/documentos');
    expect(ir('/garage/diagnostico/3')).toBe('/garage/diagnostico/3');
    expect(ir('/garage/solicitudes')).toBe('/perfil/garage?ver=solicitudes');
    expect(ir('/garage/ver', { patente: 'ABCD12' })).toBe('/garage/consultar?patente=ABCD12');
  });

  it('el informe de otro auto abre ese informe; sin id, la lista', () => {
    expect(ir('/garage/informes', { informeId: '12' })).toBe('/garage/informes?informe=12');
    expect(ir('/garage/informes')).toBe('/garage/informes');
    expect(ir('/garage/informes', { informeId: 'x' })).toBe('/garage/informes');
  });

  it('la confirmación de un plan abre el plan de cada perfil', () => {
    expect(notificationTargetPath({ targetRoute: '/(seller)/mi-plan' })).toBe('/activar-tienda');
    expect(notificationTargetPath({ targetRoute: '/(workshop)/plan' })).toBe('/perfil/diagnostico');
    expect(notificationTargetPath({ targetRoute: '/garage/mi-plan' })).toBe('/mi-garage/plan');
  });

  it('publicación, concurso y solicitud de automotora', () => {
    expect(ir('/comunidad/publicacion/5')).toBe('/comunidad/publicacion/5');
    expect(ir('/comunidad/concurso/2')).toBe('/comunidad/concursos/2');
    expect(ir('/automotora')).toBe('/perfil/mi_automotora');
  });
});
