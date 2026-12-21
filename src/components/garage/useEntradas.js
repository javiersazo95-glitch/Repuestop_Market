import { useQueries } from '@tanstack/react-query';
import { obtenerGarageVehiculo } from '../../services/garageApi';
import { soloProxima } from '../../utils/garage/consejos';
import { K, useGarage } from './comun';

/** Cómo están los autos del Garage: ordena los consejos. Mientras llega el detalle basta la próxima mantención de cada uno (celular y computador). */
export function useEntradas(activo) {
  const { data: autos = [] } = useGarage();
  const propios = activo ? autos : [];
  const detalles = useQueries({ queries: propios.map((v) => ({ queryKey: K.auto(v.id), queryFn: () => obtenerGarageVehiculo(v.id) })) });
  return propios.map((v, i) => (detalles[i]?.data ? { vehiculo: v, mantenciones: detalles[i].data.mantenciones } : soloProxima([v])[0]));
}
