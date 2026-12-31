import React, { useId, useState } from 'react';
import { profilePath } from '../../../routes/paths';
import { resolveMediaUrl } from '../../../services/api';
import { mensajeDe, useAuto } from '../../garage/comun';
import FotoAuto from '../../garage/FotoAuto';
import { Cargando, Fallo, Hoja, Ico, PantallaApp, Txt } from '../ui';
import '../../../styles/movil-garage-llave.css';

/** Pantalla del Garage con las separaciones de 12 px de la app. */
export const Pantalla = ({ className = '', ...resto }) => <PantallaApp {...resto} className={`al ${className}`} />;

/** Pantalla de una función de un auto: espera sus datos y avisa si no se pudo abrir. `children` recibe el detalle. */
export function PantallaAuto({ id, deLista, children, ...pantalla }) {
  const { data, error, isPending, refetch } = useAuto(id, deLista);
  return <Pantalla volver={profilePath('garage')} {...pantalla}>{data ? children(data) : isPending ? <Cargando /> : <Fallo titulo="No pudimos cargar el vehículo" onReintentar={refetch}>{mensajeDe(error)}</Fallo>}</Pantalla>;
}

/** Banner completo, de borde a borde; el texto ya viene en la imagen. */
export const Banner = ({ imagen, alt, alto = 856, children }) => <div className="al-banner" style={{ aspectRatio: `1836 / ${alto}` }}><img src={`/garage/${imagen}.webp`} alt={alt} />{children}</div>;

const iniciales = (nombre) => { const p = String(nombre || '').trim().split(/\s+/).filter(Boolean); return `${p[0]?.[0] || ''}${p.length > 1 ? p.at(-1)[0] : ''}`.toUpperCase(); };

/** Foto de una persona o un negocio; sin ella, sus iniciales en azul (`Avatar`). */
export function Rostro({ src, nombre, s = 40 }) {
  const [rota, setRota] = useState(false);
  const url = resolveMediaUrl(src);
  return <span className="al-rostro" style={{ width: s, height: s, fontSize: Math.round(s * 0.38) }} aria-hidden="true">{url && !rota ? <img src={url} alt="" onError={() => setRota(true)} /> : iniciales(nombre) || <Ico n="person" s={Math.round(s * 0.5)} />}</span>;
}

/** La foto de un auto sin recuadro, al ancho pedido (`VehicleImage`). */
export const FotoLibre = ({ auto, ancho }) => <span className="al-foto" style={{ width: ancho }}><FotoAuto auto={auto} alt="" /></span>;

/** «i» que solo explica algo. */
export function Explica({ titulo, parrafos, className = '' }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <button type="button" className={`al-explica ${className}`} aria-label={`Más información: ${titulo}`} onClick={() => setAbierta(true)}><Ico n="information-circle-outline" s={18} /></button>
      {abierta && <Hoja titulo={titulo} onCerrar={() => setAbierta(false)}>{parrafos.map((p) => <Txt key={p} as="p">{p}</Txt>)}</Hoja>}
    </>
  );
}

/** Selector angosto dibujado como el de la app; debajo hay un `select` de verdad. */
export function Selector({ etiqueta, opciones, valor, onCambiar, placeholder = 'Selecciona...', mal, id, className = '' }) {
  return (
    <span className={`al-selector ${valor ? '' : 'esta-vacio'} ${className}`}>
      <span aria-hidden="true">{opciones.find((o) => o.value === valor)?.label || placeholder}</span><Ico n="chevron-down" s={16} />
      <select id={id} aria-label={etiqueta} aria-invalid={mal || undefined} value={valor} onChange={(e) => onCambiar(e.target.value)}><option value="" disabled>{placeholder}</option>{opciones.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
    </span>
  );
}

/** El box del garage con el auto estacionado (`BoxGarage`). */
export function BoxAuto({ auto, children }) {
  const id = useId();
  return (
    <div className="al-box">
      <svg viewBox="0 0 358 180" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}p`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0A2149" /><stop offset="1" stopColor="#0D3A8A" /></linearGradient>
          <radialGradient id={`${id}l`} cx="50%" cy="0%" r="1" gradientTransform="translate(.225 0) scale(.55 .85)"><stop offset="0" stopColor="#FFE496" stopOpacity=".22" /><stop offset="1" stopColor="#FFE496" stopOpacity="0" /></radialGradient>
          <radialGradient id={`${id}b`}><stop offset="0" stopColor="#3D8BFF" stopOpacity=".55" /><stop offset="1" stopColor="#3D8BFF" stopOpacity="0" /></radialGradient>
        </defs>
        <rect width="358" height="180" fill={`url(#${id}p)`} />
        {[0, 10, 20, 30, 40].map((y) => <rect key={y} y={y} width="358" height="4" fill="rgba(255,255,255,.05)" />)}
        <rect y="140.4" width="358" height="39.6" fill="#071934" />
        <g stroke="rgba(124,196,255,.16)">{Array.from({ length: 9 }, (_, i) => <line key={i} x1={358 * (0.3 + i * 0.05)} y1="140.4" x2={358 * (-0.2 + i * 0.175)} y2="180" />)}<line y1="140.4" x2="358" y2="140.4" strokeWidth="1.5" /></g>
        <rect width="358" height="180" fill={`url(#${id}l)`} />
        <ellipse cx="179" cy="144.4" rx="157.5" ry="14" fill={`url(#${id}b)`} />
      </svg>
      <FotoAuto auto={auto} alt="" perezosa={false} />
      {children}
    </div>
  );
}
