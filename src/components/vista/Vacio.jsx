import React from 'react';
import { AlertTriangle, Inbox, SearchX } from 'lucide-react';

/** Nada que mostrar: por qué, y qué hacer. `accion` es el botón. */
export default function Vacio({ icono: Icono = Inbox, titulo, children, accion }) {
  return (
    <div className="vp-vacio">
      <span><Icono size={30} aria-hidden="true" /></span>
      <h3>{titulo}</h3>
      {children && <p>{children}</p>}
      {accion}
    </div>
  );
}

/** La búsqueda o los filtros no dejaron nada. */
export function SinResultados({ que = 'resultados', onLimpiar }) {
  return (
    <Vacio icono={SearchX} titulo={`No encontramos ${que}`} accion={onLimpiar && <button type="button" className="vp-boton is-suave" onClick={onLimpiar}>Ver todo de nuevo</button>}>
      Prueba con otra palabra o quita los filtros.
    </Vacio>
  );
}

/** No se pudo cargar. */
export function ErrorVista({ children = 'Puede ser tu conexión. Inténtalo otra vez.', titulo = 'No pudimos cargar esto', onReintentar }) {
  return (
    <div role="alert">
      <Vacio icono={AlertTriangle} titulo={titulo} accion={onReintentar && <button type="button" className="vp-boton" onClick={onReintentar}>Reintentar</button>}>{children}</Vacio>
    </div>
  );
}

/** Siluetas mientras carga. */
export function Cargando({ filas = 3, texto = 'Cargando…' }) {
  return (
    <div className="vp-cargando" role="status">
      <span className="vp-solo-lector">{texto}</span>
      {Array.from({ length: filas }, (_, i) => <div key={i} aria-hidden="true"><i /><span><b /><b /><b /></span></div>)}
    </div>
  );
}
