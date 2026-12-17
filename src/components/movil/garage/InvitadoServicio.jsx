import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { productPath, storePath } from '../../../routes/paths';
import { resolveMediaUrl } from '../../../services/api';
import { fechaCorta } from '../../../utils/garage/documentacion';
import { formatKm } from '../../../utils/garage/garage';
import FotoAuto from '../../garage/FotoAuto';
import { Ico, Tocable, Txt } from '../ui';
import { Pildora } from './InvitadoPiezas';

const unidades = (n) => `${n ?? 1} ${(n ?? 1) === 1 ? 'unidad' : 'unidades'}`;

/** Foto de un repuesto, una tienda o un taller; si no tiene o no carga, su icono. */
function Foto({ url, icono, s, redonda }) {
  const [rota, setRota] = useState(false);
  const src = resolveMediaUrl(url);
  return <span className={`ai-foto ${redonda ? 'es-redonda' : ''}`} style={{ width: s, height: s }}>{src && !rota ? <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setRota(true)} /> : <Ico n={icono} s={s * 0.5} c="var(--p)" />}</span>;
}
const Nota = ({ icono, titulo, children }) => <div className="ai-resumido"><i><Ico n={icono} s={20} c="var(--p)" /></i><p><Txt v="label">{titulo}</Txt><Txt v="caption" c="muted">{children}</Txt></p></div>;

