import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, ClipboardCheck, Clock, DoorOpen, Eye, History, KeyRound, Loader2, Lock, LockOpen, QrCode, Search, Send, ShieldCheck, Trash2, User } from 'lucide-react';
import { useAutomotora } from '../../hooks/useAutomotora';
import { COMUNIDAD_ACTIVA } from '../../config/comunidad';
import { garagePath, profilePath, ROUTES, vehicleGaragePath } from '../../routes/paths';
import { abrirDeFlota, abrirGarageConPin, buscarCompradores, consultarGarage, flotaDeUsuario, listarConsultas, listarGarage, listarSolicitudesEnviadas, pedirAcceso, tokenDeEnlaceQr } from '../../services/garageApi';
import { fechaConsultaLabel, nombreVehiculo } from '../../utils/garage/garage';
import { listarVentas } from '../../services/ventasApi';
import { selloSalud } from '../../utils/automotora';
import { kmTexto, precioAvisoTexto } from '../../utils/ventas';
import { agruparPorAuto, estadoHistorialLabel, grupoHistorial, unirHistorial } from '../../utils/garage/historial';
import { borrarRecientes, cargarRecientes, estadoDeConsulta, guardarReciente } from '../../utils/garage/recientes';
import { isValidPlate, normalizePlate } from '../../utils/vehicleLookup';
import { Anillo, Aviso, Cargando, CifraViva, Contadores, ErrorVista, Estado, Vacio, VistaPerfil, sinMovimiento, useInclinar, usePerfil } from '../vista';
import { mensajeDe, Pestanas, Placa, plural, soloDigitos, useAccion, Volver } from './comun';
import FichaInvitado from './FichaInvitado';
import FotoAuto from './FotoAuto';
import { AVISO_PATENTE, CampoPatente } from './Hojas';
import { Persona } from './Llave';
import useTieneGarage from '../../hooks/useTieneGarage';
import '../../styles/garage-consultar.css';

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

/** Lo que miré y lo que pedí ver, un auto por tarjeta. */
const useHistorial = () => useQuery({
  queryKey: ['garage', 'consultas'], staleTime: 0,
  queryFn: async () => { const [consultas, enviadas, recientes] = await Promise.all([listarConsultas().catch(() => []), listarSolicitudesEnviadas().catch(() => []), cargarRecientes()]); return { autos: agruparPorAuto(unirHistorial(consultas, enviadas, recientes)), locales: recientes.length }; },
});

const ESTADO = { COMPLETADA: 'Visto', CERRADO: 'Cerrado', ACEPTADA: 'Con permiso', CON_ACCESO: 'Con permiso', EN_REVISION: 'Esperando permiso', RECHAZADA: 'No aceptó' };
const ACCION = { abiertos: 'Entrar a su Garage', espera: 'Ver si respondió', cerrados: 'Probar de nuevo' };
const GRUPOS = [
  { id: 'todos', texto: 'autos mirados', icono: History, tono: 'azul' },
  { id: 'abiertos', texto: 'con la puerta abierta', icono: LockOpen, tono: 'verde' },
  { id: 'espera', texto: 'esperando permiso', icono: Clock, tono: 'ambar' },
  { id: 'cerrados', texto: 'cerrados', icono: Lock, tono: 'rojo' },
];

function TarjetaMirado({ auto: i, orden, ocupado, onRepetir }) {
  const inclinar = useInclinar(3);
  const grupo = grupoHistorial(i.estado);
  const cuerpo = (
    <>
      <span className="gc-mirado-foto"><FotoAuto auto={i} alt="" /><Estado tono={TONO_HISTORIAL[i.estado] || 'gris'}>{ESTADO[i.estado] || estadoHistorialLabel(i.estado)}</Estado></span>
      <span className="gc-mirado-datos">
        <strong>{i.detalle}</strong>
        {i.patente ? <Placa patente={i.patente} /> : <small>Patente reservada</small>}
        <small><Clock size={15} aria-hidden="true" /> {fechaConsultaLabel(i.fecha)}{i.veces > 1 && ` · ${i.veces} veces`}</small>
      </span>
      {i.patente ? <em>{ACCION[grupo] || 'Volver a mirar'} <ArrowRight size={17} aria-hidden="true" /></em> : <em>{grupo === 'espera' ? 'Te avisamos si responde' : 'Búscalo por persona'}</em>}
    </>
  );
  return <li style={{ '--i': Math.min(orden, 8) }}>{i.patente ? <button type="button" className={`gc-mirado is-${grupo || 'visto'}`} disabled={ocupado} onClick={() => onRepetir(i.patente)} {...inclinar}>{cuerpo}</button> : <div className={`gc-mirado is-${grupo || 'visto'}`}>{cuerpo}</div>}</li>;
}

