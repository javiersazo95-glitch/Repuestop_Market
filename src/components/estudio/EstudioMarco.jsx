import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, Eye, Loader2, Save, Undo2, X, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import ConfirmDialog from '../ConfirmDialog';
import EstudioRepuestin from '../tienda-estudio/EstudioRepuestin';
import EstudioSecciones from '../tienda-estudio/EstudioSecciones';
import '../../styles/tienda-personalizada.css';
import '../../styles/assistant.css';
import '../../styles/assistant-visibility.css';
import '../../styles/tienda-estudio.css';
import '../../styles/tienda-datos.css';
import '../../styles/estudio-cuenta.css';

/**
 * El diseño de «Mi tienda: datos y diseño» para los otros perfiles (`MisDatosPerfil` y `MiTallerPersonalizar`): Repuestín,
 * los mosaicos por grupo, una sección a la vez (`children`), la vista previa y la barra de guardar. `estudio` viene de `useEstudio`.
 *
 * - `porGuardar`: ids de las secciones con cambios sin guardar.
 * - `vista`: { titulo, enlace: { to, texto }, contenido }.
 * - `otras`: lo que se hace en otra parte, [{ texto, Icono, onClick, peligro }].
 */
export default function EstudioMarco({
  estudio, grupos, secciones, estados, textos, porGuardar, avance, medida, textosAvance, consejo, ocupado, guardando, error, vista, otras = [], vuelta = 0,
  onAccion, onGuardar, onDescartar, descarte, className = '', children,
}) {
  const { raizRef, panelRef, seccion, abrir, tocar, fiesta, viendoHoja, setViendoHoja } = estudio;
  const [descartando, setDescartando] = useState(false);
  const pendientes = porGuardar.length;
  const actual = secciones.find(({ id }) => id === seccion);
  const { Icono } = actual;

  useEffect(() => {
    if (!viendoHoja) return undefined;
    const alPresionar = (evento) => { if (evento.key === 'Escape') setViendoHoja(false); };
    document.addEventListener('keydown', alPresionar);
    return () => document.removeEventListener('keydown', alPresionar);
  }, [viendoHoja, setViendoHoja]);

  // Cerrar la pestaña con algo a medias pregunta antes.
  useEffect(() => {
    if (!pendientes) return undefined;
    const avisar = (evento) => evento.preventDefault();
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [pendientes]);

  const atender = (propuesta) => {
    if (propuesta.ir === 'guardar') { onGuardar(); return; }
    if (secciones.some(({ id }) => id === propuesta.ir)) abrir(propuesta.ir);
    onAccion?.(propuesta);
  };
  // Ya está en la sección que propone: el botón queda solo si además hace algo.
  const visible = consejo.ir === seccion && !consejo.hace ? { texto: consejo.texto } : consejo;
  const enlace = vista.enlace && <Link to={vista.enlace.to}>{vista.enlace.texto} <ExternalLink size={14} aria-hidden="true" /></Link>;

  return (
    <div className={`te-estudio td ec ${className}`} ref={raizRef}>
      <EstudioRepuestin avance={avance} consejo={visible} fiesta={fiesta} ocupado={ocupado} medida={medida} textos={textosAvance} onAccion={atender} />
      <div className="td-grupos">
        {grupos.map(({ id: grupo, titulo }) => {
          const suyas = secciones.filter((s) => s.grupo === grupo);
          return (
            <section key={grupo}>
              <h3>{titulo}</h3>
              <EstudioSecciones secciones={suyas} abierta={seccion} etiqueta={titulo} onAbrir={tocar}
                estados={{ ...estados, ...Object.fromEntries(porGuardar.map((id) => [id, 'pendiente'])) }}
                textos={{ ...textos, ...Object.fromEntries(porGuardar.map((id) => [id, 'Sin guardar'])) }} />
            </section>
          );
        })}
      </div>

      <div className="te-cuerpo">
        <section className="te-panel" ref={panelRef} style={{ '--tono': actual.tono }} aria-labelledby="ec-titulo">
          <header key={`titulo-${seccion}`}>
            <i><Icono size={24} aria-hidden="true" /></i>
            <div>
              <h3 id="ec-titulo">{actual.titulo}</h3>
              <p>{actual.detalle}</p>
            </div>
            {actual.alMomento && <span className="te-al-momento"><Zap size={13} aria-hidden="true" /> {actual.alMomento}</span>}
          </header>
          <div key={`contenido-${seccion}-${vuelta}`} className="te-contenido">{children}</div>
        </section>

        <aside className="te-lado" aria-label="Vista previa">
          <header><span><i aria-hidden="true" /> {vista.titulo}</span>{enlace}</header>
          {vista.contenido}
          <small>Versión reducida. Toca una parte para editarla.</small>
        </aside>
      </div>

      {otras.length > 0 && (
        <nav className="td-otras" aria-label="Se hace en otra vista">
          <strong>¿Buscas otra cosa?</strong>
          {otras.map(({ texto, Icono: Otro, onClick, peligro }) => (
            <button key={texto} type="button" className={peligro ? 'is-peligro' : undefined} onClick={onClick}><Otro size={16} aria-hidden="true" /> {texto}</button>
          ))}
        </nav>
      )}

      <div className={`te-barra ${pendientes > 0 || error ? 'is-visible' : ''}`}>
        {error ? <p className="pt-mensaje error" role="alert">{error}</p>
          : pendientes > 0 && <p><b key={pendientes}>{pendientes}</b> <span>{pendientes === 1 ? 'cambio' : 'cambios'} <em>sin guardar</em></span></p>}
        <button type="button" className="pt-boton te-ver" onClick={() => setViendoHoja(true)}><Eye size={18} aria-hidden="true" /> Ver <span>cómo queda</span></button>
        {pendientes > 0 && (
          <>
            <button type="button" className="pt-boton te-descartar" onClick={() => setDescartando(true)} disabled={ocupado} aria-label="Descartar los cambios"><Undo2 size={17} aria-hidden="true" /> <span>Descartar</span></button>
            <button type="button" className="pt-boton principal te-publicar" onClick={onGuardar} disabled={ocupado}>
              {guardando ? <Loader2 size={18} className="spin" /> : <Save size={18} aria-hidden="true" />} {guardando ? 'Guardando…' : <>Guardar <span>cambios</span></>}
            </button>
          </>
        )}
      </div>

      {viendoHoja && createPortal(
        <div className="pt-fondo" onClick={() => setViendoHoja(false)}>
          <div className="te-hoja" role="dialog" aria-modal="true" aria-label={vista.titulo} onClick={(e) => e.stopPropagation()}>
            <header>
              <strong>{vista.titulo}</strong>
              {enlace}
              <button type="button" className="pt-cerrar" autoFocus onClick={() => setViendoHoja(false)} aria-label="Cerrar"><X size={20} /></button>
            </header>
            {vista.contenido}
          </div>
        </div>,
        document.body,
      )}

      <ConfirmDialog isOpen={descartando} title="¿Descartar los cambios?" message={descarte}
        confirmLabel="Sí, descartar" cancelLabel="Seguir editando"
        onConfirm={() => { onDescartar(); setDescartando(false); }} onCancel={() => setDescartando(false)} />
    </div>
  );
}
