import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, History, Lock, QrCode, Search, Send, Trash2, User } from 'lucide-react';
import { useAutomotora } from '../../hooks/useAutomotora';
import { garagePath, profilePath, ROUTES } from '../../routes/paths';
import { abrirDeFlota, abrirGarageConPin, buscarCompradores, consultarGarage, flotaDeUsuario, listarConsultas, listarGarage, listarSolicitudesEnviadas, pedirAcceso, tokenDeEnlaceQr } from '../../services/garageApi';
import { fechaConsultaLabel, nombreVehiculo } from '../../utils/garage/garage';
import { estadoHistorialLabel, unirHistorial, viaHistorialLabel } from '../../utils/garage/historial';
import { borrarRecientes, cargarRecientes, estadoDeConsulta, guardarReciente } from '../../utils/garage/recientes';
import { isValidPlate, normalizePlate } from '../../utils/vehicleLookup';
import { Aviso, Cargando, ErrorVista, Estado, Vacio, VistaPerfil } from '../vista';
import { mensajeDe, Pestanas, Placa, plural, soloDigitos, useAccion, Volver } from './comun';
import FichaInvitado from './FichaInvitado';
import FotoAuto from './FotoAuto';
import { AVISO_PATENTE, CampoPatente } from './Hojas';
import { Persona } from './Llave';
import useTieneGarage from '../../hooks/useTieneGarage';

const TONO_HISTORIAL = { ABIERTO: 'verde', CON_ACCESO: 'verde', COMPLETADA: 'azul', ACEPTADA: 'verde', EN_REVISION: 'ambar', RECHAZADA: 'rojo' };

/** El auto existe pero su dueño lo tiene cerrado: PIN o pedir permiso. */
function Cerrado({ objetivo, onAbierto, onCambio }) {
  const { auto, requierePin, solicitud } = objetivo;
  const [pin, setPin] = useState('');
  const { ocupado, error, correr } = useAccion();
  const enviar = (e) => { e.preventDefault(); correr(async () => onAbierto(await objetivo.abrir(pin), objetivo)); };
  const pedir = () => correr(async () => { await objetivo.pedir(); onCambio({ ...objetivo, solicitud: 'EN_REVISION' }); });
  return (
    <section className="ga-cerrado" aria-live="polite">
      <FotoAuto auto={auto} alt="" />
      <div>
        <Estado tono="gris" icono={Lock}>Cerrado por su dueño</Estado>
        <h3>{nombreVehiculo(auto.marca, auto.modelo, 'Auto')} {auto.anio}</h3>
        {auto.patente && <Placa patente={auto.patente} />}
        {requierePin && <form onSubmit={enviar}><label className="vp-campo ga-pin"><span>¿Te dieron el PIN?</span><input inputMode="numeric" maxLength={6} value={pin} autoComplete="off" onChange={(e) => setPin(soloDigitos(e.target.value))} /></label><button type="submit" className="vp-boton" disabled={ocupado || pin.length < 4}>{ocupado ? 'Abriendo…' : 'Abrir con el PIN'}</button></form>}
        {solicitud === 'EN_REVISION' ? <Aviso tono="ambar" icono={Clock} titulo="Ya le pediste permiso">Te avisamos apenas responda.</Aviso> : (
          <>
            {solicitud === 'RECHAZADA' && <Aviso tono="rojo">Su dueño no aceptó tu solicitud anterior.</Aviso>}
            <button type="button" className={`vp-boton ${requierePin ? 'is-suave' : ''}`} disabled={ocupado} onClick={pedir}><Send size={18} aria-hidden="true" /> Pedirle permiso a su dueño</button>
          </>
        )}
        {error && <Aviso tono="rojo">{error}</Aviso>}
      </div>
    </section>
  );
}

