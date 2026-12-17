import React, { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { garagePath, workshopPath } from '../../../routes/paths';
import { listarConversaciones, borrarConversacion, reabrirConversacion } from '../../../services/repuestinGarageApi';
import { obtenerRecomendaciones } from '../../../services/garageApi';
import { formatCLP } from '../../../utils/garage/base';
import { faltanteLabel, fechaHoraLabel, ordenarPorUrgencia, vehiculoTitulo } from '../../../utils/garage/garage';
import { FUNCIONES_REPUESTIN, PREGUNTAS_EJEMPLO } from '../../../utils/garage/intenciones';
import { consejoPieza, saludoRepuestin } from '../../../utils/garage/repuestin';
import { RepuestinAvatar } from '../../assistant/AssistantBits';
import { K, mensajeDe, plural, useAccion } from '../../garage/comun';
import { useChatRepuestin } from '../../garage/Repuestin';
import { useAcciones } from '../../garage/useAcciones';
import { Confirmar, Ico, Tocable, Txt } from '../ui';
import { Ayuda } from './comunes';
import { Banner, PantallaAuto } from './piezasLlave';

/* Iconos que llegan desde las utilidades, para el generador de `iconosApp.js`: 'm:oil' 'm:car-brake-alert' 'm:car-battery' 'm:coolant-temperature' */

const AYUDA = [
  'Repuestín es tu mecánico dentro del Garage. Conoce el estado de cada pieza de tu auto y te lo explica en simple.',
  'Escríbele lo que notas ("ruido al frenar", "se calienta") o toca una de sus funciones: te dice qué revisar, dónde llevarlo, qué repuesto comprar y te deja todo listo para registrar una falla o encargar un repuesto.',
  'Fuera del Garage, Repuestín sigue siendo tu asistente de compras.',
];

/** Las preguntas de ejemplo, con el texto corto de la app. */
const CORTA = { aceite: '¿Cuándo cambio el aceite?', frenos: '¿Cómo sé si fallan los frenos?', recalienta: '¿Qué hago si se recalienta?' };

/** El saludo de la app: la pieza en negrita y sin mandar a tocar el auto, que aquí no se ve. */
function saludoCorto(vehiculo, ordenadas, texto) {
  const urgentes = ordenadas.filter((m) => m.estado === 'TOCA' || m.estado === 'VENCIDO');
  const nombre = vehiculoTitulo(vehiculo);
  if (urgentes.length) return `Le eché un ojo a tu ${nombre}: **${urgentes[0].nombre.toLowerCase()}** necesita atención (${faltanteLabel(urgentes[0]).toLowerCase()})${urgentes.length > 1 ? ` y ${plural(urgentes.length - 1, 'cosa', 'cosas')} más` : ''}.`;
  const pronto = ordenadas.find((m) => m.estado === 'PRONTO');
  return pronto ? `Tu ${nombre} anda bien. Lo próximo es **${pronto.nombre.toLowerCase()}**: ${faltanteLabel(pronto).toLowerCase()}. Te aviso cuando toque.` : texto;
}

const negritas = (linea) => linea.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((t, i) => (/^\*\*.+\*\*$/.test(t) ? <b key={i}>{t.slice(2, -2)}</b> : t.replace(/\*\*/g, '')));

/** La respuesta con su título («## »), viñetas («- ») y negritas; cualquier otra marca se limpia (`TextoRepuestin`). */
function Respuesta({ texto }) {
  return texto.replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean).map((linea, i) => {
    const titulo = linea.match(/^#{1,6}\s+(.+)$/);
    if (titulo) return <Txt key={i} v="strong" c="primary" as="p">{titulo[1].replace(/\*\*/g, '')}</Txt>;
    const vineta = linea.match(/^(?:[-*•]|\d+[.)])\s+(.+)$/);
    return <Txt key={i} as="p" className={vineta ? 'al-vineta' : ''}>{negritas(vineta ? vineta[1] : linea)}</Txt>;
  });
}

const Pildora = ({ children, ...resto }) => <button type="button" className="al-pildora" {...resto}><Txt v="caption" w={700}>{children}</Txt><Ico n="arrow-forward" s={16} /></button>;

const Suyo = ({ children, className = '' }) => <div className="al-suyo"><RepuestinAvatar size={32} /><div className={className}>{children}</div></div>;

/** Tres talleres para esa pieza, dentro de la respuesta. */
function Talleres({ id, codigo }) {
  const { data, isPending } = useQuery({ queryKey: K.de(id, `recomendaciones-${codigo}`), queryFn: () => obtenerRecomendaciones(id, codigo), staleTime: 5 * 60_000 });
  if (isPending) return <Txt v="caption" c="muted" as="p">Buscando talleres…</Txt>;
  if (!data?.talleres?.length) return <Txt v="caption" c="muted" as="p">Aún no hay talleres acreditados para eso cerca. Puedes registrar la falla y te avisamos cuando alguien la tome.</Txt>;
  return data.talleres.slice(0, 3).map((t) => <Tocable key={t.id} to={workshopPath(t.id)} className="al-taller"><Ico n="construct" s={20} c="var(--p)" /><span><Txt v="caption" w={700} l={1}>{t.nombre}</Txt><Txt v="caption" c="muted" l={1}>{t.comuna}</Txt><Txt v="caption" c="muted" l={1}>{t.precioDesde ? `Desde ${formatCLP(t.precioDesde)}` : t.motivo || 'Precio a cotizar'}</Txt></span><Txt v="caption" w={700} c="primary">{t.puedeAgendar ? 'Agendar' : 'Ver'}</Txt></Tocable>);
}

