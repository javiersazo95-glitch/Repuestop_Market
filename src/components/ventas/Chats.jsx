import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CarFront, CheckCheck, ChevronRight, Loader2, Lock, MessagesSquare, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAutomotora } from '../../hooks/useAutomotora';
import { vehicleSalePath } from '../../routes/paths';
import { panelDeAutomotora } from '../../services/automotoraApi';
import { abrirChatDeVenta, chatsDeVenta, enviarMensajeDeVenta, leerChatDeVenta, ofrecerVehiculoEnChat } from '../../services/ventasApi';
import { haceCuanto } from '../../utils/comunidad';
import { lineaDatos, precioAvisoTexto, precioTexto } from '../../utils/ventas';
import FotoAuto from '../garage/FotoAuto';
import { Aviso, Cargando, ErrorVista, HojaVista, Vacio } from '../vista';
import { AceptarNormas, AutoAdjunto, Cara, EstadoAviso, useNormas, useYo } from './comun';
import { EstadoOferta, InformeVenta, useDecidir } from './Ofertas';

const hora = (iso) => new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
const dia = (iso) => {
  const fecha = new Date(iso);
  const hoy = new Date();
  if (fecha.toDateString() === hoy.toDateString()) return 'Hoy';
  hoy.setDate(hoy.getDate() - 1);
  return fecha.toDateString() === hoy.toDateString() ? 'Ayer' : fecha.toLocaleDateString('es-CL', { day: 'numeric', month: 'long' });
};
const FRASES = {
  INTERESADO: ['Hola, ¿sigue disponible?', '¿Cuándo lo puedo ver?', '¿Por qué lo vendes?'],
  VENDEDOR: ['Hola, sí, sigue disponible.', '¿Qué día te acomoda verlo?', 'Claro, te cuento.'],
};

function Mensaje({ m, otro }) {
  if (m.tipo === 'SISTEMA') return <li className="ve-msj is-sistema"><CheckCheck size={16} aria-hidden="true" /> {m.texto}</li>;
  return (
    <li className={`ve-msj ${m.propio ? 'is-mio' : ''}`}>
      <span className="vp-solo-lector">{m.propio ? 'Tú' : otro}:</span>
      {m.tipo === 'VEHICULO' && m.vehiculo ? (
        <Link className="ve-msj-auto" to={vehicleSalePath(m.vehiculo.ventaId)}><FotoAuto auto={m.vehiculo} /><span><b>{m.vehiculo.titulo}</b><small>{lineaDatos(m.vehiculo)}</small><strong>{precioAvisoTexto(m.vehiculo.precio)}</strong></span></Link>
      ) : <p>{m.texto}</p>}
      <time dateTime={m.creadoEn}>{hora(m.creadoEn)}</time>
    </li>
  );
}

function OfrecerOtro({ chat, onCerrar, onListo }) {
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['automotora', 'panel'], queryFn: panelDeAutomotora });
  const { mutate, isPending: enviando, variables, error } = useMutation({ mutationFn: (ventaId) => ofrecerVehiculoEnChat(chat.id, ventaId), onSuccess: () => { onListo(); onCerrar(); } });
  const autos = (data?.flota || []).filter((a) => a.aviso?.estado === 'ACTIVO' && a.aviso.id !== chat.ventaId);
  return (
    <HojaVista titulo="Ofrecer otro auto" bajada={`${chat.contraparte.nombre} lo verá como una ficha en el chat.`} onCerrar={onCerrar}>
      {isPending ? <Cargando filas={2} /> : isError ? <ErrorVista onReintentar={refetch} /> : !autos.length ? <Vacio icono={CarFront} titulo="No tienes otro auto publicado">Publica más autos de tu flota para ofrecerlos aquí.</Vacio> : (
        <div className="ve-elegir">{autos.map((a) => <button key={a.aviso.id} type="button" disabled={enviando} onClick={() => mutate(a.aviso.id)}><FotoAuto auto={a} /><span><b>{a.titulo}</b><small>{precioAvisoTexto(a.aviso.precio)}</small></span>{enviando && variables === a.aviso.id ? <Loader2 className="spin" size={18} /> : <ChevronRight size={18} aria-hidden="true" />}</button>)}</div>
      )}
      {error && <Aviso tono="rojo">{error.message}</Aviso>}
    </HojaVista>
  );
}

/**
 * Una conversación por un auto. Con `id` la retoma; con `ventaId` la abre. Se refresca cada 8 segundos solo mientras está a
 * la vista. `onVolver` muestra la flecha para volver a la lista (celular).
 */
