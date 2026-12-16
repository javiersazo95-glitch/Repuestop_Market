import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CarFront, CheckCircle2, Clock3, FileDown, HandCoins, HeartPulse, Loader2, Lock, MessageSquare, Wrench, XCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import ConfirmDialog from '../ConfirmDialog';
import { vehicleSalePath } from '../../routes/paths';
import { listarGarage } from '../../services/garageApi';
import { decidirOfertaDeVenta, fichaDeOferta, informeDeVenta, misOfertasEnviadas, miOfertaDeVenta, ofertarPorVenta, ofertasDeMisAvisos, retirarOfertaDeVenta } from '../../services/ventasApi';
import { haceCuanto } from '../../utils/comunidad';
import { selloSalud } from '../../utils/automotora';
import { fechaLarga } from '../../utils/garage/fechas';
import { vehiculoTitulo } from '../../utils/garage/garage';
import { esArreglo, tonoVida, vidaUtil } from '../../utils/garage/invitado';
import { kmTexto, precioTexto } from '../../utils/ventas';
import FotoAuto from '../garage/FotoAuto';
import { Anillo, Aviso, BarraVida, Cargando, Confeti, ErrorVista, Estado, HojaVista, Vacio } from '../vista';
import { AutoAdjunto, Quien, conPuntos, soloDigitos, useNormas, useRefrescarVentas } from './comun';

export const COLOR_TONO = { green: '#12945a', amber: '#c47a00', red: '#d6161d', blue: '#0F4EC2', neutral: '#64748b' };
const ESTADOS = {
  ACTIVA: { tono: 'ambar', icono: Clock3, VENDEDOR: 'Por responder', INTERESADO: 'Esperando respuesta' },
  ACEPTADA: { tono: 'verde', icono: CheckCircle2, VENDEDOR: 'La aceptaste', INTERESADO: 'Aceptada' },
  RECHAZADA: { tono: 'gris', icono: XCircle, VENDEDOR: 'La rechazaste', INTERESADO: 'No aceptada' },
};
/** En qué va una oferta, dicho para quien la recibe (VENDEDOR) o quien la hizo (INTERESADO). */
export function EstadoOferta({ estado = 'ACTIVA', lado }) {
  const e = ESTADOS[estado] || ESTADOS.ACTIVA;
  return <Estado tono={e.tono} icono={e.icono}>{e[lado]}</Estado>;
}

const contraPrecio = (monto, precio) => {
  if (!precio) return 'Tu aviso no tiene precio publicado';
  const pct = Math.round(((monto - precio) / precio) * 100);
  if (pct === 0) return `Es lo que pides: ${precioTexto(precio)}`;
  return `${Math.abs(pct)}% ${pct < 0 ? 'menos' : 'más'} de lo que pides (${precioTexto(precio)})`;
};

/** Aceptar o rechazar una oferta, con su confirmación. `pedir({ oferta, titulo }, 'ACEPTADA')` la abre. */
export function useDecidir() {
  const refrescar = useRefrescarVentas();
  const [pedido, setPedido] = useState(null);
  const [respuesta, setRespuesta] = useState('');
  const [fiesta, setFiesta] = useState(null);
  const { mutate, isPending, error, reset } = useMutation({
    mutationFn: () => decidirOfertaDeVenta(pedido.oferta.id, pedido.decision, respuesta.trim()),
    onSuccess: () => {
      if (pedido.decision === 'ACEPTADA') setFiesta(`oferta-${pedido.oferta.id}`);
      setPedido(null);
      refrescar();
    },
  });
  const acepta = pedido?.decision === 'ACEPTADA';
  const dialogo = (
    <>
      <Confeti clave={fiesta} />
      {pedido && (
        <ConfirmDialog isOpen title={acepta ? '¿Aceptar esta oferta?' : '¿Rechazar esta oferta?'} tone={acepta ? 'success' : 'danger'} isBusy={isPending} error={error?.message}
          message={acepta ? `${pedido.oferta.ofertante.nombre} ofreció ${precioTexto(pedido.oferta.monto)} por ${pedido.titulo}. No se cobra nada: se abre un chat para que coordinen.` : `Le avisaremos a ${pedido.oferta.ofertante.nombre}. Puede hacerte otra oferta.`}
          confirmLabel={acepta ? 'Sí, aceptar' : 'Sí, rechazar'} cancelLabel="Volver" onCancel={() => setPedido(null)} onConfirm={() => mutate()}>
          <label className="ve-dialogo-nota">Mensaje (opcional)<textarea rows={2} maxLength={300} value={respuesta} onChange={(e) => setRespuesta(e.target.value)} /></label>
        </ConfirmDialog>
      )}
    </>
  );
  return { pedir: (datos, decision) => { reset(); setRespuesta(''); setPedido({ ...datos, decision }); }, dialogo };
}