/** Las conversaciones que quedaron guardadas con este auto: retomar o borrar. */
function Anteriores({ id, ocupado, onAbrir }) {
  const lista = useQuery({ queryKey: K.de(id, 'conversaciones'), queryFn: () => listarConversaciones(id) });
  const [borrar, setBorrar] = useState(null);
  const accion = useAccion();
  const viejas = lista.data?.filter((c) => !c.activa);
  return (
    <section className="al-anteriores" aria-label="Conversaciones anteriores">
      {lista.isPending ? <Txt v="caption" c="muted" as="p">Cargando…</Txt> : lista.error ? <Txt v="caption" c="error" as="p">{mensajeDe(lista.error)}</Txt> : viejas.length === 0 ? <Txt v="caption" c="muted" as="p">Aún no tienes conversaciones anteriores con este auto.</Txt>
        : <ul>{viejas.map((c) => <li key={c.id}><button type="button" disabled={ocupado || accion.ocupado} onClick={() => accion.correr(async () => onAbrir(await reabrirConversacion(c.id)))}><Txt v="caption" w={700} l={1}>{c.titulo || 'Conversación'}</Txt><Txt v="caption" c="muted">{`${fechaHoraLabel(c.updatedAt)} · ${plural(c.mensajes, 'mensaje', 'mensajes')}`}</Txt></button><button type="button" className="al-icono" aria-label={`Borrar: ${c.titulo || 'conversación'}`} onClick={() => setBorrar(c)}><Ico n="trash-outline" s={20} c="var(--gris-luz)" /></button></li>)}</ul>}
      {accion.error && !borrar && <Txt v="caption" c="error" as="p" role="alert">{accion.error}</Txt>}
      {borrar && <Confirmar peligro icono="trash-outline" titulo="Borrar conversación" texto="Se borra para siempre. ¿Seguro?" confirmar="Borrar" ocupado={accion.ocupado} error={accion.error} onCerrar={() => setBorrar(null)} onConfirmar={async () => { if (await accion.correr(async () => { await borrarConversacion(borrar.id); await lista.refetch(); })) setBorrar(null); }} />}
    </section>
  );
}

/** Deja el campo sobre el teclado del teléfono: lo que el teclado tapa de la página, en `--al-teclado`. */
function useTeclado(caja) {
  useEffect(() => {
    const vista = window.visualViewport;
    if (!vista) return undefined;
    const medir = () => caja.current?.style.setProperty('--al-teclado', `${vista.scale > 1.05 ? 0 : Math.max(0, Math.round(window.innerHeight - vista.height - vista.offsetTop))}px`);
    medir();
    vista.addEventListener('resize', medir);
    vista.addEventListener('scroll', medir);
    return () => { vista.removeEventListener('resize', medir); vista.removeEventListener('scroll', medir); };
  }, [caja]);
}

