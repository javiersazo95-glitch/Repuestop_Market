import React, { lazy, Suspense, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarClock, CalendarPlus, Loader2, MapPin, MessageCircle, Search, TriangleAlert } from 'lucide-react';
import { profilePath, ROUTES, workshopPath } from '../../routes/paths';
import { fetchTaller, notifyAppointmentsChanged } from '../../services/talleresStorage';
import { useCalendarioComprador } from '../../hooks/useCalendarioCuenta';
import { conFechaCita } from '../../utils/autoCita';
import { agruparPorDia, correrMes, cuandoEs, diaLargo, loQueViene, marcasDelDia, mesDe, resumenDelMes, talleresAnteriores, TIPOS } from '../../utils/calendarioCuenta';
import { dinero } from '../../utils/encargos';
import { canBookTaller } from '../../utils/tallerBooking';
import { mapaDe, vehiculoDeCita } from '../../utils/textosCita';
import AppointmentChatDialog from '../talleres/AppointmentChatDialog';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import { Aviso, Cargando } from '../vista';
import Evento, { Marca } from './Evento';
import Franja, { Faltantes } from './Franja';
import MesCalendario from './MesCalendario';
import NotaGarage from '../garage/NotaGarage';

const BookingModal = lazy(() => import('../talleres/BookingModal'));
const minuscula = (texto) => texto.charAt(0).toLowerCase() + texto.slice(1);

/** Lo que Repuestín destaca al abrir: la cita más próxima, lo que está por vencer o, sin nada urgente, para qué sirve el calendario. */
function fraseDe({ cita, avisos }, hoy) {
  const aviso = avisos[0];
  const delAuto = aviso && `${aviso.titulo} de ${aviso.detalle}`;
  if (cita && (cita.fecha === hoy || !aviso)) return `${cuandoEs(cita.fecha, hoy)} a las ${cita.hora} tienes hora en ${cita.titulo}${cita.dato.status === 'pending' ? ', falta que el taller la confirme' : ''}.`;
  if (aviso?.tipo === 'documento') return aviso.dias < 0 ? `${delAuto}: ${aviso.estimado ? 'según la fecha estimada, ya venció' : 'ya venció'}. Revísalo antes de salir.` : `${delAuto} vence ${minuscula(cuandoEs(aviso.fecha, hoy))}${aviso.estimado ? ' (fecha estimada)' : ''}.`;
  if (aviso) return aviso.dias < 0 ? `${delAuto}: ya toca. Elige un día y pide hora.` : `${delAuto} toca ${minuscula(cuandoEs(aviso.fecha, hoy))}. Puedes dejar la hora pedida.`;
  return 'Aquí están tus citas, tus compras y lo que vence de tu auto. Elige un día para verlo o pedir hora.';
}

/** Pedir hora para el día elegido: los talleres donde ya fue, a un toque, o buscar otro. El auto se completa en la reserva. */
function PedirHora({ dia, talleres, onAbrir, onCerrar }) {
  const [abriendo, setAbriendo] = useState(null);
  const [error, setError] = useState(null); // { taller, texto }
  const abrir = async (t) => {
    setAbriendo(t.id);
    setError(null);
    try {
      const taller = await fetchTaller(t.id);
      if (canBookTaller(taller)) onAbrir(taller);
      else setError({ taller: t, texto: `${t.nombre} no está recibiendo reservas en línea.` });
    } catch {
      setError({ taller: t, texto: `No pudimos abrir la agenda de ${t.nombre}.` });
    } finally {
      setAbriendo(null);
    }
  };
  return (
    <div className="ca-pedir">
      <h4><CalendarPlus size={18} aria-hidden="true" /> Pedir hora para este día</h4>
      {error && <Aviso tono="ambar" accion={<Link className="vp-enlace" to={conFechaCita(workshopPath(error.taller.id), dia)} onClick={onCerrar}>Ver el taller</Link>}>{error.texto}</Aviso>}
      <div className="ca-pedir-talleres">
        {talleres.map((t) => (
          <button key={t.id} type="button" disabled={Boolean(abriendo)} onClick={() => abrir(t)} aria-label={`Pedir hora en ${t.nombre}`}>
            <strong>{t.nombre}</strong><small>{abriendo === t.id ? <><Loader2 size={13} className="spin-icon" aria-hidden="true" /> Abriendo su agenda…</> : t.servicio}</small>
          </button>
        ))}
        <Link className={`vp-boton ${talleres.length ? 'is-suave' : ''}`} to={conFechaCita(ROUTES.talleres, dia)} onClick={onCerrar}><Search size={17} aria-hidden="true" /> {talleres.length ? 'Buscar otro taller' : 'Buscar un taller'}</Link>
      </div>
    </div>
  );
}

