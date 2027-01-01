import RecordatorioCita from './RecordatorioCita';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar, Car, CheckCircle2, X, AlertCircle, MapPin, Loader2, LogIn, Clock, Phone, Mail,
  ChevronLeft, ChevronRight, Check, Lock, Info, User, Tag, LifeBuoy,
  Home, Store, MessageCircle, StickyNote, Wrench } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import AddressAutocompleteInput from '../AddressAutocompleteInput';
import { useTallerOwnership } from './useTallerOwnership';
import {
  normalizeAgendaConfig, getUpcomingAgendaDates, getAgendaSlotsForDate, isSlotPast, BOOKING_LEAD_MINUTES, BOOKING_LEAD_HOME_MINUTES,
  getAgendaSummaryText, formatAgendaDateLong, formatAgendaMonthLabel, parseIsoDate, toIsoDate,
  weekdayIndexFromDate, WEEKDAYS
} from '../../data/agendaConfig';
import { blocksAppointmentSlot } from '../../data/talleresData';
import { getAppointmentChangeDeadline } from '../../utils/appointmentHistory';
import { getAddressesApi, searchVehicleByPatenteApi } from '../../services/api';
import { isValidPlate, normalizePlate } from '../../utils/quoteFlow';
import { errorVehiculoCita, etiquetaAuto } from '../../utils/autoCita';
import { useAutosDelComprador } from '../../hooks/useAutosDelComprador';
import NotaGarage from '../garage/NotaGarage';
import VehiculoCita from './VehiculoCita';
import MotivoCita, { RepuestosDeLaCita } from './MotivoCita';
import { datosDelMotivo, diagnosticosAbiertos, etiquetaMotivo, MOTIVO_REPUESTOS, motivoListo } from '../../utils/motivoCita';
import { listarDiagnosticos } from '../../services/garageApi';

const WIZARD_STEPS = ['Fecha', 'Hora', 'Datos'];

/** "Toyota Yaris 2020", listo para el campo de marca, modelo y año. */
function vehicleLabel(vehicle) {
  return [vehicle?.marca, vehicle?.modelo, vehicle?.anio > 0 ? String(vehicle.anio) : '']
    .filter(Boolean).join(' ').trim();
}
import {
  fetchTallerAppointments, createTallerAppointment, rescheduleAppointment, notifyAppointmentCreated
} from '../../services/talleresStorage';
import { apiErrorMessage } from '../../services/walletStorage';
import { CONDICIONES_CITA } from '../../data/legalTexts';
import { ROUTES, profilePath } from '../../routes/paths';
import { useNavigate } from 'react-router-dom';
import AppointmentChatDialog from './AppointmentChatDialog';

/**
 * Reserva de hora en un taller con agenda en línea.
 *
 * Hasta la fase B este formulario no llamaba a nada: inventaba un codigo de
 * reserva con `Math.random()` y mostraba la pantalla de exito. Ahora escribe
 * contra `POST /agendamientos/talleres/{id}`.
 *
 * Tres reglas del backend que la UI tiene que respetar ANTES de enviar, porque
 * todas terminan en un 400 despues de llenar el formulario entero:
 *
 * 1. hay que tener sesion iniciada: la cita se guarda a nombre del usuario del
 *    token y el correo del cliente se toma de ahi, no del formulario.
 * 2. no se puede reservar en el propio taller.
 * 3. el bloque tiene que pertenecer al horario publicado y estar libre. Los
 *    bloques se calculan con la misma logica que `validarBloque()`
 *    (`src/data/agendaConfig.js`) y los ocupados se leen del backend.
 */
/**
 * `rescheduleFromId`: cita vigente que se está cambiando de hora. Con ella el backend cancela
 * la anterior y crea la nueva en una sola operación (antes eran dos llamadas desde aquí, y si
 * la cancelación fallaba quedaban las dos).
 *
 * `fromAppointment`: la cita de la que se parte al reagendar o reservar otra hora. Precarga el
 * servicio, el teléfono, el vehículo y la descripción: "Cambia la hora de tu cita" pedía todo
 * de nuevo y, si no se reescribía, la cita nueva perdía la descripción (pruebas E2E, 5-oct).
 *
 * El vehículo, como en la app: `autoGarage` (el auto del Garage desde donde se pide la hora) o `garageVehicleId` (su id,
 * llegado en la dirección) lo dejan puesto sin preguntar nada. `patenteInicial` y `vehiculoInicial` traen uno consultado
 * por patente fuera del Garage. Sin ninguno viene puesto el auto de la estrella del comprador; si no tiene autos, la
 * patente es obligatoria y se consulta.
 *
 * `fechaInicial`: el día elegido en el calendario de la cuenta. Si el taller atiende ese día se parte eligiendo la hora; si no,
 * se dice y se ofrece el día con atención más cercano.
 */
const HOME_SERVICE_PREFIX = 'Servicio a domicilio. Dirección del servicio: ';
/** Largo del comentario "¿Qué necesitas?" (el backend acepta más, pero un motivo corto se lee de un vistazo). */
const MAX_REASON_LENGTH = 300;

