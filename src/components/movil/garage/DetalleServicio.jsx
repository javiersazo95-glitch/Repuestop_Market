import React, { useState } from 'react';
import { productPath, profilePath, profileOrderPath, storePath, workshopPath } from '../../../routes/paths';
import { formatKm } from '../../../utils/garage/garage';
import FotoAuto from '../../garage/FotoAuto';
import { Boton, Estado, Hoja, Ico, Tocable, Txt } from '../ui';
import { estadoDeCita, tipoDeCita } from './citas';
import { fechaRegistro } from './FichaPieza';
import { Foto, IconoSubcategoria } from './repuestosPieza';

const unidades = (n) => `${n ?? 1} ${(n ?? 1) === 1 ? 'unidad' : 'unidades'}`;

export const nombreCategoria = (codigo, nombres = {}) => nombres[codigo] ?? codigo.replace(/_/g, ' ').toLowerCase();

/** Las piezas que el taller dejó al día al cerrar la cita. */
export function CategoriasTaller({ nombres }) {
  if (!nombres.length) return null;
  return (
    <section className="af-aldia">
      <header><Ico n="m:calendar-check-outline" s={24} c="var(--bien)" /><div><Txt v="strong" as="h3">Categorías que registró el taller</Txt><Txt v="caption" c="muted" as="p">Su desgaste se reinició en tu Garage: quedaron al día.</Txt></div></header>
      <ul>{nombres.map((n) => <li key={n}><Ico n="checkmark-circle" s={16} /><Txt v="caption" w={700}>{n}</Txt></li>)}</ul>
    </section>
  );
}

const Resumen = ({ icono, titulo, children }) => <div className="af-resumen"><i className="af-cuadro"><Ico n={icono} s={20} /></i><div><Txt v="label" as="h3">{titulo}</Txt><Txt v="caption" c="muted" as="p">{children}</Txt></div></div>;

/** Una cita del auto armada como un servicio del historial. */
export function citaComoServicio(cita, logos, diagnosticos) {
  const estado = estadoDeCita(cita);
  const hecha = cita.status === 'accepted' && cita.resultAvailable && cita.result?.outcome === 'REALIZADA';
  const d = diagnosticos.find((x) => [x.citaId, x.citaArregloId].some((id) => String(id ?? '') === cita.id));
  return {
    item: {
      titulo: tipoDeCita(cita, diagnosticos).titulo, detalle: (hecha ? cita.result.detail : cita.notes) || null, km: null, fecha: cita.date, itemsMantencion: null, verificado: hecha,
      tallerId: Number(cita.tallerId) || null, tallerNombre: cita.tallerName, tallerImagenUrl: logos[cita.tallerId], diagnostico: d?.diagnostico, observaciones: d?.observaciones,
      repuestosSugeridos: d?.items.map((i) => ({ ...i, origen: i.estado === 'LO_TENGO' ? 'FUERA' : '' })),
    },
    cita: { id: cita.id, hecha, chat: cita.chatAvailable, subtitulo: hecha ? 'Trabajo realizado' : estado.largo, estado: hecha ? { texto: 'Finalizado', tono: 'green', icono: 'checkmark-circle' } : estado },
  };
}