/** El servicio de un taller a pantalla completa: el vehículo, qué se encontró y qué se hizo, los repuestos y quién lo hizo. */
export default function InvitadoServicio({ ficha, registro: r, onCerrar, onTaller }) {
  const caja = useRef(null);
  const cerrar = useRef(onCerrar);
  cerrar.current = onCerrar;
  const [abiertas, setAbiertas] = useState(true);
  useEffect(() => {
    const antes = document.activeElement;
    caja.current?.focus();
    const tecla = (e) => {
      if (e.key === 'Escape') cerrar.current();
      if (e.key !== 'Tab') return;
      const focos = [...caja.current.querySelectorAll('a[href], button')];
      const salta = e.shiftKey ? [focos[0], caja.current].includes(document.activeElement) : document.activeElement === focos.at(-1);
      if (salta) { e.preventDefault(); (e.shiftKey ? focos.at(-1) : focos[0])?.focus(); }
    };
    document.addEventListener('keydown', tecla);
    document.body.classList.add('vp-hoja-abierta');
    return () => { document.removeEventListener('keydown', tecla); document.body.classList.remove('vp-hoja-abierta'); antes?.focus?.(); };
  }, []);
  const usados = r.repuestosSugeridos?.length ? r.repuestosSugeridos : r.repuestos ?? [];
  const compradas = r.piezasCompradas ?? [];
  const alDia = (r.itemsMantencion ?? []).map((c) => ficha.mantenciones.find((m) => m.codigo === c)?.nombre ?? c.replace(/_/g, ' ').toLowerCase());
  return createPortal(
    <div className="ap ai-servicio" role="dialog" aria-modal="true" aria-label="Detalle del servicio" tabIndex={-1} ref={caja}>
      <header><button type="button" onClick={onCerrar} aria-label="Volver"><Ico n="chevron-back" s={20} /></button><div><Txt v="h2">Detalle del servicio</Txt><Txt v="caption" as="p">Historial de mantenimiento</Txt></div></header>
      <div className="ai-servicio-cuerpo">
        <section className="ai-servicio-auto"><span><FotoAuto auto={ficha} /></span><div><Txt v="strong">{[ficha.marca, ficha.modelo].filter(Boolean).join(' ') || 'Vehículo'}</Txt><Txt v="caption" c="muted">{[ficha.anio, ficha.patente].filter(Boolean).join(' · ')}</Txt><Txt v="caption" c="muted">{r.tallerNombre ?? 'Taller'}</Txt></div><div><Pildora estado="bien" icono="checkmark-circle">Finalizado</Pildora><Txt v="caption" c="muted"><Ico n="calendar-outline" s={16} c="var(--p)" /> {fechaCorta(r.fecha)}</Txt></div></section>
        {(r.diagnostico || r.detalle) && <section className="ai-servicio-dos">{r.diagnostico && <Nota icono="m:engine-outline" titulo="Diagnóstico">{r.diagnostico}</Nota>}{r.detalle && <Nota icono="m:wrench-outline" titulo="Trabajo realizado">{r.detalle}</Nota>}</section>}
        {usados.length > 0 && (
          <section><div className="ai-resumido es-centro"><i><Ico n="cube-outline" s={20} c="var(--p)" /></i><p><Txt v="strong">Repuestos utilizados</Txt><Txt v="caption" c="muted">Lo que pidió el taller</Txt></p><Pildora estado="azul">Total: {usados.length}</Pildora></div>
            <ul className="ai-usados">{usados.map((u, i) => { const Caja = u.productoId ? Tocable : 'div'; return <li key={`${u.nombre}-${i}`}><Caja {...(u.productoId ? { to: productPath(u.productoId) } : {})}><Foto url={u.imagenUrl} icono="cube-outline" s={52} /><span><Txt v="caption" w="700">{u.nombre}</Txt><Pildora estado="azul">{unidades(u.cantidad)}</Pildora>{u.origen === 'FUERA' && <Txt v="caption" c="muted">Comprado fuera</Txt>}</span></Caja></li>; })}</ul></section>
        )}
        {compradas.length > 0 && (
          <section className="ai-compradas"><button type="button" aria-expanded={abiertas} onClick={() => setAbiertas(!abiertas)}><Ico n="cart-outline" s={20} /><Txt v="strong">Piezas compradas en RepuesTop ({compradas.length})</Txt><Ico n={abiertas ? 'chevron-up' : 'chevron-down'} s={20} /></button>
            {abiertas && compradas.map((p, i) => {
              const Pieza = p.productoId ? Tocable : 'div';
              const Tienda = p.tiendaId ? Tocable : 'div';
              return <div key={`${p.productoId}-${i}`}><Pieza {...(p.productoId ? { to: productPath(p.productoId) } : {})}><Foto url={p.imagenUrl} icono="cube-outline" s={48} /><span><Txt v="caption" w="700">{p.nombre}</Txt><Txt v="caption" c="muted">{unidades(p.cantidad)}</Txt></span></Pieza>{p.tienda && <Tienda className="ai-comprado-en" {...(p.tiendaId ? { to: storePath(p.tiendaId) } : {})}><Foto redonda url={p.tiendaLogoUrl} icono="storefront-outline" s={36} /><span><Txt v="label" c="muted">Comprado en</Txt><Txt v="caption" w="800">{p.tienda}</Txt></span>{p.tiendaId && <Ico n="chevron-forward" s={16} c="var(--p)" />}</Tienda>}</div>;
            })}</section>
        )}
        {alDia.length > 0 && <section className="ai-categorias"><div><Ico n="m:calendar-check-outline" s={24} c="var(--bien)" /><p><Txt v="strong">Categorías que registró el taller</Txt><Txt v="caption" c="muted">Su desgaste se reinició en su Garage: quedaron al día.</Txt></p></div><ul>{alDia.map((n) => <li key={n}><Ico n="checkmark-circle" s={16} /><Txt v="caption" w="700">{n}</Txt></li>)}</ul></section>}
        {r.km != null && <section><div className="ai-resumido es-centro"><i><Ico n="m:speedometer" s={20} c="var(--p)" /></i><p><Txt v="label">Kilometraje registrado por el taller</Txt><Txt v="strong">{formatKm(r.km)}</Txt></p></div></section>}
        {r.observaciones && <section><Nota icono="m:message-text-outline" titulo="Comentarios del taller">{r.observaciones}</Nota></section>}
        <section className="ai-servicio-taller"><Foto redonda url={r.tallerImagenUrl} icono="m:car-wrench" s={56} /><div><Txt v="strong">{r.tallerNombre ?? 'Taller'}</Txt>{r.verificado && <Txt v="caption" c="muted"><Ico n="checkmark-circle" s={16} c="var(--p)" /> Taller verificado</Txt>}</div>{r.tallerId != null && <button type="button" onClick={() => onTaller(r.tallerId)} aria-label={`Ver perfil de ${r.tallerNombre ?? 'el taller'}`}><Txt v="caption" w="700">Ver perfil</Txt><Ico n="chevron-forward" s={16} /></button>}</section>
      </div>
    </div>,
    document.body,
  );
}