function MiradosAntes({ historial, ocupado, onRepetir, onOtro }) {
  const { data, refetch } = historial;
  const [grupo, setGrupo] = useState('todos');
  const autos = data.autos;
  const de = (id) => (id === 'todos' ? autos : autos.filter((i) => grupoHistorial(i.estado) === id));
  const activo = de(grupo).length ? grupo : 'todos';
  const lista = de(activo);
  return (
    <section className="gc-mirados" aria-labelledby="gc-mirados">
      <header className="gc-titulo"><div><h3 id="gc-mirados">Los que ya miraste</h3><p>Toca uno para volver a entrar sin escribir su patente.</p></div>{data.locales > 0 && <button type="button" className="vp-enlace" onClick={async () => { await borrarRecientes(); refetch(); }}><Trash2 size={17} aria-hidden="true" /> Borrar los de este equipo</button>}</header>
      <Contadores etiqueta="Filtrar los autos que miraste" activo={activo} onElegir={setGrupo} items={GRUPOS.filter(({ id }) => id === 'todos' || de(id).length).map((g) => ({ ...g, valor: <CifraViva valor={de(g.id).length} /> }))} />
      <ul className="gc-rejilla" key={activo}>
        {lista.map((i, n) => <TarjetaMirado key={i.clave} auto={i} orden={n} ocupado={ocupado} onRepetir={onRepetir} />)}
        {lista.length < 5 && <li className="gc-otro"><button type="button" onClick={onOtro}><i><Search size={24} aria-hidden="true" /></i><strong>¿Quieres mirar otro auto?</strong><small>Escribe su patente y entra a su Garage.</small></button></li>}
      </ul>
    </section>
  );
}

/** Autos a la venta cuyo dueño dejó el Garage abierto: se entra sin pedir permiso. */
function Abiertos() {
  const { data } = useQuery({ queryKey: ['ventas', 'con-garage-abierto'], queryFn: () => listarVentas({ tipo: 'TODOS' }), enabled: COMUNIDAD_ACTIVA, staleTime: 60_000, retry: false });
  const autos = (data?.items || []).filter((v) => v.garageAbierto && !v.propio).slice(0, 10);
  if (!autos.length) return null;
  return (
    <section className="gc-abiertos" aria-labelledby="gc-abiertos">
      <header className="gc-titulo"><div><h3 id="gc-abiertos"><i className="gc-pulso" aria-hidden="true" /> Garages abiertos ahora</h3><p>Están en venta y puedes entrar sin pedir permiso.</p></div><Link className="gc-todos" to={ROUTES.vehicles}>Ver autos en venta <ArrowRight size={17} aria-hidden="true" /></Link></header>
      <ul>{autos.map((v, n) => {
        const salud = selloSalud(v.sello?.salud ?? null);
        return (
          <li key={v.id} style={{ '--i': Math.min(n, 8) }}>
            <Link className="gc-abierto" to={vehicleGaragePath(v.id)} aria-label={`Entrar al Garage de ${v.titulo}`}>
              <FotoAuto auto={v} cubrir={!v.imagenGenerica} alt="" />
              <span className="gc-abierto-datos"><strong>{v.titulo}</strong><small>{[kmTexto(v.km), v.comuna].filter(Boolean).join(' · ') || 'En venta'}</small><b>{precioAvisoTexto(v.precio)}</b></span>
              <span className="gc-abierto-salud"><Anillo valor={v.sello?.salud ?? null} tamano={58} color={COLOR_SALUD[salud?.tone] || '#64748b'} etiqueta={v.sello?.salud == null ? 'Estado sin datos' : `Estado ${v.sello.salud} de 100`} /><span><b>{salud ? (salud.tone === 'red' ? salud.label : `Estado ${salud.label.toLowerCase()}`) : 'Estado sin datos'}</b><small>{v.sello?.arreglos > 0 ? plural(v.sello.arreglos, 'trabajo anotado', 'trabajos anotados') : 'Sin trabajos anotados'}</small></span></span>
              <em><DoorOpen size={18} aria-hidden="true" /> Entrar al Garage</em>
            </Link>
          </li>
        );
      })}</ul>
    </section>
  );
}

