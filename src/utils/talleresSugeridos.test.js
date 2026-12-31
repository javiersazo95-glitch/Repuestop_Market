import { describe, expect, it } from 'vitest';
import { citaDesdeCompra, mismaRegion, sugerirTalleres } from './talleresSugeridos';

const taller = (id, extra = {}) => ({
  id,
  ownerUserId: `u${id}`,
  name: `Taller ${id}`,
  logo: null,
  photos: [],
  region: 'Región Metropolitana de Santiago',
  commune: 'Ñuñoa',
  address: '',
  latitude: null,
  longitude: null,
  phone: '',
  whatsapp: null,
  hours: '',
  is24Hours: false,
  only24Hours: false,
  homeService: false,
  hasOnlineBooking: false,
  categories: [],
  services: [],
  specialistBrands: [],
  priceFrom: null,
  rating: 0,
  reviewsCount: 0,
  memberSince: null,
  agendaConfig: null,
  ...extra,
});

const servicio = (name, includes = []) => ({ name, category: 'mecanica', priceFrom: null, priceText: '', priceType: 'quote', includes });

const pastillas = {
  productName: 'Pastillas de freno delanteras',
  productCategory: 'Frenos',
  quantity: 1,
  vehicleBrand: 'TOYOTA',
  vehicleModel: 'YARIS',
  vehicleYear: '2018',
  vehiclePlate: 'ABCD12',
};

const frenos = [servicio('Frenos', ['Cambio de pastillas de freno'])];

describe('sugerirTalleres', () => {
  it('el que lo compró en la Tiendita va primero en su zona, sin pasar sobre los más cercanos', () => {
    const lista = sugerirTalleres(
      [
        taller('1', { services: frenos, specialistBrands: ['Toyota'] }),
        taller('2', { services: frenos, suggestedOnPurchase: true }),
        taller('3', { services: frenos, commune: 'Arica', region: 'Arica y Parinacota', suggestedOnPurchase: true }),
        taller('4', { services: [servicio('Lavado exterior')], suggestedOnPurchase: true }),
      ],
      { items: [pastillas], comuna: 'Ñuñoa', region: 'Metropolitana' },
    );
    expect(lista.map((s) => s.taller.id)).toEqual(['2', '1', '3']);
  });

  it('el plan con más prioridad va primero en su zona, y no trae a uno que no sirve', () => {
    const lista = sugerirTalleres(
      [
        taller('1', { services: frenos, specialistBrands: ['Toyota'], suggestedOnPurchase: true }),
        taller('2', { services: frenos, priorityLevel: 2 }),
        taller('3', { services: frenos, priorityLevel: 1 }),
        taller('4', { services: [servicio('Lavado exterior')], priorityLevel: 2 }),
        taller('5', { services: frenos, commune: 'Arica', region: 'Arica y Parinacota', priorityLevel: 2 }),
      ],
      { items: [pastillas], comuna: 'Ñuñoa', region: 'Metropolitana' },
    );
    expect(lista.map((s) => s.taller.id)).toEqual(['2', '3', '1', '5']);
  });

  it('entra por servicio o por marca, y deja fuera al que no calza', () => {
    const lista = sugerirTalleres(
      [
        taller('1', { services: frenos }),
        taller('2', { specialistBrands: ['Toyota'] }),
        taller('3', { services: [servicio('Lavado exterior')], specialistBrands: ['Kia'] }),
      ],
      { items: [pastillas], comuna: 'Ñuñoa', region: 'Metropolitana' },
    );
    expect(lista.map((s) => [s.taller.id, s.servicio, s.marca])).toEqual([
      ['1', 'Cambio de pastillas de freno', null],
      ['2', null, 'Toyota'],
    ]);
  });

  it('ordena comuna, región y resto del país antes que cualquier otra cosa', () => {
    const lista = sugerirTalleres(
      [
        taller('pais', { region: 'Biobío', commune: 'Concepción', services: frenos, specialistBrands: ['Toyota'] }),
        taller('region', { commune: 'Maipú', services: frenos, specialistBrands: ['Toyota'] }),
        taller('comuna', { commune: 'NUNOA', specialistBrands: ['Toyota'] }),
      ],
      { items: [pastillas], comuna: 'Ñuñoa', region: 'Región Metropolitana' },
    );
    expect(lista.map((s) => [s.taller.id, s.tramo])).toEqual([['comuna', 'comuna'], ['region', 'region'], ['pais', 'pais']]);
  });

  it('dentro del tramo: servicio y marca primero, luego distancia', () => {
    const lista = sugerirTalleres(
      [
        taller('lejos', { services: frenos, latitude: -33.6, longitude: -70.6 }),
        taller('cerca', { services: frenos, latitude: -33.46, longitude: -70.6 }),
        taller('ambos', { services: frenos, specialistBrands: ['Toyota'] }),
      ],
      { items: [pastillas], comuna: 'Ñuñoa', coords: { latitude: -33.45, longitude: -70.6 } },
    );
    expect(lista.map((s) => s.taller.id)).toEqual(['ambos', 'cerca', 'lejos']);
  });

  it('no sugiere el taller propio ni nada para lo cancelado', () => {
    const talleres = [taller('1', { services: frenos })];
    expect(sugerirTalleres(talleres, { items: [pastillas], usuarioId: 'u1' })).toEqual([]);
    expect(sugerirTalleres(talleres, { items: [{ ...pastillas, status: 'CANCELADO_VENDEDOR' }] })).toEqual([]);
  });

  it('sin categoría usa el nombre del repuesto y el nombre del servicio del taller', () => {
    const lista = sugerirTalleres(
      [taller('1', { services: [servicio('Reparación de frenos')] })],
      { items: [{ productName: 'Disco de freno', quantity: 1 }] },
    );
    expect(lista[0].servicio).toBe('Reparación de frenos');
  });
});

