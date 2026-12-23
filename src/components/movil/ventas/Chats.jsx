import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useAutomotora } from '../../../hooks/useAutomotora';
import { ROUTES, vehicleSalePath } from '../../../routes/paths';
import { panelDeAutomotora } from '../../../services/automotoraApi';
import { ofrecerVehiculoEnChat } from '../../../services/ventasApi';
import { fichaCortaFlota } from '../../../utils/automotora';
import { haceCuanto } from '../../../utils/comunidad';
import { kmTexto, precioAvisoTexto, precioTexto } from '../../../utils/ventas';
import InformeEnChat from '../../informes/InformeEnChat';
import { useDecidir } from '../../ventas/Ofertas';
import useConversacion from '../../ventas/useConversacion';
import { Cargando, Contador, Estado, Fallo, Hoja, Ico, PantallaApp, Tocable, Txt, Vacio } from '../ui';
import { Decidir } from './Ofertas';
import { Adjunto, Cita, Foto, Normas, Pregunta, Quien } from './piezas';

const hora = (iso) => new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
const ESTADO = { ACTIVA: { INTERESADO: 'Esperando respuesta', VENDEDOR: 'Por responder', tono: 'amber' }, ACEPTADA: { INTERESADO: 'Aceptada', VENDEDOR: 'Aceptada', tono: 'green' }, RECHAZADA: { INTERESADO: 'No aceptada', VENDEDOR: 'Rechazada', tono: 'neutral' } };
const frenteAlPrecio = (monto, precio, vendedor) => {
  if (!precio) return vendedor ? 'Tu aviso recibe solo ofertas' : 'El aviso no publica precio';
  const pct = Math.round(((monto - precio) / precio) * 100);
  return `${pct === 0 ? 'Igual a' : `${Math.abs(pct)} % ${pct < 0 ? 'bajo' : 'sobre'}`} lo publicado · ${vendedor ? 'pides' : 'piden'} ${precioTexto(precio)}`;
};

/** Una conversación en la lista (`FilaChatVenta`): con quién, por qué auto, lo último que se dijo y cuántos faltan por leer. */
export const FilaChat = ({ chat: c, onAbrir }) => (
  <button type="button" className="ap-carta av-fila-chat" aria-label={`Chat con ${c.contraparte.nombre} por ${c.titulo}${c.noLeidos > 0 ? `, ${c.noLeidos} sin leer` : ''}`} onClick={() => onAbrir(c.id)}>
    <Foto auto={c} ancho={72} />
    <span><span className="av-linea"><Txt v="strong" l={1} className="av-crece">{c.contraparte.nombre}</Txt><Txt v="overline" c="subtle">{haceCuanto(c.ultimoMensajeEn)}</Txt></span><Txt v="caption" c="muted" l={1}>{c.titulo}</Txt><span className="av-linea"><Txt v="caption" w={c.noLeidos > 0 ? 700 : undefined} l={1} className="av-crece">{c.ultimoTexto ?? 'Sin mensajes todavía'}</Txt><Contador n={c.noLeidos} /></span></span>
  </button>
);

function VehiculoOfrecido({ m }) {
  const v = m.vehiculo;
  const ruta = vehicleSalePath(v.ventaId);
  return (
    <li className={`av-ofrecido ${m.propio ? 'es-mio' : ''}`}>
      <Txt v="overline" c="primary"><Ico n="m:car-side" s={16} /> {m.propio ? 'Ofreciste este vehículo' : 'Te ofrecen este vehículo'}</Txt>
      <Tocable to={ruta} className="av-ficha" aria-label={`Ver ficha de ${v.titulo}`}><Foto auto={v} ancho={88} className="con-fondo" /><span><Txt v="strong" l={2} className="av-marino">{v.titulo}</Txt><Txt v="caption" c="muted" l={1}>{[v.anio, kmTexto(v.km), v.combustible].filter(Boolean).join(' · ')}</Txt><Txt v="price" c="primary">{precioAvisoTexto(v.precio)}</Txt>{v.estado && v.estado !== 'ACTIVO' && <Estado chico tono={v.estado === 'VENDIDO' ? 'neutral' : 'amber'}>{v.estado === 'VENDIDO' ? 'Vendido' : 'Pausado'}</Estado>}</span></Tocable>
      <Tocable to={ruta} className="av-ver-ficha"><Ico n="m:file-document-outline" s={20} /> Ver ficha</Tocable>
      <Txt v="overline" c="muted">{hora(m.creadoEn)}</Txt>
    </li>
  );
}

function Mensaje({ m, otro }) {
  if (m.tipo === 'VEHICULO' && m.vehiculo) return <VehiculoOfrecido m={m} />;
  if (m.tipo === 'SISTEMA') return <li className="av-sistema"><Ico n="checkmark-circle" s={16} /><Txt v="caption">{m.texto}</Txt></li>;
  return <li className={`av-burbuja ${m.propio ? 'es-mia' : ''}`}><span className="sr-only">{m.propio ? 'Tú' : otro}: </span><Txt as="p">{m.texto}</Txt><Txt v="overline" as="time" dateTime={m.creadoEn}>{hora(m.creadoEn)}</Txt></li>;
}

