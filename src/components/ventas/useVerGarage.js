import { useNavigate } from 'react-router-dom';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { vehicleGaragePath } from '../../routes/paths';
import { permisoMirarGarage } from '../../utils/permisosTienda';

/**
 * Entrar al Garage del auto de un aviso. A una automotora le usa una consulta del mes y se le avisa cuántas quedan, salvo el que ya
 * vio (`descuenta` falso). `permiso`: el que pide su plan, para el candado.
 */
export default function useVerGarage(venta) {
  const ir = useNavigate();
  const { clave, conCandado, conCupo } = usePermisosCuenta();
  const permiso = permisoMirarGarage(clave);
  const entrar = () => ir(vehicleGaragePath(venta.resumen.id), { state: { avisado: true } });
  const abrir = venta.garageDescuenta
    ? () => conCupo('garage.consultas_mes', { titulo: '¿Ver el Garage de este auto?', boton: 'Ver el Garage', nota: 'Volver a verlo este mes no descuenta.', seguir: entrar })
    : conCandado(permiso, entrar).onClick;
  return { permiso, descuenta: venta.garageDescuenta, abrir };
}
