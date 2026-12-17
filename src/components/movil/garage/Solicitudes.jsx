import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../../routes/paths';
import { aceptarSolicitud, HORAS_PERMISO, pedirAcceso, perfilSolicitante, rechazarSolicitud } from '../../../services/garageApi';
import { mesAnioLabel, nombreVehiculo, viaConsultaLabel } from '../../../utils/garage/garage';
import { K, mensajeDe, plural, useAccion } from '../../garage/comun';
import { useSolicitudes } from '../../garage/Solicitudes';
import { Boton, Cargando, Estado, Fallo, Hoja, Ico, Pestanas, Txt, Vacio } from '../ui';
import { FotoLibre, Rostro } from './piezasLlave';
import { Duracion, duracionLabel, TarjetaAcceso, TarjetaEntrega, TarjetaResuelta, useResponder } from './SolicitudesTarjetas';

const TIPO = { TALLER: ['Taller', 'green'], TIENDA: ['Tienda', 'blue'], PERSONA: ['Persona', 'neutral'] };
/** El servidor deja ver el perfil de quien pidió hasta 30 días después de aceptarlo. */
const conPerfil = (s) => s.estado === 'ACEPTADA' && (!s.respondidaAt || Date.now() - Date.parse(s.respondidaAt) < 30 * 86_400_000);
const resueltaEn = (s) => Date.parse(s.respondidaAt ?? s.fecha) || 0;

/** Un vehículo del Garage de otro: lo abierto se entra; a lo cerrado se le pide acceso. */
function Ajeno({ v, accion }) {
  const [icono, tono, acceso] = v.via ? ['checkmark-circle', 'green', viaConsultaLabel(v.via)] : v.solicitud === 'EN_REVISION' ? ['time', 'blue', 'En revisión'] : v.solicitud === 'RECHAZADA' ? ['close-circle', 'red', 'Solicitud rechazada'] : ['lock-closed', 'neutral', v.requierePin ? 'Cerrado · abre con PIN' : 'Cerrado · pide permiso'];
  return (
    <li className="al-ajeno">
      <div><FotoLibre auto={v} ancho={104} /><div><Txt v="strong" l={2}>{[v.marca, v.modelo].filter(Boolean).join(' ') || 'Vehículo'}</Txt><Txt v="caption" c="muted" l={2}>{[v.anio, v.version, v.combustible].filter(Boolean).join(' · ')}</Txt>{v.patente ? <Txt v="label" c="primary" className="al-placa es-fina">{v.patente}</Txt> : <Txt v="caption" c="muted">Patente oculta</Txt>}<Estado tono={tono} icono={icono} chico>{acceso}</Estado></div></div>
      {accion}
    </li>
  );
}