/** La oferta que originó el negocio, al comienzo del chat (`OfertaEnChat`). */
function OfertaEnChat({ oferta: o, chat, onDecidir, ocupado }) {
  const vendedor = chat.lado === 'VENDEDOR';
  const estado = o.estado ?? 'ACTIVA';
  return (
    <article className="av-oferta-chat">
      <header className="av-linea"><i><Ico n="m:tag-text-outline" s={20} /></i><Txt v="label" w={700} c="primary" l={1} className="av-crece">{vendedor ? 'Oferta recibida' : 'Tu oferta'}</Txt><Estado chico tono={ESTADO[estado].tono}>{ESTADO[estado][chat.lado]}</Estado></header>
      <div className="av-grupo es-junto"><Txt v="price">{precioTexto(o.monto)}</Txt><Txt v="caption" c="muted">{frenteAlPrecio(o.monto, chat.precio, vendedor)}</Txt></div>
      {vendedor && <Quien autor={o.ofertante} detalle={`Ofertó ${haceCuanto(o.actualizadaEn)}`} s={34} />}
      {o.mensaje && <Cita titulo={vendedor ? 'Su mensaje' : 'Tu mensaje'}>{o.mensaje}</Cita>}
      {o.vehiculo && <Adjunto vehiculo={o.vehiculo} etiqueta={vendedor ? 'Adjuntó su vehículo' : 'Adjuntaste tu vehículo'} ofertaId={vendedor ? o.id : undefined} />}
      {o.respuesta && <Cita titulo={vendedor ? 'Respondiste' : 'Te respondieron'}>{o.respuesta}</Cita>}
      {vendedor ? estado === 'ACTIVA' && onDecidir && <Decidir ocupado={ocupado} aceptar="Aceptar oferta" onDecidir={onDecidir} /> : <Txt v="caption" c="subtle">Enviada {haceCuanto(o.actualizadaEn)}</Txt>}
    </article>
  );
}

/** La automotora ofrece en el chat otro de sus vehículos publicados. */
function OfrecerVehiculo({ chat, onCerrar, onListo }) {
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['automotora', 'panel'], queryFn: panelDeAutomotora });
  const { mutate, isPending: enviando, variables, error } = useMutation({ mutationFn: (ventaId) => ofrecerVehiculoEnChat(chat.id, ventaId), onSuccess: () => { onListo(); onCerrar(); } });
  const autos = (data?.flota || []).filter((a) => a.aviso?.estado === 'ACTIVO' && a.aviso.id !== chat.ventaId);
  return (
    <Hoja titulo="Ofrecer un vehículo" bajada="Elige uno de tus vehículos publicados. Le llega como tarjeta con su ficha." fijo={enviando} onCerrar={onCerrar}>
      {isPending ? <Cargando filas={2} /> : isError ? <Fallo titulo="No pudimos cargar tu flota" onReintentar={refetch} /> : !autos.length ? <Vacio icono="car-outline" titulo="No tienes otros vehículos publicados">Publica más vehículos desde tu Flota para ofrecerlos aquí.</Vacio> : (
        <div className="av-ofrecer">{autos.map((a) => <button key={a.aviso.id} type="button" disabled={enviando} aria-label={`Ofrecer ${a.titulo}`} onClick={() => mutate(a.aviso.id)}><Foto auto={a} ancho={72} className="con-fondo" /><span><Txt v="strong" l={1} className="av-marino">{a.titulo}</Txt><Txt v="caption" c="muted" l={1}>{fichaCortaFlota(a)}</Txt><Txt v="label" w={700} c="primary">{precioAvisoTexto(a.aviso.precio)}</Txt></span>{enviando && variables === a.aviso.id ? <span className="ap-giro" /> : <em><Ico n="send" s={16} /> Ofrecer</em>}</button>)}</div>
      )}
      {error && <Txt v="caption" c="error" role="alert">{error.message}</Txt>}
    </Hoja>
  );
}

/** La pantalla mide lo que deja libre el teclado del teléfono: así el campo para escribir queda siempre a la vista. */
function useAltoVisible(caja) {
  useLayoutEffect(() => {
    const vista = window.visualViewport;
    if (!vista) return undefined;
    const medir = () => { if (!caja.current) return; caja.current.style.height = `${vista.height}px`; caja.current.style.top = `${vista.offsetTop}px`; };
    medir();
    vista.addEventListener('resize', medir);
    vista.addEventListener('scroll', medir);
    document.body.classList.add('av-chat-abierto');
    return () => { vista.removeEventListener('resize', medir); vista.removeEventListener('scroll', medir); document.body.classList.remove('av-chat-abierto'); };
  }, [caja]);
}

