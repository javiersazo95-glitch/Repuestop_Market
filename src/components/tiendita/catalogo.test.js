import { describe, expect, it } from 'vitest';
import { ofertasDe, porId } from './catalogo';

const de = (servidor, id) => ofertasDe(servidor).find((o) => o.id === id);

describe('ofertas de la Tiendita', () => {
  it('muestra el precio que manda el servidor', () => {
    expect(de([{ id: 'informe', precio: 4990 }], 'informe').precio).toBe(4990);
    expect(de([{ id: 'vehiculo', precio: 3490 }], 'vehiculo').precio).toBe(3490);
  });

  it('sin el informe en la respuesta, no se ofrece ninguno', () => {
    ['informe', 'pack-informes', 'informe-dealer', 'pack-informes-dealer'].forEach((id) => {
      expect(de(undefined, id), id).toBeUndefined();
      expect(de([{ id: 'vehiculo', precio: 2990 }], id), id).toBeUndefined();
    });
  });

  it('los viajes y consultas extra solo se ofrecen a quien el servidor dice que le sirven', () => {
    ['viajes', 'conversaciones'].forEach((id) => expect(de(undefined, id), id).toBeUndefined());
    expect(de([{ id: 'viajes', precio: 1990 }], 'viajes').gancho).toContain('250 km');
    expect(porId('pack-garage')).toBeUndefined();
  });

  it('lo demás se sigue vendiendo si no se pudo leer el catálogo', () => {
    expect(de(undefined, 'vehiculo').precio).toBe(porId('vehiculo').precio);
  });

  it('el ahorro de un pack se calcula con los precios del servidor', () => {
    expect(de([{ id: 'encargo', precio: 4000 }, { id: 'falla', precio: 3000 }], 'pack-urgente').suelto).toBe(7000);
  });
});
