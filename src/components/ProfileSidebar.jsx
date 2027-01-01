import React, { useLayoutEffect, useRef } from 'react';
import { MessageSquare, Trash2 } from 'lucide-react';
import { nombreVista } from '../data/guiasPerfil';
import { PERMISO_DE_VISTA } from '../utils/permisosTienda';
import Candado from './planes/Candado';
import '../styles/profile-sidebar.css';
import '../styles/candado-plan.css';

const ETIQUETAS = { seller: 'Menú de proveedor', workshop: 'Menú de taller', buyer: 'Menú de comprador', dealer: 'Menú de automotora' };

/**
 * El menú izquierdo del panel (comprador, tienda, taller y automotora). Una pastilla suave marca dónde se está y se desliza hasta el
 * acceso elegido. `porCompletar`: { id: cuántas cosas faltan } de los accesos que quedan encendidos; con `sinPulso`, sin
 * animación. `pendientes`: lo mismo, solo con el número. `cerrado(id)`: el plan de la tienda no trae ese acceso.
 */
export default function ProfileSidebar({ perfil, grupos, activa, conteos = {}, porCompletar = {}, pendientes = {}, cerrado = () => false, sinPulso, esVisible, onElegir, onFeedback, onCerrarCuenta }) {
  const panelRef = useRef(null);
  const pastillaRef = useRef(null);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    const pastilla = pastillaRef.current;
    const ubicar = () => {
      const actual = panel.querySelector('[aria-current="page"]');
      pastilla.style.opacity = actual ? '1' : '0';
      if (!actual) return;
      pastilla.style.width = `${actual.offsetWidth}px`;
      pastilla.style.height = `${actual.offsetHeight}px`;
      pastilla.style.transform = `translate(${actual.offsetLeft}px, ${actual.offsetTop}px)`;
    };
    ubicar();
    // El acceso elegido queda a la vista dentro del menú, sin mover la página.
    const actual = panel.querySelector('[aria-current="page"]');
    if (actual) {
      const arriba = actual.offsetTop - 60;
      const abajo = actual.offsetTop + actual.offsetHeight + 60 - panel.clientHeight;
      if (panel.scrollTop > arriba) panel.scrollTop = arriba;
      else if (panel.scrollTop < abajo) panel.scrollTop = abajo;
      // En tableta los grupos van en fila y el menú se desplaza hacia el lado.
      if (panel.scrollWidth > panel.clientWidth) panel.scrollLeft = actual.offsetLeft - 20;
    }
    // Recién ubicada se enciende la transición: al cargar no viaja desde la esquina.
    const cuadro = requestAnimationFrame(() => pastilla.classList.add('is-lista'));
    const observador = new ResizeObserver(ubicar);
    observador.observe(panel.querySelector('nav'));
    return () => {
      cancelAnimationFrame(cuadro);
      observador.disconnect();
    };
  }, [activa, grupos]);

  const acceso = ({ id, label, icon: Icon, href }, alTocar) => {
    const actual = !href && activa === id;
    const falta = porCompletar[id] || pendientes[id];
    return (
      <button key={id} type="button" className={`ps-item ${porCompletar[id] ? 'is-encendido' : ''} ${sinPulso ? 'is-quieto' : ''}`} aria-current={actual ? 'page' : undefined}
        onClick={alTocar}>
        <i><Icon size={19} aria-hidden="true" /></i>
        <span>{label}</span>
        {conteos[id] > 0 && (
          <em className="inq-menu-count" aria-label={perfil === 'dealer' ? `${conteos[id]} sin atender` : `${conteos[id]} preguntas de disponibilidad nuevas`}>{conteos[id] > 99 ? '99+' : conteos[id]}</em>
        )}
        {cerrado(id) && <Candado clave={PERMISO_DE_VISTA[id]} corto />}
        {falta > 0 && <em className="ps-falta" aria-label={`falta completar ${falta}`}>{falta}</em>}
      </button>
    );
  };

  return (
    <aside className="profile-sidebar ps" data-perfil={perfil} ref={panelRef}>
      <span className="ps-pastilla" ref={pastillaRef} aria-hidden="true" />
      <nav aria-label={ETIQUETAS[perfil]}>
        {grupos.map((grupo) => (
          <div key={grupo.title || 'general'} className="ps-grupo">
            {grupo.title && <span className="ps-titulo">{grupo.title}</span>}
            {grupo.items.filter(esVisible).map((item) => acceso(item, () => onElegir(item)))}
          </div>
        ))}
        <div className="ps-grupo ps-final">
          {onFeedback && acceso({ id: 'feedback', label: nombreVista(perfil, 'feedback'), icon: MessageSquare }, onFeedback)}
          <button type="button" className="ps-item ps-cerrar-cuenta" onClick={onCerrarCuenta}>
            <i><Trash2 size={19} aria-hidden="true" /></i><span>Cerrar cuenta</span>
          </button>
        </div>
      </nav>
    </aside>
  );
}