/**
 * La conversación a pantalla completa (`app/comunidad/venta-chat.tsx`). Con `id` la retoma; con `ventaId` la abre. `onVolver` la cierra. Trae su
 * propia `PantallaApp`: se dibuja en vez de la pantalla que la abrió.
 */
export default function PantallaChat({ onVolver, ...cual }) {
  const { esAutomotora } = useAutomotora();
  const { d, cuantos, texto, setTexto, conNormas, hojaNormas, yo, faltanNormas, fallo, refrescar, mandar, enviando, error } = useConversacion(cual);
  const [ofreciendo, setOfreciendo] = useState(false);
  const { pedir, ocupado, dialogo } = useDecidir(Pregunta);
  const caja = useRef(null);
  const lista = useRef(null);
  const campo = useRef(null);
  useAltoVisible(caja);
  const alFinal = () => lista.current?.scrollTo({ top: lista.current.scrollHeight });
  useEffect(() => {
    alFinal();
    // Con el teclado abierto la lista se acorta: se mantiene lo último a la vista.
    const vigia = new ResizeObserver(alFinal);
    if (lista.current) vigia.observe(lista.current);
    return () => vigia.disconnect();
  }, [cuantos, Boolean(d)]); // eslint-disable-line react-hooks/exhaustive-deps
  // El campo crece con lo escrito, hasta 120 px.
  useLayoutEffect(() => { const c = campo.current; if (c) { c.style.height = 'auto'; c.style.height = `${Math.min(120, c.scrollHeight + 2)}px`; } }, [texto]);

  const c = d?.chat;
  const aviso = c && <><Foto auto={c} ancho={64} /><span><Txt v="strong" l={1}>{c.titulo}</Txt><Txt v="price">{c.estadoAviso === 'ELIMINADO' ? 'Aviso eliminado' : precioAvisoTexto(c.precio)}</Txt></span></>;
  return (
    <div className="av-fija" ref={caja}>
      <PantallaApp titulo={c?.contraparte.nombre ?? 'Chat'} volver={ROUTES.vehicles} onVolver={onVolver} className="av-chat">
        {faltanNormas ? <div className="av-chat-lista"><Normas yo={yo} /></div> : fallo ? <Fallo titulo="No pudimos abrir el chat" onReintentar={refrescar}>{fallo.message}</Fallo> : !d ? <div className="av-chat-lista"><Cargando filas={3} alto={64} /></div> : (
          <>
            {c.estadoAviso === 'ELIMINADO' ? <div className="av-chat-aviso">{aviso}</div> : <Tocable to={vehicleSalePath(c.ventaId)} className="av-chat-aviso" aria-label={`Ver aviso de ${c.titulo}`}>{aviso}<Ico n="chevron-forward" s={20} c="var(--gris)" /></Tocable>}
            <div className="av-chat-lista" ref={lista} tabIndex={0} role="log" aria-label="Mensajes">
              <InformeEnChat chat={c} oferta={d.oferta} />
              {d.oferta && <OfertaEnChat oferta={d.oferta} chat={c} ocupado={ocupado === d.oferta.id} onDecidir={d.puedeEscribir ? (decision) => pedir({ oferta: d.oferta, titulo: c.titulo }, decision) : undefined} />}
              {cuantos === 0 ? <div className="av-chat-vacio"><Ico n="chatbubble-ellipses-outline" s={32} c="var(--gris)" /><Txt v="strong" centro>{c.lado === 'INTERESADO' ? `Escríbele a ${c.contraparte.nombre}` : 'Aún no hay mensajes'}</Txt><Txt v="caption" c="muted" centro>Pregunta por el vehículo, coordina una visita o una prueba de manejo.</Txt></div>
                : <ul>{d.mensajes.map((m) => <Mensaje key={m.id} m={m} otro={c.contraparte.nombre} />)}</ul>}
            </div>
            {d.puedeEscribir ? (
              <form className="av-redactar" onSubmit={mandar}>
                {error && <Txt v="caption" c="error" role="alert">{error.message}</Txt>}
                {esAutomotora && c.lado === 'VENDEDOR' && <button type="button" className="av-pildora" onClick={() => conNormas(() => setOfreciendo(true))}><Ico n="car-sport-outline" s={20} /> Ofrecer vehículo</button>}
                <div><textarea ref={campo} rows={1} maxLength={2000} enterKeyHint="send" aria-label="Escribe un mensaje" placeholder="Escribe un mensaje..." value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) mandar(e); }} /><button type="submit" aria-label="Enviar mensaje" disabled={!texto.trim() || enviando}>{enviando ? <span className="ap-giro" /> : <Ico n="send" s={20} />}</button></div>
              </form>
            ) : <p className="av-cerrado"><Ico n="lock-closed-outline" s={16} /><Txt v="caption" c="muted">Esta conversación ya no admite mensajes.</Txt></p>}
            {ofreciendo && <OfrecerVehiculo chat={c} onCerrar={() => setOfreciendo(false)} onListo={refrescar} />}
            {dialogo}{hojaNormas}
          </>
        )}
      </PantallaApp>
    </div>
  );
}