describe('mismaRegion', () => {
  it('tolera las distintas formas de escribirla', () => {
    expect(mismaRegion('Región Metropolitana de Santiago', 'Metropolitana')).toBe(true);
    expect(mismaRegion('Los Ríos', 'Los Lagos')).toBe(false);
    expect(mismaRegion('', 'Maule')).toBe(false);
  });
});

describe('citaDesdeCompra', () => {
  it('arma el comentario, la patente y el vehículo', () => {
    expect(citaDesdeCompra([pastillas], '4827 1936 05')).toEqual({
      comentario: 'Quiero instalar lo que ya compré: Pastillas de freno delanteras (pedido 4827 1936 05 en RepuesTop).',
      patente: 'ABCD12',
      vehiculo: 'TOYOTA YARIS 2018',
    });
  });

  it('no pasa del largo del comentario de la cita y omite una patente incompleta', () => {
    const cita = citaDesdeCompra(
      Array.from({ length: 12 }, () => ({ ...pastillas, vehiclePlate: 'AB**12' })),
      '4827 1936 05',
    );
    expect(cita.comentario.length).toBeLessThanOrEqual(300);
    expect(cita.comentario).toContain('4827 1936 05');
    expect(cita.patente).toBe('');
  });
});

describe('itemsDeCompra y contexto', () => {
  it('lee el pedido del servidor y guarda lo que se lleva a la cita', async () => {
    const { itemsDeCompra, guardarContextoCompra, leerContextoCompra } = await import('./talleresSugeridos');
    const items = itemsDeCompra({ id: 40, vehiculoPatente: 'ABCD12', vehiculoMarca: 'TOYOTA', items: [
      { productoId: 9, nombre: 'Pastillas', categoria: 'Frenos', cantidad: 2, estado: 'ACTIVO', proveedorNombre: 'Tienda A' },
      { productoId: 10, nombre: 'Disco', estado: 'CANCELADO' },
    ] });
    expect(items[0]).toMatchObject({ orderId: '40', productId: '9', quantity: 2, vehicleBrand: 'TOYOTA', vehiclePlate: 'ABCD12', store: 'Tienda A' });
    const codigo = guardarContextoCompra({ taller: { id: '3' }, servicio: 'Frenos', marca: null, items: [items[0]] }, 'RT-40');
    const ctx = leerContextoCompra('3', codigo);
    expect(ctx.cita).toMatchObject({ patente: 'ABCD12', motivo: 'REPUESTOS', parts: [{ orderId: '40', productId: '9', name: 'Pastillas', quantity: 2 }] });
    expect(leerContextoCompra('4', codigo)).toBeNull();
  });
});