/** Una oferta que me hicieron, con el auto, cuánto es contra mi precio y los botones para responder. */
export function FichaRecibida({ oferta: o, aviso, conAviso = true, onDecidir, onVerFicha, onChat }) {
  const navigate = useNavigate();
  const espera = (o.estado ?? 'ACTIVA') === 'ACTIVA';
  return (
    <article className={`vp-ficha ve-oferta ${espera ? 'is-ambar' : ''}`}>
      {conAviso && <button type="button" className="ve-oferta-auto" onClick={() => navigate(vehicleSalePath(aviso.id))}><FotoAuto auto={aviso} /><b>{aviso.titulo}</b></button>}
      <div className="ve-oferta-monto"><strong>{precioTexto(o.monto)}</strong><EstadoOferta estado={o.estado} lado="VENDEDOR" /><small>{aviso.estado === 'VENDIDO' ? 'Este auto ya se vendió' : contraPrecio(o.monto, aviso.precio)}</small></div>
      <Quien autor={o.ofertante} detalle={`Hace ${haceCuanto(o.actualizadaEn)}`.replace('Hace ahora', 'Recién')} />
      {o.mensaje && <blockquote>{o.mensaje}</blockquote>}
      {o.vehiculo && <AutoAdjunto vehiculo={o.vehiculo} etiqueta="Ofrece su auto en parte de pago" ofertaId={o.id} onVerFicha={onVerFicha} />}
      {espera && aviso.estado !== 'VENDIDO' && (
        <div className="vp-ficha-acciones"><button type="button" className="vp-boton is-peligro" onClick={() => onDecidir({ oferta: o, titulo: aviso.titulo }, 'RECHAZADA')}>Rechazar</button><button type="button" className="vp-boton is-verde" onClick={() => onDecidir({ oferta: o, titulo: aviso.titulo }, 'ACEPTADA')}>Aceptar</button></div>
      )}
      {o.estado === 'ACEPTADA' && onChat && <div className="vp-ficha-acciones"><button type="button" className="vp-boton is-suave" onClick={onChat}><MessageSquare size={18} aria-hidden="true" /> Ir a los chats</button></div>}
    </article>
  );
}

/** Las ofertas por mis autos: primero las que esperan respuesta. */
export function OfertasRecibidas({ onChats, onPublicar }) {
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['ventas', 'ofertas', 'recibidas'], queryFn: ofertasDeMisAvisos });
  const [ficha, setFicha] = useState(null);
  const { pedir, dialogo } = useDecidir();
  if (isPending) return <Cargando texto="Cargando las ofertas…" />;
  if (isError) return <ErrorVista onReintentar={refetch} />;
  return (
    <>
      {data.length ? <div className="vp-lista is-doble">{data.map(({ oferta, aviso }) => <FichaRecibida key={oferta.id} oferta={oferta} aviso={aviso} onDecidir={pedir} onVerFicha={setFicha} onChat={onChats && (() => onChats())} />)}</div> : (
        <Vacio icono={HandCoins} titulo="Aún no te hacen ofertas" accion={onPublicar && <button type="button" className="vp-boton" onClick={onPublicar}>Vender un auto</button>}>Activa «También recibo ofertas» en tus avisos para que te propongan un precio.</Vacio>
      )}
      {ficha && <InformeVenta ofertaId={ficha} onCerrar={() => setFicha(null)} />}
      {dialogo}
    </>
  );
}

