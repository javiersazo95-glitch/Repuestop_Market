import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { GOOGLE_PLAY_URL } from '../../../config/mobileApp';
import { profilePath, ROUTES } from '../../../routes/paths';
import { buscarCompradores, flotaDeUsuario, tokenDeEnlaceQr } from '../../../services/garageApi';
import { fechaConsultaLabel, viaConsultaLabel } from '../../../utils/garage/garage';
import { estadoHistorialLabel, viaHistorialLabel } from '../../../utils/garage/historial';
import { estadoDeConsulta } from '../../../utils/garage/recientes';
import { isValidPlate, normalizePlate } from '../../../utils/vehicleLookup';
import FotoAuto from '../../garage/FotoAuto';
import { mensajeDe, plural, soloDigitos, useAccion } from '../../garage/comun';
import useConsulta, { useHistorialConsultas } from '../../garage/useConsulta';
import { sinMovimiento } from '../../vista';
import { Boton, Campo, Cargando, Estado, Fallo, Hoja, Ico, Txt, Vacio } from '../ui';
import Invitado, { PantallaConsulta } from './Invitado';
import { Pista } from './InvitadoPiezas';
import { Rostro } from './piezasLlave';

const AYUDA = [
  'Sirve para talleres, tiendas o si vas a comprar un usado: ves el estado de las mantenciones y el historial del vehículo.',
  'Solo funciona si el dueño dejó su Garage abierto, te dio permiso, te pasó su PIN o te mostró su código QR.',
  'Por usuario encuentras compradores por su nombre y ves sus vehículos. La patente y la ficha solo aparecen si ya tienes acceso; si no, se abre con el PIN del dueño.',
  'Si no quieres aparecer en esta búsqueda, apágalo en la Llave digital de tu Garage.',
  'Si está cerrado, puedes pedirle acceso: le llega un aviso y decide si lo acepta.',
  'El dueño sabe quién lo consultó. Nunca verás su contacto.',
];
const ESTADO = {
  ABIERTO: ['green', 'lock-open', 'Garage abierto', 'El dueño lo dejó abierto: puedes entrar a ver su estado y su historial.'],
  CON_ACCESO: ['blue', 'key', 'Tienes acceso', 'Tienes permiso para ver este Garage.'],
  CERRADO: ['neutral', 'lock-closed', 'Garage cerrado', 'El dueño no lo dejó abierto.'],
};
const VIA = { ABIERTO: 'm:garage-variant', PERMISO: 'm:account-check-outline', PIN: 'm:dialpad', QR: 'm:qrcode', CITA: 'm:calendar-check-outline', PATENTE: 'm:card-text-outline', USUARIO: 'm:account-search-outline', SOLICITUD: 'm:key-outline' };
const HISTORIAL = {
  ABIERTO: ['green', 'lock-open', 'Abierto'], CON_ACCESO: ['blue', 'key', 'Con acceso'], CERRADO: ['neutral', 'lock-closed', 'Cerrado'], COMPLETADA: ['green', 'checkmark-circle', 'Completada'], EN_REVISION: ['blue', 'time', 'En revisión'],
  ACEPTADA: ['green', 'checkmark-circle', 'Aceptada'], RECHAZADA: ['red', 'close-circle', 'Rechazada'], VENCIDA: ['neutral', 'help-circle', 'Sin respuesta'], ACCESO_VENCIDO: ['neutral', 'lock-closed', 'Acceso vencido'],
};
const tituloAuto = (v) => [v.marca, v.modelo].filter(Boolean).join(' ') || v.carroceria || 'Vehículo';
const Placa = ({ patente, v = 'strong' }) => (patente ? <Txt v={v} c="primary" className="ai-placa">{patente}</Txt> : <Txt v="caption" c="muted">Patente oculta</Txt>);

const accesoDe = (v) => (v.via ? ['green', 'checkmark-circle', viaConsultaLabel(v.via)] : v.solicitud === 'EN_REVISION' ? ['blue', 'time', 'En revisión'] : v.solicitud === 'RECHAZADA' ? ['red', 'close-circle', 'Solicitud rechazada'] : ['neutral', 'lock-closed', v.requierePin ? 'Cerrado · abre con PIN' : 'Cerrado · pide permiso']);

