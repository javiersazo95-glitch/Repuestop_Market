import { listarConsultas } from '../services/garageApi';
import { abrirCandado } from '../utils/permisosTienda';
import { useContador, usePermisosCuenta } from './usePermisosCuenta';

export const CONSULTAS = 'garage.consultas_mes';

/**
 * Las consultas a Garage que el plan le cuenta a una automotora. `antesDeAbrir({ patente, vehiculoId }, seguir)` avisa cuántas
 * quedan, salvo que ya haya visto ese auto este mes; a las otras cuentas las deja seguir. `sabido`: ya se sabe si se le cuentan.
 */
export default function useConsultaGarage() {
  const { clave, sabidos, permitido, conCupo } = usePermisosCuenta();
  const cupo = useContador(CONSULTAS);
  const antesDeAbrir = async (auto, seguir) => {
    if (!permitido(CONSULTAS)) return abrirCandado(CONSULTAS);
    if (!cupo) return seguir();
    const vistas = await listarConsultas().catch(() => []);
    if (vistas.some((v) => v.esteMes && ((auto.patente && v.patente === auto.patente) || (auto.vehiculoId && v.vehiculoId === auto.vehiculoId)))) return seguir();
    return conCupo(CONSULTAS, { titulo: '¿Ver el Garage de este auto?', boton: 'Consultar', nota: 'Si está cerrado no se descuenta. Volver a verlo este mes, tampoco.', seguir });
  };
  return { seCuentan: Boolean(cupo), sabido: clave !== 'automotora' || sabidos, antesDeAbrir };
}