/** El servicio de un taller (o una cita) a pantalla completa: el auto, qué se encontró y qué se hizo, los repuestos y quién lo hizo. */
export default function DetalleServicio({ item, cita, auto, nombres, onEscribir, onCerrar }) {
  const [abiertas, setAbiertas] = useState(true);
  const usados = item.repuestosSugeridos?.length ? item.repuestosSugeridos.map((r) => ({ ...r, fuera: r.origen === 'FUERA' })) : item.repuestos || [];
  const compradas = item.piezasCompradas || [];
  const enCurso = cita && !cita.hecha;
  const estado = cita?.estado || { texto: 'Finalizado', tono: 'green', icono: 'checkmark-circle' };
  return (
    <Hoja className="af-servicio" titulo={enCurso ? 'Tu cita' : 'Detalle del servicio'} bajada={cita?.subtitulo || 'Historial de mantenimiento'} onCerrar={onCerrar}
      pie={cita && <>{cita.chat && <Boton tipo="borde" ancho icono="chatbubbles-outline" onClick={onEscribir}>Escribir al taller</Boton>}<Boton ancho icono="calendar-outline" to={`${profilePath('mi_taller')}?cita=${cita.id}`}>Ver en mis citas</Boton></>}>
      <section className="af-caja af-servicio-auto">
        {auto && <FotoAuto auto={auto} />}
        <div><Txt v="strong" as="h3">{auto ? [auto.marca, auto.modelo].filter(Boolean).join(' ') || 'Vehículo' : item.titulo}</Txt>{auto && <Txt v="caption" c="muted">{[auto.anio, auto.patente].filter(Boolean).join(' · ')}</Txt>}<Txt v="caption" c="muted">{item.tallerNombre || 'Taller'}</Txt></div>
        <div><Estado tono={estado.tono} icono={estado.icono}>{estado.texto}</Estado><span className="af-sello"><Ico n="calendar-outline" s={16} c="var(--p)" /><Txt v="caption" c="muted">{fechaRegistro(item.fecha)}</Txt></span></div>
      </section>
      {(item.diagnostico || item.detalle) && <section className="af-caja af-dos">{item.diagnostico && <Resumen icono="m:engine-outline" titulo="Diagnóstico">{item.diagnostico}</Resumen>}{item.detalle && <Resumen icono={enCurso ? 'm:message-text-outline' : 'm:wrench-outline'} titulo={enCurso ? 'Tu mensaje al taller' : 'Trabajo realizado'}>{item.detalle}</Resumen>}</section>}
      {usados.length > 0 && (
        <section className="af-caja">
          <header className="af-resumen"><i className="af-cuadro"><Ico n="cube-outline" s={20} /></i><div><Txt v="strong" as="h3">{enCurso ? 'Repuestos del diagnóstico' : 'Repuestos utilizados'}</Txt><Txt v="caption" c="muted" as="p">Lo que pidió el taller</Txt></div><Txt v="caption" w={700} c="primary" className="af-total">Total: {usados.length}</Txt></header>
          <div className="af-desliza">
            {usados.map((r, i) => {
              const Caja = r.productoId ? Tocable : 'div';
              return <Caja key={`${r.nombre}${i}`} className="af-usado" {...(r.productoId ? { to: productPath({ id: r.productoId, titulo: r.nombre }) } : {})}>{r.imagenUrl ? <Foto src={r.imagenUrl}><IconoSubcategoria repuesto={r} s={52} /></Foto> : <IconoSubcategoria repuesto={r} s={52} />}<span><Txt v="caption" w={700}>{r.nombre}</Txt><Txt v="caption" c="primary" className="af-cantidad">{unidades(r.cantidad)}</Txt>{r.fuera && <Txt v="caption" c="muted">Comprado fuera</Txt>}</span></Caja>;
            })}
          </div>
        </section>
      )}
      {compradas.length > 0 && (
        <section className="af-compradas">
          <button type="button" aria-expanded={abiertas} onClick={() => setAbiertas((v) => !v)}><Ico n="cart-outline" s={20} /><Txt v="strong">Piezas compradas en RepuesTop ({compradas.length})</Txt><Ico n={abiertas ? 'chevron-up' : 'chevron-down'} s={20} /></button>
          {abiertas && compradas.map((p, i) => {
            const Pieza = p.productoId ? Tocable : 'div';
            const Tienda = p.tiendaId != null ? Tocable : 'div';
            return (
              <div key={`${p.productoId}-${i}`}>
                <Pieza className="af-resumen" {...(p.productoId ? { to: productPath({ id: p.productoId, titulo: p.nombre }), 'aria-label': `Ver ${p.nombre}` } : {})}>{p.imagenUrl ? <Foto src={p.imagenUrl}><IconoSubcategoria repuesto={p} s={48} /></Foto> : <IconoSubcategoria repuesto={p} s={48} />}<div><Txt v="caption" w={700}>{p.nombre}</Txt><Txt v="caption" c="muted">{unidades(p.cantidad)}</Txt></div></Pieza>
                {p.pedidoId != null && <Tocable className="af-ver" to={profileOrderPath(p.pedidoId)} aria-label={`Ver el pedido de ${p.nombre}`}>Ver pedido</Tocable>}
                {p.tienda && <Tienda className="af-tienda" {...(p.tiendaId != null ? { to: storePath({ id: p.tiendaId, nombre: p.tienda }), 'aria-label': `Ver el perfil de ${p.tienda}` } : {})}><Foto src={p.tiendaLogoUrl}><Ico n="storefront-outline" s={20} c="var(--p)" /></Foto><span><Txt v="label" c="muted">Comprado en</Txt><Txt v="caption" w={800}>{p.tienda}</Txt></span>{p.tiendaId != null && <Ico n="chevron-forward" s={16} c="var(--p)" />}</Tienda>}
              </div>
            );
          })}
        </section>
      )}
      <CategoriasTaller nombres={(item.itemsMantencion || []).map((c) => nombreCategoria(c, nombres))} />
      {item.km != null && <section className="af-caja af-resumen"><i className="af-cuadro"><Ico n="m:speedometer" s={20} /></i><div><Txt v="label">Kilometraje registrado por el taller</Txt><Txt v="strong">{formatKm(item.km)}</Txt></div></section>}
      {item.observaciones && <section className="af-caja"><Resumen icono="m:message-text-outline" titulo="Comentarios del taller">{item.observaciones}</Resumen></section>}
      <section className="af-caja af-quien">
        <Foto src={item.tallerImagenUrl}><Ico n="m:car-wrench" s={24} c="var(--p)" /></Foto>
        <div><Txt v="strong">{item.tallerNombre || 'Taller'}</Txt>{item.verificado && <span className="af-sello"><Ico n="checkmark-circle" s={16} c="var(--p)" /><Txt v="caption" c="muted">Taller verificado</Txt></span>}</div>
        {item.tallerId != null && <Tocable to={workshopPath(item.tallerId)} aria-label={`Ver perfil de ${item.tallerNombre || 'el taller'}`}><Txt v="caption" w={700}>Ver perfil</Txt><Ico n="chevron-forward" s={16} /></Tocable>}
      </section>
    </Hoja>
  );
}
