import React, { useState } from 'react';
import { ArrowRight, ChevronUp, HelpCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { guiaDe, perfilDeCuenta } from '../../data/guiasPerfil';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import GuiaVista from './GuiaVista';
import '../../styles/vista-perfil.css';

const clave = (perfil, vista) => `rt-guia-${perfil}-${vista}`;
const leerAchicado = (id) => { try { return localStorage.getItem(id) === '1'; } catch { return false; } };

/** 'buyer', 'seller', 'workshop' o 'dealer', según la cuenta. */
export function usePerfil() {
  const { role, user } = useAuth();
  return perfilDeCuenta(role, user);
}

/**
 * El marco de cada vista de la cuenta: Repuestín con lo que conviene hacer ahora, el título con su explicación y la
 * acción principal. `vista` es la pestaña (los textos salen de `data/guiasPerfil.js`); `consejo` es { texto, boton,
 * alTocar, tono } o nada mientras carga; `accion` es el botón de arriba a la derecha.
 */
export default function VistaPerfil({ vista, perfil: perfilFijo, consejo, accion, titulo, bajada, icono: Icono, className = '', children }) {
  const perfilCuenta = usePerfil();
  const perfil = perfilFijo || perfilCuenta;
  const guia = guiaDe(perfil, vista) || {};
  const id = clave(perfil, vista);
  const [achicado, setAchicado] = useState(() => leerAchicado(id));
  const [guiaAbierta, setGuiaAbierta] = useState(false);

  const achicar = (valor) => {
    setAchicado(valor);
    try { localStorage.setItem(id, valor ? '1' : '0'); } catch { /* navegación privada: solo por esta visita */ }
  };

  const ayuda = guia.para && (
    <button type="button" className="vp-que-es" onClick={() => setGuiaAbierta(true)}><HelpCircle size={16} aria-hidden="true" /> ¿Qué es esto?</button>
  );

  return (
    <div className={`vp ${className}`}>
      {!achicado && (
        <section className={`vp-guia ${consejo?.tono ? `is-${consejo.tono}` : ''}`} aria-label="Repuestín te ayuda">
          <span className="vp-guia-cara"><RepuestinAvatar size={64} /></span>
          <div className="vp-guia-globo">
            <p role="status">{consejo?.texto || guia.para}</p>
            <span className="vp-guia-acciones">
              {consejo?.boton && <button type="button" className="vp-guia-boton" onClick={consejo.alTocar}>{consejo.boton} <ArrowRight size={16} aria-hidden="true" /></button>}
              {ayuda}
            </span>
          </div>
          <button type="button" className="vp-guia-achicar" onClick={() => achicar(true)} aria-label="Achicar los consejos de Repuestín"><ChevronUp size={18} aria-hidden="true" /></button>
        </section>
      )}

      <header className="vp-cabeza">
        {Icono && <span className="vp-cabeza-icono"><Icono size={24} aria-hidden="true" /></span>}
        <div className="vp-cabeza-texto">
          <h2>{titulo || guia.nombre}</h2>
          <p>{bajada || guia.bajada}</p>
        </div>
        <div className="vp-cabeza-acciones">
          {achicado && (
            <button type="button" className="vp-repuestin-mini" onClick={() => achicar(false)} aria-label="Mostrar los consejos de Repuestín" title={consejo?.texto || 'Mostrar los consejos de Repuestín'}>
              <RepuestinAvatar size={34} />{consejo?.boton && <i aria-hidden="true" />}
            </button>
          )}
          {accion}
        </div>
      </header>

      {children}
      {guiaAbierta && <GuiaVista guia={guia} onCerrar={() => setGuiaAbierta(false)} />}
    </div>
  );
}
