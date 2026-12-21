import { describe, expect, it } from 'vitest';
import { alternarCompras, MAX_REPUESTOS_CITA, notaInstalacion } from './desgaste';

describe('instalar lo comprado', () => {
  it('elige y suelta compras, sin pasar el tope de la cita', () => {
    const una = alternarCompras(new Set(), ['1-10']);
    expect([...una]).toEqual(['1-10']);
    expect([...alternarCompras(una, ['1-10'])]).toEqual([]);
    // Un pack con una ya elegida: se eligen todas.
    expect([...alternarCompras(una, ['1-10', '1-11'])].sort()).toEqual(['1-10', '1-11']);
    const llenas = new Set(Array.from({ length: MAX_REPUESTOS_CITA }, (_, i) => `x-${i}`));
    expect(alternarCompras(llenas, ['nueva']).size).toBe(MAX_REPUESTOS_CITA);
    expect(una.size).toBe(1);
  });

  it('cuenta al taller qué se va a instalar, con la cantidad', () => {
    expect(notaInstalacion({ marca: 'Toyota', modelo: 'Yaris', anio: 2018 }, [{ nombre: 'Pastillas', cantidad: 2 }]))
      .toBe('Quiero instalar en mi Toyota Yaris 2018: 2 × Pastillas. Ya lo compré en RepuesTop.');
    expect(notaInstalacion({}, [{ nombre: 'Filtro', cantidad: 1 }, { nombre: 'Aceite', cantidad: 1 }]))
      .toBe('Quiero instalar en mi vehículo: Filtro, Aceite. Ya los compré en RepuesTop.');
  });

  it('no pasa de 300 letras', () => {
    const largas = Array.from({ length: 30 }, (_, i) => ({ nombre: `Repuesto con nombre largo ${i}`, cantidad: 1 }));
    const nota = notaInstalacion({ marca: 'Kia' }, largas);
    expect(nota).toHaveLength(300);
    expect(nota.endsWith('…')).toBe(true);
  });
});