export function Conversacion({ id: idInicial, ventaId, onVolver }) {
  const cliente = useQueryClient();
  const { esAutomotora } = useAutomotora();
  const { data: yo, isError: sinYo } = useYo();
  const { conNormas, hojaNormas } = useNormas();
  const faltanNormas = idInicial == null && yo && !yo.normasAceptadas;
  const [texto, setTexto] = useState('');
  const [ofreciendo, setOfreciendo] = useState(false);
  const [ficha, setFicha] = useState(null);
  const lista = useRef(null);
  const abierta = useQuery({ queryKey: ['ventas', 'abrir-chat', ventaId], queryFn: () => abrirChatDeVenta(Number(ventaId)), enabled: idInicial == null && (sinYo || Boolean(yo?.normasAceptadas)), staleTime: Infinity, gcTime: 0 });
  const id = idInicial ?? abierta.data?.chat.id;
  const clave = ['ventas', 'chat', Number(id)];
  const chat = useQuery({ queryKey: clave, queryFn: () => leerChatDeVenta(Number(id)), enabled: id != null, initialData: idInicial == null ? abierta.data : undefined, refetchInterval: 8000 });
  const d = chat.data;
  const cuantos = d?.mensajes.length ?? 0;

  // Leerla la deja al día: los contadores se vuelven a pedir.
  useEffect(() => {
    if (!d) return;
    cliente.invalidateQueries({ queryKey: ['ventas', 'chats'] });
    cliente.invalidateQueries({ queryKey: ['automotora', 'estado'] });
  }, [cuantos, Boolean(d)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { lista.current?.scrollTo({ top: lista.current.scrollHeight }); }, [cuantos, id]);

  const { mutate: enviar, isPending: enviando, error } = useMutation({
    mutationFn: (mensaje) => enviarMensajeDeVenta(Number(id), mensaje),
    onSuccess: (creado) => { setTexto(''); cliente.setQueryData(clave, (antes) => antes && { ...antes, mensajes: [...antes.mensajes.filter((m) => m.id !== creado.id), creado] }); },
  });
  const { pedir, dialogo } = useDecidir();

  if (faltanNormas) return <div className="ve-chat"><AceptarNormas /></div>;
  if (abierta.isError || (chat.isError && !d)) return <div className="ve-chat"><ErrorVista titulo="No pudimos abrir el chat" onReintentar={() => (abierta.isError ? abierta.refetch() : chat.refetch())}>{(abierta.error || chat.error).message}</ErrorVista></div>;
  if (!d) return <div className="ve-chat"><Cargando filas={3} texto="Abriendo el chat…" /></div>;
  const { chat: c, oferta, puedeEscribir } = d;
  const mandar = (event) => { event?.preventDefault(); if (texto.trim() && !enviando) conNormas(() => enviar(texto.trim())); };
  let ultimoDia = '';

  return (
    <section className="ve-chat" aria-label={`Chat con ${c.contraparte.nombre}`}>
      <header>
        {onVolver && <button type="button" className="ve-chat-volver" onClick={onVolver} aria-label="Volver a la lista"><ArrowLeft size={20} aria-hidden="true" /></button>}
        <Cara autor={c.contraparte} tamano={42} />
        <div><b>{c.contraparte.nombre}</b><small>{c.lado === 'INTERESADO' ? 'Vende este auto' : 'Le interesa tu auto'}</small></div>
        {c.estadoAviso === 'ELIMINADO' ? <span className="ve-chat-auto"><span><b>{c.titulo}</b><small>Aviso eliminado</small></span></span> : (
          <Link className="ve-chat-auto" to={vehicleSalePath(c.ventaId)}><FotoAuto auto={c} /><span><b>{c.titulo}</b><small>{precioAvisoTexto(c.precio)}</small></span></Link>
        )}
      </header>

      <div className="ve-chat-lista" ref={lista} tabIndex={0} role="log" aria-label="Mensajes">
        {oferta && (
          <article className="ve-chat-oferta">
            <small>{c.lado === 'INTERESADO' ? 'Ofreciste' : `${c.contraparte.nombre} ofreció`}</small>
            <strong>{precioTexto(oferta.monto)}</strong><EstadoOferta estado={oferta.estado} lado={c.lado} />
            {oferta.mensaje && <p>{oferta.mensaje}</p>}
            {oferta.vehiculo && <AutoAdjunto vehiculo={oferta.vehiculo} etiqueta={c.lado === 'INTERESADO' ? 'Ofreciste tu auto' : 'Ofrece su auto'} ofertaId={c.lado === 'VENDEDOR' ? oferta.id : undefined} onVerFicha={setFicha} />}
            {c.lado === 'VENDEDOR' && puedeEscribir && (oferta.estado ?? 'ACTIVA') === 'ACTIVA' && (
              <div className="vp-ficha-acciones"><button type="button" className="vp-boton is-peligro" onClick={() => pedir({ oferta, titulo: c.titulo }, 'RECHAZADA')}>Rechazar</button><button type="button" className="vp-boton is-verde" onClick={() => pedir({ oferta, titulo: c.titulo }, 'ACEPTADA')}>Aceptar</button></div>
            )}
          </article>
        )}
        {cuantos === 0 && <p className="ve-chat-vacio"><MessagesSquare size={30} aria-hidden="true" />{c.lado === 'INTERESADO' ? 'Pregunta lo que quieras o coordina para verlo.' : 'Aún no hay mensajes. Saluda tú primero.'}</p>}
        <ul>
          {d.mensajes.map((m) => {
            const suDia = dia(m.creadoEn);
            const nuevoDia = suDia !== ultimoDia;
            ultimoDia = suDia;
            return <React.Fragment key={m.id}>{nuevoDia && <li className="ve-msj-dia">{suDia}</li>}<Mensaje m={m} otro={c.contraparte.nombre} /></React.Fragment>;
          })}
        </ul>
      </div>

      {error && <Aviso tono="rojo">{error.message}</Aviso>}
      {puedeEscribir ? (
        <form onSubmit={mandar}>
          <div className="ve-frases">
            {esAutomotora && c.lado === 'VENDEDOR' && <button type="button" className="vp-chip ve-ofrecer" onClick={() => conNormas(() => setOfreciendo(true))}><CarFront size={16} aria-hidden="true" /> Ofrecer otro auto</button>}
            {cuantos < 3 && FRASES[c.lado].map((frase) => <button key={frase} type="button" className="vp-chip" onClick={() => setTexto(frase)}>{frase}</button>)}
          </div>
          <div className="ve-escribir">
            <textarea rows={1} maxLength={2000} value={texto} placeholder="Escribe un mensaje" aria-label="Escribe un mensaje" onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) mandar(e); }} />
            <button type="submit" disabled={!texto.trim() || enviando} aria-label="Enviar">{enviando ? <Loader2 className="spin" size={20} aria-hidden="true" /> : <Send size={20} aria-hidden="true" />}</button>
          </div>
        </form>
      ) : <p className="ve-chat-cerrado"><Lock size={17} aria-hidden="true" /> Esta conversación ya no recibe mensajes.</p>}

      {ofreciendo && <OfrecerOtro chat={c} onCerrar={() => setOfreciendo(false)} onListo={() => chat.refetch()} />}
      {ficha && <InformeVenta ofertaId={ficha} onCerrar={() => setFicha(null)} />}
      {dialogo}{hojaNormas}
    </section>
  );
}

