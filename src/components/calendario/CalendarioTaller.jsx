import React, { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Clock, Loader2, Lock, LockOpen, MessageCircle, Pencil, Phone, Plus, ShoppingBag, Trash2, UserRound, X } from 'lucide-react';
import { toIsoDate } from '../../data/agendaConfig';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { HORAS_PROPIAS, useAgendaTaller, useComprasCalendario } from '../../hooks/useCalendarioCuenta';
import { useMesa } from '../taller/useMesa';
import { createOwnHoursApi, deleteOwnHourApi } from '../../services/api';
import { apiErrorMessage } from '../../services/walletStorage';
import { agruparPorDia, correrMes, cuandoEs, diaLargo, jornadaDelDia, libresSeguidas, marcasDelDia, mesDe, resumenDelTaller, semanasDelMes } from '../../utils/calendarioCuenta';
import { seccionTallerPath } from '../../utils/estudioTaller';
import { servicioDeCita } from '../../utils/textosCita';
import { autoDeCita } from '../../utils/trabajoTaller';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import FotoAuto from '../garage/FotoAuto';
import Candado from '../planes/Candado';
import AppointmentChatDialog from '../talleres/AppointmentChatDialog';
import AppointmentReasonDialog from '../talleres/AppointmentReasonDialog';
import { useCitasTaller, useResponderCita } from '../taller/useCitasTaller';
import { Aviso, Cargando, Estado } from '../vista';
import Evento, { Marca } from './Evento';
import Franja, { Faltantes } from './Franja';
import HojaHoraPropia from './HojaHoraPropia';
import MesCalendario from './MesCalendario';

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const CITAS = 'citas.max_mes';
const CERRADO = { feriado: ['Es feriado', 'Según tu horario, los feriados no atiendes.'], dia: ['Este día no atiendes', 'Nadie puede pedirte hora. Si lo vas a trabajar, ábrelo en tu horario.'], sinHorario: ['Todavía no tienes horario', 'Dinos qué días y a qué horas atiendes para armar tu calendario.'] };

function fraseDe({ hoy, porResponder, cargando, sinAgenda }) {
  if (cargando) return 'Estoy armando tu semana…';
  if (porResponder.length) return `${plural(porResponder.length, 'cliente espera', 'clientes esperan')} que le${porResponder.length === 1 ? '' : 's'} confirmes la hora. Respóndele${porResponder.length === 1 ? '' : 's'} aquí mismo.`;
  if (hoy.cerrado === 'sinHorario') return 'Configura tu horario y aquí verás cada hora de tu taller.';
  if (sinAgenda) return hoy.autos ? `Hoy tienes ${plural(hoy.autos, 'auto', 'autos')}. Revisa qué traen para tener todo listo.` : 'Aquí ves tu semana. Con un plan que trae citas en línea, tus clientes reservan su hora y tú anotas a los que te llaman.';
  if (hoy.autos && hoy.libres) return `Hoy tienes ${plural(hoy.autos, 'auto', 'autos')} y te ${hoy.libres === 1 ? 'queda 1 hora libre' : `quedan ${hoy.libres} horas libres`}. Si te llaman, anótalo aquí.`;
  if (hoy.libres) return `Hoy te ${hoy.libres === 1 ? 'queda 1 hora libre' : `quedan ${hoy.libres} horas libres`}. Si llega un cliente, anótalo para que nadie más tome esa hora.`;
  return hoy.autos ? `Hoy tienes ${plural(hoy.autos, 'auto', 'autos')} y no quedan horas libres.` : 'Elige un día para ver tus horas, anotar a un cliente o bloquear lo que no trabajes.';
}