function Chat({ id, detalle }) {
  const { vehiculo, mantenciones } = detalle;
  const [parametros] = useSearchParams();
  const pieza = mantenciones.find((m) => m.codigo === parametros.get('pieza'));
  const { dichos, pensando, cargando, decir, puede, permisos, nueva, empezar, abrir } = useChatRepuestin(id, detalle);
  const { ejecutar, capas } = useAcciones(vehiculo);
  const [texto, setTexto] = useState('');
  const [verFunciones, setVerFunciones] = useState(false);
  const [verAnteriores, setVerAnteriores] = useState(false);
  // Dónde va el saludo: al comienzo de una conversación nueva o, si se llega desde una pieza, después de lo ya conversado.
  const [saludo, setSaludo] = useState(null);
  if (!cargando && saludo === null) setSaludo(dichos.length === 0 || pieza ? dichos.length : -1);
  const entrada = useRef(null);
  useTeclado(entrada);
  const cuantos = dichos.length;
  const abajo = () => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  useEffect(() => { if (cuantos) abajo(); }, [cuantos, pensando]);

  const preguntar = (dicho) => { if (!dicho.trim() || pensando || cargando) return; setTexto(''); setVerFunciones(false); decir(dicho); };
  const ordenadas = ordenarPorUrgencia(mantenciones);
  const urgente = ordenadas.find((m) => m.estado === 'TOCA' || m.estado === 'VENCIDO') ?? ordenadas.find((m) => m.estado === 'PRONTO');
  const hola = pieza ? <Suyo key="hola"><Respuesta texto={`Estabas mirando ${pieza.nombre.toLowerCase()}. ${consejoPieza(pieza)} ¿Qué más quieres saber?`} /></Suyo> : (
    <Suyo key="hola"><Respuesta texto={saludoCorto(vehiculo, ordenadas, saludoRepuestin(vehiculo, mantenciones))} /><div className="al-pildoras">{urgente && <Pildora onClick={() => ejecutar({ tipo: 'inspeccionar', codigo: urgente.codigo })}>{`Ver ${urgente.nombre.toLowerCase()}`}</Pildora>}<Pildora onClick={() => preguntar(urgente ? '¿Qué hago primero?' : '¿Cómo ves mi auto?')}>{urgente ? '¿Qué hago primero?' : '¿Cómo ves mi auto?'}</Pildora></div></Suyo>
  );
  const conversando = dichos.some((m) => m.rol === 'user');
  const lineas = dichos.map((m, i) => (m.rol === 'user' ? <div key={i} className="al-mia"><Txt c="inverse" as="p">{m.texto}</Txt></div> : (
    <Suyo key={i}>
      <Respuesta texto={m.texto} />
      {m.talleresPara && permisos.buscar && <Talleres id={id} codigo={m.talleresPara} />}
      {m.botones?.some(puede) && <div className="al-pildoras">{m.botones.filter(puede).map((b) => <Pildora key={b.label} onClick={() => ejecutar(b.accion)}>{b.label}</Pildora>)}</div>}
    </Suyo>
  )));
  if (saludo >= 0 && !cargando) lineas.splice(saludo, 0, hola);
  const chat = <div className="al-chat" role="log" aria-live="polite" aria-label="Conversación con Repuestín">{lineas}{(pensando || cargando) && <Suyo className="al-puntos"><span className="sr-only">Repuestín está escribiendo</span><i /><i /><i /></Suyo>}</div>;
  const funciones = FUNCIONES_REPUESTIN.filter((f) => ({ falla: permisos.falla, encargar: permisos.encargar, buscar: permisos.buscar }[f.id] ?? true));

  return (
    <>
      <Banner imagen="repuestin-banner" alto={857} alt="Repuestín, tu mecánico de confianza" />
      {!conversando && (
        <>
          {chat}
          <section className="al-ejemplos"><header><Txt v="caption" w={700} c="muted" as="h2">También puedes preguntarme</Txt><Ayuda seccion="repuestin_asistente" titulo="Repuestín en tu Garage" parrafos={AYUDA} /></header><div>{PREGUNTAS_EJEMPLO.map((p) => <button key={p.id} type="button" onClick={() => preguntar(p.pregunta)}><Ico n={`m:${p.icono}`} s={20} c="var(--p)" /><Txt v="caption" w={600}>{CORTA[p.id] || p.pregunta}</Txt></button>)}</div></section>
        </>
      )}
      <div className="al-historial">
        <button type="button" aria-expanded={verAnteriores} onClick={() => setVerAnteriores((v) => !v)}><Ico n="time-outline" s={16} /><Txt v="caption" w={700}>{conversando ? 'Anteriores' : 'Conversaciones anteriores'}</Txt></button>
        <button type="button" aria-expanded={verFunciones} onClick={() => setVerFunciones((v) => !v)}><Txt v="caption" w={700}>{verFunciones ? 'Ocultar' : 'Ver todo lo que hago'}</Txt></button>
        {conversando && <button type="button" disabled={nueva.ocupado || pensando} onClick={async () => { if (await empezar()) { setSaludo(0); setVerAnteriores(false); window.scrollTo({ top: 0 }); } }}><Ico n="add" s={16} /><Txt v="caption" w={700}>Nueva</Txt></button>}
      </div>
      {nueva.error && <Txt v="caption" c="error" as="p" role="alert">{nueva.error}</Txt>}
      {verFunciones && <div className="al-funciones">{funciones.map((f) => <button key={f.id} type="button" onClick={() => preguntar(f.mensaje)}><Ico n={f.icono} s={20} c="var(--p)" /><Txt v="caption" w={700} l={2}>{f.label}</Txt></button>)}</div>}
      {verAnteriores && <Anteriores id={id} ocupado={pensando} onAbrir={(c) => { abrir(c); setSaludo(-1); setVerAnteriores(false); }} />}
      {conversando && chat}
      <form className="al-entrada" ref={entrada} onSubmit={(e) => { e.preventDefault(); preguntar(texto); }}>
        <label><Ico n="chatbubble-ellipses-outline" s={20} c="var(--p)" />
          {/* La copia invisible le da el alto al campo según lo escrito. */}
          <span data-copia={`${texto} `}><textarea rows={1} value={texto} maxLength={300} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); preguntar(texto); } }} enterKeyHint="send" placeholder="Escribe tu pregunta a Repuestín…" aria-label="Mensaje para Repuestín" /></span>
        </label>
        <button type="submit" disabled={!texto.trim() || pensando || cargando} aria-label="Enviar"><Ico n="paper-plane" s={20} /></button>
      </form>
      {capas}
    </>
  );
}

/** Repuestín, el asistente mecánico del Garage (`app/garage/repuestin.tsx`). */
export default function Repuestin({ id }) {
  return <PantallaAuto id={id} titulo="Habla con Repuestín" volver={garagePath(id)} className="al-repuestin">{(detalle) => <Chat id={id} detalle={detalle} />}</PantallaAuto>;
}