/** El calendario del comprador: sus citas, compras, encargos y lo que vence o toca de sus autos. */
export default function CalendarioComprador({ fechaInicial, onCerrar }) {
  const { hoy, citas, yo, eventos, cargando, fallas, reintentar } = useCalendarioComprador();
  const [dia, setDia] = useState(fechaInicial || hoy);
  const [solo, setSolo] = useState(null); // tipo a la vista, o null para todos
  const [chat, setChat] = useState(null);
  const [reservar, setReservar] = useState(null); // taller
  const visibles = solo ? eventos.filter((e) => e.tipo === solo) : eventos;
  const porDia = agruparPorDia(visibles);
  const delDia = porDia.get(dia) || [];
  const viene = loQueViene(eventos, hoy);
  const sigue = loQueViene(visibles, dia).sigue;
  const botonSigue = sigue && (
    <button type="button" className="ca-sigue" onClick={() => setDia(sigue.fecha)}><Marca tipo={sigue.tipo} tam={14} /><span><small>Lo próximo, {minuscula(diaLargo(sigue.fecha))}</small>{sigue.titulo}</span><ArrowRight size={17} aria-hidden="true" /></button>
  );
  const cifras = resumenDelMes(eventos, mesDe(dia));
  const talleres = useMemo(() => talleresAnteriores(citas, 3), [citas]);
  const tipos = TIPOS.filter((t) => t.id === 'cita' || t.id === 'compra' || eventos.some((e) => e.tipo === t.id));

  // Al cambiar de mes se abre el primer día con algo, para no caer en uno vacío.
  const cambiarMes = (cuantos) => {
    const destino = correrMes(dia, cuantos);
    const mes = mesDe(destino);
    if (mes === mesDe(hoy)) { setDia(hoy); return; }
    setDia([...porDia.keys()].filter((iso) => iso.startsWith(mes) && marcasDelDia(porDia.get(iso)).length).sort()[0] || `${mes}-01`);
  };
  const celda = (iso) => {
    const marcas = marcasDelDia(porDia.get(iso));
    const dice = TIPOS.map((t) => [t, (porDia.get(iso) || []).filter((e) => e.tipo === t.id && !e.apagado)]).filter(([, l]) => l.length).map(([t, l]) => `${l.length} ${l.length === 1 ? t.uno : t.texto.toLowerCase()}`).join(', ');
    return {
      clase: marcas.length ? 'tiene' : '', dice: dice || 'Sin nada anotado',
      contenido: <span className="ca-marcas">{marcas.slice(0, marcas.length > 3 ? 2 : 3).map((t) => <Marca key={t} tipo={t} />)}{marcas.length > 3 && <em>+{marcas.length - 2}</em>}</span>,
    };
  };
  const vencen = viene.avisos.slice(0, viene.cita ? 1 : 2);

  return (
    <>
      <Franja frase={cargando && !eventos.length ? 'Estoy juntando tus citas, compras y fechas del auto…' : fraseDe(viene, hoy)}>
        {viene.cita && <button type="button" className="ca-proximo" onClick={() => { setSolo(null); setDia(viene.cita.fecha); }}><CalendarClock size={18} aria-hidden="true" /><span><small>Tu próxima cita</small>{cuandoEs(viene.cita.fecha, hoy)}, {viene.cita.hora}</span></button>}
        {vencen.map((e) => <button key={e.id} type="button" className="ca-proximo es-aviso" onClick={() => { setSolo(null); setDia(e.fecha); }}><TriangleAlert size={18} aria-hidden="true" /><span><small>{e.estado}</small>{e.titulo}</span></button>)}
      </Franja>
      <div className="ca-cuerpo">
        <div className="ca-izquierda">
          <MesCalendario dia={dia} hoy={hoy} onDia={setDia} onMes={cambiarMes} celda={celda} />
          <div className="ca-filtros" role="group" aria-label="Qué ver en el calendario">
            <button type="button" aria-pressed={!solo} onClick={() => setSolo(null)}>Todo</button>
            {tipos.map((t) => <button key={t.id} type="button" aria-pressed={solo === t.id} onClick={() => setSolo(solo === t.id ? null : t.id)}><Marca tipo={t.id} tam={12} /> {t.texto}</button>)}
          </div>
          <NotaGarage texto="Suma las fechas de tu auto: papeles y mantenciones" />
          <dl className="ca-resumen" aria-label="Resumen del mes">
            <div><dt>{cifras.citas === 1 ? 'Cita' : 'Citas'} del mes</dt><dd>{cifras.citas}</dd></div>
            <div><dt>{cifras.compras === 1 ? 'Compra' : 'Compras'} del mes</dt><dd>{cifras.compras}</dd></div>
            <div><dt>Gastaste</dt><dd>{dinero(cifras.gastado)}</dd></div>
          </dl>
        </div>
        <div className="ca-derecha">
          <header className="ca-dia-cabeza"><h3 aria-live="polite">{diaLargo(dia)}</h3><span>{cuandoEs(dia, hoy)}</span></header>
          <div className="ca-dia-cuerpo">
            <Faltantes fallas={fallas} onReintentar={reintentar} />
            {delDia.length ? (
              <ol className="ca-linea">
                {delDia.map((e) => (
                  <Evento key={e.id} evento={e.tipo === 'cita' ? { ...e, frase: [vehiculoDeCita(e.dato, false, e.vigente), e.frase].filter(Boolean).join(' · ') } : e}>
                    {e.tipo === 'cita' ? (
                      <>
                        <Link to={`${profilePath('mi_taller')}?citas=pedidas&cita=${encodeURIComponent(e.dato.id)}`} onClick={onCerrar}>Ver la cita <ArrowRight size={15} aria-hidden="true" /></Link>
                        {e.vigente && e.dato.chatAvailable && <button type="button" onClick={() => setChat(e.dato)}><MessageCircle size={15} aria-hidden="true" /> Mensaje{e.dato.unreadMessages > 0 && <b>{e.dato.unreadMessages}</b>}</button>}
                        {e.vigente && !e.dato.homeService && e.dato.workshopAddress && <a href={mapaDe(e.dato.workshopAddress)} target="_blank" rel="noreferrer"><MapPin size={15} aria-hidden="true" /> Cómo llegar</a>}
                      </>
                    ) : <Link to={e.ir} onClick={onCerrar}>{{ compra: 'Ver la compra', encargo: 'Ver el encargo' }[e.tipo] || 'Ver en mi Garage'} <ArrowRight size={15} aria-hidden="true" /></Link>}
                  </Evento>
                ))}
              </ol>
            ) : cargando ? <Cargando filas={2} texto="Cargando tu calendario…" /> : (
              <div className="ca-nada">
                <RepuestinAvatar size={56} />
                <h4>{solo ? `No hay ${TIPOS.find((t) => t.id === solo).texto.toLowerCase()} este día` : dia < hoy ? 'Ese día no quedó nada anotado' : 'Tienes el día libre'}</h4>
                {botonSigue
                  || <p>{dia < hoy ? 'Elige otro día marcado en el mes.' : 'Puedes dejar pedida la próxima mantención de tu auto.'}</p>}
              </div>
            )}
            {delDia.length > 0 && delDia.length < 3 && botonSigue}
          </div>
          {dia >= hoy && <PedirHora key={dia} dia={dia} talleres={talleres} onAbrir={setReservar} onCerrar={onCerrar} />}
        </div>
      </div>
      {chat && <AppointmentChatDialog appointment={chat} sessionUserId={yo} onClose={() => setChat(null)} />}
      {reservar && <Suspense fallback={null}><BookingModal taller={reservar} fechaInicial={dia >= hoy ? dia : ''} onBooked={(cita) => { notifyAppointmentsChanged(); if (cita?.date) setDia(cita.date); }} onClose={() => setReservar(null)} /></Suspense>}
    </>
  );
}