/** Las ofertas que hice por autos de otros. */
export function OfertasEnviadas({ onChats }) {
  const navigate = useNavigate();
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['ventas', 'ofertas', 'enviadas'], queryFn: misOfertasEnviadas });
  if (isPending) return <Cargando texto="Cargando tus ofertas…" />;
  if (isError) return <ErrorVista onReintentar={refetch} />;
  if (!data.length) return <Vacio icono={HandCoins} titulo="Aún no haces ofertas" accion={<button type="button" className="vp-boton" onClick={() => navigate('/comunidad/vehiculos')}>Ver autos en venta</button>}>En los avisos que reciben ofertas puedes proponer tu precio. Solo lo ve quien vende.</Vacio>;
  return (
    <div className="vp-lista is-doble">
      {data.map((o) => {
        const vendido = o.estadoAviso === 'VENDIDO' && o.estado !== 'ACEPTADA';
        return (
          <article key={o.ventaId} className={`vp-ficha ve-oferta ${o.estado === 'ACEPTADA' ? 'is-verde' : ''}`}>
            <button type="button" className="ve-oferta-auto" onClick={() => navigate(vehicleSalePath(o.ventaId))}><FotoAuto auto={o} /><b>{o.titulo}</b></button>
            <div className="ve-oferta-monto"><strong>{precioTexto(o.monto)}</strong>{vendido ? <Estado tono="gris">Ya se vendió</Estado> : <EstadoOferta estado={o.estado} lado="INTERESADO" />}<small>{o.precio == null ? 'El aviso no tiene precio publicado' : `Piden ${precioTexto(o.precio)}`}</small></div>
            {o.vendedor && <Quien autor={o.vendedor} detalle="Lo vende" />}
            {o.respuesta && <blockquote>{o.respuesta}</blockquote>}
            {o.vehiculo && <AutoAdjunto vehiculo={o.vehiculo} etiqueta="Ofreciste tu auto" />}
            <div className="vp-ficha-acciones">
              <button type="button" className="vp-boton is-suave" onClick={() => navigate(vehicleSalePath(o.ventaId, { seccion: 'ofertas' }))}>{o.estado === 'RECHAZADA' && !vendido ? 'Hacer otra oferta' : 'Ver el aviso'}</button>
              {o.conversacionId && <button type="button" className={`vp-boton ${o.estado === 'ACEPTADA' ? 'is-verde' : 'is-suave'}`} onClick={() => (onChats ? onChats(o.conversacionId) : navigate(vehicleSalePath(o.ventaId, { chat: o.conversacionId })))}><MessageSquare size={18} aria-hidden="true" /> Abrir el chat</button>}
            </div>
          </article>
        );
      })}
    </div>
  );
}

