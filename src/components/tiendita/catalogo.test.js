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

  it('un extra apagado en el servidor no se ofrece', () => {
    expect(de([{ id: 'perfil-home', precio: 19990 }], 'citas')).toBeUndefined();
    expect(de(undefined, 'citas')).toBeUndefined();
    expect(de([{ id: 'citas', precio: 5000 }], 'citas').precio).toBe(5000);
  });

  it('lo demás se sigue vendiendo si no se pudo leer el catálogo', () => {
    expect(de(undefined, 'vehiculo').precio).toBe(porId('vehiculo').precio);
  });

  it('dice por qué no se vende lo que hoy no le serviría a un negocio que no se ve', () => {
    const bloqueo = { motivo: 'Activa tu tienda', detalle: 'Tu tienda todavía no se ve.', accion: 'PLAN_TIENDA' };
    const ofertas = ofertasDe([{ id: 'perfil-home', precio: 19990, bloqueo }, { id: 'productos', precio: 5000 }]);
    expect(ofertas.find((o) => o.id === 'perfil-home').bloqueo).toEqual(bloqueo);
    expect(ofertas.find((o) => o.id === 'productos').bloqueo).toBeNull();
  });

  it('el ahorro de un pack se calcula con los precios del servidor', () => {
    expect(de([{ id: 'encargo', precio: 4000 }, { id: 'falla', precio: 3000 }, { id: 'pack-urgente', precio: 4990 }], 'pack-urgente').suelto).toBe(7000);
  });
});