export default function BookingModal({ taller, onClose, onBooked, isRescheduling = false, rescheduleFromId = null, fromAppointment: fromAppointmentProp = null, fallaContext = null, diagnosisId = null, initialService = null, autoGarage = null, garageVehicleId = null, patenteInicial = '', vehiculoInicial = '', fechaInicial = '', onVerCita = null, previousDiagnosisId = null, purchaseContext = null, comentarioInicial = '' }) {
  const { user, role } = useAuth();
  const navigate = useNavigate();
  // «Escribir al taller» abre el chat de la cita sin salir de la agenda.
  const [chatOpen, setChatOpen] = useState(false);
  // Las citas las piden los compradores: una cuenta de taller las recibe, pero no las solicita.
  const isWorkshopAccount = role === 'WORKSHOP';
  // Desde el diagnostico de una falla la cita parte con el vehiculo y el motivo ya cargados: se reusa
  // el mismo precargado que "reservar otra hora" (el servicio es el diagnostico de esa falla).
  // Si la falla pidió mecánico a domicilio, el interruptor parte encendido con la dirección de la falla.
  const fallaDomicilio = fallaContext?.modalidad === 'DOMICILIO' && Boolean(fallaContext?.direccion);
  // Desde una falla la atención ya está decidida (y el taller aceptó el diagnóstico sobre eso): la agenda la hereda, no la pregunta.
  const fromFalla = Boolean(fallaContext?.modalidad);
  const fromAppointment = fromAppointmentProp || (fallaContext ? {
    vehiclePatent: fallaContext.patente || '',
    vehicleModel: fallaContext.vehiculo || '',
    ...(fallaDomicilio ? { homeService: true, homeAddress: fallaContext.direccion } : {}),
  } : null);
  const { isOwn } = useTallerOwnership();
  const previousNoteLines = String(fromAppointment?.notes || '').split('\n');
  // Citas antiguas guardaban la dirección dentro de las notas; las nuevas traen campos propios.
  const previousHomeLine = previousNoteLines.find((line) => line.startsWith(HOME_SERVICE_PREFIX)) || '';
  const previousHomeAddress = fromAppointment?.homeService
    ? (fromAppointment.homeAddress || '')
    : previousHomeLine.slice(HOME_SERVICE_PREFIX.length);
  // La ranura "a domicilio" solo existe si el taller lo ofrece (`homeService`).
  const offersHomeService = taller?.homeService === true;

  const [step, setStep] = useState('form'); // 'form' | 'confirm' | 'success'
  const [monthCursor, setMonthCursor] = useState(() => new Date());
  // Las condiciones de la cita se leen desde la casilla de confirmación, sin salir de la agenda.
  const [citaLegalOpen, setCitaLegalOpen] = useState(false);
  const [appointmentDate, setAppointmentDate] = useState('');
  const [appointmentTime, setAppointmentTime] = useState('');
  const [bookedSlots, setBookedSlots] = useState([]);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [userName, setUserName] = useState(fromAppointment?.customerName || user?.userName || user?.nombre || '');
  const [userPhone, setUserPhone] = useState(fromAppointment?.customerPhone || user?.phone || user?.telefono || '');
  const inicioPatente = fromAppointment?.vehiclePatent || autoGarage?.patente || patenteInicial || '';
  const inicioModelo = fromAppointment?.vehicleModel || (autoGarage ? etiquetaAuto(autoGarage) || autoGarage.alias || '' : '') || vehiculoInicial || '';
  const [vehiclePatent, setVehiclePatent] = useState(inicioPatente);
  const [vehicleModel, setVehicleModel] = useState(inicioModelo);
  // Comentario libre opcional: "Cuéntale al taller qué necesitas". Sin él la cita llega al taller como "Cita general".
  const [reason, setReason] = useState(() => previousNoteLines
    .filter((line) => line.trim() && !line.startsWith(HOME_SERVICE_PREFIX) && !line.startsWith('Falla: '))
    .join('\n').slice(0, MAX_REASON_LENGTH) || String(comentarioInicial || '').slice(0, MAX_REASON_LENGTH));
  // Detección por patente, igual que en la app: 'idle' | 'searching' | 'found' | 'not-found'.
  const [plateLookup, setPlateLookup] = useState('idle');
  // Con patente y vehículo precargados no se vuelve a consultar la patente (cada consulta nueva cuesta).
  const [detectedPlate, setDetectedPlate] = useState(() => (inicioPatente && inicioModelo ? normalizePlate(inicioPatente) : ''));
  // Último texto que puso la detección: se reemplaza si cambia la patente, pero no lo que
  // haya escrito el usuario.
  const autoFilledVehicle = useRef('');
  // El auto de una falla o de un diagnóstico ya está decidido (el taller lo vio así); en las demás citas se puede cambiar.
  const autoFijo = Boolean(fallaContext || diagnosisId);
  const { autos: misAutos, enUso, listo: autosListos } = useAutosDelComprador(Boolean(user) && role !== 'WORKSHOP' && !autoFijo);
  const [autoId, setAutoId] = useState(autoGarage?.id ?? garageVehicleId ?? null);
  const autoElegido = (autoGarage && autoGarage.id === autoId ? autoGarage : null) || misAutos.find((a) => a.id === autoId) || null;
  const [cambiandoAuto, setCambiandoAuto] = useState(false);
  const autoPuesto = Boolean(inicioModelo && (inicioPatente || autoFijo));
  const modoAuto = autoId ? 'garage' : autoPuesto && !cambiandoAuto ? 'puesto' : 'patente';
  const origenAuto = autoId ? 'De tu Garage' : fallaContext ? 'El de tu falla' : diagnosisId ? 'El del diagnóstico'
    : fromAppointmentProp ? 'El de tu cita anterior' : 'Consultado por patente';
  // Del Garage sus datos se toman tal cual: no se vuelve a consultar la patente.
  useEffect(() => {
    if (!autoElegido) return;
    setVehiclePatent(autoElegido.patente);
    setVehicleModel(etiquetaAuto(autoElegido) || autoElegido.alias || '');
    setDetectedPlate(normalizePlate(autoElegido.patente));
    autoFilledVehicle.current = '';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoElegido?.id]);
  // Un id que no es de sus autos (llegó en la dirección) no vale: se pide la patente.
  useEffect(() => {
    if (autoId && !autoElegido && autosListos && autoGarage?.id !== autoId) setAutoId(null);
  }, [autoId, autoElegido, autosListos, autoGarage]);
  // Sin un auto puesto viene el de la estrella, una sola vez: lo que elija o escriba después manda.
  const enUsoPuesto = useRef(false);
  useEffect(() => {
    if (enUsoPuesto.current || !enUso || autoFijo || autoPuesto || autoId || vehiclePatent.trim()) return;
    enUsoPuesto.current = true;
    setAutoId(enUso.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enUso]);
  const elegirAuto = (auto) => { enUsoPuesto.current = true; setCambiandoAuto(false); setAutoId(auto.id); };
  const cambiarAuto = () => {
    enUsoPuesto.current = true;
    setAutoId(null);
    setCambiandoAuto(true);
    setVehiclePatent('');
    setVehicleModel('');
    setDetectedPlate('');
    autoFilledVehicle.current = '';
  };
  // Escribir la patente de uno de sus autos lo pone con los datos del Garage.
  const escribirPatente = (valor) => {
    const mio = misAutos.find((a) => normalizePlate(a.patente) === normalizePlate(valor));
    if (mio && isValidPlate(normalizePlate(valor))) { elegirAuto(mio); return; }
    setVehiclePatent(valor);
  };
  // Solo hace falta si el taller va donde está el vehículo (igual que en la app).
  const [serviceAddress, setServiceAddress] = useState(previousHomeAddress || (fallaContext?.direccion || '').trim());
  // La dirección ya cargada (la de la falla o la principal de la libreta) se muestra como tarjeta; solo se abre el campo al cambiarla.
  const [editAddress, setEditAddress] = useState(false);
  // Una cita nacida de una falla con dirección usa SIEMPRE esa dirección: es la que el taller vio al aceptar el diagnóstico,
  // y cambiarla a última hora lo llevaría a cancelar. Para otra dirección se edita la falla.
  const addressLocked = Boolean((fallaContext?.direccion || '').trim());
  const [addressFromBook, setAddressFromBook] = useState(false);
  // Ranura "Servicio a domicilio" (igual que la app): apagada por defecto; al activarla se pide la dirección.
  const [atHomeChoice, setAtHome] = useState(Boolean(fromAppointment?.homeService || previousHomeLine));
  const atHome = offersHomeService && atHomeChoice;
  const homeAddress = atHome ? serviceAddress.trim() : '';
  // Al activar el domicilio se propone la dirección principal de la libreta del comprador (una sola vez,
  // y solo si el campo sigue vacío): puede borrarla o cambiarla.
  const addressPrefilled = useRef(false);
  const buyerId = user?.userId ?? user?.id;
  useEffect(() => {
    if (!atHome || addressPrefilled.current || serviceAddress.trim() || !buyerId) return undefined;
    addressPrefilled.current = true;
    let active = true;
    getAddressesApi(buyerId)
      .then((list) => {
        const saved = (Array.isArray(list) ? list : []).find((item) => item.esPrincipal) || list?.[0];
        const text = [saved?.calleYNumero, saved?.comunaNombre].filter(Boolean).join(', ');
        if (active && text) { setServiceAddress((current) => current.trim() ? current : text); setAddressFromBook(true); }
      })
      .catch(() => {});
    return () => { active = false; };
    // Solo reacciona al interruptor: lo que se escriba después no debe cancelar la carga en curso.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [atHome, buyerId]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  // Validación reactiva: un campo muestra su error al salir de él (o al intentar avanzar), no antes.
  const [touched, setTouched] = useState({});
  // Para qué es la cita (igual que en la app). No viene marcada, para que no se pase de largo; desde una compra parte en
  // «ya tengo los repuestos». Con un diagnóstico, una falla o al cambiar la hora ya se sabe.
  // El servicio que buscó, con el nombre del catálogo del taller (como en la app; el backend valida que exista).
  const [servicio, setServicio] = useState(() => (fallaContext || diagnosisId || rescheduleFromId
    ? null
    : (taller?.services || []).find((s) => s.name === initialService) ?? null));
  const precioServicio = !servicio ? '' : servicio.priceFrom != null ? `Desde $${Number(servicio.priceFrom).toLocaleString('es-CL')}` : (servicio.priceText || '');
  const [motivo, setMotivo] = useState(() => (purchaseContext ? (purchaseContext.motivo === undefined ? MOTIVO_REPUESTOS : purchaseContext.motivo) : null));
  const preguntarMotivo = !diagnosisId && !rescheduleFromId && !fallaContext;
  // Lo que este taller diagnosticó y sigue sin hacerse (p. ej. porque no respondió la cita anterior).
  const [misDiagnosticos, setMisDiagnosticos] = useState([]);
  const buscaDiagnosticos = preguntarMotivo && Boolean(user) && role !== 'WORKSHOP' && Boolean(taller?.id);
  useEffect(() => {
    if (!buscaDiagnosticos) return undefined;
    let vigente = true;
    listarDiagnosticos()
      .then((lista) => {
        if (!vigente) return;
        setMisDiagnosticos(Array.isArray(lista) ? lista : []);
        // «Reservar otra hora» de una cita de arreglo vuelve con ese mismo trabajo elegido.
        if (previousDiagnosisId && diagnosticosAbiertos(lista, taller.id).some((d) => String(d.id) === String(previousDiagnosisId))) {
          setMotivo(`d:${Number(previousDiagnosisId)}`);
        }
      })
      .catch(() => undefined);
    return () => { vigente = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buscaDiagnosticos, taller?.id, previousDiagnosisId]);
  const touch = (field) => setTouched((current) => (current[field] ? current : { ...current, [field]: true }));
  const [confirmedAppointment, setConfirmedAppointment] = useState(null);

  /**
   * Al escribir una patente válida se consulta el vehículo (mismo endpoint que el buscador por
   * patente) y se completa "Marca, modelo y año". Si no se encuentra, el campo queda para
   * llenarlo a mano.
   */
  useEffect(() => {
    const plate = normalizePlate(vehiclePatent);
    if (!isValidPlate(plate)) {
      setPlateLookup('idle');
      return undefined;
    }
    if (plate === detectedPlate) {
      setPlateLookup('found');
      return undefined;
    }

    let active = true;
    setPlateLookup('searching');
    // Lo que puso la consulta anterior era de otra patente.
    setVehicleModel((current) => (current && current === autoFilledVehicle.current ? '' : current));
    const timer = window.setTimeout(() => {
      searchVehicleByPatenteApi(plate)
        .then((vehicle) => {
          if (!active) return;
          const label = vehicleLabel(vehicle);
          if (!vehicle?.marca || !label) {
            setPlateLookup('not-found');
            return;
          }
          setDetectedPlate(plate);
          setPlateLookup('found');
          setVehicleModel((current) => (
            !current.trim() || current === autoFilledVehicle.current ? label : current
          ));
          autoFilledVehicle.current = label;
        })
        .catch(() => { if (active) setPlateLookup('not-found'); });
    }, 600);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [vehiclePatent, detectedPlate]);

  const tallerId = taller?.id;
  const isOwnTaller = taller ? isOwn(taller) : false;
  const isLoggedIn = Boolean(user);
  const diagnosticos = diagnosticosAbiertos(misDiagnosticos, taller?.id, vehiclePatent);
  const motivoOk = motivoListo({ preguntar: preguntarMotivo, motivo, diagnosticos });
  const textoMotivo = etiquetaMotivo({ motivo, diagnosisId, diagnosticos });
  // Los repuestos de la compra viajan solo si la cita sigue siendo «con mis repuestos».
  const repuestosLlevados = motivo === MOTIVO_REPUESTOS ? purchaseContext?.parts ?? [] : [];
  const elegirMotivo = (siguiente) => {
    setMotivo(siguiente);
    touch('motivo');
    const d = diagnosticos.find((item) => siguiente === `d:${item.id}`);
    // El auto del diagnóstico ahorra escribirlo.
    if (d?.patente && !vehiclePatent.trim() && !autoId) {
      setVehiclePatent(d.patente);
      setVehicleModel(d.vehiculo || [d.marca, d.modelo, d.anio].filter(Boolean).join(' '));
      setDetectedPlate(normalizePlate(d.patente));
    }
  };

  const agendaConfig = useMemo(
    () => normalizeAgendaConfig(taller?.agendaConfig),
    [taller?.agendaConfig]
  );

  // La hora actual (renovada cada minuto): hoy solo se ofrecen los bloques que aun no empiezan.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  // Dias con atencion, desde hoy (el taller decide si acepta una hora para hoy mismo). Si el taller no trae agenda no se ofrece
  // ninguna fecha: sin configuracion el backend rechaza cualquier reserva con
  // "El taller no tiene una agenda configurada", asi que inventar bloques de
  // relleno solo llevaria al usuario a un error garantizado.
  const availableDates = useMemo(
    () => (agendaConfig ? getUpcomingAgendaDates(agendaConfig, { from: now }) : []),
    [agendaConfig, now]
  );

  // Igual que la app: no se elige un día por el usuario; el calendario abre en el mes de la
  // primera fecha con atención y los horarios aparecen al tocar un día.
  const availableDateSet = useMemo(() => new Set(availableDates.map((date) => date.iso)), [availableDates]);
  const fechaAtendida = fechaInicial && availableDateSet.has(fechaInicial);
  const fechaCercana = fechaInicial && !fechaAtendida
    ? (availableDates.find((date) => date.iso > fechaInicial) || availableDates[availableDates.length - 1])?.iso || '' : '';
  // Una sola vez: `availableDates` se rehace cada minuto y no debe devolver el mes ni el día que la persona ya eligió.
  const mesPuesto = useRef(false);
  useEffect(() => {
    if (availableDates.length === 0 || mesPuesto.current) return;
    mesPuesto.current = true;
    const first = parseIsoDate(fechaAtendida ? fechaInicial : fechaCercana || availableDates[0].iso);
    if (first) setMonthCursor(new Date(first.getFullYear(), first.getMonth(), 1));
    if (fechaAtendida) setAppointmentDate(fechaInicial);
  }, [availableDates, fechaAtendida, fechaCercana, fechaInicial]);

  const monthCells = useMemo(() => {
    const year = monthCursor.getFullYear();
    const month = monthCursor.getMonth();
    const leading = weekdayIndexFromDate(new Date(year, month, 1));
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = Array.from({ length: leading }, () => null);
    for (let dayNumber = 1; dayNumber <= daysInMonth; dayNumber += 1) {
      const iso = toIsoDate(new Date(year, month, dayNumber));
      cells.push({ iso, dayNumber, isOpen: availableDateSet.has(iso) });
    }
    return cells;
  }, [monthCursor, availableDateSet]);

  /**
   * Bloques ya tomados del dia elegido.
   *
   * La misma ruta que el dueño usa para su agenda devuelve, a un visitante, solo
   * las reservas futuras vigentes y con los datos personales censurados. Un
   * `rejected` o `cancelled` libera el horario, igual que en el backend
   * (`OCUPADOS` de `AgendamientoService`).
   */
  const loadBookedSlots = useCallback(async ({ signal } = {}) => {
    if (!tallerId || !appointmentDate) { setBookedSlots([]); return; }
    setIsLoadingSlots(true);
    try {
      const list = await fetchTallerAppointments(tallerId, { signal });
      setBookedSlots(
        list
          .filter((item) => item.date === appointmentDate && blocksAppointmentSlot(item.status))
          .map((item) => item.time)
      );
    } catch (error) {
      if (error?.name === 'AbortError') return;
      // Sin disponibilidad confirmada se muestran todos los bloques: el backend
      // vuelve a chequear al confirmar y responde 409 si el bloque ya se tomo.
      setBookedSlots([]);
    } finally {
      setIsLoadingSlots(false);
    }
  }, [tallerId, appointmentDate]);

  useEffect(() => {
    const controller = new AbortController();
    loadBookedSlots({ signal: controller.signal });
    return () => controller.abort();
  }, [loadBookedSlots]);

  // Anticipación mínima: 1 hora, y 2 si la cita es a domicilio (el mecánico se traslada). La valida también el backend.
  const leadMinutes = atHome ? BOOKING_LEAD_HOME_MINUTES : BOOKING_LEAD_MINUTES;
  // Cambiar entre taller y domicilio cambia la anticipación mínima: si el horario ya elegido deja de valer, se avisa.
  const [slotNotice, setSlotNotice] = useState('');
  const chooseHome = (home) => {
    const lead = home ? BOOKING_LEAD_HOME_MINUTES : BOOKING_LEAD_MINUTES;
    if (appointmentTime && appointmentDate && isSlotPast(appointmentDate, appointmentTime, now, lead)) {
      setSlotNotice(`Ese horario ya no está disponible ${home ? 'con servicio a domicilio' : 'en el taller'}. Elige otro.`);
    } else {
      setSlotNotice('');
    }
    setAtHome(home);
  };
  const availableSlots = useMemo(() => {
    if (!appointmentDate || !agendaConfig) return [];
    return getAgendaSlotsForDate(agendaConfig, appointmentDate)
      .filter((slot) => !bookedSlots.includes(slot.label) && !isSlotPast(appointmentDate, slot.label, now, leadMinutes));
  }, [agendaConfig, appointmentDate, bookedSlots, now, leadMinutes]);

  // Cambiar de dia invalida el bloque elegido para el dia anterior.
  useEffect(() => {
    setAppointmentTime((current) =>
      availableSlots.some((slot) => slot.label === current) ? current : '');
  }, [availableSlots]);

  // Limpia el aviso de campos faltantes apenas el usuario empieza a corregirlo,
  // para que no quede un mensaje obsoleto mientras completa el formulario.
  //
  // Va aca arriba y no despues del `return null`: ahi quedaba condicionado a que
  // hubiera taller, y el render sin taller registraba un hook menos que el resto
  // ("Rendered fewer hooks than expected", que revienta la pantalla entera). Solo
  // depende de estado local, asi que subirlo no cambia cuando corre.
  useEffect(() => {
    setSubmitError('');
  }, [appointmentDate, appointmentTime, userName, userPhone, vehicleModel, atHome, serviceAddress]);

  if (!taller) return null;

  const originLabel = diagnosisId ? 'Diagnóstico del taller' : fallaContext ? 'Diagnóstico en fallas automotrices' : 'Perfil del taller';
  const accountEmail = user?.email || '';
  const currentStep = !appointmentDate ? 1 : (!appointmentTime ? 2 : 3);
  const shiftMonth = (delta) =>
    setMonthCursor((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1));
  const dateLabel = appointmentDate ? formatAgendaDateLong(appointmentDate) : '';
  // Una hora a menos de 24 horas queda fija apenas se reserva (regla del 13-oct).
  const changeDeadline = appointmentDate && appointmentTime ? getAppointmentChangeDeadline({ date: appointmentDate, time: appointmentTime }) : null;
  const slotWithinChangeLock = Boolean(changeDeadline && changeDeadline.getTime() <= Date.now());

  // Errores de cada campo obligatorio (vacío = válido). Alimentan el mensaje bajo el campo y el botón de agendar.
  const phoneDigits = userPhone.replace(/\D/g, '');
  const fieldErrors = {
    name: userName.trim().length < 3 ? 'Escribe tu nombre completo.' : '',
    phone: !userPhone.trim() ? 'Ingresa un teléfono de contacto.'
      : (phoneDigits.length < 8 || phoneDigits.length > 15 ? 'Ingresa un teléfono válido, por ejemplo +56 9 1234 5678.' : ''),
    vehicle: errorVehiculoCita({ consultar: modoAuto === 'patente', patente: vehiclePatent, modelo: vehicleModel, consulta: plateLookup }),
    address: atHome && serviceAddress.trim().length < 5 ? 'Indica la dirección donde está el vehículo.' : ''
  };

  // Lista de campos obligatorios del formulario aun sin completar, en el orden
  // en que aparecen. Se usa para decirle al usuario exactamente que falta en
  // vez de solo deshabilitar el boton sin explicacion.
  const getMissingFieldLabels = () => {
    const missing = [];
    if (!appointmentDate) missing.push('el día de la cita');
    if (!appointmentTime) missing.push('el bloque horario');
    if (fieldErrors.name) missing.push('tu nombre completo');
    if (fieldErrors.phone) missing.push('un teléfono de contacto válido');
    if (fieldErrors.vehicle) {
      missing.push(modoAuto === 'patente' && !isValidPlate(normalizePlate(vehiclePatent)) ? 'la patente de tu vehículo'
        : plateLookup === 'searching' ? 'la consulta de tu vehículo' : 'la marca y el modelo de tu vehículo');
    }
    if (fieldErrors.address) missing.push('la dirección del servicio a domicilio');
    if (!motivoOk) missing.push('para qué es la cita');
    return missing;
  };

  const canSubmit = Boolean(isLoggedIn && !isOwnTaller && !isWorkshopAccount && agendaConfig
    && appointmentDate && appointmentTime
    && !fieldErrors.name && !fieldErrors.phone && !fieldErrors.vehicle && !fieldErrors.address && motivoOk);

  /** Valida el formulario y abre el resumen previo a confirmar, como en la app. */
  const handleReview = (event) => {
    event.preventDefault();
    if (!canSubmit) {
      const missing = getMissingFieldLabels();
      setSubmitError(
        missing.length > 0
          ? `Antes de continuar, completa: ${missing.join(', ')}.`
          : 'Revisa el formulario.'
      );
      return;
    }
    setSubmitError('');
    setStep('confirm');
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;

    if (!canSubmit) {
      const missing = getMissingFieldLabels();
      setSubmitError(
        missing.length > 0
          ? `Antes de ${isRescheduling ? 'reagendar' : 'confirmar'}, completa: ${missing.join(', ')}.`
          : `No se pudo ${isRescheduling ? 'reagendar' : 'confirmar'} la cita. Revisa el formulario.`
      );
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');
    try {
      const form = {
        service: servicio?.name ?? 'Cita general',
        services: servicio ? [servicio.name] : [],
        date: appointmentDate,
        time: appointmentTime,
        customerName: userName.trim(),
        customerPhone: userPhone.trim(),
        customerEmail: accountEmail,
        vehiclePatent: normalizePlate(vehiclePatent) || vehiclePatent.trim(),
        vehicleModel: vehicleModel.trim(),
        notes: reason.trim(),
        // Campos propios (igual que la app): el backend valida que el taller ofrezca
        // domicilio y exige la dirección.
        homeService: atHome,
        homeAddress,
        fallaId: fallaContext?.id ?? null,
        // Desde un diagnóstico (del Garage o elegido aquí) la hora es para el arreglo y queda unida a él; con «ya tengo
        // los repuestos» también, y lleva los de la compra. Sin etapa la cita es de diagnóstico.
        ...datosDelMotivo({ motivo, diagnosisId, diagnosticos, repuestos: purchaseContext?.parts })
      };
      const appointment = rescheduleFromId
        ? await rescheduleAppointment(rescheduleFromId, form)
        : await createTallerAppointment(tallerId, form);

      setConfirmedAppointment(appointment);
      setStep('success');
      onBooked?.(appointment);

      // Correo de resumen para ambos, sin await: la reserva ya esta guardada. La notificacion
      // dentro de la plataforma la crea el backend junto con la reserva.
      notifyAppointmentCreated({ appointment, taller, dateLabel });
    } catch (error) {
      setSubmitError(apiErrorMessage(error, 'No se pudo reservar el horario. Elige otro bloque.'));
      setStep('form');
      // El bloque pudo haberse tomado mientras se llenaba el formulario (409):
      // se recarga la disponibilidad para que el elegido desaparezca de la lista.
      loadBookedSlots();
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderBlockedState = (icon, title, message) => (
    <div className="booking-blocked-state">
      {icon}
      <h4>{title}</h4>
      <p>{message}</p>
      <button type="button" className="btn-ad-phone" onClick={onClose}>Entendido</button>
    </div>
  );

  const headerTitle = step === 'confirm'
    ? (isRescheduling ? 'Confirma el cambio' : 'Confirma tu cita')
    : (isRescheduling ? 'Cambia la hora de tu cita' : 'Agenda tu cita');

  const VoucherRow = ({ label, value, mono = false }) => (
    <div className="bk-voucher-row">
      <span>{label}</span>
      <strong className={mono ? 'mono' : ''}>{value}</strong>
    </div>
  );

  return createPortal(
    <div
      className="booking-modal-overlay bk-overlay"
      onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}
      role="dialog"
      aria-modal="true"
      aria-label={headerTitle}
    >
      {/* Mismo diseño que el modal de reserva de la app (BookingModal.tsx): hoja inferior en
          celular, tarjeta centrada en escritorio. */}
      <div className="bk-sheet">
        {step !== 'success' && (
          <div className="bk-header">
            {step === 'confirm' ? (
              <button type="button" className="bk-icon-btn" onClick={() => setStep('form')} aria-label="Volver al formulario">
                <ChevronLeft size={20} />
              </button>
            ) : <span className="bk-icon-placeholder" />}
            <h3>{headerTitle}</h3>
            <button type="button" className="bk-icon-btn is-muted" onClick={onClose} aria-label="Cerrar">
              <X size={20} />
            </button>
          </div>
        )}

        <div className="bk-body">
          {step === 'form' && (
            <>
              {!isLoggedIn && renderBlockedState(
                <LogIn size={30} />,
                'Necesitas iniciar sesión',
                'La reserva queda a nombre de tu cuenta, así puedes revisarla y cancelarla después desde tu perfil. Inicia sesión y vuelve a intentarlo.'
              )}

              {isLoggedIn && isOwnTaller && renderBlockedState(
                <AlertCircle size={30} />,
                'Es tu propio taller',
                'No puedes reservar una hora en tu propio taller. Para ver las reservas que recibiste, abre Mis citas en tu perfil.'
              )}

              {isLoggedIn && !isOwnTaller && isWorkshopAccount && renderBlockedState(
                <AlertCircle size={30} />,
                'Las citas las agendan los compradores',
                'Con una cuenta de taller recibes citas, pero no las solicitas. Para reservar una hora en otro taller, usa una cuenta de comprador.'
              )}

              {isLoggedIn && !isOwnTaller && !isWorkshopAccount && !agendaConfig && renderBlockedState(
                <Clock size={30} />,
                'Este taller no tiene horarios publicados',
                'El taller todavía no configuró su agenda en línea. Vuelve a revisar más adelante.'
              )}

              {isLoggedIn && !isOwnTaller && !isWorkshopAccount && agendaConfig && (
                <form onSubmit={handleReview} className="bk-form">
                  {/* Taller al que se le agenda, en una sola línea: el título del modal ya dice de qué se trata. */}
                  <div className="bk-provider-line">
                    <strong>{taller.name}</strong>
                    <span><MapPin size={13} /> {taller.commune || 'Santiago'}</span>
                    <span className="bk-origin-tag">{originLabel}{fallaContext?.titulo ? ` · ${fallaContext.titulo}` : ''}</span>
                  </div>

                  {/* Antes de elegir: agendar no cuesta y el valor final lo confirma el taller al revisar el vehículo (si el
                      problema es de otra área, el precio puede ser otro). Mismo aviso en la app; el detalle está en el perfil. */}
                  <div className="bk-free-notice" role="note">
                    <Info size={15} />
                    <span><strong>Agendar es gratis.</strong> Los precios son referenciales: el taller confirma el valor final al revisar tu vehículo.</span>
                  </div>

                  {/* Progreso: fecha, luego hora y finalmente datos. */}
                  <div className="bk-card bk-stepper" aria-hidden="true">
                    {WIZARD_STEPS.map((label, index) => {
                      const stepNumber = index + 1;
                      const isDone = currentStep > stepNumber;
                      const isActive = currentStep === stepNumber;
                      return (
                        <React.Fragment key={label}>
                          {index > 0 && <span className={`bk-stepper-line ${currentStep > index ? 'is-done' : ''}`} />}
                          <span className={`bk-stepper-item ${isActive || isDone ? 'is-active' : ''}`}>
                            <span className="bk-stepper-circle">{isDone ? <Check size={13} /> : stepNumber}</span>
                            <span className="bk-stepper-label">{label}</span>
                          </span>
                        </React.Fragment>
                      );
                    })}
                  </div>

                  {/* ¿Dónde quieres la atención?: solo en talleres que ofrecen domicilio. Va antes del calendario
                      porque condiciona la anticipación mínima y, por tanto, los horarios que se ofrecen. */}
                  {offersHomeService && fromFalla && (
                    <section className="bk-card bk-where">
                      <h5 className="bk-section-title"><MapPin size={17} /> Atención</h5>
                      <div className="bk-address-card">
                        {atHome ? <Home size={17} /> : <Store size={17} />}
                        <span>
                          <strong>{atHome ? `A domicilio · ${(fallaContext.direccion || '').trim()}` : 'En el taller'}</strong>
                          <small>Es lo que registraste en tu falla y el taller aceptó. Para usar otra, publica una falla nueva.</small>
                        </span>
                      </div>
                    </section>
                  )}
                  {offersHomeService && !fromFalla && (
                    <section className="bk-card bk-where">
                      <h5 className="bk-section-title"><MapPin size={17} /> ¿Dónde quieres la atención?</h5>
                      <div className="bk-where-options" role="radiogroup" aria-label="Dónde quieres la atención">
                        <button type="button" role="radio" aria-checked={!atHome} className={`bk-where-opt ${!atHome ? 'is-active' : ''}`} onClick={() => chooseHome(false)}>
                          <span><Store size={16} /> <strong>En el taller</strong></span>
                          <small>Tú vas al taller</small>
                        </button>
                        <button type="button" role="radio" aria-checked={atHome} className={`bk-where-opt ${atHome ? 'is-active' : ''}`} onClick={() => chooseHome(true)}>
                          <span><Home size={16} /> <strong>A domicilio</strong></span>
                          <small>El mecánico va a ti</small>
                        </button>
                      </div>
                      {atHome && (
                        <div className="bk-group bk-address" onBlur={() => touch('address')}>
                          <span className="bk-label">Dirección del servicio <em aria-hidden="true">*</em></span>
                          {addressLocked || (!editAddress && serviceAddress.trim()) ? (
                            <div className="bk-address-card">
                              <MapPin size={17} />
                              <span>
                                <strong>{(addressLocked ? fallaContext.direccion : serviceAddress).trim()}</strong>
                                <small>{addressLocked ? 'La dirección de tu falla, la que vio el taller. Para usar otra, edita tu falla.' : addressFromBook ? 'Tu dirección principal' : 'Dirección del servicio'}</small>
                              </span>
                              {!addressLocked && <button type="button" className="bk-address-change" onClick={() => setEditAddress(true)}>Cambiar</button>}
                            </div>
                          ) : (
                            <AddressAutocompleteInput
                              value={serviceAddress}
                              onChange={(value) => { setEditAddress(true); setServiceAddress(value); }}
                              comuna={taller?.commune}
                              region={taller?.region}
                              requireComuna={false}
                              placeholder="Calle y número donde está el vehículo"
                              maxLength={200}
                            />
                          )}
                          {touched.address && fieldErrors.address && <small className="bk-error" role="alert">{fieldErrors.address}</small>}
                        </div>
                      )}
                    </section>
                  )}

                  {/* El vehículo primero: del Garage o ya consultado viene puesto; si no, se consulta por patente. */}
                  <section className="bk-card">
                    <h5 className="bk-section-title"><Car size={17} /> Tu vehículo</h5>
                    {modoAuto === 'patente' && <NotaGarage />}
                    <VehiculoCita
                      modo={modoAuto}
                      auto={autoElegido}
                      origen={origenAuto}
                      fijo={autoFijo}
                      autos={misAutos}
                      patente={vehiclePatent}
                      modelo={vehicleModel}
                      consulta={plateLookup}
                      error={touched.vehicle ? fieldErrors.vehicle : ''}
                      onElegir={elegirAuto}
                      onCambiar={cambiarAuto}
                      onPatente={escribirPatente}
                      onModelo={setVehicleModel}
                      onTocar={() => touch('vehicle')}
                    />
                  </section>

                  {servicio && (
                    <section className="bk-card bk-servicio" data-testid="servicio-buscado">
                      <Wrench size={20} aria-hidden="true" />
                      <div>
                        <strong>{servicio.name}</strong>
                        {precioServicio && <span>{precioServicio} · el taller confirma el valor</span>}
                      </div>
                      <button type="button" onClick={() => setServicio(null)} aria-label={`Quitar ${servicio.name} de la cita`}>Quitar</button>
                    </section>
                  )}
                  <RepuestosDeLaCita parts={repuestosLlevados} titulo="Repuestos que llevas al taller" />
                  {diagnosisId ? (
                    <section className="bk-card">
                      <h5 className="bk-section-title"><Wrench size={17} /> Cita para hacer el trabajo</h5>
                      <p className="bk-hint">El taller ya tiene tu diagnóstico. Lleva los repuestos que compraste.</p>
                    </section>
                  ) : preguntarMotivo ? (
                    <MotivoCita diagnosticos={diagnosticos} motivo={motivo} onElegir={elegirMotivo}
                      error={touched.motivo && !motivoOk ? 'Elige para qué es la cita.' : ''} />
                  ) : null}

                  {/* 1. Fecha y 2. hora */}
                  <section className="bk-card">
                    <h5 className="bk-section-title"><Calendar size={17} /> Primero elige la fecha</h5>
                    <div className="bk-agenda-hint"><Info size={14} /> {getAgendaSummaryText(agendaConfig)}</div>

                    {availableDates.length === 0 ? (
                      <div className="bk-warn"><AlertCircle size={15} /> Este taller no tiene días disponibles en las próximas semanas.</div>
                    ) : (
                      <>
                        {fechaCercana && !appointmentDate && (
                          <div className="bk-warn" role="status"><AlertCircle size={15} /> <span>El taller no atiende el {formatAgendaDateLong(fechaInicial)}. <button type="button" className="bk-otro-dia" onClick={() => setAppointmentDate(fechaCercana)}>Ver las horas del {formatAgendaDateLong(fechaCercana)}</button></span></div>
                        )}
                        <div className="bk-pick">
                        <div className="bk-pick__cal">
                        <div className="bk-month">
                          <button type="button" onClick={() => shiftMonth(-1)} aria-label="Mes anterior"><ChevronLeft size={17} /></button>
                          <strong>{formatAgendaMonthLabel(monthCursor)}</strong>
                          <button type="button" onClick={() => shiftMonth(1)} aria-label="Mes siguiente"><ChevronRight size={17} /></button>
                        </div>
                        <div className="bk-week">
                          {WEEKDAYS.map((weekday) => <span key={weekday.id}>{weekday.short.charAt(0)}</span>)}
                        </div>
                        <div className="bk-days">
                          {monthCells.map((cell, index) => (cell ? (
                            <button
                              type="button"
                              key={cell.iso}
                              className={`bk-day ${cell.iso === appointmentDate ? 'is-selected' : ''}`}
                              disabled={!cell.isOpen}
                              aria-pressed={cell.iso === appointmentDate}
                              aria-label={formatAgendaDateLong(cell.iso)}
                              onClick={() => setAppointmentDate(cell.iso)}
                            >
                              {cell.dayNumber}
                            </button>
                          ) : <span key={`empty-${index}`} className="bk-day is-empty" />))}
                        </div>
                        </div>

                        <div className="bk-pick__slots">
                        <strong className="bk-slots-title">Horarios disponibles{dateLabel ? ` · ${dateLabel}` : ''}</strong>
                        {appointmentDate === toIsoDate(now) && <small className="bk-helper">{atHome ? 'Con servicio a domicilio, las' : 'Las'} citas de hoy se agendan con al menos {atHome ? '2 horas' : '1 hora'} de anticipación.</small>}
                        {slotNotice && !appointmentTime && <small className="bk-error" role="status">{slotNotice}</small>}
                        {!appointmentDate ? (
                          <div className="bk-locked-box"><Lock size={15} /> Elige primero el día y aquí aparecerán los horarios disponibles.</div>
                        ) : isLoadingSlots ? (
                          <div className="bk-locked-box"><Loader2 size={15} className="spin-icon" /> Consultando disponibilidad…</div>
                        ) : availableSlots.length === 0 ? (
                          <div className="bk-warn"><AlertCircle size={15} /> No quedan horarios libres para el {dateLabel}. Prueba con otro día.</div>
                        ) : (
                          <div className="bk-slots">
                            {availableSlots.map((slot) => (
                              <button
                                type="button"
                                key={slot.label}
                                className={`bk-slot ${appointmentTime === slot.label ? 'is-selected' : ''}`}
                                aria-pressed={appointmentTime === slot.label}
                                aria-label={slot.label}
                                onClick={() => setAppointmentTime(slot.label)}
                              >
                                {slot.start}
                              </button>
                            ))}
                          </div>
                        )}
                        </div>
                        </div>
                      </>
                    )}
                  </section>

                  {/* 3. Datos del cliente */}
                  <section className="bk-card">
                    <h5 className="bk-section-title"><User size={18} /> Completa tus datos</h5>
                    <span className="bk-required"><em aria-hidden="true">*</em> Los campos marcados con asterisco son obligatorios</span>

                    <div className="bk-group">
                      <span className="bk-label">Nombre completo <em aria-hidden="true">*</em></span>
                      <label className={`bk-field ${touched.name && fieldErrors.name ? 'is-invalid' : ''}`}>
                        <User size={18} />
                        <input type="text" maxLength={160} placeholder="Ej: Camila Prueba" aria-required="true" aria-invalid={Boolean(touched.name && fieldErrors.name)} value={userName} onChange={(e) => setUserName(e.target.value)} onBlur={() => touch('name')} />
                        {!fieldErrors.name && <CheckCircle2 size={17} className="bk-ok" />}
                      </label>
                      {touched.name && fieldErrors.name && <small className="bk-error" role="alert">{fieldErrors.name}</small>}
                    </div>
                    <div className="bk-group">
                      <span className="bk-label">Teléfono de contacto <em aria-hidden="true">*</em></span>
                      <label className={`bk-field ${touched.phone && fieldErrors.phone ? 'is-invalid' : ''}`}>
                        <Phone size={18} />
                        <input type="tel" maxLength={40} placeholder="Ej: +56 9 1234 5678" aria-required="true" aria-invalid={Boolean(touched.phone && fieldErrors.phone)} value={userPhone} onChange={(e) => setUserPhone(e.target.value)} onBlur={() => touch('phone')} />
                        {!fieldErrors.phone && <CheckCircle2 size={17} className="bk-ok" />}
                      </label>
                      {touched.phone && fieldErrors.phone && <small className="bk-error" role="alert">{fieldErrors.phone}</small>}
                    </div>
                    {/* El correo es el de la cuenta y no se edita: `AgendamientoService.crear()`
                        guarda siempre el de la sesión e ignora lo que venga en el request. */}
                    <div className="bk-group">
                      <span className="bk-label">Correo</span>
                      <label className="bk-field is-locked">
                        <Mail size={18} />
                        <input type="email" value={accountEmail} readOnly disabled aria-label="Correo de tu cuenta" />
                        <Lock size={15} />
                      </label>
                      <small className="bk-helper">Es el correo de tu cuenta. Ahí llega el resumen de la cita.</small>
                    </div>
                    <div className="bk-group">
                      <span className="bk-label">Cuéntale al taller qué necesitas <small>Opcional</small></span>
                      <label className="bk-field is-multiline">
                        <StickyNote size={18} />
                        <textarea
                          rows={3}
                          maxLength={MAX_REASON_LENGTH}
                          placeholder="Ej: Ruido al frenar, quiero una revisión"
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                        />
                      </label>
                      <small className="bk-helper">{reason.length}/{MAX_REASON_LENGTH} · El taller lo ve antes de aceptar tu cita.</small>
                    </div>
                    <p className="bk-legal-line">
                      Al agendar aceptas los <a href={ROUTES.terms} target="_blank" rel="noreferrer">términos y condiciones</a> y las{' '}
                      <button type="button" className="bk-inline-link" onClick={() => setCitaLegalOpen(true)}>condiciones de la cita</button>.
                    </p>
                  </section>

                  {submitError && (
                    <div className="ad-form-error">
                      <AlertCircle size={16} />
                      <span>{submitError}</span>
                    </div>
                  )}

                  {/* Reactivo: el botón se activa solo con todo completo, y mientras tanto dice qué falta. */}
                  {!canSubmit && <p className="bk-missing" role="status">Para agendar completa: {getMissingFieldLabels().join(', ')}.</p>}
                  <button type="submit" className="bk-primary" disabled={!canSubmit}>
                    <Calendar size={18} /> {isRescheduling ? 'Cambiar la hora' : 'Agendar cita'}
                  </button>
                  <p className="bk-footer-note"><Mail size={14} /> Recibirás la confirmación por correo y por notificación</p>
                  {citaLegalOpen && (
                    <div className="bk-legal-backdrop" role="dialog" aria-modal="true" aria-label="Condiciones de la cita" onClick={(event) => { if (event.target === event.currentTarget) setCitaLegalOpen(false); }}>
                      <div className="bk-legal">
                        <header><h3>Condiciones de la cita</h3><button type="button" className="bk-icon-btn" aria-label="Cerrar" onClick={() => setCitaLegalOpen(false)}><X size={18} /></button></header>
                        <div className="bk-legal-body">{CONDICIONES_CITA.split('\n').filter((line) => line.trim()).map((line, index) => <p key={index}>{line}</p>)}</div>
                      </div>
                    </div>
                  )}
                </form>
              )}
            </>
          )}

          {step === 'confirm' && (
            <div className="bk-form">
              <div className="bk-confirm-intro"><LifeBuoy size={20} /> Revisa que todo esté correcto antes de enviar tu reserva al taller.</div>
              <div className="bk-voucher">
                <VoucherRow label="Origen:" value={originLabel} />
                {servicio && <VoucherRow label="Servicio:" value={servicio.name} />}
                {textoMotivo && <VoucherRow label="Motivo:" value={textoMotivo} />}
                {reason.trim() && <VoucherRow label="Detalle:" value={reason.trim()} />}
                <VoucherRow label="Día:" value={dateLabel} />
                <VoucherRow label="Hora:" value={appointmentTime} />
                <VoucherRow label="Lugar:" value={homeAddress ? `A domicilio · ${homeAddress}` : 'En el taller'} />
                <VoucherRow label="Vehículo:" value={vehicleModel.trim()} />
                {vehiclePatent.trim() && <VoucherRow label="Patente:" value={vehiclePatent.trim()} />}
                <VoucherRow label="Nombre:" value={userName.trim()} />
                <VoucherRow label="Correo:" value={accountEmail} />
              </div>
              <div className="bk-confirm-intro bk-free-rule">
                <Tag size={18} />
                <span> Agendar es gratis. Los precios son referenciales: el taller confirma el valor final al revisar tu vehículo, y si el problema es de otra área el valor puede cambiar. Acuérdalo con el taller antes de aceptar el trabajo.</span>
              </div>
              {/* Regla del 13-oct: dentro de las 24 horas previas la cita confirmada queda fija para ambos. */}
              <div className="bk-confirm-intro bk-change-rule">
                <Lock size={18} />
                {slotWithinChangeLock
                  ? ' Falta menos de 24 horas para esta hora: una vez enviada, ni tú ni el taller podrán cancelarla ni cambiarla de hora.'
                  : ' Podrás cancelar o reagendar tu cita hasta 24 horas antes. Dentro de esas 24 horas ni tú ni el taller podrán cancelarla ni cambiarla de hora.'}
              </div>
              {submitError && (
                <div className="ad-form-error"><AlertCircle size={16} /><span>{submitError}</span></div>
              )}
              <div className="bk-actions">
                <button type="button" className="bk-outline" onClick={() => setStep('form')} disabled={isSubmitting}>Cambiar</button>
                <button type="button" className="bk-primary" onClick={handleSubmit} disabled={isSubmitting}>
                  {isSubmitting ? <Loader2 size={16} className="spin-icon" /> : <Check size={16} />} Aceptar
                </button>
              </div>
            </div>
          )}

          {step === 'success' && (
            <div className="bk-success">
              <span className="bk-success-icon"><CheckCircle2 size={48} /></span>
              <h3>{isRescheduling ? '¡Cambio de hora solicitado!' : '¡Solicitud de cita enviada!'}</h3>
              <p>
                Avisamos a <strong>{taller.name}</strong>. Tu cita queda pendiente hasta que
                el taller la confirme: te avisaremos con una notificación.
                {rescheduleFromId ? ' La hora anterior quedó liberada.' : ''} La encuentras en <strong>Mis citas</strong>.
              </p>
              {/* Resumen a ancho completo: cada dato en su fila, con la fecha y la hora primero. */}
              <div className="bk-summary">
                <div className="bk-summary-code"><span>Código de reserva</span><strong>{confirmedAppointment?.id}</strong></div>
                <div className="bk-summary-row">
                  <Calendar size={18} />
                  <span><strong>{`${dateLabel} · ${confirmedAppointment?.time || appointmentTime}`}</strong><small>Fecha y hora</small></span>
                </div>
                <div className="bk-summary-row">
                  {atHome ? <Home size={18} /> : <MapPin size={18} />}
                  <span>
                    <strong>{atHome
                      ? `A domicilio · ${homeAddress}`
                      : `En el taller · ${confirmedAppointment?.workshopAddress || [taller.address, taller.commune].filter(Boolean).join(', ') || 'dirección por confirmar con el taller'}`}</strong>
                    <small>Dónde te atienden</small>
                  </span>
                </div>
                <div className="bk-summary-row">
                  <Car size={18} />
                  <span><strong>{vehicleModel.trim()}</strong><small>Vehículo</small></span>
                </div>
                <div className="bk-summary-row">
                  <Wrench size={18} />
                  <span><strong>{taller.name}</strong><small>{fallaContext?.titulo ? `Taller · Por la falla «${fallaContext.titulo}»` : 'Taller'}</small></span>
                </div>
                {reason.trim() && (
                  <div className="bk-summary-row">
                    <StickyNote size={18} />
                    <span><strong>{reason.trim()}</strong><small>Lo que le contaste al taller</small></span>
                  </div>
                )}
              </div>
              {/* Después del resumen: primero lo que se agendó, luego el recordatorio opcional. */}
              <RecordatorioCita citaId={confirmedAppointment?.id} />
              <button type="button" className="bk-primary" onClick={() => { onClose?.(); if (onVerCita) onVerCita(); else navigate(profilePath('mi_taller')); }}><Calendar size={18} /> Ver mi cita</button>
              {confirmedAppointment?.id && (
                <button type="button" className="bk-outline" onClick={() => setChatOpen(true)}><MessageCircle size={17} /> Escribir al taller</button>
              )}
              <button type="button" className="bk-text-link" onClick={onClose}>Listo, cerrar</button>
            </div>
          )}
        </div>
      </div>
      {chatOpen && confirmedAppointment?.id && (
        <AppointmentChatDialog
          appointment={{
            id: confirmedAppointment.id,
            tallerName: taller.name,
            time: confirmedAppointment.time || appointmentTime,
            vehicleModel: vehicleModel.trim(),
            vehiclePatent: vehiclePatent.trim(),
            fallaId: fallaContext?.id,
            fallaTitle: fallaContext?.titulo,
            customerName: userName.trim(),
            customerUserId: user?.userId ?? user?.id,
          }}
          sessionUserId={user?.userId ?? user?.id ?? null}
          onClose={() => setChatOpen(false)}
        />
      )}
    </div>,
    document.body
  );
}