/** Ventana con los vehículos de una persona. */
function Flota({ persona, vehiculos, onElegir, onCerrar }) {
  return (
    <Hoja titulo={persona.nombre} bajada="Elige el vehículo que quieres consultar" icono={<Rostro src={persona.imagenUrl} nombre={persona.nombre} s={48} />} onCerrar={onCerrar} className="ai-ventana">
      {vehiculos ? vehiculos.map((v) => {
        const [tono, icono, texto] = accesoDe(v);
        const detalle = [v.anio, v.version, v.combustible].filter(Boolean).join(' · ');
        return <button key={v.vehiculoId} type="button" className="ai-flota" onClick={() => onElegir(v)}><span className="ai-flota-foto"><FotoAuto auto={v} alt="" /></span><span><Txt v="strong" l={2}>{tituloAuto(v)}</Txt>{detalle && <Txt v="caption" c="muted" l={2}>{detalle}</Txt>}<Placa patente={v.patente} v="label" /><Estado chico tono={tono} icono={icono}>{texto}</Estado></span><Ico n="chevron-forward" s={20} c="var(--marino)" /></button>;
      }) : <Cargando filas={2} />}
    </Hoja>
  );
}

const Persona = ({ p }) => <><Rostro src={p.imagenUrl} nombre={p.nombre} s={44} /><span><Txt v="strong" l={1}>{p.nombre}</Txt><Txt v="caption" c="muted">{plural(p.vehiculos, 'vehículo', 'vehículos')}</Txt></span></>;

/** Buscar a un comprador por su nombre, con coincidencias mientras se escribe. Con un solo vehículo se va directo a él. */
function PorUsuario({ onElegir, onCambio }) {
  const [texto, setTexto] = useState('');
  const [buscado, setBuscado] = useState('');
  const [persona, setPersona] = useState(null);
  const [abierta, setAbierta] = useState(false);
  const elegido = useRef(null);
  const limpio = texto.trim();
  const alcanza = limpio.replace(/\s/g, '').length >= 3;
  useEffect(() => { const espera = setTimeout(() => setBuscado(alcanza ? limpio : ''), 300); return () => clearTimeout(espera); }, [limpio, alcanza]);
  const gente = useQuery({ queryKey: ['garage', 'compradores', buscado], queryFn: () => buscarCompradores(buscado), enabled: Boolean(buscado) && !persona, retry: false });
  const flota = useQuery({ queryKey: ['garage', 'flota', persona?.usuarioId, persona?.texto], queryFn: () => flotaDeUsuario(persona.usuarioId, persona.texto), enabled: Boolean(persona), retry: false });
  useEffect(() => {
    if (!persona || !flota.data || elegido.current === persona) return;
    elegido.current = persona;
    setAbierta(flota.data.length > 1);
    if (flota.data.length === 1) onElegir(flota.data[0], persona, persona.texto);
  }, [persona, flota.data, onElegir]);
  const soltar = () => { if (persona) { setPersona(null); setAbierta(false); onCambio(); } };
  const elegir = (p) => { onCambio(); setPersona({ ...p, texto: limpio }); setAbierta(p.vehiculos > 1); };
  const buscando = alcanza && !persona && (buscado !== limpio || gente.isFetching);
  const error = persona ? flota.error : gente.error;
  return (
    <div className="ai-usuario">
      <label className="ai-campo"><Ico n="person-outline" s={20} c="var(--gris)" /><input value={texto} onChange={(e) => { setTexto(e.target.value); soltar(); }} placeholder="Escribe el nombre del usuario" aria-label="Nombre del usuario" autoCapitalize="words" autoComplete="off" spellCheck="false" maxLength={60} />
        {buscando ? <span className="ap-giro" aria-label="Buscando" /> : texto && <button type="button" aria-label="Borrar la búsqueda" onClick={() => { setTexto(''); soltar(); }}><Ico n="close-circle" s={20} c="var(--gris-luz)" /></button>}</label>
      {!alcanza && !persona && <Txt v="caption" c="muted" as="p">Escribe al menos 3 letras. Aparecen compradores con vehículos en su Garage.</Txt>}
      {error && <Txt v="caption" c="error" as="p" role="alert">{mensajeDe(error)}</Txt>}
      {!persona && !buscando && alcanza && gente.data?.length === 0 && <Txt v="caption" c="muted" as="p" role="status">No encontramos a nadie con ese nombre. Puede que no tenga vehículos en su Garage o que no aparezca en búsquedas.</Txt>}
      {!persona && alcanza && gente.data?.length > 0 && <ul className="ai-personas">{gente.data.map((p) => <li key={p.usuarioId}><button type="button" onClick={() => elegir(p)}><Persona p={p} /><Ico n="chevron-forward" s={20} c="var(--gris-luz)" /></button></li>)}</ul>}
      {persona && <div className="ai-elegida"><Persona p={persona} />{flota.isPending ? <span className="ap-giro" aria-label="Cargando sus vehículos" /> : flota.data?.length > 1 && <button type="button" className="ap-enlace" onClick={() => setAbierta(true)}>Ver vehículos</button>}</div>}
      {persona && flota.data?.length === 0 && <Txt v="caption" c="muted" as="p">Ya no tiene vehículos para mostrar.</Txt>}
      {persona && abierta && !flota.error && <Flota persona={persona} vehiculos={flota.data} onElegir={(v) => { setAbierta(false); onElegir(v, persona, persona.texto); }} onCerrar={() => setAbierta(false)} />}
    </div>
  );
}