const COLOR_SALUD = { green: '#12945a', yellow: '#e08a00', amber: '#e08a00', orange: '#e08a00', red: '#d6161d' };
const VERAS = [['inspeccion', 'Su estado', 'Cuánta vida le queda a cada pieza'], ['historial', 'Su historia', 'Mantenciones y boletas anotadas'], ['documentos', 'Sus papeles', 'Qué está vigente y qué vence pronto']];
const COMO = [[Search, 'Busca el auto', 'Por su patente, por su dueño o con el código que te dieron.'], [KeyRound, 'Entra o pide permiso', 'Si está abierto entras de inmediato. Si no, su dueño te responde.'], [ClipboardCheck, 'Revisa antes de decidir', 'Piezas, mantenciones y papeles en un solo lugar.']];
const PARA_QUE = {
  workshop: '¿Te llega un auto al taller? Mira qué se le ha hecho y qué le toca antes de recibirlo.',
  seller: '¿Un cliente no sabe qué pieza necesita? Con su permiso, mira qué le falta a su auto.',
  dealer: '¿Te ofrecen un auto? Revisa su historia y sus papeles antes de ponerle precio.',
  buyer: '¿Vas a comprar un auto usado? Pídele al dueño que te deje ver su Garage: ahí no hay cuentos.',
};