/** Hacer, cambiar o retirar mi oferta en el aviso de otro. Se puede sumar uno de mis autos. */
export function MiOferta({ ventaId, precio, quienVende, onChat }) {
  const refrescar = useRefrescarVentas();
  const { conNormas, hojaNormas } = useNormas();
  const [editando, setEditando] = useState(false);
  const [monto, setMonto] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [autoId, setAutoId] = useState(null);
  const [falta, setFalta] = useState(false);
  const [retirando, setRetirando] = useState(false);
  const { data: mia, isPending, isError, refetch } = useQuery({ queryKey: ['ventas', 'mi-oferta', ventaId], queryFn: () => miOfertaDeVenta(ventaId) });
  const formulario = !isPending && !isError && (!mia || editando);
  const { data: autos = [] } = useQuery({ queryKey: ['ventas', 'garage'], queryFn: listarGarage, enabled: formulario });
  const enviar = useMutation({ mutationFn: () => ofertarPorVenta(ventaId, Number(monto), mensaje.trim(), autoId), onSuccess: () => { setEditando(false); refrescar(); } });
  const retirar = useMutation({ mutationFn: () => retirarOfertaDeVenta(ventaId), onSuccess: () => { setRetirando(false); setEditando(false); setMonto(''); refrescar(); } });
  if (isPending) return <Cargando filas={1} />;
  if (isError) return <ErrorVista onReintentar={refetch} />;
  const editar = (conMonto) => { setMonto(conMonto ? String(Math.round(mia.monto)) : ''); setMensaje(conMonto ? mia.mensaje || '' : ''); setAutoId(mia.vehiculo?.garageVehiculoId ?? null); setEditando(true); };
  const decidida = mia?.estado === 'ACEPTADA' || mia?.estado === 'RECHAZADA';

  if (!formulario) {
    return (
      <div className="ve-mi-oferta">
        <div className="ve-oferta-monto"><strong>{precioTexto(mia.monto)}</strong><EstadoOferta estado={mia.estado} lado="INTERESADO" /><small>{mia.estado === 'ACEPTADA' ? 'Coordinen por el chat cómo seguir.' : mia.estado === 'RECHAZADA' ? 'Puedes hacer otra oferta.' : `La respuesta de ${quienVende} te llegará como aviso.`}</small></div>
        {mia.mensaje && <blockquote>{mia.mensaje}</blockquote>}
        {mia.respuesta && <blockquote><b>Te respondieron:</b> {mia.respuesta}</blockquote>}
        {mia.vehiculo && <AutoAdjunto vehiculo={mia.vehiculo} etiqueta="Ofreciste tu auto" />}
        <div className="vp-ficha-acciones">
          {decidida ? <button type="button" className="vp-boton is-suave" onClick={() => editar(false)}>Hacer otra oferta</button> : <><button type="button" className="vp-boton is-suave" onClick={() => editar(true)}>Cambiarla</button><button type="button" className="vp-enlace is-peligro" onClick={() => setRetirando(true)}>Retirarla</button></>}
          {mia.conversacionId && <button type="button" className="vp-boton is-verde" onClick={() => onChat(mia.conversacionId)}><MessageSquare size={18} aria-hidden="true" /> Abrir el chat</button>}
        </div>
        {retirando && <ConfirmDialog isOpen title="¿Retirar tu oferta?" message={`${quienVende.charAt(0).toUpperCase()}${quienVende.slice(1)} ya no la verá.`} confirmLabel="Sí, retirar" cancelLabel="Volver" isBusy={retirar.isPending} error={retirar.error?.message} onCancel={() => setRetirando(false)} onConfirm={() => retirar.mutate()} />}
      </div>
    );
  }
  return (
    <form className="ve-mi-oferta" onSubmit={(e) => { e.preventDefault(); if (!(Number(monto) > 0)) { setFalta(true); return; } conNormas(() => enviar.mutate()); }}>
      {hojaNormas}
      <label className="vp-campo ve-monto">¿Cuánto ofreces?<span><i aria-hidden="true">$</i><input inputMode="numeric" autoComplete="off" placeholder={precio ? conPuntos(String(Math.round(precio * 0.95))) : '8.000.000'} value={conPuntos(monto)} aria-invalid={falta || undefined} onChange={(e) => { setMonto(soloDigitos(e.target.value)); setFalta(false); }} /></span>{falta && <small className="is-mal" role="alert">Escribe cuánto ofreces.</small>}</label>
      {precio > 0 && <div className="ve-ideas" aria-label="Montos rápidos">{[0.95, 0.9].map((parte) => { const n = Math.round((precio * parte) / 10000) * 10000; return <button key={parte} type="button" className="vp-chip" aria-pressed={Number(monto) === n} onClick={() => setMonto(String(n))}>{precioTexto(n)}</button>; })}</div>}
      <label className="vp-campo">Mensaje (opcional)<textarea rows={2} maxLength={300} placeholder="Puedo verlo este fin de semana." value={mensaje} onChange={(e) => setMensaje(e.target.value)} /></label>
      {autos.length > 0 && (
        <fieldset className="ve-mis-autos"><legend>¿Das un auto en parte de pago? (opcional)</legend>
          {autos.map((auto) => <button key={auto.id} type="button" aria-pressed={autoId === auto.id} onClick={() => setAutoId(autoId === auto.id ? null : auto.id)}><FotoAuto auto={auto} /><b>{vehiculoTitulo(auto)}</b><small>{auto.anio}</small></button>)}
        </fieldset>
      )}
      <p className="ve-nota"><Lock size={16} aria-hidden="true" /> Es privada: solo la ven {quienVende} y tú. Ofrecer no te compromete a pagar nada.</p>
      {enviar.error && <Aviso tono="rojo">{enviar.error.message}</Aviso>}
      <div className="vp-ficha-acciones">{mia && <button type="button" className="vp-boton is-suave" onClick={() => setEditando(false)}>Cancelar</button>}<button type="submit" className="vp-boton" disabled={enviar.isPending}>{enviar.isPending ? <Loader2 className="spin" size={18} aria-hidden="true" /> : <HandCoins size={18} aria-hidden="true" />} {mia ? 'Guardar oferta' : 'Enviar oferta'}</button></div>
    </form>
  );
}