/** Una hora de la jornada. Las libres se anotan o se bloquean ahí mismo. */
function Fila({ fila, ocupada, puede, al, onCerrar }) {
  const mesa = useMesa();
  const { clase, inicio, termino, cita, hora } = fila;
  // Anotar, corregir y bloquear horas son parte de la agenda en línea; quitar y liberar siempre se puede.
  const { candado: sinAgenda, onClick: anotar } = usePermisosCuenta().conCandado(CITAS, () => (hora ? al.editar(hora) : al.anotar(fila)));
  const candado = <Candado clave={CITAS} />;
  const [quitando, setQuitando] = useState(false); // los datos del cliente anotado no se recuperan: se pregunta antes
  const horario = <div className="ca-hora"><strong>{inicio}</strong><small>{termino}</small></div>;
  if (clase === 'libre') {
    return (
      <li className="ca-fila es-libre">{horario}
        <div className="ca-fila-caja"><span>Libre</span>
          {puede && (
            <div className="ca-fila-acciones">
              <button type="button" className="es-suave" onClick={anotar} aria-label={`Anotar a un cliente a las ${inicio}`}><Plus size={16} aria-hidden="true" /> Anotar <span>cliente</span> {candado}</button>
              {!sinAgenda && <button type="button" disabled={ocupada} onClick={() => al.bloquear(fila)} aria-label={`Bloquear la hora de las ${inicio}`}>{ocupada ? <Loader2 size={15} className="spin-icon" aria-hidden="true" /> : <Lock size={15} aria-hidden="true" />} Bloquear</button>}
            </div>
          )}
        </div>
      </li>
    );
  }
  if (clase === 'bloqueada') {
    return (
      <li className="ca-fila es-bloqueada">{horario}
        <div className="ca-fila-caja"><span><Lock size={15} aria-hidden="true" /> Bloqueada{hora.nota && <em>{hora.nota}</em>}</span>
          <div className="ca-fila-acciones">
            <button type="button" onClick={anotar} aria-label={`Escribir una nota en el bloqueo de las ${inicio}`}><Pencil size={15} aria-hidden="true" /> Nota {candado}</button>
            <button type="button" disabled={ocupada} onClick={() => al.quitar(hora)} aria-label={`Liberar la hora de las ${inicio}`}>{ocupada ? <Loader2 size={15} className="spin-icon" aria-hidden="true" /> : <LockOpen size={15} aria-hidden="true" />} Liberar</button>
          </div>
        </div>
      </li>
    );
  }
  if (clase === 'anotada') {
    return (
      <li className="ca-fila es-anotada">{horario}
        <div className="ca-fila-caja">
          <div className="ca-fila-datos"><i className="ca-fila-foto"><UserRound size={22} aria-hidden="true" /></i>
            <div><h4>{hora.nombre}</h4>{(hora.patente || hora.vehiculo) && <p>{[hora.patente, hora.vehiculo].filter(Boolean).join(' · ')}</p>}{hora.nota && <p>{hora.nota}</p>}</div>
            <Estado tono="morado">Anotado por ti</Estado></div>
          <div className="ca-fila-acciones">
            {quitando ? (
              <React.Fragment key="confirmar">
                <p role="status">¿Quitar a {hora.nombre}? La hora vuelve a ofrecerse en línea.</p>
                <button type="button" className="es-peligro" disabled={ocupada} onClick={() => al.quitar(hora)}>{ocupada ? <Loader2 size={15} className="spin-icon" aria-hidden="true" /> : <Trash2 size={15} aria-hidden="true" />} Sí, quitar</button>
                <button type="button" autoFocus disabled={ocupada} onClick={() => setQuitando(false)}>No</button>
              </React.Fragment>
            ) : (
              <React.Fragment key="acciones">
                {hora.telefono && <a href={`tel:${hora.telefono.replace(/[^\d+]/g, '')}`}><Phone size={15} aria-hidden="true" /> {hora.telefono}</a>}
                <button type="button" onClick={anotar}><Pencil size={15} aria-hidden="true" /> Corregir {candado}</button>
                <button type="button" className="es-peligro" onClick={() => setQuitando(true)} aria-label={`Quitar a ${hora.nombre} del calendario`}><Trash2 size={15} aria-hidden="true" /> Quitar</button>
              </React.Fragment>
            )}
          </div>
        </div>
      </li>
    );
  }
  const auto = autoDeCita(cita);
  const solicitud = clase === 'solicitud';
  const [tono, estado] = { solicitud: ['ambar', 'Por responder'], sinRespuesta: ['gris', 'Sin respuesta'], cita: ['verde', cita.result || cita.resultAvailable ? 'Terminada' : cita.resultPending ? 'Falta registrar' : 'Confirmada'] }[clase];
  return (
    <li className={`ca-fila es-${clase}`}>{horario}
      <div className="ca-fila-caja">
        <div className="ca-fila-datos">
          <FotoAuto auto={auto} className="ca-fila-foto" />
          <div><h4>{auto.nombre}{auto.anio ? ` ${auto.anio}` : ''}</h4><p>{[auto.patente, cita.customerName].filter(Boolean).join(' · ')}</p><p>{servicioDeCita(cita)}{cita.homeService ? ' · A domicilio' : ''}</p></div>
          <Estado tono={cita.resultPending && !solicitud ? 'rojo' : tono}>{estado}</Estado>
        </div>
        <div className="ca-fila-acciones">
          {solicitud && <button type="button" className="es-principal" disabled={ocupada} onClick={() => al.confirmar(cita)}>{ocupada ? <Loader2 size={15} className="spin-icon" aria-hidden="true" /> : <Check size={16} aria-hidden="true" />} Confirmar</button>}
          {solicitud && <button type="button" className="es-peligro" disabled={ocupada} onClick={() => al.rechazar(cita)}><X size={15} aria-hidden="true" /> No puedo</button>}
          {!solicitud && <Link to={mesa.ruta(cita)} onClick={onCerrar}>{cita.resultPending ? 'Registrar el trabajo' : 'Ver el trabajo'} <ArrowRight size={15} aria-hidden="true" /></Link>}
          {cita.chatAvailable && clase !== 'sinRespuesta' && <button type="button" onClick={() => al.mensaje(cita)}><MessageCircle size={15} aria-hidden="true" /> Mensaje{cita.unreadMessages > 0 && <b>{cita.unreadMessages}</b>}</button>}
        </div>
      </div>
    </li>
  );
}

