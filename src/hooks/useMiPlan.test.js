import { describe, expect, it } from 'vitest';
import { menuConMiPlan } from './useMiPlan';

const grupos = [{ title: 'A', items: [{ id: 'resumen' }, { id: 'planes', label: 'Planes y precios' }] }];

describe('menú de quien ya tiene plan', () => {
  it('sin plan queda igual y con plan lleva a «Mi plan»', () => {
    expect(menuConMiPlan(grupos, null)).toBe(grupos);
    expect(menuConMiPlan(grupos, { ruta: '/mi-garage/plan' })[0].items[1]).toEqual({ id: 'planes', label: 'Mi plan', href: '/mi-garage/plan' });
  });
  it('si el menú ya trae «Mi plan», no lo repite', () => {
    const conMiPlan = [{ title: 'T', items: [{ id: 'planes' }, { id: 'mi_plan', label: 'Mi plan' }] }];
    expect(menuConMiPlan(conMiPlan, { ruta: '/x' })[0].items.map((i) => i.id)).toEqual(['mi_plan']);
  });
});