/** A la derecha del buscador: el auto que se busca o ya se miró y, si no hay ninguno, lo que se podrá ver. */
function Escenario({ auto, buscando, patente }) {
  return (
    <aside className={`gc-escena ${buscando ? 'is-buscando' : ''}`} aria-label={auto ? 'El auto de esa patente' : 'Lo que podrás ver'}>
      {buscando && <><i className="gc-haz" aria-hidden="true" /><p className="gc-aviso" role="status"><Loader2 size={18} aria-hidden="true" /> Buscando {patente ? `el Garage de ${patente}` : 'su Garage'}…</p></>}
      {!buscando && auto && (
        <div className="gc-conocido" key={auto.clave}>
          <FotoAuto auto={auto} alt="" perezosa={false} />
          <span><small>Este auto ya lo miraste</small><strong>{auto.detalle}</strong><span>{fechaConsultaLabel(auto.fecha)}</span></span>
        </div>
      )}
      {!buscando && !auto && (
        <>
          <h3>Adentro vas a ver</h3>
          <ul>{VERAS.map(([imagen, titulo, texto], n) => <li key={titulo} style={{ '--n': n }}><img src={`/garage/funciones/${imagen}.png`} alt="" /><span><b>{titulo}</b><small>{texto}</small></span></li>)}</ul>
        </>
      )}
    </aside>
  );
}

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
  const visor = useRef(null);
  const perfil = usePerfil();
  const historial = useHistorial();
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
  const autos = historial.data?.autos || [];
  const repetir = (p) => { setModo('patente'); window.scrollTo({ top: 0, behavior: sinMovimiento() ? 'auto' : 'smooth' }); porPatente(p); };
  const buscarOtro = () => { setModo('patente'); setObjetivo(null); setPatente(''); setError(''); window.scrollTo({ top: 0, behavior: sinMovimiento() ? 'auto' : 'smooth' }); requestAnimationFrame(() => visor.current?.querySelector('.ga-placa-campo input')?.focus({ preventScroll: true })); };
  const conPermiso = autos.find((i) => i.estado === 'ACEPTADA' && i.patente);
  const consejo = conPermiso
    ? { texto: `¡Te dieron permiso! Ya puedes entrar al Garage del ${conPermiso.detalle}.`, boton: 'Entrar ahora', alTocar: () => repetir(conPermiso.patente) }
    : { texto: PARA_QUE[perfil] || PARA_QUE.buyer };
  return (
    <VistaPerfil vista="garage_consultar" perfil="buyer" icono={Search} titulo="Mirar el Garage de otro auto" bajada="Su estado y su historia, si su dueño te deja verlos." className="ga gc" consejo={consejo}
      accion={directo?.desde ? <Volver a={directo.desde}>Volver al perfil</Volver> : <Volver a={profilePath(esAutomotora ? 'flota' : tieneGarage ? 'garage' : 'resumen')}>{esAutomotora ? 'Mi flota' : tieneGarage ? 'Mi Garage' : 'Mi cuenta'}</Volver>}>
      <div className="gc-visor" ref={visor}>
        <section className="gc-buscar" aria-label="Buscar un auto">
          <Pestanas etiqueta="Cómo buscarlo" activa={modo} onElegir={(m) => { setModo(m); setObjetivo(null); setError(''); }} items={[{ id: 'patente', texto: 'Por patente' }, { id: 'persona', texto: 'Por persona' }, { id: 'codigo', texto: 'Con código' }]} />
          <div className="gc-modo" key={modo}>
            {modo === 'patente' && <form className="gc-patente" onSubmit={(e) => { e.preventDefault(); porPatente(); }}><CampoPatente etiqueta="Escribe la patente del auto" valor={patente} error={error} onCambiar={(v) => { setPatente(v); setError(''); }} /><button type="submit" className="gc-ir" disabled={ocupado || !patente}>{ocupado ? <Loader2 size={20} aria-hidden="true" /> : <Search size={20} aria-hidden="true" />} {ocupado ? 'Buscando…' : 'Ver su Garage'}</button></form>}
            {modo === 'patente' && autos.some((i) => i.patente) && <div className="gc-rapidos"><span>Últimos:</span>{autos.filter((i) => i.patente).slice(0, 4).map((i) => <button key={i.clave} type="button" disabled={ocupado} onClick={() => porPatente(i.patente)} aria-label={`Consultar ${i.detalle}, patente ${i.patente}`}>{i.patente}</button>)}</div>}
            {modo === 'persona' && <PorPersona onElegir={deFlota} />}
            {modo === 'codigo' && <ConCodigo />}
            {error && modo !== 'patente' && <Aviso tono="rojo">{error}</Aviso>}
          </div>
          <ul className="gc-promesas"><li><ShieldCheck size={17} aria-hidden="true" /> El dueño decide quién entra</li><li><Eye size={17} aria-hidden="true" /> Cuando miras un auto, su dueño lo sabe</li></ul>
        </section>
        <div ref={abajo} className="gc-lado">
          {objetivo && !ocupado ? <Cerrado key={objetivo.auto.vehiculoId ?? objetivo.auto.patente} objetivo={objetivo} onAbierto={abierto} onCambio={setObjetivo} />
            : <Escenario buscando={ocupado} patente={modo === 'patente' ? patente : ''} auto={modo === 'patente' && patente.length >= 5 ? autos.find((i) => i.patente === patente) : null} />}
        </div>
      </div>
      {historial.isPending ? <Cargando filas={2} /> : autos.length > 0 ? <MiradosAntes historial={historial} ocupado={ocupado} onRepetir={repetir} onOtro={buscarOtro} /> : (
        <section className="gc-como" aria-label="Cómo funciona"><ol>{COMO.map(([Icono, titulo, texto], n) => <li key={titulo} style={{ '--i': n }}><i><Icono size={24} aria-hidden="true" /></i><span><strong>{titulo}</strong><small>{texto}</small></span></li>)}</ol></section>
      )}
      <Abiertos />
    </VistaPerfil>
  );
}