function PorPersona({ onElegir }) {
  const [texto, setTexto] = useState('');
  const [buscado, setBuscado] = useState('');
  const [persona, setPersona] = useState(null);
  const gente = useQuery({ queryKey: ['garage', 'compradores', buscado], queryFn: () => buscarCompradores(buscado), enabled: buscado.length >= 3 });
  const flota = useQuery({ queryKey: ['garage', 'flota', persona?.usuarioId, buscado], queryFn: () => flotaDeUsuario(persona.usuarioId, buscado), enabled: Boolean(persona) });
  return (
    <div className="ga-formulario">
      <form className="ga-buscar-persona" onSubmit={(e) => { e.preventDefault(); setPersona(null); setBuscado(texto.trim()); }}>
        <label className="vp-campo"><span>Nombre o correo</span><input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Al menos 3 letras" autoComplete="off" /></label>
        <button type="submit" className="vp-boton" disabled={texto.trim().length < 3}><Search size={18} aria-hidden="true" /> Buscar</button>
      </form>
      {gente.isFetching ? <Cargando filas={1} /> : gente.error ? <Aviso tono="rojo">{mensajeDe(gente.error)}</Aviso> : gente.data?.length === 0 ? <Vacio icono={User} titulo="No encontramos a nadie">Puede que esa persona prefiera no aparecer en las búsquedas. Prueba con la patente.</Vacio>
        : gente.data && <div className="ga-personas">{gente.data.map((p) => <button key={p.usuarioId} type="button" className="ga-persona" aria-pressed={persona?.usuarioId === p.usuarioId} onClick={() => setPersona(p)}><Persona p={{ ...p, tipo: 'PERSONA' }} /><em>{plural(p.vehiculos, 'auto', 'autos')}</em></button>)}</div>}
      {persona && (flota.isPending ? <Cargando filas={2} /> : flota.error ? <ErrorVista onReintentar={flota.refetch}>{mensajeDe(flota.error)}</ErrorVista> : (
        <div className="ga-flota">{flota.data.map((v) => (
          <button key={v.vehiculoId} type="button" onClick={() => onElegir(v, persona, buscado)}><FotoAuto auto={v} alt="" /><strong>{nombreVehiculo(v.marca, v.modelo, 'Auto')} {v.anio}</strong><Estado tono={v.via ? 'verde' : v.solicitud === 'EN_REVISION' ? 'ambar' : 'gris'}>{v.via ? 'Visitar Garage' : v.solicitud === 'EN_REVISION' ? 'Permiso pedido' : 'Cerrado'}</Estado></button>
        ))}</div>
      ))}
    </div>
  );
}

function ConCodigo() {
  const ir = useNavigate();
  const [texto, setTexto] = useState('');
  const [mal, setMal] = useState(false);
  return (
    <form className="ga-buscar-persona" onSubmit={(e) => { e.preventDefault(); const token = tokenDeEnlaceQr(texto); if (token) ir(ROUTES.garageShared.replace(':token', token)); else setMal(true); }}>
      <label className="vp-campo"><span>Enlace o código que te mandaron</span><input value={texto} onChange={(e) => { setTexto(e.target.value); setMal(false); }} placeholder="Pégalo aquí" autoComplete="off" aria-invalid={mal} />{mal ? <small className="is-mal" role="alert">Ese código no es de un auto de RepuesTop. Cópialo completo.</small> : <small>Si tienes el QR delante, escanéalo con la cámara de tu teléfono: se abre solo.</small>}</label>
      <button type="submit" className="vp-boton" disabled={!texto.trim()}><QrCode size={18} aria-hidden="true" /> Abrir</button>
    </form>
  );
}

function MiradosAntes({ onRepetir }) {
  const { data, isPending, refetch } = useQuery({
    queryKey: ['garage', 'consultas'], staleTime: 0,
    queryFn: async () => { const [consultas, enviadas, recientes] = await Promise.all([listarConsultas().catch(() => []), listarSolicitudesEnviadas().catch(() => []), cargarRecientes()]); return { items: unirHistorial(consultas, enviadas, recientes), locales: recientes.length }; },
  });
  if (isPending || !data?.items.length) return null;
  return (
    <section className="vp-caja">
      <header><h3><History size={20} aria-hidden="true" /> Los que ya miraste</h3>{data.locales > 0 && <button type="button" className="vp-enlace" onClick={async () => { await borrarRecientes(); refetch(); }}><Trash2 size={17} aria-hidden="true" /> Borrar los de este equipo</button>}</header>
      <ul className="ga-lista">{data.items.slice(0, 12).map((i) => {
        const cuerpo = <><FotoAuto auto={i} alt="" /><span><strong>{i.detalle}</strong><small>{[i.patente, viaHistorialLabel(i.via), fechaConsultaLabel(i.fecha)].filter(Boolean).join(' · ')}</small></span><Estado tono={TONO_HISTORIAL[i.estado] || 'gris'}>{i.estado === 'COMPLETADA' ? 'Visto' : estadoHistorialLabel(i.estado)}</Estado></>;
        return <li key={i.clave}>{i.patente ? <button type="button" className="ga-abrir es-auto" onClick={() => onRepetir(i.patente)}>{cuerpo}</button> : <div className="ga-abrir es-auto">{cuerpo}</div>}</li>;
      })}</ul>
    </section>
  );
}