/** El calendario del taller: su mes con la ocupación de cada día y la jornada hora por hora, donde responde, anota y bloquea. */
export default function CalendarioTaller({ fechaInicial, onCerrar }) {
  const cache = useQueryClient();
  const { citas, ahora, yo, cargando: cargandoCitas, error: errorCitas, reintentar: reintentarCitas } = useCitasTaller();
  const hoy = toIsoDate(ahora);
  const [dia, setDia] = useState(fechaInicial || hoy);
  const [conCompras, setConCompras] = useState(false);
  const [hoja, setHoja] = useState(null); // { modo, bloques, hora }
  const [chat, setChat] = useState(null);
  const [ocupada, setOcupada] = useState(null); // id de la fila que se está guardando
  const [error, setError] = useState('');
  const mes = mesDe(dia);
  const agenda = useAgendaTaller(mes);
  const agendaHoy = useAgendaTaller(mesDe(hoy));
  const compras = useComprasCalendario(conCompras, ahora);
  const responder = useResponderCita();

  const jornadas = useMemo(() => new Map(semanasDelMes(mes).flat().filter(Boolean).map((iso) => [iso, jornadaDelDia({ config: agenda.config, iso, citas, horas: agenda.horas, ahora })])), [mes, agenda.config, agenda.horas, citas, ahora]);
  const deHoy = jornadaDelDia({ config: agendaHoy.config, iso: hoy, citas, horas: agendaHoy.horas, ahora });
  const jornada = jornadas.get(dia);
  const porDia = agruparPorDia(conCompras ? compras.eventos : []);
  const porResponder = useMemo(() => citas.filter((c) => c.status === 'pending' && c.date >= hoy).filter((c) => jornadaDelDia({ config: null, iso: c.date, citas: [c], ahora }).solicitudes).sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)), [citas, hoy, ahora]);
  const cifras = resumenDelTaller(jornadas, ahora);
  const cargando = cargandoCitas || agenda.cargando;
  const libres = jornada.filas.filter((f) => f.clase === 'libre');

  const actualizar = () => { cache.invalidateQueries({ queryKey: [HORAS_PROPIAS] }); cache.invalidateQueries({ queryKey: ['citas-taller'] }); };
  const guardar = async (id, accion, falla) => {
    setOcupada(id);
    setError('');
    try { await accion(); } catch (e) { setError(apiErrorMessage(e, falla)); }
    actualizar();
    setOcupada(null);
  };
  const elegir = (iso) => { setDia(iso); setError(''); };
  const al = {
    anotar: (fila) => setHoja({ modo: 'anotar', bloques: libresSeguidas(jornada.filas, fila.inicio) }),
    bloquear: (fila) => guardar(fila.id, () => createOwnHoursApi({ tipo: 'BLOQUEO', fecha: dia, horas: [fila.inicio] }), 'No pudimos bloquear esa hora.'),
    editar: (hora) => setHoja({ modo: 'editar', hora }),
    quitar: (hora) => guardar(`propia-${hora.ids[0]}`, () => Promise.all(hora.ids.map(deleteOwnHourApi)), 'No pudimos liberar esa hora.'),
    confirmar: responder.confirmar,
    rechazar: (cita) => responder.setMotivo({ kind: 'reject', cita }),
    mensaje: setChat,
  };
  const celda = (iso) => {
    const j = jornadas.get(iso);
    const lleno = j.total ? Math.min(100, Math.round((j.ocupados / j.total) * 100)) : 0;
    const marcas = marcasDelDia(porDia.get(iso));
    const dice = [j.cerrado === 'feriado' ? 'Feriado, no atiendes' : j.cerrado ? 'No atiendes' : `${j.ocupados} de ${j.total} horas ocupadas`, j.autos && plural(j.autos, 'auto', 'autos'), j.solicitudes && `${j.solicitudes} por responder`, marcas.length && 'con compras o encargos tuyos'].filter(Boolean).join(', ');
    return {
      clase: `${j.cerrado ? 'es-cerrado' : ''} ${j.autos ? 'tiene' : ''}`, dice,
      contenido: (
        <>
          {j.solicitudes > 0 && <em className="ca-pide">{j.solicitudes}</em>}
          {marcas.length > 0 && <span className="ca-marcas">{marcas.map((t) => <Marca key={t} tipo={t} />)}</span>}
          {j.cerrado === 'feriado' ? <small>Feriado</small> : !j.cerrado && <span className="ca-ocupacion"><i style={{ width: `${lleno}%` }} /></span>}
        </>
      ),
    };
  };
  const { candado: sinAgenda, onClick: bloquearDia } = usePermisosCuenta().conCandado(CITAS, () => setHoja({ modo: 'bloquear', bloques: libres }));
  const [tituloCerrado, textoCerrado] = CERRADO[jornada.cerrado] || [];

  return (
    <>
      <Franja frase={fraseDe({ hoy: deHoy, porResponder, cargando: cargandoCitas || agendaHoy.cargando, sinAgenda })}>
        <button type="button" className="ca-cifra" onClick={() => elegir(hoy)}><strong>{deHoy.autos}</strong>{deHoy.autos === 1 ? 'auto hoy' : 'autos hoy'}</button>
        <button type="button" className={`ca-cifra ${porResponder.length ? 'es-aviso' : ''}`} disabled={!porResponder.length} onClick={() => elegir(porResponder[0].date)}><strong>{porResponder.length}</strong>por responder</button>
        <button type="button" className="ca-cifra" onClick={() => elegir(hoy)}><strong>{deHoy.libres}</strong><span><i>{deHoy.libres === 1 ? 'hora ' : 'horas '}</i>{deHoy.libres === 1 ? 'libre hoy' : 'libres hoy'}</span></button>
      </Franja>
      <div className="ca-cuerpo">
        <div className="ca-izquierda">
          <MesCalendario dia={dia} hoy={hoy} onDia={elegir} onMes={(cuantos) => { const destino = correrMes(dia, cuantos); elegir(mesDe(destino) === mesDe(hoy) ? hoy : destino); }} celda={celda} />
          <div className="ca-leyenda"><span><i className="ca-ocupacion"><i style={{ width: '60%' }} /></i> Horas ocupadas</span><span><em className="ca-pide">1</em> Por responder</span></div>
          <div className="ca-filtros"><button type="button" aria-pressed={conCompras} onClick={() => setConCompras((v) => !v)}><ShoppingBag size={16} aria-hidden="true" /> {conCompras ? 'Ocultar mis compras' : 'Ver también mis compras'}</button></div>
          <dl className="ca-resumen" aria-label="Resumen del mes">
            <div><dt>{cifras.atendidas === 1 ? 'Atendido' : 'Atendidos'} este mes</dt><dd>{cifras.atendidas}</dd></div>
            <div><dt>Horas ocupadas</dt><dd>{cifras.ocupadas}</dd></div>
            <div><dt>Horas por llenar</dt><dd>{cifras.libres}</dd></div>
          </dl>
        </div>
        <div className="ca-derecha">
          <header className="ca-dia-cabeza">
            <h3 aria-live="polite">{diaLargo(dia)}</h3><span>{cuandoEs(dia, hoy)}{jornada.total > 0 && ` · ${jornada.ocupados} de ${jornada.total} horas ocupadas`}</span>
          </header>
          <div className="ca-dia-cuerpo">
            <Faltantes fallas={[errorCitas && 'tus citas', ...agenda.fallas, ...compras.fallas].filter(Boolean)} onReintentar={() => { if (errorCitas) reintentarCitas(); agenda.reintentar(); compras.reintentar(); }} />
            {(error || responder.error) && <Aviso tono="rojo">{error || responder.error}</Aviso>}
            {cargando ? <Cargando filas={3} texto="Cargando tu jornada…" /> : (
              <>
                {tituloCerrado && <Aviso tono="gris" icono={Clock} titulo={tituloCerrado} accion={<Link className="vp-enlace" to={seccionTallerPath('horario')} onClick={onCerrar}>{jornada.cerrado === 'sinHorario' ? 'Crear mi horario' : 'Ver mi horario'}</Link>}>{textoCerrado}</Aviso>}
                {jornada.filas.length > 0 && <ol className="ca-jornada">{jornada.filas.map((f) => <Fila key={f.id} fila={f} ocupada={ocupada === f.id || (f.cita && responder.ocupada === f.cita.id)} puede={agenda.disponible} al={al} onCerrar={onCerrar} />)}</ol>}
                {!jornada.filas.length && !tituloCerrado && <div className="ca-nada"><RepuestinAvatar size={56} /><h4>{dia < hoy ? 'Ese día no atendiste autos' : 'La jornada de hoy ya terminó'}</h4><p>Elige otro día del mes para ver tus horas.</p></div>}
              </>
            )}
            {conCompras && porDia.get(dia) && (
              <section className="ca-mias"><h4>Tus compras y encargos</h4><ol className="ca-linea">{porDia.get(dia).map((e) => <Evento key={e.id} evento={e}><Link to={e.ir} onClick={onCerrar}>{e.tipo === 'encargo' ? 'Ver el encargo' : 'Ver la compra'} <ArrowRight size={15} aria-hidden="true" /></Link></Evento>)}</ol></section>
            )}
          </div>
          {!cargando && agenda.disponible && libres.length > 1 && <footer className="ca-dia-pie"><button type="button" className="vp-boton is-suave" onClick={bloquearDia}>{!sinAgenda && <Lock size={17} aria-hidden="true" />} {jornada.ocupados || dia === hoy ? 'Bloquear lo que queda del día' : 'Bloquear el día completo'} <Candado clave={CITAS} /></button></footer>}
        </div>
      </div>
      {hoja && <HojaHoraPropia {...hoja} dia={dia} onCerrar={() => setHoja(null)} onListo={(que) => { actualizar(); if (!que?.sigue) setHoja(null); }} />}
      {responder.motivo && <AppointmentReasonDialog kind={responder.motivo.kind} message={`Le avisaremos a ${responder.motivo.cita.customerName || 'tu cliente'} que no podrás atenderlo el ${diaLargo(responder.motivo.cita.date).toLowerCase()}.`} onConfirm={responder.cerrarCon} onClose={() => responder.setMotivo(null)} />}
      {chat && <AppointmentChatDialog appointment={chat} sessionUserId={yo} onClose={() => setChat(null)} />}
    </>
  );
}