/** La conversación en una ventana, para abrirla desde el aviso. */
export function HojaChat({ onCerrar, ...chat }) {
  return <HojaVista titulo="Conversación" ancha onCerrar={onCerrar} className="ve-hoja-chat"><Conversacion {...chat} /></HojaVista>;
}

/** Mis conversaciones: la lista y, al lado, la que está abierta. `lado`: VENDEDOR (por mis autos) o INTERESADO (por los de otros); sin él, todas. */
export default function Chats({ lado, vacio, inicial = null }) {
  const [abierto, setAbierto] = useState(inicial);
  const lados = lado ? [lado] : ['VENDEDOR', 'INTERESADO'];
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['ventas', 'chats', lado || 'todos'], refetchInterval: 30_000,
    queryFn: async () => (await Promise.all(lados.map((l) => chatsDeVenta(l)))).flat().sort((a, b) => b.ultimoMensajeEn.localeCompare(a.ultimoMensajeEn)),
  });
  useEffect(() => { if (abierto == null && data?.length && window.matchMedia('(min-width: 900px)').matches) setAbierto(data[0].id); }, [data, abierto]);
  if (isPending) return <Cargando texto="Cargando tus chats…" />;
  if (isError) return <ErrorVista onReintentar={refetch} />;
  if (!data.length) return vacio || <Vacio icono={MessagesSquare} titulo="Aún no tienes conversaciones">Cuando escribas o te escriban por un auto, el chat aparecerá aquí.</Vacio>;
  const actual = data.some((c) => c.id === abierto) ? abierto : null;
  return (
    <div className={`ve-chats ${actual ? 'is-abierto' : ''}`}>
      <ul aria-label="Conversaciones">
        {data.map((c) => (
          <li key={c.id}>
            <button type="button" className={c.noLeidos ? 'is-nuevo' : ''} aria-current={c.id === actual || undefined} onClick={() => setAbierto(c.id)}>
              <span className="ve-chats-foto"><FotoAuto auto={c} /><Cara autor={c.contraparte} tamano={28} /></span>
              <span><b>{c.contraparte.nombre}</b><small>{c.titulo}{!lado && (c.lado === 'VENDEDOR' ? ' · tu auto' : '')}</small><em>{c.ultimoTexto || 'Sin mensajes todavía'}</em></span>
              <span className="ve-chats-lado"><time>{haceCuanto(c.ultimoMensajeEn)}</time>{c.noLeidos > 0 ? <i aria-label={`${c.noLeidos} sin leer`}>{c.noLeidos}</i> : c.estadoAviso === 'VENDIDO' && <EstadoAviso estado="VENDIDO" />}</span>
            </button>
          </li>
        ))}
      </ul>
      {actual ? <Conversacion key={actual} id={actual} onVolver={() => setAbierto('lista')} /> : <p className="ve-chats-elige"><MessagesSquare size={34} aria-hidden="true" /> Elige una conversación</p>}
    </div>
  );
}