/** Quién pide ver mi Garage: su perfil, lo que sirve para decidir y su propio Garage (`PerfilSolicitanteModal`). */
function Perfil({ id, pendiente, horas, onElegirHoras, ocupado, error, onAceptar, onRechazar, onCerrar }) {
  const ir = useNavigate();
  const cache = useQueryClient();
  const clave = [...K.solicitudes, 'perfil', id];
  const { data: p, error: falla, isPending, refetch } = useQuery({ queryKey: clave, queryFn: () => perfilSolicitante(id) });
  const [pidiendo, setPidiendo] = useState(null);
  const pedido = useAccion();
  const pedir = async (v) => {
    setPidiendo(v.vehiculoId);
    if (await pedido.correr(() => pedirAcceso({ solicitudId: id, vehiculoId: v.vehiculoId }))) cache.setQueryData(clave, (antes) => antes && { ...antes, vehiculos: antes.vehiculos.map((x) => (x.vehiculoId === v.vehiculoId ? { ...x, solicitud: 'EN_REVISION' } : x)) });
    setPidiendo(null);
  };
  const s = p?.solicitud;
  const [tipo, tono] = TIPO[s?.tipo] || TIPO.PERSONA;
  return (
    <Hoja titulo="Perfil de quien lo pide" className="al-ventana" fijo={ocupado} onCerrar={onCerrar}>
      {!p ? (isPending ? <Cargando filas={2} /> : <Fallo titulo="No pudimos cargar el perfil" onReintentar={refetch}>{mensajeDe(falla)}</Fallo>) : (
        <>
          <div className="al-quien"><Rostro src={s.imagenUrl} nombre={s.nombre} s={80} /><Txt v="h2" as="p" centro>{s.nombre}</Txt><Estado tono={tono} chico>{tipo}</Estado></div>
          <ul className="al-datos-perfil">{[
            ['calendar-outline', `En RepuesTop desde ${mesAnioLabel(p.miembroDesde)}`],
            p.comuna && ['location-outline', p.comuna],
            ['car-outline', `${plural(p.vehiculos.length, 'vehículo', 'vehículos')} en su Garage`],
            ['key-outline', `${pendiente ? 'Pide ver' : 'Le diste acceso a'} tu ${nombreVehiculo(s.marca, s.modelo, 'vehículo')} · ${s.patente}`],
          ].filter(Boolean).map(([icono, texto]) => <li key={icono}><Ico n={icono} s={20} c="var(--gris)" /><Txt v="caption">{texto}</Txt></li>)}</ul>
          {pendiente && <><Duracion horas={horas} onElegir={onElegirHoras} /><div className="al-mitades"><Boton tipo="borde" disabled={ocupado} onClick={onRechazar}>Rechazar</Boton><Boton disabled={ocupado} onClick={onAceptar}>Aceptar</Boton></div></>}
          {error && <Txt v="caption" c="error" as="p" role="alert">{error}</Txt>}
          <Txt v="h3" as="h3">Su Garage</Txt>
          {pedido.error && <Txt v="caption" c="error" as="p" role="alert">{pedido.error}</Txt>}
          {p.vehiculos.length === 0 ? <Txt v="caption" c="muted" as="p">No tiene vehículos en su Garage.</Txt> : (
            <>
              <ul className="ap-lista">{p.vehiculos.map((v) => <Ajeno key={v.vehiculoId} v={v} accion={v.patente ? <Boton alto="sm" ancho onClick={() => { onCerrar(); ir(`${ROUTES.garageConsult}?patente=${encodeURIComponent(v.patente)}`); }}>Entrar</Boton> : <Boton tipo="borde" alto="sm" ancho disabled={Boolean(v.solicitud) || pedido.ocupado} cargando={pidiendo === v.vehiculoId} onClick={() => pedir(v)}>{v.solicitud === 'EN_REVISION' ? 'Solicitud enviada' : v.solicitud === 'RECHAZADA' ? 'Rechazada' : 'Solicitar acceso'}</Boton>} />)}</ul>
              <Txt v="caption" c="muted" as="p">Si le pides acceso, verá tu nombre, tu foto y tus vehículos.</Txt>
            </>
          )}
        </>
      )}
    </Hoja>
  );
}