/** El escáner con cámara es de la app: en la web se abre con la cámara del teléfono o pegando el enlace. */
function HojaQr({ onCerrar }) {
  const ir = useNavigate();
  const [texto, setTexto] = useState('');
  const [error, setError] = useState('');
  const abrir = (e) => {
    e.preventDefault();
    const token = tokenDeEnlaceQr(texto);
    if (token) ir(ROUTES.garageShared.replace(':token', token)); else setError('Ese código no es de un vehículo de RepuesTop. Cópialo completo.');
  };
  return (
    <Hoja titulo="Escanear código QR" bajada="El que muestra el dueño desde su Llave digital" onCerrar={onCerrar} className="ai-hoja">
      <Txt c="muted" as="p">Apunta la cámara de tu teléfono al código: el Garage se abre solo. Para escanearlo desde RepuesTop, usa la app.</Txt>
      {GOOGLE_PLAY_URL && <Boton tipo="borde" ancho icono="logo-google-playstore" href={GOOGLE_PLAY_URL} target="_blank" rel="noopener noreferrer">Abrir Google Play</Boton>}
      <form onSubmit={abrir} noValidate><Campo etiqueta="¿Te mandaron el enlace? Pégalo aquí" error={error}><input value={texto} onChange={(e) => { setTexto(e.target.value); setError(''); }} inputMode="url" autoCapitalize="none" autoComplete="off" spellCheck="false" placeholder="Enlace o código" /></Campo><Boton type="submit" ancho disabled={!texto.trim()}>Abrir el Garage</Boton></form>
    </Hoja>
  );
}

const CampoPin = ({ etiqueta, pin, onPin }) => <Campo etiqueta={etiqueta}><input type="password" inputMode="numeric" maxLength={6} autoComplete="off" placeholder="4 a 6 dígitos" value={pin} onChange={(e) => onPin(soloDigitos(e.target.value))} /></Campo>;

/** PIN y solicitud de un Garage cerrado, para la tarjeta y para el aviso del historial. */
function useCerrado(objetivo, onAbierto, onPedido) {
  const [pin, setPin] = useState('');
  const [cual, setCual] = useState('');
  const { ocupado, error, correr } = useAccion();
  return {
    pin, setPin, error, abriendo: ocupado && cual === 'pin', pidiendo: ocupado && cual === 'pedir',
    abrir: (e) => { e?.preventDefault(); if (pin.length < 4) return; setCual('pin'); correr(async () => onAbierto(await objetivo.abrir(pin))); },
    pedir: () => { setCual('pedir'); correr(async () => { await objetivo.pedir(); onPedido(); }); },
  };
}

