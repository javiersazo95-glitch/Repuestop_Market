import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarCheck, CalendarClock, CalendarDays, Clock, History, Hourglass, UserRound, Wrench } from 'lucide-react';
import { formatAgendaDateLong, toIsoDate } from '../../data/agendaConfig';
import { defaultAppointmentsSegment, filterAppointmentsFor, groupAppointmentsByTime, isAppointmentCurrent, summarizeAppointments } from '../../utils/appointmentHistory';
import { appointmentClientKey, applyHistoryQuery, countActiveHistoryFilters, EMPTY_HISTORY_QUERY } from '../../utils/workshopClients';
import { consejoCitas } from '../../utils/consejosPerfil';
import { seccionTallerPath } from '../../utils/estudioTaller';
import { profilePath, ROUTES } from '../../routes/paths';
import { rateAppointmentWorkshop, updateAppointmentStatus } from '../../services/talleresStorage';
import { apiErrorMessage } from '../../services/walletStorage';
import { usePerfilCalendario } from '../../hooks/useCalendarioCuenta';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import usePagedList from '../../hooks/usePagedList';
import ListPager from '../ListPager';
import { Aviso, BarraBuscar, Cargando, Contadores, Elegir, ErrorVista, FiltroOpciones, SinResultados, Vacio, VistaPerfil } from '../vista';
import { abrirCalendario } from '../calendario/CalendarioBoton';
import { useConfirmarConCupo } from '../taller/useCitasTaller';
import { CupoCitas } from './CupoCitas';
import AppointmentChatDialog from './AppointmentChatDialog';
import AppointmentDetailDialog from './AppointmentDetailDialog';
import AppointmentReasonDialog from './AppointmentReasonDialog';
import FichaCita from './FichaCita';
import WorkshopRatingDialog from './WorkshopRatingDialog';
import '../../styles/vista-agenda.css';

const ORDEN = [{ id: 'recent', texto: 'Más recientes' }, { id: 'oldest', texto: 'Más antiguas' }, { id: 'client', texto: 'Cliente (A-Z)' }];
const ESTADOS = [
  { id: 'all', texto: 'Todas' }, { id: 'finished', texto: 'Finalizadas' },
  { id: 'cancelled', texto: 'Canceladas o rechazadas' }, { id: 'unanswered', texto: 'Sin respuesta' },
];
const ORIGENES = [{ id: 'all', texto: 'Todas' }, { id: 'falla', texto: 'Desde una falla' }, { id: 'perfil', texto: 'Desde el perfil del taller' }];
const RESULTADOS = [
  { id: 'all', texto: 'Todos' }, { id: 'REALIZADA', texto: 'Realizada' }, { id: 'NO_ASISTIO', texto: 'No asistió' },
  { id: 'NO_REALIZADA', texto: 'No se realizó' }, { id: 'NONE', texto: 'Sin resultado' },
];

/**
 * Las citas de la cuenta: las que pidió en talleres («Mis citas») y las que le pidieron en el suyo («Citas del taller»), por
 * venir y pasadas. La lista llega cargada desde `MyAppointmentsHub` (`GET /agendamientos/mias`), con las de los dos roles.
 */
