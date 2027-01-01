import React, { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { History, MessageSquarePlus, SendHorizontal, Trash2, Wrench } from 'lucide-react';
import { listarRegistros, obtenerDeclaracion, obtenerDocumentos, obtenerRecomendaciones } from '../../services/garageApi';
import { borrarConversacion, conversarConRepuestin, guardarMensajes, listarConversaciones, nuevaConversacion, obtenerConversacionActual, reabrirConversacion } from '../../services/repuestinGarageApi';
import { arreglosDelDueno } from '../../utils/garage/declaracion';
import { fechaHoraLabel, ordenarPorUrgencia, vehiculoTitulo } from '../../utils/garage/garage';
import { botonesDeAccion, FUNCIONES_REPUESTIN, PREGUNTAS_EJEMPLO, responderRepuestin } from '../../utils/garage/intenciones';
import { consejoPieza, saludoRepuestin } from '../../utils/garage/repuestin';
import { lineasRepuestin, saludoCorto } from '../../utils/garage/texto-repuestin';
import { AYUDA_REPUESTIN } from '../../utils/garage/ayudas';
import { RepuestinAvatar, TypingDots } from '../assistant/AssistantBits';
import ConfirmDialog from '../ConfirmDialog';
import Contador from '../planes/Contador';
import { Aviso, Cargando, ErrorVista, HojaVista, sinMovimiento, Vacio } from '../vista';
import { Ayuda, K, MarcoAuto, mensajeDe, plural, useAccion } from './comun';
import { ICONO_TEMA } from './iconos';
import { TallerSugerido } from './Pieza';
import { useAcciones, usePermisos } from './useAcciones';

const TURNOS = 8;

/** Lo que dice Repuestín con su título, viñetas y negritas, como en el celular. */
function Respuesta({ texto }) {
  return lineasRepuestin(texto).map((linea, i) => {
    const trozos = linea.trozos.map((t, j) => (t.negrita ? <strong key={j}>{t.texto}</strong> : t.texto));
    if (linea.tipo === 'titulo') return <p key={i} className="ga-chat-titulo">{trozos}</p>;
    return <p key={i} className={linea.tipo === 'vineta' ? 'ga-chat-vineta' : undefined}>{trozos}</p>;
  });
}

function Anteriores({ id, onAbrir, onCerrar }) {
  const lista = useQuery({ queryKey: K.de(id, 'conversaciones'), queryFn: () => listarConversaciones(id) });
  const [borrar, setBorrar] = useState(null);
  const { ocupado, error, correr } = useAccion();
  return (
    <HojaVista titulo="Lo que hemos conversado" bajada="Abre una para seguir donde quedó." fijo={ocupado} onCerrar={onCerrar}>
      {lista.isPending ? <Cargando filas={2} /> : lista.error ? <ErrorVista onReintentar={lista.refetch}>{mensajeDe(lista.error)}</ErrorVista> : lista.data.length === 0 ? <Vacio icono={History} titulo="Todavía no hay conversaciones">Cuando converses con Repuestín, quedan guardadas aquí.</Vacio> : (
        <ul className="ga-lista">{lista.data.map((c) => <li key={c.id}><button type="button" className="ga-abrir" disabled={ocupado} onClick={() => correr(async () => onAbrir(await reabrirConversacion(c.id)))}><strong>{c.titulo || 'Conversación'}</strong><small>{[c.activa && 'La de ahora', fechaHoraLabel(c.updatedAt), plural(c.mensajes, 'mensaje', 'mensajes')].filter(Boolean).join(' · ')}</small></button><button type="button" className="vp-enlace is-peligro" aria-label={`Borrar ${c.titulo || 'conversación'}`} onClick={() => setBorrar(c)}><Trash2 size={18} aria-hidden="true" /></button></li>)}</ul>
      )}
      {error && !borrar && <Aviso tono="rojo">{error}</Aviso>}
      <ConfirmDialog isOpen={Boolean(borrar)} title="¿Borrar esta conversación?" message="No se puede recuperar." confirmLabel="Sí, borrarla" cancelLabel="Conservarla" isBusy={ocupado} error={borrar ? error : ''} onCancel={() => setBorrar(null)}
        onConfirm={async () => { if (await correr(async () => { await borrarConversacion(borrar.id); await lista.refetch(); if (borrar.activa) onAbrir({ mensajes: [] }, true); })) setBorrar(null); }} />
    </HojaVista>
  );
}

/** La conversación con Repuestín sobre un auto: lo dicho (guardado en el servidor), cómo preguntarle y cómo empezar otra o abrir una anterior. */
export function useChatRepuestin(id, { vehiculo, mantenciones }) {
  const [mensajes, setMensajes] = useState(null);
  const [pensando, setPensando] = useState(false);
  const permisos = usePermisos();
  const nueva = useAccion();
  const actual = useQuery({ queryKey: K.de(id, 'conversacion'), queryFn: () => obtenerConversacionActual(id), staleTime: 0, gcTime: 0, retry: 1 });
  const documentos = useQuery({ queryKey: K.de(id, 'documentos'), queryFn: () => obtenerDocumentos(id) });
  const declaracion = useQuery({ queryKey: K.de(id, 'declaracion'), queryFn: () => obtenerDeclaracion(id) });
  const registros = useQuery({ queryKey: K.de(id, 'registros-0'), queryFn: () => listarRegistros(id, 0) });

  const guardados = (c) => (c.mensajes || []).map((m) => ({ rol: m.rol, texto: m.texto, botones: m.rol === 'assistant' ? botonesDeAccion(m.accion, m.repuesto) : [] }));
  const dichos = mensajes ?? (actual.data ? guardados(actual.data) : []);
  const puede = (b) => (b.accion.tipo === 'falla' ? permisos.falla : b.accion.tipo === 'encargar' ? permisos.encargar : b.accion.tipo === 'buscar' ? permisos.buscar : true);
  const decir = async (dicho) => {
    const mensaje = dicho.trim().slice(0, 600);
    if (!mensaje || pensando || actual.isPending) return;
    const antes = dichos;
    const conPregunta = [...antes, { rol: 'user', texto: mensaje }];
    setMensajes(conPregunta);
    setPensando(true);
    const ia = await conversarConRepuestin({ mensaje, vehiculoId: id, historial: antes.slice(-TURNOS).map(({ rol, texto: t }) => ({ rol, texto: t })) });
    let respuesta;
    if (ia.estado === 'OK' && !ia.simulado && ia.texto) respuesta = { rol: 'assistant', texto: ia.texto, botones: botonesDeAccion(ia.accion, ia.repuesto), talleresPara: ia.accion === 'talleres' ? ordenarPorUrgencia(mantenciones)[0]?.codigo : undefined, accion: ia.accion, repuesto: ia.repuesto };
    else {
      const regla = responderRepuestin(mensaje, { vehiculo, mantenciones, documentos: documentos.data || [], declaracion: declaracion.data, arreglos: arreglosDelDueno(registros.data || []) });
      const primera = regla.botones[0]?.accion;
      respuesta = { rol: 'assistant', ...regla, accion: primera?.tipo || null, repuesto: primera?.repuesto || null };
    }
    setMensajes([...conPregunta, respuesta]);
    setPensando(false);
    guardarMensajes(id, [{ rol: 'user', texto: mensaje }, { rol: 'assistant', texto: respuesta.texto, accion: respuesta.accion, repuesto: respuesta.repuesto }]);
  };
  const empezar = () => nueva.correr(async () => { await nuevaConversacion(id); setMensajes([]); });
  return { dichos, pensando, cargando: actual.isPending, decir, puede, permisos, nueva, empezar, abrir: (c) => setMensajes(guardados(c)) };
}

function Chat({ id, detalle }) {
  const { vehiculo, mantenciones } = detalle;
  const [parametros] = useSearchParams();
  const pieza = mantenciones.find((m) => m.codigo === parametros.get('pieza'));
  const { dichos, pensando, cargando, decir: preguntar, puede, permisos, nueva, empezar, abrir } = useChatRepuestin(id, detalle);
  const [texto, setTexto] = useState('');
  const [anteriores, setAnteriores] = useState(false);
  const { ejecutar, capas } = useAcciones(vehiculo);
  const lista = useRef(null);
  const cuantos = dichos.length;
  useEffect(() => {
    const el = lista.current;
    if (cuantos) el?.scrollTo({ top: el.scrollHeight, behavior: sinMovimiento() ? 'auto' : 'smooth' });
  }, [cuantos, pensando]);
  const decir = (dicho) => { if (!dicho.trim() || pensando || cargando) return; setTexto(''); preguntar(dicho); };
  const ordenadas = ordenarPorUrgencia(mantenciones);
  const urgente = ordenadas.find((m) => m.estado === 'TOCA' || m.estado === 'VENCIDO') ?? ordenadas.find((m) => m.estado === 'PRONTO');
  const saludo = pieza ? `Estabas mirando ${pieza.nombre.toLowerCase()}. ${consejoPieza(pieza)} ¿Qué más quieres saber?` : saludoCorto(vehiculo, ordenadas, saludoRepuestin(vehiculo, mantenciones));

  return (
    <section className="ga-chat" aria-label="Conversación con Repuestín">
      <header><RepuestinAvatar size={46} /><div><strong className="ga-titulo-ayuda">Repuestín <Ayuda seccion="repuestin_asistente" titulo="Repuestín en tu Garage" parrafos={AYUDA_REPUESTIN} /></strong><small>Tu mecánico. Conoce tu {vehiculoTitulo(vehiculo)}.</small></div>
        <button type="button" className="vp-enlace" onClick={() => setAnteriores(true)}><History size={18} aria-hidden="true" /> Anteriores</button>
        {cuantos > 0 && <button type="button" className="vp-enlace" disabled={nueva.ocupado || pensando} onClick={empezar}><MessageSquarePlus size={18} aria-hidden="true" /> Nueva</button>}</header>
      <Contador clave="repuestin.mes" chico />
      <div className="ga-chat-lista" ref={lista} role="log" aria-live="polite" tabIndex={0}>
        <div className="ga-burbuja is-el"><Respuesta texto={saludo} />
          {!pieza && cuantos === 0 && <div className="ga-botones">{urgente && <button type="button" className="vp-boton is-suave" onClick={() => ejecutar({ tipo: 'inspeccionar', codigo: urgente.codigo })}>{`Ver ${urgente.nombre.toLowerCase()}`}</button>}<button type="button" className="vp-boton is-suave" onClick={() => decir(urgente ? '¿Qué hago primero?' : '¿Cómo ves mi auto?')}>{urgente ? '¿Qué hago primero?' : '¿Cómo ves mi auto?'}</button></div>}
        </div>
        {cuantos === 0 && !pensando && (
          <div className="ga-temas">{FUNCIONES_REPUESTIN.filter((f) => ({ falla: permisos.falla, encargar: permisos.encargar, buscar: permisos.buscar }[f.id] ?? true)).slice(0, 8).map((f) => { const Icono = ICONO_TEMA[f.id]; return <button key={f.id} type="button" onClick={() => decir(f.mensaje)}><Icono size={21} aria-hidden="true" /> {f.label}</button>; })}</div>
        )}
        {dichos.map((m, i) => (
          <div key={i} className={`ga-burbuja ${m.rol === 'user' ? 'is-yo' : 'is-el'}`}>
            {m.rol === 'user' ? <p>{m.texto}</p> : <Respuesta texto={m.texto} />}
            {m.botones?.filter(puede).length > 0 && <div className="ga-botones">{m.botones.filter(puede).map((b) => <button key={b.label} type="button" className="vp-boton is-suave" onClick={() => ejecutar(b.accion)}>{b.label}</button>)}</div>}
            {m.talleresPara && permisos.buscar && <TalleresEnChat id={id} codigo={m.talleresPara} permisos={permisos} acciones={ejecutar} />}
          </div>
        ))}
        {pensando && <div className="ga-burbuja is-el"><TypingDots /></div>}
      </div>
      {nueva.error && <Aviso tono="rojo">{nueva.error}</Aviso>}
      {cuantos === 0 && <div className="ga-chat-ejemplos" aria-label="Preguntas de ejemplo">{PREGUNTAS_EJEMPLO.slice(0, 5).map((p) => <button key={p.id} type="button" className="vp-chip" onClick={() => decir(p.pregunta)}>{p.pregunta}</button>)}</div>}
      <form onSubmit={(e) => { e.preventDefault(); decir(texto); }}>
        <label><span className="vp-solo-lector">Escríbele a Repuestín</span><input value={texto} maxLength={600} onChange={(e) => setTexto(e.target.value)} placeholder="Cuéntame qué le pasa a tu auto…" autoComplete="off" /></label>
        <button type="submit" disabled={!texto.trim() || pensando || cargando} aria-label="Enviar"><SendHorizontal size={21} aria-hidden="true" /></button>
      </form>
      <p className="ga-apoyo">Repuestín orienta, no reemplaza la revisión de un mecánico. Si el auto frena mal o se recalienta, no lo uses.</p>
      {anteriores && <Anteriores id={id} onCerrar={() => setAnteriores(false)} onAbrir={(c, sigue) => { abrir(c); if (!sigue) setAnteriores(false); }} />}
      {capas}
    </section>
  );
}

function TalleresEnChat({ id, codigo, permisos, acciones }) {
  const { data, isPending } = useQuery({ queryKey: K.de(id, `recomendaciones-${codigo}`), queryFn: () => obtenerRecomendaciones(id, codigo), staleTime: 5 * 60_000 });
  if (isPending) return <TypingDots />;
  if (!data?.talleres?.length) return null;
  return <ul className="ga-talleres">{data.talleres.slice(0, 3).map((t) => <TallerSugerido key={t.id} taller={t} onAgendar={permisos.agendar && t.puedeAgendar ? () => acciones({ tipo: 'agendar', tallerId: t.id, notas: `Revisar: ${data.nombre.toLowerCase()}` }) : null} />)}</ul>;
}

export default function Repuestin({ id }) {
  return (
    <MarcoAuto id={id} vista="repuestin" icono={Wrench} titulo="Repuestín, tu mecánico" bajada="Pregúntale lo que quieras de tu auto, como a un amigo que sabe."
      consejo={{ texto: 'Cuéntame qué suena, qué huele o qué luz se prendió. Mientras más detalles, mejor te oriento.' }}>
      {(detalle) => <Chat id={id} detalle={detalle} />}
    </MarcoAuto>
  );
}