const VERAS = [['inspeccion', 'Su estado', 'Cuánta vida le queda a cada pieza'], ['historial', 'Su historia', 'Mantenciones y boletas anotadas'], ['documentos', 'Sus papeles', 'Qué está vigente y qué vence pronto']];

/**
 * Mirar el Garage de otro auto: por patente, por persona o con un código. La patente que llega en la dirección solo se precarga.
 * Desde un perfil de la Comunidad (`state` con `directo`) el auto ya se eligió: se abre sin pasar por el buscador y se vuelve a `desde`.
 */
export default function Consultar() {
  const ir = useNavigate();
  const cache = useQueryClient();
  const { esAutomotora } = useAutomotora();
  const tieneGarage = useTieneGarage();
  const { state } = useLocation();
  const [parametros] = useSearchParams();
  const [modo, setModo] = useState('patente');
  const [patente, setPatente] = useState(normalizePlate(parametros.get('patente') || state?.patente || ''));
  const [objetivo, setObjetivo] = useState(null);
  const [directo] = useState(() => (state?.directo && state.patente ? state : null));
  const [ficha, setFicha] = useState(() => (directo && cache.getQueryData(['garage', 'visita', directo.patente])) || null);
  const yaAbrio = useRef(false);
  const { ocupado, error, correr, setError } = useAccion();
  const abajo = useRef(null);
  useEffect(() => { if (ficha) window.scrollTo({ top: 0 }); else if (objetivo) abajo.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [ficha, objetivo]);

  const recordar = async (consulta, auto, extra = {}) => {
    const f = consulta.ficha;
    await guardarReciente({ clave: auto.vehiculoId != null ? `vehiculo-${auto.vehiculoId}` : `patente-${f?.patente ?? auto.patente}`, patente: f?.patente ?? auto.patente ?? null, vehiculoId: auto.vehiculoId, marca: auto.marca ?? f?.marca ?? null, modelo: auto.modelo ?? f?.modelo ?? null, anio: auto.anio ?? f?.anio ?? null, carroceria: auto.carroceria ?? f?.carroceria ?? null, color: auto.color ?? f?.color ?? null, imagenUrl: auto.imagenUrl ?? f?.imagenUrl ?? null, estado: estadoDeConsulta(consulta), ...extra });
    cache.invalidateQueries({ queryKey: ['garage', 'consultas'] });
  };
  const abierto = (consulta, o) => { if (consulta.ficha) setFicha(consulta.ficha); recordar(consulta, o.auto, o.usuario ? { usuario: o.usuario } : {}); };

  const porPatente = (valor = patente) => {
    const limpia = normalizePlate(valor);
    setObjetivo(null);
    if (!isValidPlate(limpia)) { setError(AVISO_PATENTE); return; }
    setPatente(limpia);
    correr(async () => {
      // Si es uno de los míos no hay nada que consultar: se abre mi ficha.
      const mio = tieneGarage && (await cache.ensureQueryData({ queryKey: ['garage', 'lista'], queryFn: listarGarage }).catch(() => [])).find((v) => v.patente === limpia);
      if (mio) { ir(garagePath(mio.id)); return; }
      const c = await consultarGarage(limpia);
      const auto = { patente: limpia, ...c.vehiculo };
      if (c.acceso && c.ficha) { abierto(c, { auto }); return; }
      recordar(c, auto);
      setObjetivo({ auto, requierePin: c.requierePin, solicitud: c.solicitud, abrir: (pin) => abrirGarageConPin(limpia, pin), pedir: () => pedirAcceso({ patente: limpia }) });
    });
  };
  useEffect(() => {
    if (!directo || yaAbrio.current) return;
    yaAbrio.current = true;
    if (ficha) recordar({ acceso: true, ficha }, ficha); else porPatente(directo.patente);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const deFlota = (v, persona, texto) => {
    if (v.via && v.patente) { porPatente(v.patente); return; }
    setError('');
    const ids = { usuarioId: persona.usuarioId, texto, vehiculoId: v.vehiculoId };
    setObjetivo({ auto: v, requierePin: v.requierePin, solicitud: v.solicitud, usuario: { ...ids, nombre: persona.nombre }, abrir: (pin) => abrirDeFlota(persona.usuarioId, texto, v.vehiculoId, pin), pedir: () => pedirAcceso(ids) });
  };

  const alPerfil = directo?.desde && { texto: 'Volver al perfil', alTocar: () => ir(directo.desde) };
  if (directo && !ficha && !objetivo && !error) return <div className="vp"><Cargando texto="Abriendo el Garage…" /></div>;
  if (ficha) return <FichaInvitado ficha={ficha} volver={alPerfil || { texto: 'Consultar otro', alTocar: () => { setFicha(null); setObjetivo(null); ir(ROUTES.garageConsult, { replace: true }); } }} />;
  return (
    <VistaPerfil vista="garage_consultar" perfil="buyer" icono={Search} titulo="Mirar el Garage de otro auto" bajada="Su estado y su historia, si su dueño te deja verlos." className="ga"
      consejo={{ texto: '¿Vas a comprar un auto usado? Pídele al dueño que te deje ver su Garage: ahí no hay cuentos.' }}>
      {directo?.desde ? <Volver a={directo.desde}>Volver al perfil</Volver> : <Volver a={profilePath(esAutomotora ? 'flota' : tieneGarage ? 'garage' : 'resumen')}>{esAutomotora ? 'Mi flota' : tieneGarage ? 'Mi Garage' : 'Mi cuenta'}</Volver>}
          <div className="ga-consulta">
          <section className="vp-caja ga-consultar">
            <Pestanas etiqueta="Cómo buscarlo" activa={modo} onElegir={(m) => { setModo(m); setObjetivo(null); setError(''); }} items={[{ id: 'patente', texto: 'Por patente' }, { id: 'persona', texto: 'Por persona' }, { id: 'codigo', texto: 'Con código' }]} />
            {modo === 'patente' && <form className="ga-buscar-persona" onSubmit={(e) => { e.preventDefault(); porPatente(); }}><CampoPatente valor={patente} error={error} onCambiar={(v) => { setPatente(v); setError(''); }} /><button type="submit" className="vp-boton" disabled={ocupado || !patente}><Search size={18} aria-hidden="true" /> {ocupado ? 'Buscando…' : 'Consultar'}</button></form>}
            {modo === 'persona' && <PorPersona onElegir={deFlota} />}
            {modo === 'codigo' && <ConCodigo />}
            {error && modo !== 'patente' && <Aviso tono="rojo">{error}</Aviso>}
          </section>
          <aside className="ga-veras" aria-label="Lo que podrás ver">
            <h3>Lo que podrás ver</h3>
            <ul>{VERAS.map(([imagen, titulo, texto]) => <li key={titulo}><img src={`/garage/funciones/${imagen}.png`} alt="" loading="lazy" /><span><b>{titulo}</b><small>{texto}</small></span></li>)}</ul>
          </aside>
          </div>
          <div ref={abajo}>{objetivo && <Cerrado key={objetivo.auto.vehiculoId ?? objetivo.auto.patente} objetivo={objetivo} onAbierto={abierto} onCambio={setObjetivo} />}</div>
          <MiradosAntes onRepetir={(p) => { setModo('patente'); porPatente(p); }} />
          <ul className="ga-promesas"><li><CheckCircle2 size={18} aria-hidden="true" /> El dueño decide quién entra y por cuánto tiempo.</li><li><CheckCircle2 size={18} aria-hidden="true" /> Cuando miras un auto, su dueño lo sabe.</li></ul>
    </VistaPerfil>
  );
}
