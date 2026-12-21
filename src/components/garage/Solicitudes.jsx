import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Car, Check, Inbox, KeyRound, MapPin, X } from 'lucide-react';
import { ROUTES } from '../../routes/paths';
import { aceptarSolicitud, aceptarSolicitudTraspaso, HORAS_PERMISO, listarSolicitudes, listarSolicitudesTraspaso, pedirAcceso, perfilSolicitante, rechazarSolicitud, rechazarSolicitudTraspaso } from '../../services/garageApi';
import { fechaConsultaLabel, fechaHoraLabel, mesAnioLabel, nombreVehiculo, viaConsultaLabel } from '../../utils/garage/garage';
import { conPerfilVisible, resueltaEn } from '../../utils/garage/solicitudes';
import ConfirmDialog from '../ConfirmDialog';
import { Aviso, Cargando, ErrorVista, Estado, HojaVista, Vacio } from '../vista';
import { AutoLinea, K, mensajeDe, Opciones, plural, useAccion } from './comun';
import { Persona } from './Llave';

const ESTADOS = { PENDIENTE: ['ambar', 'Por responder'], ACEPTADA: ['verde', 'Aceptada'], RECHAZADA: ['gris', 'Rechazada'], VENCIDA: ['gris', 'Venció'] };
const autoDe = (s) => ({ marca: s.marca, modelo: s.modelo, anio: s.anio, patente: s.patente, carroceria: s.carroceria, color: s.color, imagenUrl: s.vehiculoImagenUrl });

/** Solicitudes de acceso y de entrega de mis autos. `pendientes` sirve para los contadores. */
export function useSolicitudes({ activa = true } = {}) {
  const accesos = useQuery({ queryKey: [...K.solicitudes, 'accesos'], queryFn: listarSolicitudes, enabled: activa, staleTime: 20_000 });
  const traspasos = useQuery({ queryKey: [...K.solicitudes, 'traspasos'], queryFn: listarSolicitudesTraspaso, enabled: activa, staleTime: 20_000 });
  const pendientes = [...(accesos.data || []), ...(traspasos.data || [])].filter((s) => s.estado === 'PENDIENTE').length;
  return { accesos, traspasos, pendientes };
}

export const useRenovar = () => { const cache = useQueryClient(); return () => cache.invalidateQueries({ queryKey: ['garage'] }); };

/** Alguien que tiene el código pide el auto: aceptarlo lo saca de mi Garage. */
export function SolicitudTraspasoTarjeta({ solicitud: s, onListo }) {
  const renovar = useRenovar();
  const [confirmando, setConfirmando] = useState(false);
  const { ocupado, error, correr } = useAccion();
  const responder = (acepta) => correr(async () => { await (acepta ? aceptarSolicitudTraspaso : rechazarSolicitudTraspaso)(s.id); setConfirmando(false); onListo?.(acepta); setTimeout(renovar, 60); });
  const pendiente = s.estado === 'PENDIENTE';
  const auto = nombreVehiculo(s.marca, s.modelo);
  return (
    <article className={`ga-solicitud ${pendiente ? 'is-viva' : ''}`}>
      <header><div className="ga-persona"><Persona p={s} /></div><Estado tono={ESTADOS[s.estado][0]}>{ESTADOS[s.estado][1]}</Estado></header>
      <p><KeyRound size={18} aria-hidden="true" /> {pendiente ? 'Quiere recibir' : 'Pidió recibir'} tu <strong>{auto}</strong> con el código de entrega · {fechaConsultaLabel(s.fecha)}</p>
      <AutoLinea auto={autoDe(s)} />
      {pendiente && <div className="ga-botones"><button type="button" className="vp-boton is-verde" disabled={ocupado} onClick={() => setConfirmando(true)}><Check size={18} aria-hidden="true" /> Entregarle el auto</button><button type="button" className="vp-boton is-suave" disabled={ocupado} onClick={() => responder(false)}><X size={18} aria-hidden="true" /> No es quien compró</button></div>}
      {error && !confirmando && <Aviso tono="rojo">{error}</Aviso>}
      <ConfirmDialog isOpen={confirmando} tone="warning" title={`¿Entregarle tu ${auto} a ${s.nombre}?`} message="Sale de tu Garage y pasa al suyo con su historia. No se puede deshacer: hazlo cuando ya tengas el pago." confirmLabel="Sí, entregarlo" cancelLabel="Todavía no" isBusy={ocupado} error={confirmando ? error : ''} onConfirm={() => responder(true)} onCancel={() => setConfirmando(false)} />
    </article>
  );
}