function Cerrado({ objetivo, onAbierto, onPedido }) {
  const { pin, setPin, error, abriendo, pidiendo, abrir, pedir } = useCerrado(objetivo, onAbierto, onPedido);
  const { requierePin, solicitud } = objetivo;
  return (
    <div className="ai-cerrado">
      {requierePin ? <form onSubmit={abrir}><Txt v="caption" c="muted" as="p">Pídele el PIN al dueño del vehículo para abrirlo por 24 horas.</Txt><CampoPin etiqueta="PIN" pin={pin} onPin={setPin} /><Boton type="submit" ancho cargando={abriendo} disabled={pin.length < 4}>Abrir con PIN</Boton></form>
        : <Txt v="caption" c="muted" as="p">Pídele acceso o que te muestre su código QR.</Txt>}
      {error && <Txt v="caption" c="error" as="p" role="alert">{error}</Txt>}
      <div>{solicitud === 'EN_REVISION' ? <p role="status"><Ico n="time" s={20} c="var(--p)" /><Txt v="caption">Solicitud en revisión. Te avisaremos si el dueño la acepta.</Txt></p>
        : solicitud === 'RECHAZADA' ? <p><Ico n="close-circle" s={20} c="var(--mal)" /><Txt v="caption">El dueño rechazó tu solicitud. Podrás volver a pedirla en unos días.</Txt></p>
          : <><Boton tipo={requierePin ? 'borde' : 'primario'} ancho icono="key-outline" cargando={pidiendo} onClick={pedir}>Solicitar acceso</Boton><Txt v="caption" c="muted" as="p" centro>El dueño verá tu nombre, tu foto y tus vehículos.</Txt></>}</div>
    </div>
  );
}

/** Lo que devuelve una consulta: el vehículo, cómo está su Garage y qué se puede hacer. */
function Resultado({ objetivo, onEntrar, onAbierto, onPedido }) {
  const { auto, consulta } = objetivo;
  const [tono, icono, etiqueta, texto] = ESTADO[consulta ? estadoDeConsulta(consulta) : 'CERRADO'];
  return (
    <section className="ap-carta ai-resultado" aria-live="polite">
      <div><span className="ai-resultado-foto"><FotoAuto auto={auto} alt="" perezosa={false} /></span><div>{auto.patente && <Placa patente={auto.patente} />}<Txt v="strong" as="h2" l={2}>{tituloAuto(auto)}</Txt>{auto.anio && <Txt v="caption" c="muted">Año {auto.anio}</Txt>}<Estado chico tono={tono} icono={icono}>{etiqueta}</Estado></div></div>
      <Txt v="caption" c="muted" as="p">{texto}</Txt>
      {consulta ? <Boton ancho icono="enter-outline" onClick={onEntrar}>Entrar al garaje</Boton> : <Cerrado objetivo={objetivo} onAbierto={onAbierto} onPedido={onPedido} />}
    </section>
  );
}

