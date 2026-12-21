import React, { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { useMarketplace } from '../../../context/MarketplaceContext';
import { profilePath, ROUTES } from '../../../routes/paths';
import CalendarioBoton from '../../calendario/CalendarioBoton';
import ProfileNotificationsBell from '../../ProfileNotificationsBell';
import RepuesTopLogo from '../../RepuesTopLogo';
import { Tocable } from './Controles';
import Ico from './Ico';
import Txt from './Txt';
import '../../../styles/movil-app.css';

/**
 * Una pantalla de celular como las de la app: su barra de arriba (56 px) y, debajo, el contenido. En una portada (`marca`) lleva el logo, la
 * acción como botón relleno, la campana y «Más»; adentro, la flecha y el título al centro. `volver`: a dónde ir si se entró directo.
 * `accion`: { icono, texto, alTocar, to }. `lisa`: fondo blanco y sin línea bajo la barra. `sinCampana`: en un chat o un formulario largo.
 */
export default function PantallaApp({ titulo, marca, volver = ROUTES.home, onVolver, accion, lisa, sinCampana, className = '', children }) {
  const ir = useNavigate();
  const { pathname } = useLocation();
  const { isLoggedIn, user } = useAuth();
  const { openAuthModal } = useMarketplace();
  useEffect(() => {
    document.body.classList.add('con-vista-app');
    return () => document.body.classList.remove('con-vista-app');
  }, []);
  const atras = onVolver || (() => (window.history.state?.idx > 0 ? ir(-1) : ir(volver, { replace: true })));
  return (
    <div className={`ap ap-pantalla ${lisa ? 'es-lisa' : ''} ${className}`}>
      <header className="ap-barra">
        {marca ? <Tocable to={ROUTES.home} className="ap-marca" aria-label="RepuesTop, ir al inicio"><RepuesTopLogo height={30} /></Tocable> : (
          <>
            <button type="button" className="ap-barra-boton" onClick={atras} aria-label="Volver"><Ico n="arrow-back" s={24} /></button>
            <Txt v="h3" as="h1" l={1} centro className="ap-barra-titulo">{titulo}</Txt>
          </>
        )}
        <div className="ap-barra-acciones">
          {accion && <Tocable to={accion.to} onClick={accion.alTocar} className={`ap-barra-boton ${marca ? 'es-relleno' : ''}`} aria-label={accion.texto}><span><Ico n={accion.icono} s={24} /></span></Tocable>}
          {isLoggedIn ? (
            <>
              {!sinCampana && <CalendarioBoton />}
              {!sinCampana && <ProfileNotificationsBell user={user} />}
              {marca && <button type="button" className="ap-barra-boton" aria-label="Más" onClick={() => ir(`${pathname.startsWith('/perfil') ? pathname : profilePath('resumen')}?mas=1`)}><Ico n="menu-outline" s={24} /></button>}
            </>
          ) : <button type="button" className="ap-barra-boton" aria-label="Iniciar sesión" onClick={() => openAuthModal()}><Ico n="person-circle-outline" s={24} /></button>}
        </div>
      </header>
      <div className="ap-cuerpo">{marca && titulo && <h1 className="sr-only">{titulo}</h1>}{children}</div>
    </div>
  );
}
