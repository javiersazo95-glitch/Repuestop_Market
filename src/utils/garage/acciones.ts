import type { GarageVehiculo } from '../../services/garageApi';

/**
 * El auto del Garage dicho como lo esperan las vistas que la web ya tiene (catálogo, encargo, falla y cita): el dueño nunca
 * vuelve a escribir la patente ni se consulta otra vez.
 */

type Vehiculo = Pick<GarageVehiculo, 'patente' | 'marca' | 'modelo' | 'anio' | 'version'> & {
  vehiculoCatalogoId?: number | null;
  kmActual?: number | null;
  combustible?: string | null;
};

const texto = (v: string | number | null | undefined) => (v == null ? '' : String(v));

/** El vehículo activo del catálogo (`activeVehicle` de `MarketplaceContext`). */
export function vehiculoActivo(v: Vehiculo) {
  return {
    patente: v.patente,
    marca: texto(v.marca),
    modelo: texto(v.modelo),
    anio: v.anio ?? '',
    version: texto(v.version),
    combustible: texto(v.combustible),
    catalogoId: v.vehiculoCatalogoId ?? null,
  };
}

/** Lo que Repuestín ya sabe al encargar o buscar un repuesto para este auto (`utils/partAssistant`). */
export function contextoRepuesto(v: Vehiculo, repuesto = '', extra: { subcategoriaId?: number | null; categoriaId?: number | null; descripcion?: string } = {}) {
  return {
    repuesto,
    descripcion: extra.descripcion ?? '',
    subcategoriaId: texto(extra.subcategoriaId),
    categoriaId: texto(extra.categoriaId),
    patente: v.patente,
    marca: texto(v.marca),
    modelo: texto(v.modelo),
    anio: texto(v.anio),
    version: texto(v.version),
    catalogoId: texto(v.vehiculoCatalogoId),
  };
}

/** Una falla nueva con el auto puesto: el formulario la recibe como borrador (sin `id` no es una edición). */
export function borradorFalla(v: Vehiculo, titulo = '', lugar: { region?: string | null; comuna?: string | null } = {}) {
  return {
    patente: v.patente,
    marca: texto(v.marca),
    modelo: texto(v.modelo),
    anio: v.anio,
    version: texto(v.version),
    combustible: texto(v.combustible),
    kilometraje: v.kmActual != null ? Math.round(v.kmActual) : null,
    titulo,
    seMueve: true,
    region: texto(lugar.region),
    comuna: texto(lugar.comuna),
  };
}

/** El auto para reservar una hora en un taller (`BookingModal`). */
export function autoParaCita(v: Pick<Vehiculo, 'patente' | 'marca' | 'modelo' | 'anio'>, notas = '') {
  return { vehiclePatent: v.patente, vehicleModel: [v.marca, v.modelo, v.anio].filter(Boolean).join(' '), notes: notas };
}