export default function VistaCitas({
  /** Taller de la cuenta (o null): decide cuáles citas son «recibidas». */
  myTaller = null,
  /** Si ya se cargó el taller propio: hasta entonces no se sabe con qué bandeja abrir. */
  tallerLoaded = true,
  appointments = [],
  cargando,
  error,
  aviso = '',
  onReintentar,
  sessionUserId = null,
  userEmail = '',
  onAppointmentUpdated,
  onRebook,
  /** 'pedidas' | 'recibidas': bandeja con la que abre. */
  initialSegment,
  /** Cita a resaltar al abrir (desde una notificación). */
  focusAppointmentId = null,
  /** Comprador: solo las horas que pidió. */
  customerOnly = false,
  /** 'history' abre en las que ya pasaron. */
  initialView = 'current',
  /** Taller: solo las citas de este cliente (clave de `appointmentClientKey`). */
  clientKey = null,
  onClearClient,
  /** Taller: abre al cliente de la cita en «Mis clientes». */
  onOpenClient,
  /** Va dentro de otra vista que ya tiene título y a Repuestín (Agendamientos del Garage). */
  embebida = false,
  /** «Toyota Yaris»: el auto con que se entró, para invitar a pedirle hora. */
  nombreAuto = '',
  /** Qué hace «Buscar un taller»; si no viene, abre el directorio. */
  onBuscarTaller,
}) {
  const navigate = useNavigate();
  const perfilCalendario = usePerfilCalendario();
  const [segment, setSegment] = useState(initialSegment || null); // 'pedidas' | 'recibidas'
  const [ver, setVer] = useState(initialView === 'history' ? 'historial' : null); // null | 'pend' | 'acc' | 'hoy' | 'historial'
  const [reasonTarget, setReasonTarget] = useState(null); // { kind, appointment }
  const [detalle, setDetalle] = useState(null); // { id, recibida }
  const [rateTarget, setRateTarget] = useState(null);
  const [chatTarget, setChatTarget] = useState(null);
  const [givenRatings, setGivenRatings] = useState({}); // { [citaId]: estrellas } recién dadas
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState('');
  const [query, setQuery] = useState(EMPTY_HISTORY_QUERY);
  const cambiar = (parte) => setQuery((actual) => ({ ...actual, ...parte }));
  // Cada minuto se revisa qué citas siguen vigentes: cifras y secciones se mueven solas.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const identity = useMemo(() => ({ userId: sessionUserId, email: userEmail }), [sessionUserId, userEmail]);
  const receivedAll = useMemo(
    () => filterAppointmentsFor(appointments, 'provider', { ownedTallerIds: myTaller ? [myTaller.id] : [], identity }),
    [appointments, myTaller, identity]
  );
  const received = useMemo(() => (clientKey ? receivedAll.filter((item) => appointmentClientKey(item) === clientKey) : receivedAll), [receivedAll, clientKey]);
  const booked = useMemo(() => filterAppointmentsFor(appointments, 'customer', { identity }), [appointments, identity]);
  const clientLabel = clientKey ? receivedAll.find((item) => appointmentClientKey(item) === clientKey)?.customerName : null;

  // La bandeja se elige sola y se corrige si la cuenta resulta ser de taller (las citas o el taller llegan después). Si la
  // persona ya eligió, o llegó con un enlace, no se toca.
  const isProviderAccount = Boolean(myTaller) || receivedAll.length > 0;
  const elegida = useRef(false);
  useEffect(() => {
    if (!tallerLoaded) return;
    setSegment((current) => {
      if (initialSegment) return current || initialSegment;
      if (elegida.current) return current;
      return isProviderAccount ? 'recibidas' : defaultAppointmentsSegment(myTaller);
    });
  }, [tallerLoaded, initialSegment, myTaller, isProviderAccount]);

  // Llegada desde una notificación: se abre la bandeja y la cita que corresponde.
  useEffect(() => {
    if (!focusAppointmentId) return;
    const target = appointments.find((item) => String(item.id) === String(focusAppointmentId));
    if (!target) return;
    elegida.current = true;
    setSegment(receivedAll.some((item) => item.id === target.id) ? 'recibidas' : 'pedidas');
    setVer(isAppointmentCurrent(target) ? null : 'historial');
    setQuery(EMPTY_HISTORY_QUERY);
    const reloj = setTimeout(() => document.getElementById(`appt-${target.id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60);
    return () => clearTimeout(reloj);
    // Solo al abrir o cuando cambia la cita pedida.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusAppointmentId, appointments.length]);

  const recibidas = segment === 'recibidas';
  const citas = recibidas ? received : booked;
  const groups = useMemo(() => groupAppointmentsByTime(citas, now), [citas, now]);
  const summary = useMemo(() => summarizeAppointments(citas, now), [citas, now]);
  const todayIso = toIsoDate(now);
  const historial = ver === 'historial';
  const pasadas = applyHistoryQuery(groups.past, query);
  // Lo vigente se muestra completo (es lo que hay que atender); el historial crece sin fin, así que va de a 20.
  const { pageItems, pagerProps } = usePagedList(pasadas, JSON.stringify([segment, query]), 20);

  // En el orden en que hay que mirarlo: lo que espera algo del taller, lo de hoy y lo que viene.
  const porResponder = recibidas ? groups.upcoming.filter((a) => a.status === 'pending') : [];
  const resto = groups.upcoming.filter((a) => !porResponder.includes(a));
  const porCerrar = recibidas ? groups.past.filter((a) => a.resultPending) : [];
  const secciones = ({
    pend: [{ titulo: recibidas ? 'Por responder' : 'Por confirmar', items: groups.upcoming.filter((a) => a.status === 'pending') }],
    acc: [{ titulo: 'Confirmadas', items: groups.upcoming.filter((a) => a.status === 'accepted') }],
    hoy: [{ titulo: 'Confirmadas para hoy', items: groups.upcoming.filter((a) => a.status === 'accepted' && a.date === todayIso) }],
  }[ver] || [
    { titulo: 'Por responder', items: porResponder },
    { titulo: 'Hoy', items: resto.filter((a) => a.date === todayIso) },
    { titulo: 'Falta registrar el resultado', items: porCerrar },
    { titulo: 'Próximas', items: resto.filter((a) => a.date !== todayIso) },
  ]).filter((seccion) => seccion.items.length > 0);

  const { permitido } = usePermisosCuenta();
  const antesDeConfirmar = useConfirmarConCupo();
  const respond = async (appointment, status) => {
    setBusyId(appointment.id);
    setActionError('');
    try {
      onAppointmentUpdated?.(await updateAppointmentStatus(appointment.id, status));
    } catch (err) {
      setActionError(apiErrorMessage(err, 'No se pudo actualizar la cita.'));
    } finally {
      setBusyId(null);
    }
  };

  // Cancelar y rechazar pasan por la ventana con motivo: confirma siempre y le cuenta el porqué a la contraparte.
  const confirmReason = async (reason) => {
    const { kind, appointment } = reasonTarget;
    try {
      onAppointmentUpdated?.(await updateAppointmentStatus(appointment.id, kind === 'reject' ? 'rejected' : 'cancelled', reason));
    } catch (err) {
      throw new Error(apiErrorMessage(err, 'No se pudo actualizar la cita.'));
    }
  };
  const reasonMessage = (() => {
    if (!reasonTarget) return '';
    const { kind, appointment } = reasonTarget;
    const when = `${formatAgendaDateLong(appointment.date)} a las ${String(appointment.time).split('-')[0].trim()}`;
    if (kind === 'customer-cancel') return `Le avisaremos al taller que ya no asistirás el ${when}. El bloque quedará libre.`;
    return `Le avisaremos a ${appointment.customerName || 'el cliente'} que no podrás atenderlo el ${when}.`;
  })();

  const ficha = (recibida, enLista) => (cita) => (
    <FichaCita
      key={`${recibida ? 'r' : 'p'}-${cita.id}`}
      id={enLista ? `appt-${cita.id}` : undefined}
      cita={cita}
      recibida={recibida}
      ahora={now}
      ocupada={busyId === cita.id}
      nota={givenRatings[cita.id] ?? cita.tallerRating}
      marcada={enLista && String(cita.id) === String(focusAppointmentId)}
      al={{
        ver: () => setDetalle({ id: cita.id, recibida }),
        mensaje: setChatTarget,
        aceptar: () => antesDeConfirmar(cita, () => respond(cita, 'accepted')),
        rechazar: () => setReasonTarget({ kind: 'reject', appointment: cita }),
        cancelar: () => setReasonTarget({ kind: recibida ? 'provider-cancel' : 'customer-cancel', appointment: cita }),
        cambiarHora: onRebook,
        calificar: setRateTarget,
      }}
    />
  );

  const listo = !cargando && !error && segment !== null;
  const sinCitas = citas.length === 0;
  const consejo = listo ? consejoCitas({
    porConfirmar: summary.pending, hoy: summary.today, proximas: summary.current, sinResultado: porCerrar.length, total: citas.length, conCitas: permitido('citas.max_mes'),
  }, recibidas) : null;
  // «Invitar clientes» y «Mis clientes» son de la cuenta Taller: una tienda con taller no las tiene.
  if (consejo?.destino === 'invitar_compradores' && !onOpenClient) consejo.boton = null;
  const buscarTaller = <button type="button" className="vp-boton" onClick={onBuscarTaller || (() => navigate(ROUTES.talleres))}><Wrench size={17} aria-hidden="true" /> Buscar un taller</button>;
  const tocarConsejo = () => (consejo.filtro ? setVer(consejo.filtro) : navigate(consejo.destino === 'talleres' ? ROUTES.talleres : profilePath(consejo.destino)));

  const acciones = listo && (
    <>
      {!customerOnly && isProviderAccount && <Link className="vp-boton is-suave" to={seccionTallerPath('horario')}><Clock size={17} aria-hidden="true" /> Mi horario</Link>}
      {perfilCalendario && <button type="button" className="vp-boton is-suave" onClick={(event) => abrirCalendario(null, event.currentTarget)}><CalendarDays size={17} aria-hidden="true" /> Calendario</button>}
      {!embebida && !recibidas && !sinCitas && buscarTaller}
    </>
  );

  const cuerpo = (
    <>
      {!listo ? (error ? <ErrorVista titulo="No pudimos cargar tus citas" onReintentar={onReintentar} /> : <Cargando texto="Cargando tus citas…" />) : (
        <>
          {/* Un taller recibe citas; «las que pediste» solo aparece si tiene alguna propia. */}
          {!customerOnly && isProviderAccount && booked.length > 0 && (
            <div className="vp-pestanas" role="group" aria-label="Qué citas ver">
              {[['recibidas', 'Las que te pidieron'], ['pedidas', 'Las que pediste']].map(([id, texto]) => (
                <button key={id} type="button" aria-pressed={segment === id} onClick={() => { elegida.current = true; setSegment(id); }}>{texto}</button>
              ))}
            </div>
          )}

          {!customerOnly && isProviderAccount && recibidas && <CupoCitas />}

          {!sinCitas && (
            <Contadores activo={ver} onElegir={(id) => setVer(ver === id ? null : id)} items={[
              { id: 'pend', valor: summary.pending, texto: recibidas ? 'Por responder' : 'Por confirmar', icono: Hourglass, tono: 'ambar', detalle: recibidas ? 'Esperan tu respuesta' : 'Esperan al taller' },
              { id: 'hoy', valor: summary.today, texto: 'Hoy', icono: CalendarClock, tono: 'azul', detalle: 'Confirmadas para hoy' },
              { id: 'acc', valor: summary.accepted, texto: 'Confirmadas', icono: CalendarCheck, tono: 'verde', detalle: recibidas ? 'Citas que atenderás' : 'Citas que tienes' },
              { id: 'historial', valor: groups.past.length, texto: 'Historial', icono: History, tono: 'gris', detalle: 'Las que ya pasaron' },
            ]} />
          )}

          {clientKey && recibidas && (
            <Aviso icono={UserRound} titulo={`Citas de ${clientLabel || 'este cliente'}`}
              accion={onClearClient && <button type="button" className="vp-enlace" onClick={onClearClient}>Ver las de todos</button>} />
          )}
          {(actionError || aviso) && <Aviso tono="rojo">{actionError || aviso}</Aviso>}

          {sinCitas ? (
            recibidas
              ? <Vacio icono={CalendarDays} titulo="Todavía no tienes citas">Cuando un cliente te pida hora, la verás aquí para aceptarla.</Vacio>
              : <Vacio icono={CalendarDays} titulo="Todavía no tienes citas" accion={buscarTaller}>{nombreAuto ? `Busca un taller para tu ${nombreAuto} y pide tu hora.` : 'Elige un taller y pide hora desde su perfil.'}</Vacio>
          ) : historial ? (
            <>
              <BarraBuscar valor={query.text} onCambio={(text) => cambiar({ text })} placeholder={recibidas ? 'Busca por cliente, auto o servicio' : 'Busca por taller, patente o servicio'}
                activos={countActiveHistoryFilters(query)} onLimpiar={() => cambiar({ status: 'all', origin: 'all', outcome: 'all' })}
                filtros={(
                  <>
                    <FiltroOpciones titulo="Cómo terminó" opciones={ESTADOS} elegidas={query.status} onElegir={(status) => cambiar({ status })} />
                    <FiltroOpciones titulo="De dónde viene" opciones={ORIGENES} elegidas={query.origin} onElegir={(origin) => cambiar({ origin })} />
                    <FiltroOpciones titulo="Resultado" opciones={RESULTADOS} elegidas={query.outcome} onElegir={(outcome) => cambiar({ outcome })} />
                  </>
                )}>
                <Elegir etiqueta="Ordenar" valor={query.sort} opciones={recibidas ? ORDEN : ORDEN.slice(0, 2)} onCambio={(sort) => cambiar({ sort })} />
              </BarraBuscar>
              <div className="vp-subtitulo">
                <h3>Historial</h3>
                <small>{pasadas.length === 1 ? '1 cita' : `${pasadas.length} citas`}</small>
              </div>
              {groups.past.length === 0 ? <Vacio icono={History} titulo="Todavía no hay citas en el historial">Aquí quedan las que ya pasaron y las que se cancelaron.</Vacio>
                : pasadas.length === 0 ? <SinResultados que="citas" onLimpiar={() => setQuery(EMPTY_HISTORY_QUERY)} />
                  : <div className="vp-lista">{pageItems.map(ficha(recibidas, true))}</div>}
              <ListPager pagerProps={pagerProps} itemLabel="citas" />
            </>
          ) : secciones.length === 0 ? (
            <Vacio icono={CalendarDays} titulo={ver ? 'No hay citas aquí' : recibidas ? 'No tienes citas por atender' : 'No tienes citas por venir'}
              accion={<>{embebida && !ver && buscarTaller}<button type="button" className="vp-boton is-suave" onClick={() => setVer(ver ? null : 'historial')}>{ver ? 'Ver todas las que vienen' : 'Ver el historial'}</button></>}>
              {ver ? 'Toca otra cifra para ver el resto.' : 'Las que ya pasaron están en el historial.'}
            </Vacio>
          ) : secciones.map(({ titulo, items }) => (
            <section key={titulo} className="vg-seccion">
              <div className="vp-subtitulo">
                <h3>{titulo} <span className="vg-cuantas">{items.length}</span></h3>
                {ver && <button type="button" className="vp-enlace" onClick={() => setVer(null)}>Ver todas las que vienen</button>}
              </div>
              <div className="vp-lista">{items.map(ficha(recibidas, true))}</div>
            </section>
          ))}
        </>
      )}

      {detalle && (
        <AppointmentDetailDialog
          appointment={appointments.find((item) => item.id === detalle.id) || null}
          viewer={detalle.recibida ? 'provider' : 'customer'}
          ahora={now}
          onClose={() => setDetalle(null)}
          onEvaluate={setRateTarget}
          onOpenClient={onOpenClient}
        />
      )}

      {reasonTarget && <AppointmentReasonDialog kind={reasonTarget.kind} message={reasonMessage} onConfirm={confirmReason} onClose={() => setReasonTarget(null)} />}

      {rateTarget && (
        <WorkshopRatingDialog
          workshopName={rateTarget.tallerName || 'Taller'}
          requireComment={Boolean(rateTarget.resultAvailable)}
          onSubmit={async (stars, comment) => {
            try {
              await rateAppointmentWorkshop(rateTarget.id, stars, comment);
            } catch (err) {
              throw new Error(apiErrorMessage(err, 'No pudimos guardar tu opinión.'));
            }
            setGivenRatings((current) => ({ ...current, [rateTarget.id]: stars }));
          }}
          onClose={() => setRateTarget(null)}
        />
      )}

      {chatTarget && <AppointmentChatDialog appointment={chatTarget} sessionUserId={sessionUserId} onClose={() => setChatTarget(null)} />}
    </>
  );

  if (embebida) return <div className="vg vg-embebida">{listo && !sinCitas && <div className="vg-acciones">{acciones}</div>}{cuerpo}</div>;
  return (
    <VistaPerfil
      vista={customerOnly ? 'mi_taller' : 'citas_taller'}
      perfil={customerOnly ? 'buyer' : 'workshop'}
      className="vg"
      icono={CalendarClock}
      consejo={consejo && { ...consejo, alTocar: tocarConsejo }}
      accion={acciones}
    >
      {cuerpo}
    </VistaPerfil>
  );
}
