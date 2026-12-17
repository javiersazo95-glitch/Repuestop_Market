import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Inbox, KeyRound, X } from 'lucide-react';
import { aceptarSolicitud, aceptarSolicitudTraspaso, HORAS_PERMISO, listarSolicitudes, listarSolicitudesTraspaso, perfilSolicitante, rechazarSolicitud, rechazarSolicitudTraspaso } from '../../services/garageApi';
import { fechaConsultaLabel, fechaHoraLabel, nombreVehiculo } from '../../utils/garage/garage';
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

const CUANTO = [['1 día', HORAS_PERMISO.DIA], ['2 días', HORAS_PERMISO.DOS_DIAS], ['3 días', HORAS_PERMISO.TRES_DIAS], ['1 semana', HORAS_PERMISO.SEMANA]].map(([label, valor]) => ({ label, valor }));

function HojaAcceso({ solicitud: s, onCerrar }) {
  const renovar = useRenovar();
  const perfil = useQuery({ queryKey: [...K.solicitudes, 'perfil', s.id], queryFn: () => perfilSolicitante(s.id) });
  const [horas, setHoras] = useState(HORAS_PERMISO.TRES_DIAS);
  const { ocupado, error, correr } = useAccion();
  const responder = (fn) => correr(async () => { await fn(); renovar(); onCerrar(); });
  const p = perfil.data;
  return (
    <HojaVista titulo={`${s.nombre} quiere ver tu auto`} bajada={`${nombreVehiculo(s.marca, s.modelo)} · ${s.patente}`} fijo={ocupado} onCerrar={onCerrar}
      pie={<><button type="button" className="vp-boton is-suave" disabled={ocupado} onClick={() => responder(() => rechazarSolicitud(s.id))}>Rechazar</button><button type="button" className="vp-boton" disabled={ocupado} onClick={() => responder(() => aceptarSolicitud(s.id, horas))}>{ocupado ? 'Un momento…' : 'Dejarlo entrar'}</button></>}>
      <div className="ga-formulario">
        {perfil.isPending ? <Cargando filas={1} /> : p && <div className="ga-persona is-elegida"><Persona p={{ ...s, comuna: p.comuna }} /><small>{[p.miembroDesde && `En RepuesTop desde ${p.miembroDesde.slice(0, 4)}`, plural(p.vehiculos.length, 'auto en su Garage', 'autos en su Garage')].filter(Boolean).join(' · ')}</small></div>}
        <div><p className="ga-rotulo">¿Por cuánto tiempo lo dejas mirar?</p><Opciones titulo="Por cuánto tiempo" columnas="cuatro" opciones={CUANTO} valor={horas} onCambiar={setHoras} /></div>
        <p className="ga-apoyo">Verá el estado y el historial de tu auto. No ve tu teléfono ni tu dirección, y puedes cortarlo cuando quieras en la llave digital.</p>
        {error && <Aviso tono="rojo">{error}</Aviso>}
      </div>
    </HojaVista>
  );
}

const pieDeAcceso = (s) => (s.estado !== 'ACEPTADA' ? s.respondidaAt && `Respondida ${fechaConsultaLabel(s.respondidaAt)}` : s.accesoEstado === 'VIGENTE' ? s.accesoHasta && `Puede mirar hasta el ${fechaHoraLabel(s.accesoHasta)}` : 'Ya no tiene acceso');

export default function Solicitudes() {
  const { accesos, traspasos } = useSolicitudes();
  const [abierta, setAbierta] = useState(null);
  if (accesos.isPending || traspasos.isPending) return <Cargando />;
  if (!accesos.data || !traspasos.data) return <ErrorVista titulo="No pudimos cargar tus solicitudes" onReintentar={() => { accesos.refetch(); traspasos.refetch(); }}>{mensajeDe(accesos.error || traspasos.error)}</ErrorVista>;
  const todas = [...traspasos.data.map((s) => ({ ...s, traspaso: true })), ...accesos.data].sort((a, b) => (b.estado === 'PENDIENTE') - (a.estado === 'PENDIENTE') || b.fecha.localeCompare(a.fecha));
  if (!todas.length) return <Vacio icono={Inbox} titulo="Nadie te ha pedido nada">Cuando alguien quiera ver uno de tus autos, o recibirlo porque lo compró, lo decides aquí.</Vacio>;
  return (
    <div className="ga-solicitudes">
      {todas.map((s) => (s.traspaso ? <SolicitudTraspasoTarjeta key={`t${s.id}`} solicitud={s} /> : (
        <article key={`a${s.id}`} className={`ga-solicitud ${s.estado === 'PENDIENTE' ? 'is-viva' : ''}`}>
          <header><div className="ga-persona"><Persona p={s} /></div><Estado tono={ESTADOS[s.estado][0]}>{ESTADOS[s.estado][1]}</Estado></header>
          <p>{s.estado === 'PENDIENTE' ? 'Quiere ver' : 'Pidió ver'} tu <strong>{nombreVehiculo(s.marca, s.modelo)}</strong> · {fechaConsultaLabel(s.fecha)}</p>
          <AutoLinea auto={autoDe(s)} />
          {s.estado === 'PENDIENTE' ? <button type="button" className="vp-boton" onClick={() => setAbierta(s)}>Responder</button> : pieDeAcceso(s) && <small>{pieDeAcceso(s)}</small>}
        </article>
      )))}
      {abierta && <HojaAcceso solicitud={abierta} onCerrar={() => setAbierta(null)} />}
    </div>
  );
}