/** Las solicitudes para ver o recibir mis vehículos: las pendientes se responden aquí y las demás quedan en el historial. */
export default function Solicitudes() {
  const cache = useQueryClient();
  const { accesos, traspasos } = useSolicitudes();
  const [pestana, setPestana] = useState('pendientes');
  const [elegidas, setElegidas] = useState({});
  const [aviso, setAviso] = useState('');
  const [perfil, setPerfil] = useState(null);
  const avisarEntrega = (acepta, t) => setAviso(acepta ? `Entregaste tu ${[t.marca ?? 'vehículo', t.modelo].filter(Boolean).join(' ')} a ${t.nombre.replace(/\.$/, '')}.` : `Rechazaste la solicitud de ${t.nombre.replace(/\.$/, '')}. El vehículo sigue en tu Garage.`);
  const { ocupada, error, setError, responder, responderEntrega, entregar, confirmacion, renovar } = useResponder(avisarEntrega);
  const horasDe = (id) => elegidas[id] ?? HORAS_PERMISO.SEMANA;
  const elegirHoras = (id, horas) => setElegidas((antes) => ({ ...antes, [id]: horas }));

  const contestar = async (s, acepta) => {
    const horas = horasDe(s.id);
    setAviso('');
    if (!await responder(`a${s.id}`, () => (acepta ? aceptarSolicitud(s.id, horas) : rechazarSolicitud(s.id)))) return;
    // Pasa al historial al tiro, con sus fechas; el servidor las confirma enseguida.
    const ahora = new Date();
    const cambios = { estado: acepta ? 'ACEPTADA' : 'RECHAZADA', respondidaAt: ahora.toISOString(), accesoEstado: acepta ? 'VIGENTE' : null, accesoHasta: acepta ? new Date(ahora.getTime() + horas * 3_600_000).toISOString() : null };
    cache.setQueryData([...K.solicitudes, 'accesos'], (lista) => lista?.map((x) => (x.id === s.id ? { ...x, ...cambios } : x)));
    setAviso(acepta ? `Le diste acceso a ${s.nombre} por ${duracionLabel(horas)}.` : `Rechazaste la solicitud de ${s.nombre.replace(/\.$/, '')}.`);
    // Aceptando desde el perfil se sigue mirando su Garage; rechazando, se cierra.
    if (!acepta) setPerfil(null);
    renovar();
  };

  const recibidas = accesos.data || [];
  const entregas = traspasos.data || [];
  const porVer = recibidas.filter((s) => s.estado === 'PENDIENTE');
  const porEntregar = entregas.filter((t) => t.estado === 'PENDIENTE');
  const resueltas = entregas.filter((t) => t.estado !== 'PENDIENTE');
  const historial = recibidas.filter((s) => s.estado !== 'PENDIENTE').sort((a, b) => resueltaEn(b) - resueltaEn(a));
  const grupos = [
    ['Entregas de vehículos', resueltas.map((t) => <TarjetaEntrega key={t.id} solicitud={t} />)],
    ...[['Con acceso vigente', (s) => s.accesoEstado === 'VIGENTE'], ['Anteriores', (s) => s.accesoEstado !== 'VIGENTE']].map(([titulo, va]) => [titulo, historial.filter(va).map((s) => <TarjetaResuelta key={s.id} solicitud={s} onPerfil={conPerfil(s) ? () => { setError(''); setPerfil(s.id); } : undefined} />)]),
  ].filter(([, lista]) => lista.length);
  const enPerfil = perfil && porVer.find((s) => s.id === perfil);

  return (
    <div className="al-solicitudes">
      <div className="al-disuelta"><img src="/garage/solicitudes-banner.webp" alt="Solicitudes. Aquí verás las solicitudes relacionadas con tus vehículos" /></div>
      {!accesos.data ? (accesos.isPending ? <Cargando /> : <Fallo titulo="No pudimos cargar las solicitudes" onReintentar={() => { accesos.refetch(); traspasos.refetch(); }}>{mensajeDe(accesos.error)}</Fallo>) : (
        <>
          <Pestanas etiqueta="Solicitudes" activa={pestana} onElegir={setPestana} items={[{ id: 'pendientes', texto: 'Pendientes', cuantos: porVer.length + porEntregar.length }, { id: 'historial', texto: 'Historial', cuantos: historial.length + resueltas.length }]} />
          {aviso && <div className="al-hecho" role="status"><Ico n="checkmark-circle" s={20} c="var(--bien)" /><Txt v="caption">{aviso}</Txt></div>}
          {error && !perfil && <Txt v="caption" c="error" as="p" role="alert">{error}</Txt>}
          {pestana === 'pendientes' ? (porVer.length + porEntregar.length === 0 ? <Vacio icono="key-outline" titulo="No tienes solicitudes pendientes">Cuando alguien quiera ver o recibir uno de tus vehículos, aparecerá aquí.</Vacio> : (
            <>
              {porEntregar.map((t) => <TarjetaEntrega key={`t${t.id}`} solicitud={t} enviando={ocupada === `t${t.id}`} ocupado={Boolean(ocupada)} onAceptar={() => { setAviso(''); entregar(t); }} onRechazar={() => { setAviso(''); responderEntrega(t, false); }} />)}
              {porVer.map((s) => <TarjetaAcceso key={s.id} solicitud={s} horas={horasDe(s.id)} onElegirHoras={(h) => elegirHoras(s.id, h)} enviando={ocupada === `a${s.id}`} ocupado={Boolean(ocupada)} onPerfil={() => { setError(''); setPerfil(s.id); }} onAceptar={() => contestar(s, true)} onRechazar={() => contestar(s, false)} />)}
            </>
          )) : grupos.length === 0 ? <Vacio icono="time-outline" titulo="Aún no tienes historial">Las solicitudes que respondas quedan aquí, con sus fechas.</Vacio>
            : grupos.map(([titulo, lista]) => <section key={titulo} className="ap-seccion"><Txt v="h3" as="h2">{titulo}</Txt>{lista}</section>)}
        </>
      )}
      {confirmacion}
      {perfil && <Perfil id={perfil} pendiente={Boolean(enPerfil)} horas={horasDe(perfil)} onElegirHoras={(h) => elegirHoras(perfil, h)} ocupado={Boolean(ocupada)} error={error} onAceptar={() => enPerfil && contestar(enPerfil, true)} onRechazar={() => enPerfil && contestar(enPerfil, false)} onCerrar={() => setPerfil(null)} />}
    </div>
  );
}
