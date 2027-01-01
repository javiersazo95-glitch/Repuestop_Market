import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { datosInforme } from '../../utils/datosInforme';

const AVISOS = 'avisos.multas_robo';
const DE_AVISOS = ['MULTAS_TAG', 'MULTAS_TRANSITO', 'MULTAS_IMPAGAS', 'ENCARGO_ROBO'];

/**
 * Los papeles que el plan no trae (multas y encargo por robo): `cierre(punto)` entrega la clave de su candado y qué hace al
 * tocarlo, o nulo. Sin quien entregue las multas no se promete con un plan: queda «Próximamente».
 */
export default function useAvisosCerrados() {
  const { conCandado, permiso } = usePermisosCuenta();
  const { candado, onClick } = conCandado(AVISOS);
  const cerrados = candado && permiso(AVISOS)?.visible !== false && datosInforme().hay.includes('multas');
  return (punto) => (cerrados && DE_AVISOS.includes(punto) ? { clave: AVISOS, onClick } : null);
}
