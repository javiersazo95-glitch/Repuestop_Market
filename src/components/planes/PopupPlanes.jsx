import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Check, Store, Wrench, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { POPUP, REPUESTIN_SALUDA } from '../../data/repuestinPlanes';
import { usePlanesPublicos } from '../../hooks/usePlanesPublicos';
import { usePopupPlanes } from '../../hooks/usePopupPlanes';
import { ROUTES } from '../../routes/paths';
import { montoCLP } from '../../utils/activacionTienda';
import '../../styles/planes-popup.css';

const PERFILES = {
  tiendas: { etiqueta: 'Tengo tienda', Icono: Store, perfil: 'TIENDA', ruta: ROUTES.benefitsStores },
  talleres: { etiqueta: 'Tengo taller', Icono: Wrench, perfil: 'TALLER', ruta: ROUTES.benefitsWorkshops },
};
const DURA_SALIDA = 200;

/** Deja el teclado dentro del popup, frena el fondo y al cerrar devuelve el foco a donde estaba. */
function useDialogo(ref, cerrar) {
  useEffect(() => {
    const antes = document.activeElement;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    ref.current?.focus({ preventScroll: true });
    const alTeclear = (e) => {
      if (e.key === 'Escape') { cerrar(); return; }
      if (e.key !== 'Tab') return;
      const botones = [...ref.current.querySelectorAll('button')];
      const primero = botones[0];
      const ultimo = botones[botones.length - 1];
      const fuera = !botones.includes(document.activeElement);
      if (e.shiftKey && (fuera || document.activeElement === primero)) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && (fuera || document.activeElement === ultimo)) { e.preventDefault(); primero.focus(); }
    };
    window.addEventListener('keydown', alTeclear);
    return () => {
      window.removeEventListener('keydown', alTeclear);
      document.body.style.overflow = overflow;
      antes?.focus?.({ preventScroll: true });
    };
  }, [ref, cerrar]);
}

function Invitacion({ cuenta, onCerrar }) {
  const navigate = useNavigate();
  const ref = useRef(null);
  const [clave, setClave] = useState(cuenta?.clave || 'tiendas');
  const [saliendo, setSaliendo] = useState(false);
  const { perfil, ruta } = PERFILES[clave];
  const { lanzamiento } = usePlanesPublicos(perfil);
  const { titulo, texto, puntos } = POPUP[cuenta ? 'cuenta' : 'visita'][clave];
  useDialogo(ref, onCerrar);

  const salir = () => { setSaliendo(true); setTimeout(onCerrar, DURA_SALIDA); };

  return createPortal(
    <div className={`pp-fondo ${saliendo ? 'is-saliendo' : ''}`} onClick={salir}>
      <section ref={ref} className="pp" role="dialog" aria-modal="true" aria-labelledby="pp-titulo" aria-describedby="pp-texto" tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <img className="pp-repuestin" src={REPUESTIN_SALUDA} width="658" height="693" alt="" />
        <button type="button" className="pp-cerrar" onClick={salir} aria-label="Cerrar"><X size={20} aria-hidden="true" /></button>
        <div className="pp-cuerpo">
          <div className="pp-mensaje" key={clave}>
            <h2 id="pp-titulo">{titulo}</h2>
            <p id="pp-texto">{texto}</p>
          </div>
          {!cuenta && (
            <div className="pp-perfiles" role="group" aria-label="Tu negocio">
              {Object.entries(PERFILES).map(([id, { etiqueta, Icono }]) => (
                <button key={id} type="button" aria-pressed={id === clave} onClick={() => setClave(id)}><Icono size={19} aria-hidden="true" />{etiqueta}</button>
              ))}
            </div>
          )}
          <ul key={`puntos-${clave}`}>
            {puntos.map((punto, i) => <li key={punto} style={{ '--i': i }}><i><Check size={16} strokeWidth={3.5} aria-hidden="true" /></i>{punto}</li>)}
          </ul>
          {/* La rebaja es para cuentas nuevas: a quien ya tiene plan no se le ofrece. */}
          {!cuenta && lanzamiento && (
            <p className="pp-oferta">
              <small>Lanzamiento</small>
              <span><b>{montoCLP(lanzamiento.descuento)} menos</b> {lanzamiento.meses > 1 ? `cada mes, durante ${lanzamiento.meses} meses` : 'en tu primer mes'}</span>
            </p>
          )}
          <button type="button" className="pp-ver" onClick={() => { onCerrar(); navigate(ruta); }}>Ver los planes <ArrowRight size={21} aria-hidden="true" /></button>
          <button type="button" className="pp-luego" onClick={salir}>Ahora no</button>
        </div>
      </section>
    </div>,
    document.body,
  );
}

/** Popup del inicio: Repuestín invita a suscribirse y lleva a la página de planes. */
export default function PopupPlanes() {
  const { abierto, cerrar, cuenta } = usePopupPlanes();
  return abierto ? <Invitacion cuenta={cuenta} onCerrar={cerrar} /> : null;
}
