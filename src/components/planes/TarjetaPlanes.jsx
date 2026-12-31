import React, { useEffect, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { REPUESTIN_SALUDA, TARJETA } from '../../data/repuestinPlanes';
import { useBuyerBlocked } from '../../hooks/useBuyerBlocked';
import { useCuentaConPlan } from '../../hooks/useCuentaConPlan';
import { usePlanesPublicos } from '../../hooks/usePlanesPublicos';
import { useSellerBlocked } from '../../hooks/useSellerBlocked';
import { useParametro } from '../../remoteConfig/hooks';
import { ROUTES } from '../../routes/paths';
import { datosInforme } from '../../utils/datosInforme';
import { abrirPlanesDesdeTarjeta, cerrarTarjeta, visitarTarjeta } from '../../utils/tarjetaPlanes';
import '../../styles/planes-tarjeta.css';

const RUTAS = { tiendas: ROUTES.benefitsStores, talleres: ROUTES.benefitsWorkshops, automotora: ROUTES.benefitsDealers, garage: ROUTES.benefitsGarage };

/**
 * ¿A esta cuenta se le ofrecen planes? Al Garage y a la automotora, sí. A una tienda o un taller, solo si puede subir a
 * uno mayor: sin plan ya tiene en su panel el aviso para activarlo.
 */
function useCorresponde(clave) {
  const cuenta = useCuentaConPlan();
  const negocio = clave === 'tiendas' || clave === 'talleres';
  const { planes } = usePlanesPublicos(clave === 'talleres' ? 'TALLER' : 'TIENDA', { activa: negocio && Boolean(cuenta?.puedeCambiar) });
  const { isBlocked: tiendaBloqueada } = useSellerBlocked();
  const { isBlocked: compradorBloqueado } = useBuyerBlocked();
  if (tiendaBloqueada || compradorBloqueado) return false;
  if (!negocio) return true;
  const actual = planes.find((p) => p.codigo === cuenta?.plan);
  return Boolean(cuenta?.puedeCambiar && actual) && planes.some((p) => p.disponible && p.mensualidad > actual.mensualidad);
}

/**
 * Invitación de Repuestín a ver los planes, dentro del Garage o del panel del negocio: no tapa nada y se cierra con la X.
 * Cada cuánto aparece se edita en el mantenedor («planes.tarjeta.…»).
 */
export default function TarjetaPlanes({ clave = 'garage' }) {
  const navigate = useNavigate();
  const { user, isLoggedIn } = useAuth();
  const usuario = isLoggedIn ? String(user?.id || user?.email || '') : '';
  const corresponde = useCorresponde(clave);
  const dias = Number(useParametro('planes.tarjeta.dias', 7));
  const cierres = Number(useParametro('planes.tarjeta.cierres', 3));
  const diasTrasCierres = Number(useParametro('planes.tarjeta.dias-tras-cierres', 30));
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(Boolean(usuario) && corresponde && visitarTarjeta(usuario, { dias, cierres, diasTrasCierres }));
  }, [usuario, corresponde, dias, cierres, diasTrasCierres]);

  if (!visible) return null;
  const { titulo, texto, conInforme } = TARJETA[clave];
  const cerrar = () => { cerrarTarjeta(usuario); setVisible(false); };
  const ver = () => { abrirPlanesDesdeTarjeta(usuario); navigate(RUTAS[clave]); };

  return (
    <aside className="pt" aria-label="Planes de RepuesTop">
      <img src={REPUESTIN_SALUDA} width="658" height="693" alt="" />
      <div><strong>{titulo}</strong><p>{(datosInforme().informe && conInforme) || texto}</p></div>
      <button type="button" className="pt-ver" onClick={ver}>Ver los planes <ArrowRight size={19} aria-hidden="true" /></button>
      <button type="button" className="pt-cerrar" onClick={cerrar} aria-label="Cerrar la invitación a los planes"><X size={20} aria-hidden="true" /></button>
    </aside>
  );
}