/** Desde el historial no hay tarjeta a la vista: un Garage cerrado se avisa en una ventana. */
function AvisoCerrado({ objetivo, onAbierto, onPedido, onCerrar }) {
  const { pin, setPin, error, abriendo, pidiendo, abrir, pedir } = useCerrado(objetivo, onAbierto, onPedido);
  const { auto, solicitud, requierePin } = objetivo;
  const nombre = [auto.marca, auto.modelo].filter(Boolean).join(' ') || auto.patente || 'este vehículo';
  const espera = solicitud === 'EN_REVISION' || solicitud === 'RECHAZADA';
  return (
    <Hoja titulo="Este Garage está cerrado" icono={<Ico n="lock-closed" s={32} c="var(--p)" />} onCerrar={onCerrar} className="ai-ventana ai-popup">
      <Txt c="muted" as="p" centro role="status">{solicitud === 'EN_REVISION' ? `Ya pediste acceso al Garage de ${nombre}. Te avisaremos si el dueño lo acepta.` : solicitud === 'RECHAZADA' ? `El dueño de ${nombre} rechazó tu solicitud. Podrás volver a pedirla en unos días.` : `El dueño de ${nombre} no lo dejó abierto. ¿Quieres solicitarle acceso?`}</Txt>
      {error && <Txt v="caption" c="error" as="p" centro role="alert">{error}</Txt>}
      <div className="ai-botones">
        {!espera && <Boton ancho cargando={pidiendo} onClick={pedir}>Solicitar acceso</Boton>}
        {requierePin && <form onSubmit={abrir}><CampoPin etiqueta="PIN que te dio el dueño" pin={pin} onPin={setPin} /><Boton type="submit" tipo="borde" ancho cargando={abriendo} disabled={pin.length < 4}>Abrir con PIN</Boton></form>}
        <Boton tipo={espera ? 'primario' : 'plano'} ancho onClick={onCerrar}>{espera ? 'Entendido' : 'Ahora no'}</Boton>
      </div>
    </Hoja>
  );
}

function Consultado({ item: i, ocupado, onRepetir }) {
  const [tono, icono, texto] = HISTORIAL[i.estado] || ['neutral', 'help-circle', estadoHistorialLabel(i.estado)];
  const puede = Boolean(i.patente || i.reciente?.usuario);
  const Caja = puede ? 'button' : 'div';
  return (
    <li><Caja {...(puede ? { type: 'button', disabled: ocupado, onClick: () => onRepetir(i), 'aria-label': `Consultar de nuevo ${i.detalle}${i.patente ? `, patente ${i.patente}` : ''}. ${texto}` } : {})} className="ap-carta ai-consultado">
      <span className="ai-consultado-foto"><FotoAuto auto={i} alt="" /></span>
      <span className="ai-consultado-auto"><Placa patente={i.patente} /><Txt v="caption" c="muted" l={3}>{i.detalle}</Txt></span>
      <span className="ai-consultado-datos"><span><Ico n={VIA[i.via] || 'm:garage-variant'} s={16} c="var(--marino)" /><Txt v="caption">{viaHistorialLabel(i.via)}</Txt></span><span><Ico n="calendar-outline" s={16} c="var(--gris)" /><Txt v="caption" c="muted">{fechaConsultaLabel(i.fecha)}</Txt></span><Estado chico tono={tono} icono={icono}>{texto}</Estado></span>
      {puede ? <Ico n="chevron-forward" s={20} c="var(--marino)" /> : <i />}
    </Caja></li>
  );
}