const CUANTO = [['24 horas', HORAS_PERMISO.DIA], ['7 días', HORAS_PERMISO.SEMANA], ['30 días', HORAS_PERMISO.MES]].map(([label, valor]) => ({ label, valor }));
const cuantoLabel = (horas) => CUANTO.find((c) => c.valor === horas)?.label ?? `${horas} horas`;
const accesoDe = (v) => (v.via ? ['verde', viaConsultaLabel(v.via)] : v.solicitud === 'EN_REVISION' ? ['azul', 'En revisión'] : v.solicitud === 'RECHAZADA' ? ['rojo', 'Solicitud rechazada'] : ['gris', v.requierePin ? 'Cerrado · abre con PIN' : 'Cerrado · pide permiso']);

/**
 * Quién pide ver mi Garage: su perfil, cuánto tiempo darle y su propio Garage, para entrar si está abierto o pedirle acceso
 * (como en el celular). `pendiente`: aún no se responde; si no, es una ya aceptada.
 */
function HojaPerfil({ solicitud: s, pendiente, onCerrar, onRespondida }) {
  const ir = useNavigate();
  const cache = useQueryClient();
  const renovar = useRenovar();
  const clave = [...K.solicitudes, 'perfil', s.id];
  const perfil = useQuery({ queryKey: clave, queryFn: () => perfilSolicitante(s.id) });
  const [horas, setHoras] = useState(HORAS_PERMISO.SEMANA);
  const [pidiendo, setPidiendo] = useState(null);
  const { ocupado, error, correr } = useAccion();
  const pedido = useAccion();
  // Ya respondida: el pie se va al tiro. La lista se renueva después y, entre medio, se podía aceptar dos veces.
  const [respondida, setRespondida] = useState(false);
  const responder = (acepta) => correr(async () => {
    await (acepta ? aceptarSolicitud(s.id, horas) : rechazarSolicitud(s.id));
    setRespondida(true);
    onRespondida(acepta ? `Le diste acceso a ${s.nombre} por ${cuantoLabel(horas)}.` : `Rechazaste la solicitud de ${s.nombre.replace(/\.$/, '')}.`);
    renovar();
    // Aceptando se sigue mirando su Garage; rechazando, se cierra.
    if (!acepta) onCerrar();
  });
  const pedir = async (v) => {
    setPidiendo(v.vehiculoId);
    if (await pedido.correr(() => pedirAcceso({ solicitudId: s.id, vehiculoId: v.vehiculoId }))) cache.setQueryData(clave, (antes) => antes && { ...antes, vehiculos: antes.vehiculos.map((x) => (x.vehiculoId === v.vehiculoId ? { ...x, solicitud: 'EN_REVISION' } : x)) });
    setPidiendo(null);
  };
  const p = perfil.data;
  return (
    <HojaVista titulo={pendiente ? `${s.nombre} quiere ver tu auto` : `Perfil de ${s.nombre}`} bajada={`${nombreVehiculo(s.marca, s.modelo)} · ${s.patente}`} fijo={ocupado} onCerrar={onCerrar} ancha
      pie={pendiente && !respondida && <><button type="button" className="vp-boton is-suave" disabled={ocupado} onClick={() => responder(false)}>Rechazar</button><button type="button" className="vp-boton" disabled={ocupado} onClick={() => responder(true)}>{ocupado ? 'Un momento…' : 'Dejarlo entrar'}</button></>}>
      <div className="ga-formulario">
        {perfil.isPending ? <Cargando filas={2} /> : !p ? <ErrorVista titulo="No pudimos cargar el perfil" onReintentar={perfil.refetch}>{mensajeDe(perfil.error)}</ErrorVista> : (
          <>
            <div className="ga-persona is-elegida"><Persona p={{ ...s, comuna: p.comuna }} /></div>
            <ul className="ga-perfil-datos">
              {p.miembroDesde && <li><CalendarDays size={18} aria-hidden="true" /> En RepuesTop desde {mesAnioLabel(p.miembroDesde)}</li>}
              {p.comuna && <li><MapPin size={18} aria-hidden="true" /> {p.comuna}</li>}
              <li><Car size={18} aria-hidden="true" /> {plural(p.vehiculos.length, 'auto en su Garage', 'autos en su Garage')}</li>
              <li><KeyRound size={18} aria-hidden="true" /> {pendiente ? 'Pide ver' : 'Le diste acceso a'} tu {nombreVehiculo(s.marca, s.modelo, 'auto')} · {s.patente}</li>
            </ul>
          </>
        )}
        {pendiente && <div><p className="ga-rotulo">¿Por cuánto tiempo lo dejas mirar?</p><Opciones titulo="Por cuánto tiempo" columnas="tres" opciones={CUANTO} valor={horas} onCambiar={setHoras} /><p className="ga-apoyo">Verá el estado y el historial de tu auto. No ve tu teléfono ni tu dirección, y puedes cortarlo cuando quieras en la llave digital.</p></div>}
        {error && <Aviso tono="rojo">{error}</Aviso>}
        {p && (
          <section className="ga-su-garage" aria-label="Su Garage">
            <h4>Su Garage</h4>
            {pedido.error && <Aviso tono="rojo">{pedido.error}</Aviso>}
            {p.vehiculos.length === 0 ? <p className="ga-apoyo">No tiene autos en su Garage.</p> : (
              <>
                <ul>{p.vehiculos.map((v) => {
                  const [tono, acceso] = accesoDe(v);
                  return (
                    <li key={v.vehiculoId}>
                      <AutoLinea auto={{ ...v, alias: null }} detalle={[v.anio, v.version, v.combustible, v.patente || 'Patente oculta'].filter(Boolean).join(' · ')}><Estado tono={tono}>{acceso}</Estado></AutoLinea>
                      {v.patente ? <button type="button" className="vp-boton" onClick={() => { onCerrar(); ir(`${ROUTES.garageConsult}?patente=${encodeURIComponent(v.patente)}`); }}>Entrar</button>
                        : <button type="button" className="vp-boton is-suave" disabled={Boolean(v.solicitud) || pedido.ocupado} onClick={() => pedir(v)}>{pidiendo === v.vehiculoId ? 'Enviando…' : v.solicitud === 'EN_REVISION' ? 'Solicitud enviada' : v.solicitud === 'RECHAZADA' ? 'Rechazada' : 'Solicitar acceso'}</button>}
                    </li>
                  );
                })}</ul>
                <p className="ga-apoyo">Si le pides acceso, verá tu nombre, tu foto y tus autos.</p>
              </>
            )}
          </section>
        )}
      </div>
    </HojaVista>
  );
}