/** El historial del auto, sin nada legal: el de un aviso (`ventaId`) o el del auto que alguien ofreció (`ofertaId`). */
export function InformeVenta({ ventaId, ofertaId, onCerrar, onCerrado }) {
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ['ventas', 'informe', ventaId ?? `oferta-${ofertaId}`],
    queryFn: async () => { const c = await (ofertaId ? fichaDeOferta(ofertaId) : informeDeVenta(ventaId)); if (!c.acceso) onCerrado?.(c.solicitud); return c; },
  });
  const f = data?.ficha;
  const titulo = f ? [f.marca, f.modelo, f.anio].filter(Boolean).join(' ') : 'Historial del auto';
  const salud = selloSalud(f?.saludPuntaje ?? null);
  const arreglos = (f?.registros || []).filter(esArreglo);
  const imprimir = () => {
    document.body.classList.add('ve-imprimiendo');
    window.addEventListener('afterprint', () => document.body.classList.remove('ve-imprimiendo'), { once: true });
    window.print();
  };
  return (
    <HojaVista titulo={titulo} bajada="Cómo lo han cuidado, según su Garage en RepuesTop" ancha onCerrar={onCerrar} className="ve-informe"
      pie={f && <button type="button" className="vp-boton" onClick={imprimir}><FileDown size={18} aria-hidden="true" /> Imprimir o guardar en PDF</button>}>
      {isPending ? <Cargando /> : isError ? <ErrorVista onReintentar={refetch}>{error.message}</ErrorVista> : !f ? <Vacio icono={Lock} titulo="Su historial está cerrado">Puedes pedirle acceso a quien lo vende desde el aviso.</Vacio> : (
        <>
          <div className="ve-informe-cabeza">
            <FotoAuto auto={f} />
            <Anillo valor={f.saludPuntaje} color={COLOR_TONO[salud?.tone || 'neutral']} tamano={104} texto="de 100" etiqueta={f.saludPuntaje == null ? 'Salud sin datos' : `Salud ${f.saludPuntaje} de 100`} />
            <dl className="vp-datos">{[['Salud', salud?.label || 'Sin datos'], ['Kilómetros', kmTexto(f.kmActual) || 'Sin dato'], ['Combustible', f.combustible], ['Versión', f.version], ['Color', f.color]].filter(([, v]) => v).map(([t, v]) => <div key={t}><dt>{t}</dt><dd>{v}</dd></div>)}</dl>
          </div>
          <section className="vp-caja"><h3><HeartPulse size={20} aria-hidden="true" /> Cuánto le queda a cada pieza</h3>
            {f.mantenciones.length ? <ul className="ve-piezas">{f.mantenciones.map((m) => { const vida = vidaUtil(m); return <li key={m.codigo}><b>{m.nombre}</b><BarraVida valor={vida} color={COLOR_TONO[tonoVida(vida)]} etiqueta={vida == null ? `${m.nombre}: sin registro` : `${m.nombre}: le queda ${vida}%`} /><small>{vida == null ? 'Sin registro' : vida === 0 ? 'Toca cambiarla' : `${vida}%`}</small></li>; })}</ul> : <p>Su dueño aún no registra piezas.</p>}
          </section>
          <section className="vp-caja"><h3><Wrench size={20} aria-hidden="true" /> Lo que se le ha hecho</h3>
            {arreglos.length ? <ol className="ve-linea">{arreglos.map((r) => <li key={r.id}><b>{r.titulo || (r.tipo === 'MANTENCION' ? 'Mantención' : 'Reparación')}</b><small>{[fechaLarga(r.fecha), kmTexto(r.km)].filter(Boolean).join(' · ')}</small></li>)}</ol> : <p>Aún no hay mantenciones ni arreglos anotados.</p>}
          </section>
          <p className="ve-nota"><CarFront size={16} aria-hidden="true" /> Lo anota su dueño y los talleres de RepuesTop. Antes de comprar, hazlo revisar por un mecánico.</p>
        </>
      )}
    </HojaVista>
  );
}