function Historial({ historial, completo, ocupado, onRepetir, onVerTodo }) {
  const [filtro, setFiltro] = useState('');
  const todo = historial.data?.todo || [];
  const estados = [...new Set(todo.map((i) => i.estado))];
  const visibles = completo ? todo.filter((i) => !estados.includes(filtro) || i.estado === filtro) : todo.slice(0, 3);
  if (!completo && !historial.isPending && !todo.length) return null;
  return (
    <section className="ai-historial">
      <header><Ico n="time-outline" s={24} /><Txt v="h3" as="h2">{completo ? 'Historial de Consultas' : 'Consultas recientes'}</Txt>
        {!completo ? <button type="button" className="ap-enlace" onClick={onVerTodo}>Ver todo <Ico n="chevron-forward" s={16} /></button>
          : estados.length > 1 && <label><select value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtrar las consultas"><option value="">Todas</option>{estados.map((e) => <option key={e} value={e}>{estadoHistorialLabel(e)}</option>)}</select><Ico n="chevron-down" s={16} /></label>}</header>
      {historial.isPending ? <Cargando filas={3} alto={104} /> : historial.error ? <Fallo titulo="No pudimos cargar tu historial" onReintentar={historial.refetch}>{mensajeDe(historial.error)}</Fallo>
        : todo.length ? <ul>{visibles.map((i) => <Consultado key={i.clave} item={i} ocupado={ocupado} onRepetir={onRepetir} />)}</ul>
          : <Vacio icono="time-outline" titulo="Aún no has consultado ningún Garage">Las patentes y usuarios que consultes quedan aquí para volver a ellos sin buscar de nuevo.</Vacio>}
    </section>
  );
}

/**
 * Consultar el Garage de otro: por patente, por usuario o con un código. La patente de la dirección solo se precarga (cada consulta avisa al dueño);
 * desde un perfil de la Comunidad (`state` con `directo`) el auto ya se eligió y se entra de inmediato.
 */
export default function Consultar() {
  const ir = useNavigate();
  const cache = useQueryClient();
  const { state } = useLocation();
  const [pestana, setPestana] = useState('consultar');
  const [modo, setModo] = useState('patente');
  const [qr, setQr] = useState(false);
  // Se repite algo del historial: si está cerrado se avisa en una ventana y no en la tarjeta.
  const [repite, setRepite] = useState(false);
  const { patente, setPatente, objetivo, setObjetivo, ficha, setFicha, directo, ocupado, error, setError, recordar, porPatente, deFlota } = useConsulta({ conTarjeta: true });
  const historial = useHistorialConsultas();
  const abajo = useRef(null);
  const enTarjeta = Boolean(objetivo) && !repite;
  const viendo = Boolean(ficha) && (directo || state?.viendo);
  useEffect(() => { if (enTarjeta && !viendo) abajo.current?.scrollIntoView({ behavior: sinMovimiento() ? 'auto' : 'smooth', block: 'start' }); }, [enTarjeta, viendo, objetivo?.auto]);
  useEffect(() => { if (repite && error && !objetivo) { setRepite(false); setPestana('consultar'); } }, [repite, error, objetivo]);

  const alPerfil = () => (window.history.state?.idx > 0 ? ir(-1) : ir(directo.desde || ROUTES.garageConsult, { replace: true }));
  if (directo && (ficha || (!objetivo && !error))) return <Invitado consulta={{ data: ficha && { ficha }, isPending: !ficha }} nombre="Garage de otro usuario" onVolver={alPerfil} />;
  if (viendo) return <Invitado key={ficha.patente} consulta={{ data: { ficha } }} nombre="Garage de otro usuario" />;

  /** Entrar suma un paso al historial del teléfono: Atrás vuelve al buscador. */
  const entrar = (f) => { setFicha(f); setRepite(false); if (!directo) ir(ROUTES.garageConsult, { state: { ...state, viendo: true } }); };
  const limpiar = () => { setObjetivo(null); setError(''); setRepite(false); };
  const cambiarModo = (m) => { if (m !== modo) { setModo(m); limpiar(); } };
  const elegir = (v, persona, texto) => {
    if (!(v.via && v.patente)) recordar({ acceso: false, ficha: null }, v, { usuario: { usuarioId: persona.usuarioId, texto, nombre: persona.nombre, vehiculoId: v.vehiculoId } });
    return deFlota(v, persona, texto);
  };
  const abierto = (c) => {
    if (!c.ficha) return;
    recordar(c, objetivo.auto, objetivo.usuario ? { usuario: objetivo.usuario } : {});
    if (repite || directo) entrar(c.ficha); else setObjetivo({ ...objetivo, auto: { ...objetivo.auto, patente: c.ficha.patente }, consulta: c });
  };
  const pedido = () => { setObjetivo({ ...objetivo, solicitud: 'EN_REVISION' }); cache.invalidateQueries({ queryKey: ['garage', 'consultas'] }); cache.invalidateQueries({ queryKey: ['garage', 'flota'] }); };
  const repetir = async (i) => {
    limpiar();
    const u = i.reciente?.usuario;
    if (i.patente) {
      setModo('patente');
      setRepite(true);
      const f = await porPatente(i.patente, true);
      if (f) entrar(f);
      return;
    }
    try {
      const v = (await flotaDeUsuario(u.usuarioId, u.texto)).find((x) => x.vehiculoId === u.vehiculoId);
      if (!v) throw new Error('Ya no encontramos ese vehículo. Vuelve a buscar al usuario.');
      setRepite(true);
      if (v.via && v.patente) { const f = await porPatente(v.patente, true); if (f) entrar(f); } else elegir(v, { usuarioId: u.usuarioId, nombre: u.nombre }, u.texto);
    } catch (e) { setModo('usuario'); setPestana('consultar'); setRepite(false); setError(mensajeDe(e)); }
  };
  const lista = <Historial historial={historial} completo={pestana === 'historial'} ocupado={ocupado} onRepetir={repetir} onVerTodo={() => { setPestana('historial'); window.scrollTo({ top: 0 }); }} />;

  return (
    <PantallaConsulta nombre="Consultor de Garajes" volver={directo?.desde || profilePath('resumen')} className="ai-consulta">
      <img className="ai-consultor" src="/garage/consultor-garajes-banner.webp" width="1250" height="537" alt="Consultor de Garajes. Revisa el garage de otro usuario y conoce su estado, mantenciones y consultas relevantes." />
      <div className="ai-consulta-cuerpo">
        <div className="ai-pestanas" role="tablist" aria-label="Consultas">{[['consultar', 'search', 'Consultar Garage'], ['historial', 'time-outline', 'Historial de Consultas']].map(([id, icono, texto]) => <button key={id} type="button" role="tab" aria-selected={pestana === id} onClick={() => setPestana(id)}><Ico n={icono} s={20} /><Txt v="label">{texto}</Txt></button>)}</div>
        {pestana === 'historial' ? lista : (
          <>
            <section className="ap-carta ai-formulario">
              <header><Ico n="m:garage-variant" s={40} c="var(--marino)" /><div><Txt v="h3" as="h2">Consultar el Garage de otro usuario</Txt><Txt v="caption" c="muted" as="p">Ingresa la patente del vehículo o el usuario que quieres consultar.</Txt></div><Pista titulo="Consultar otro Garage" parrafos={AYUDA} s={24} /></header>
              <div className="ai-modos" role="radiogroup" aria-label="Cómo buscarlo">{[['patente', 'Por patente'], ['usuario', 'Por usuario']].map(([id, texto]) => <button key={id} type="button" role="radio" aria-checked={modo === id} onClick={() => cambiarModo(id)}><Ico n={modo === id ? 'radio-button-on' : 'radio-button-off'} s={20} /><Txt v="strong">{texto}</Txt></button>)}</div>
              {modo === 'patente' ? (
                <form onSubmit={(e) => { e.preventDefault(); setRepite(false); porPatente(); }}>
                  <label className="ai-campo"><Ico n="m:card-text-outline" s={20} c="var(--gris)" /><input value={patente} onChange={(e) => { setPatente(normalizePlate(e.target.value)); if (objetivo || error) limpiar(); }} placeholder="Ej: ABCD12" aria-label="Patente del vehículo" maxLength={8} autoCapitalize="characters" autoComplete="off" spellCheck="false" /></label>
                  <Boton type="submit" ancho alto="lg" icono="search" cargando={ocupado && !repite} disabled={!isValidPlate(patente)}>Consultar Garage</Boton>
                </form>
              ) : <PorUsuario onElegir={elegir} onCambio={limpiar} />}
              <Boton tipo="borde" ancho icono="qr-code-outline" onClick={() => setQr(true)}>Escanear código QR</Boton>
              <Txt v="caption" c="muted" as="p" centro>El dueño sabe que consultaste su vehículo.</Txt>
            </section>
            <div ref={abajo} className="ai-abajo">
              {error && !repite && <Txt v="caption" c="error" as="p" role="alert">{error}</Txt>}
              {enTarjeta && <Resultado key={objetivo.auto.vehiculoId ?? objetivo.auto.patente} objetivo={objetivo} onEntrar={() => entrar(objetivo.consulta.ficha)} onAbierto={abierto} onPedido={pedido} />}
            </div>
            {lista}
          </>
        )}
      </div>
      {qr && <HojaQr onCerrar={() => setQr(false)} />}
      {repite && objetivo && <AvisoCerrado objetivo={objetivo} onAbierto={abierto} onPedido={pedido} onCerrar={limpiar} />}
    </PantallaConsulta>
  );
}