const pieDeAcceso = (s) => (s.estado !== 'ACEPTADA' ? s.respondidaAt && `Respondida ${fechaConsultaLabel(s.respondidaAt)}` : s.accesoEstado === 'VIGENTE' ? s.accesoHasta && `Puede mirar hasta el ${fechaHoraLabel(s.accesoHasta)}` : 'Ya no tiene acceso');

export default function Solicitudes() {
  const { accesos, traspasos } = useSolicitudes();
  const [abierta, setAbierta] = useState(null);
  const [aviso, setAviso] = useState('');
  if (accesos.isPending || traspasos.isPending) return <Cargando />;
  if (!accesos.data || !traspasos.data) return <ErrorVista titulo="No pudimos cargar tus solicitudes" onReintentar={() => { accesos.refetch(); traspasos.refetch(); }}>{mensajeDe(accesos.error || traspasos.error)}</ErrorVista>;
  const todas = [...traspasos.data.map((s) => ({ ...s, traspaso: true })), ...accesos.data].sort((a, b) => (b.estado === 'PENDIENTE') - (a.estado === 'PENDIENTE') || (a.estado === 'PENDIENTE' ? b.fecha.localeCompare(a.fecha) : resueltaEn(b) - resueltaEn(a)));
  if (!todas.length) return <Vacio icono={Inbox} titulo="Nadie te ha pedido nada">Cuando alguien quiera ver uno de tus autos, o recibirlo porque lo compró, lo decides aquí.</Vacio>;
  const enAbierta = abierta && accesos.data.find((s) => s.id === abierta.id);
  return (
    <div className="ga-solicitudes">
      {aviso && <Aviso tono="verde">{aviso}</Aviso>}
      {todas.map((s) => (s.traspaso ? <SolicitudTraspasoTarjeta key={`t${s.id}`} solicitud={s} onListo={(acepta) => setAviso(acepta ? `Entregaste tu ${nombreVehiculo(s.marca, s.modelo, 'auto')} a ${s.nombre.replace(/\.$/, '')}.` : `Rechazaste la solicitud de ${s.nombre.replace(/\.$/, '')}. El auto sigue en tu Garage.`)} /> : (
        <article key={`a${s.id}`} className={`ga-solicitud ${s.estado === 'PENDIENTE' ? 'is-viva' : ''}`}>
          <header><div className="ga-persona"><Persona p={s} /></div><Estado tono={ESTADOS[s.estado][0]}>{ESTADOS[s.estado][1]}</Estado></header>
          <p>{s.estado === 'PENDIENTE' ? 'Quiere ver' : 'Pidió ver'} tu <strong>{nombreVehiculo(s.marca, s.modelo)}</strong> · {fechaConsultaLabel(s.fecha)}</p>
          <AutoLinea auto={autoDe(s)} />
          {s.estado === 'PENDIENTE' ? <button type="button" className="vp-boton" onClick={() => { setAviso(''); setAbierta(s); }}>Ver perfil y responder</button>
            : <div className="ga-botones">{pieDeAcceso(s) && <small>{pieDeAcceso(s)}</small>}{conPerfilVisible(s) && <button type="button" className="vp-enlace" onClick={() => setAbierta(s)}>Ver perfil</button>}</div>}
        </article>
      )))}
      {abierta && <HojaPerfil key={abierta.id} solicitud={enAbierta || abierta} pendiente={(enAbierta || abierta).estado === 'PENDIENTE'} onRespondida={setAviso} onCerrar={() => setAbierta(null)} />}
    </div>
  );
}
