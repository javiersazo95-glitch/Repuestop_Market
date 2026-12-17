import React, { useEffect, useRef, useState } from 'react';
import HojaVista from '../../vista/HojaVista';
import { Boton, Tocable } from './Controles';
import Ico from './Ico';
import Txt from './Txt';

/** Icono ilustrado de la app (`public/iconos`). */
export const IconoApp = ({ nombre, s = 30 }) => <img className="ap-icono" src={`/iconos/${nombre}.webp`} width={s} height={s} alt="" loading="lazy" />;

/** Portada con su imagen completa y, si trae, el texto abajo sobre un degradado (`BannerSeccion`). `proporcion`: ancho / alto. */
export function Portada({ imagen, proporcion = 1836 / 857, icono, etiqueta, titulo, bajada, alt = '', posicion, children }) {
  return (
    <section className="ap-portada" style={{ aspectRatio: String(proporcion) }}>
      <img src={imagen} alt={alt} style={posicion ? { objectPosition: posicion } : undefined} />
      {titulo && <div className="ap-portada-texto">{etiqueta && <Txt v="overline" c="inverse">{icono && <Ico n={icono} s={12} />}{etiqueta}</Txt>}<Txt v="h3" as="h2" c="inverse">{titulo}</Txt>{bajada && <Txt v="caption" as="p" c="inverse">{bajada}</Txt>}</div>}
      {children}
    </section>
  );
}

/** Los accesos bajo una portada: icono ilustrado en un círculo y su nombre. `items`: { icono, texto, to, alTocar, nuevos }. */
export function FilaAccesos({ items, etiqueta }) {
  return (
    <nav className="ap-accesos" aria-label={etiqueta}>
      {items.map((a) => <Tocable key={a.texto} to={a.to} onClick={a.alTocar} aria-current={a.activo ? 'page' : undefined}><span><IconoApp nombre={a.icono} s={40} />{a.nuevos > 0 && <em className="ap-contador">{a.nuevos > 99 ? '99+' : a.nuevos}</em>}</span><Txt v="overline" w="700">{a.texto}</Txt></Tocable>)}
    </nav>
  );
}

/** Título de sección con su icono y, a la derecha, lo que se quiera. */
export function Titulo({ icono, color, children, derecha, chico }) {
  return <header className="ap-titulo">{icono && <Ico n={icono} s={chico ? 20 : 24} c={color} />}<Txt v={chico ? 'h3' : 'h2'} as="h2">{children}</Txt>{derecha && <div>{derecha}</div>}</header>;
}

/** Nada que mostrar: icono en círculo, qué pasa y qué se puede hacer (`EmptyState`). */
export function Vacio({ icono = 'file-tray-outline', titulo, children, accion }) {
  return <section className="ap-vacio"><i><Ico n={icono} s={32} /></i><Txt v="h3" as="h3" centro>{titulo}</Txt>{children && <Txt c="muted" as="p" centro>{children}</Txt>}{accion}</section>;
}

/** No se pudo cargar. */
export const Fallo = ({ titulo = 'No pudimos cargar esto', children = 'Puede ser tu conexión. Inténtalo otra vez.', onReintentar }) => <Vacio icono="cloud-offline-outline" titulo={titulo} accion={onReintentar && <Boton tipo="borde" icono="refresh" onClick={() => onReintentar()}>Reintentar</Boton>}>{children}</Vacio>;

/** Siluetas grises mientras carga (`ListRowSkeleton`). */
export const Cargando = ({ filas = 3, alto = 88 }) => <div className="ap-cargando" role="status" aria-label="Cargando">{Array.from({ length: filas }, (_, i) => <i key={i} style={{ height: alto }} />)}</div>;

/** Aviso en una tarjeta de color: `tono` como en Estado. */
export const Aviso = ({ tono = 'blue', icono = 'information-circle-outline', titulo, children, accion }) => <div className={`ap-aviso es-${tono}`} role={tono === 'red' ? 'alert' : undefined}><Ico n={icono} s={20} /><div>{titulo && <Txt v="strong" as="strong">{titulo}</Txt>}{children && <Txt v="caption" as="p">{children}</Txt>}{accion}</div></div>;

/**
 * Hoja que sube desde abajo. Se cierra con la X, tocando afuera, con Escape o con el gesto de volver del teléfono. `pie`: los botones.
 */
export function Hoja({ onCerrar, fijo, className = '', ...resto }) {
  const cerrar = useRef(null);
  cerrar.current = fijo ? null : onCerrar;
  useEffect(() => {
    if (typeof window.CloseWatcher !== 'function' || !window.matchMedia('(pointer: coarse)').matches) return undefined;
    const vigia = new window.CloseWatcher();
    vigia.onclose = () => cerrar.current?.();
    return () => vigia.destroy();
  }, []);
  return <HojaVista {...resto} fijo={fijo} onCerrar={onCerrar} className={`ap ap-hoja ${className}`} />;
}

/** Pregunta antes de hacer algo que no se deshace. */
export function Confirmar({ icono = 'help-circle-outline', titulo, texto, confirmar = 'Sí, continuar', peligro, ocupado, error, onConfirmar, onCerrar }) {
  return (
    <Hoja titulo={titulo} fijo={ocupado} onCerrar={onCerrar} icono={<i className={`ap-redondo ${peligro ? 'es-red' : 'es-blue'}`}><Ico n={icono} s={24} /></i>}
      pie={<><Boton tipo="borde" ancho disabled={ocupado} onClick={onCerrar}>Cancelar</Boton><Boton tipo={peligro ? 'peligro' : 'primario'} ancho cargando={ocupado} onClick={onConfirmar}>{confirmar}</Boton></>}>
      <Txt c="muted" as="p">{texto}</Txt>{error && <Txt v="caption" c="error" as="p" role="alert">{error}</Txt>}
    </Hoja>
  );
}

/** Menú que se abre junto a un botón «…». `opciones`: { icono, texto, to, alTocar, peligro }. */
export function MenuPuntos({ etiqueta = 'Más opciones', opciones, icono = 'ellipsis-horizontal', s = 20, className = '' }) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef(null);
  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => { if (!caja.current?.contains(e.target)) setAbierto(false); };
    const tecla = (e) => { if (e.key === 'Escape') { setAbierto(false); caja.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', tecla); };
  }, [abierto]);
  return (
    <div className={`ap-menu ${className}`} ref={caja}>
      <button type="button" aria-label={etiqueta} aria-expanded={abierto} onClick={() => setAbierto((v) => !v)}><Ico n={icono} s={s} /></button>
      {abierto && <div>{opciones.filter(Boolean).map((o) => <Tocable key={o.texto} to={o.to} className={o.peligro ? 'es-peligro' : ''} onClick={() => { setAbierto(false); o.alTocar?.(); }}><Ico n={o.icono} s={20} /><Txt>{o.texto}</Txt></Tocable>)}</div>}
    </div>
  );
}
