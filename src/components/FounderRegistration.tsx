import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
// Las reglas `founder-*` viven en esta hoja, que es suya y del FounderModal.
// La importa el componente que las necesita: las rutas van en chunks perezosos,
// asi que depender de que otra vista la inyectara dejaba /vender sin estilos.
// Vite la inyecta una sola vez aunque la importen las dos vistas.
import '../styles/founder.css';
import OpeningHoursPicker from './talleres/OpeningHoursPicker';
import AddressAutocompleteInput from './AddressAutocompleteInput';
import { normalizarNombreGeografico } from '../services/geoLookup';
import ShippingMethodsPicker from './ShippingMethodsPicker';
import { MinimoDespachoSlot } from './MinimoDespacho';
import { useMinimoDespachoField } from '../hooks/useMinimoDespachoField';
import SpecialistBrandsManager, { type VehicleBrandOption } from './SpecialistBrandsManager';
import { createDefaultSchedule, formatOpeningHours } from '../data/openingHours';
import { defaultShippingSelections, buildShippingMethodsString } from '../data/shippingMethods';
import { CreditCard,
  ArrowLeft, ArrowRight, Crown, Check, Eye, EyeOff, UploadCloud, FileText,
  UserRound, Store, ClipboardCheck, ShieldCheck, MailCheck, Sparkles, PartyPopper, X,
  RotateCcw, Search, KeyRound, AlertTriangle, Mail, RefreshCw, Boxes, House,
} from 'lucide-react';
import ElegirPlanRegistro, { beneficiosFundadora } from './ElegirPlanRegistro';
import { getPlanesPublicosApi } from '../services/api';
import { montoCLP } from '../utils/activacionTienda';
import {
  registerSeller, validateReferral, verifyRegistrationCode, resendRegistrationCode,
  fetchPaises, fetchRegiones, fetchComunas,
  uploadVerificacion, renderGoogleResumeButton,
  isPendingVerification, ApiError,
  loginSeller, loginSellerByTaxId, lookupSellerByTaxId, fetchVerificacionStatus,
  sendSellerRecoverCode, verifySellerRecoverCode, resetSellerPassword, checkEmailAvailability,
  type UbicacionOption, type GoogleProfile, type SellerRegistrationPayload,
  type SellerSession, type SellerLookup, type VerificacionResponse,
} from './founderApi';
// Un solo archivo para el texto y para la version: el registro de aceptacion prueba QUE se
// acepto, y con dos fuentes la constancia apunta a un documento que no es el que se mostro.
import { VENDEDOR_TERMS, PRIVACIDAD_POLICY, LEGAL_VERSION_CODE, DECLARACION_IVA_TEXTO } from '../data/legalTexts';
import SocialLinksFields from './SocialLinksFields';
import {
  EMPTY_SOCIAL_LINKS,
  socialLinksFromVerification,
  socialLinksPayload,
  validateSocialLinks,
} from '../utils/socialLinks';
import { tomarCorreoParaTienda, tomarGoogleParaTienda } from '../utils/googleIdToken';
import { isValidRut } from '../services/adapters';
import { getStoredCaptadorReferral, clearStoredCaptadorReferral } from '../utils/captadorReferral';
import { INVENTORY_PANEL_URL } from '../config/inventoryPanel';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../routes/paths';
import { useAuth } from '../context/AuthContext';
import '../styles/product-condition.css';
import { flowRateLabel, founderOfferLabel, founderQuota, standardRateLabel } from '../utils/pricing';
import { useRemoteData } from '../remoteConfig/hooks';

type LegalDoc = 'terms' | 'privacy';

const GIRO_OPTIONS = [
  'Venta al por menor de repuestos y accesorios',
  'Venta al por mayor de repuestos y accesorios',
  'Mantenimiento y reparación de vehículos motorizados',
  'Venta de vehículos motorizados',
];

// Fases: 0 plan, 1 registro, 2 documentos, 3 validación, 4 aprobación. El plan se elige primero y viaja con el registro.
const PHASES = [
  { icon: <CreditCard />, title: 'Tu plan', text: 'Eliges el plan que contratas.' },
  { icon: <UserRound />, title: 'Registro', text: 'Crea tu cuenta de tienda fundadora.' },
  { icon: <Store />, title: 'Documentos', text: 'Sube los documentos de tu tienda.' },
  { icon: <ClipboardCheck />, title: 'Validación', text: 'Nuestro equipo revisa tu tienda.' },
  { icon: <PartyPopper />, title: 'Aprobación', text: 'Activas tu plan y empiezas a vender.' },
];

/** Deja solo dígitos + dígito verificador (k/K) y aplica puntos de miles + guion, igual que el mono-repo. */
function formatRut(value: string): string {
  const cleaned = value.replace(/[^0-9kK]/g, '').toUpperCase().slice(0, 9);
  if (cleaned.length <= 1) return cleaned;
  const body = cleaned.slice(0, -1);
  const verifier = cleaned.slice(-1);
  const formattedBody = body.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${formattedBody}-${verifier}`;
}

type Session = { sellerId: string; token: string; storeName: string; founder: boolean };

/** Decide en qué fase de la línea de tiempo debe caer un vendedor que retoma su postulación. */
function phaseForVerification(v: VerificacionResponse | null): number {
  if (!v) return 2; // sin documentos subidos todavía
  const status = (v.reviewStatus || '').toUpperCase();
  if (status === 'APPROVED') return 4;
  if (status === 'REJECTED' || status === 'NEEDS_CORRECTION') return 2; // vuelve a subir documentos
  return 3; // PENDING (o vacío pero ya enviado) -> en validación
}

/**
 * Por qué no se aprobó la verificación, para mostrarlo al retomar la postulación (el correo de
 * "necesitamos una corrección" trae aquí). El backend acumula las observaciones como
 * "[Corrección Solicitada - fecha]: texto", una por línea: manda la última y sin el prefijo. Sin
 * observación igual se avisa, para que el vendedor no vea solo el formulario sin saber qué pasó.
 */
function verificationFailureReason(v: VerificacionResponse | null): string | null {
  const status = (v?.reviewStatus || '').toUpperCase();
  if (status !== 'REJECTED' && status !== 'NEEDS_CORRECTION') return null;
  const lines = String(v?.reviewNotes || '').split('\n').map((line) => line.trim()).filter(Boolean);
  const last = lines.length ? lines[lines.length - 1].replace(/^\[[^\]]*\]:\s*/, '').trim() : '';
  return last || 'Revisamos tus documentos y no pudimos validarlos. Vuelve a subirlos revisando que estén vigentes y legibles.';
}

type FormState = {
  responsibleName: string; cargo: string; email: string; phone: string; password: string;
  storeName: string; taxId: string; giro: string; giroOtro: string;
  regionId: string; comunaId: string; address: string; codigoPostal: string;
  referral: string;
  /** ¿Vende repuestos usados o reacondicionados? Vacío hasta responder. */
  sellsUsed: '' | 'si' | 'no';
  acceptsTerms: boolean;
};

const EMPTY_FORM: FormState = {
  responsibleName: '', cargo: '', email: '', phone: '', password: '',
  storeName: '', taxId: '', giro: '', giroOtro: '',
  regionId: '', comunaId: '', address: '', codigoPostal: '',
  referral: '',
  sellsUsed: '',
  acceptsTerms: false,
};

type FormErrors = Partial<Record<keyof FormState, string>>;

const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 64;

/**
 * Validación reactiva del registro de la tienda, con las mismas reglas que exige el envío. Antes
 * sólo se validaba al apretar "Crear cuenta" y el botón estaba siempre activo; ahora, igual que el
 * registro del comprador, cada campo se valida mientras se escribe y el botón espera a que todo
 * esté bien. Devuelve el error de cada campo inválido (vacío incluido).
 */
function validarRegistro(form: FormState, ctx: {
  authProvider: 'EMAIL_PASSWORD' | 'GOOGLE'; emailTaken: string | null; taxIdTaken: string | null;
}): FormErrors {
  const e: FormErrors = {};
  const nombre = form.responsibleName.trim();
  if (!nombre) e.responsibleName = 'El nombre del responsable es obligatorio.';
  else if (nombre.split(/\s+/).filter(Boolean).length < 2) e.responsibleName = 'Ingresa nombre y apellido separados por un espacio.';
  if (!form.cargo.trim()) e.cargo = 'El cargo es obligatorio.';
  else if (form.cargo.trim().length < 2) e.cargo = 'Ingresa un cargo válido.';
  const email = form.email.trim();
  if (!email) e.email = 'El correo electrónico es obligatorio.';
  else if (!EMAIL_REGEX.test(email)) e.email = 'Ingresa un correo electrónico válido (ej: nombre@correo.com).';
  else if (ctx.emailTaken) e.email = ctx.emailTaken;
  if (!form.phone) e.phone = 'El teléfono es obligatorio.';
  else if (!/^9\d{8}$/.test(form.phone)) e.phone = `Teléfono chileno de 9 dígitos que empieza en 9 (llevas ${form.phone.length}/9).`;
  if (ctx.authProvider === 'EMAIL_PASSWORD') {
    if (!form.password) e.password = 'La contraseña es obligatoria.';
    else if (form.password.length < PASSWORD_MIN) e.password = `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres (llevas ${form.password.length}/${PASSWORD_MIN}).`;
    else if (form.password.length > PASSWORD_MAX) e.password = `La contraseña puede tener hasta ${PASSWORD_MAX} caracteres.`;
  }
  if (!form.storeName.trim()) e.storeName = 'El nombre de la tienda es obligatorio.';
  else if (form.storeName.trim().length < 2) e.storeName = 'Ingresa un nombre de tienda válido.';
  const rut = form.taxId.trim();
  if (!rut) e.taxId = 'El RUT de la empresa es obligatorio.';
  else if (!/^[0-9.]+-[0-9kK]$/.test(rut)) e.taxId = 'RUT con formato 12.345.678-9.';
  else if (!isValidRut(rut)) e.taxId = 'El RUT no es válido: revisa el dígito verificador.';
  else if (ctx.taxIdTaken) e.taxId = ctx.taxIdTaken;
  if (!form.giro) e.giro = 'Selecciona el giro de tu tienda.';
  if (form.giro === 'other' && !form.giroOtro.trim()) e.giroOtro = 'Especifica el giro comercial.';
  if (!form.regionId) e.regionId = 'Selecciona una región.';
  if (!form.comunaId) e.comunaId = 'Selecciona una comuna.';
  if (!form.address.trim()) e.address = 'La dirección es obligatoria.';
  else if (form.address.trim().length < 5) e.address = 'Ingresa calle y número.';
  // O50 (pruebas de lanzamiento, 25-sep): una sugerencia de solo calle del autocompletado
  // ("Imperial") dejaba la tienda sin numero. El backend tambien lo rechaza.
  else if (!/\d/.test(form.address)) e.address = 'Incluye el número de la dirección (ej: Imperial 450).';
  if (!form.sellsUsed) e.sellsUsed = 'Indica si vendes repuestos usados o reacondicionados.';
  if (!form.acceptsTerms) e.acceptsTerms = 'Debes aceptar los términos y condiciones.';
  return e;
}

/** Mismo medidor que el registro del comprador, con el mínimo de la tienda (8). */
function fuerzaContrasena(pwd: string): { score: 1 | 2 | 3; label: string; color: string } {
  if (!pwd || pwd.length < PASSWORD_MIN) return { score: 1, label: `Mínimo ${PASSWORD_MIN} car.`, color: '#ef4444' };
  const letras = /[a-zA-Z]/.test(pwd);
  const numeros = /\d/.test(pwd);
  const especiales = /[^a-zA-Z0-9]/.test(pwd);
  if ((letras && numeros && especiales) || pwd.length >= 12) return { score: 3, label: 'Segura', color: '#10b981' };
  if (letras && numeros) return { score: 2, label: 'Aceptable', color: '#f59e0b' };
  return { score: 1, label: 'Débil', color: '#ef4444' };
}

/** Orden en que el resumen menciona lo que falta (el mismo del formulario). */
const ORDEN_CAMPOS: (keyof FormState)[] = [
  'responsibleName', 'cargo', 'email', 'phone', 'password', 'storeName', 'taxId',
  'giro', 'giroOtro', 'regionId', 'comunaId', 'address', 'sellsUsed', 'acceptsTerms',
];

export default function FounderRegistration({ onBack }: { onBack: () => void }) {
  useRemoteData(); // repinta los textos cuando llegan las tasas vigentes
  // Esta pantalla autentica con su propio cliente (`founderApi`); la sesion se le pasa al
  // contexto para que el resto del sitio -`/perfil`, el header- la vea sin recargar.
  // (El contexto es JS y nace de `createContext(null)`: TS lo infiere `never`.)
  const { adoptSession } = useAuth() as unknown as {
    adoptSession: (authResponse: unknown, preferredRole?: string) => unknown;
  };
  // Plan que dejó elegido en la página de planes (`?plan=`) o en la fase 1: con él se salta directo al registro.
  const [planElegido, setPlanElegido] = useState<string>(leerPlanElegido);
  const [planes, setPlanes] = useState<any[]>([]);
  const [activePhase, setActivePhase] = useState(() => (leerPlanElegido() ? 1 : 0));
  // El horario de atencion de la tienda. `SellerRegistrationPayload` ya tenia
  // `hours?` y el backend lo persiste en `Proveedor.hours`, pero la web nunca lo
  // llenaba: una tienda registrada aca quedaba sin horario, mientras que la
  // registrada desde la app si lo traia. Es el mismo selector de la app, asi que
  // la cadena guardada es identica en las dos plataformas.
  const [schedule, setSchedule] = useState(createDefaultSchedule);
  // Mismos metodos que pide el registro de la app (`useShippingField`), con "Retiro en
  // tienda" marcado por defecto igual que alla.
  const [shippingSelections, setShippingSelections] = useState(defaultShippingSelections);
  // Mínimo de despacho (22-nov): se pide junto a los métodos de envío, desde que se crea la cuenta.
  const minimoDespacho = useMinimoDespachoField(buildShippingMethodsString(shippingSelections));
  // Marcas especialistas de la tienda, idéntico al registro mobile (`useRegisterProviderScreen`)
  const [specialistBrands, setSpecialistBrands] = useState<VehicleBrandOption[]>([]);
  const [legal, setLegal] = useState<LegalDoc | null>(null);

  // Phase 0 — registro
  // 22-nov: /vender abre directo el formulario con correo y contraseña; ya no hay paso para elegir método. Solo
  // quien llega desde el modal de acceso con su cuenta de Google ya elegida ve el formulario con Google.
  const [form, setForm] = useState<FormState>(() => {
    const initialReferral = getStoredCaptadorReferral() || (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('ref') || '' : '');
    return {
      ...EMPTY_FORM,
      // Correo que la tienda escribió en el modal al intentar entrar como vendedor sin cuenta.
      email: typeof window !== 'undefined' ? tomarCorreoParaTienda() : '',
      referral: initialReferral ? initialReferral.trim().toUpperCase() : '',
    };
  });
  const [referralStatus, setReferralStatus] = useState<'idle' | 'checking' | 'valid' | 'invalid'>('idle');
  const [referralAlias, setReferralAlias] = useState<string | null>(null);

  const checkReferral = useCallback(async (val: string) => {
    const trimmed = val.trim().toUpperCase();
    if (!trimmed) {
      setReferralStatus('idle');
      setReferralAlias(null);
      setErrors((prev) => ({ ...prev, referral: undefined }));
      return;
    }
    setReferralStatus('checking');
    try {
      const res = await validateReferral(trimmed);
      if (res?.valido) {
        setReferralStatus('valid');
        setReferralAlias(res.captadorAlias || null);
        setErrors((prev) => ({ ...prev, referral: undefined }));
      } else {
        setReferralStatus('invalid');
        setReferralAlias(null);
        setErrors((prev) => ({ ...prev, referral: 'El código no pertenece a un captador aprobado.' }));
      }
    } catch {
      setReferralStatus('invalid');
      setReferralAlias(null);
      setErrors((prev) => ({ ...prev, referral: 'No pudimos validar el código de referido.' }));
    }
  }, []);

  useEffect(() => {
    const stored = getStoredCaptadorReferral() || (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('ref') || '' : '');
    if (stored) {
      const normalized = stored.trim().toUpperCase();
      setForm((prev) => (prev.referral ? prev : { ...prev, referral: normalized }));
      void checkReferral(normalized);
    }
  }, [checkReferral]);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [authProvider, setAuthProvider] = useState<'EMAIL_PASSWORD' | 'GOOGLE'>('EMAIL_PASSWORD');
  const [google, setGoogle] = useState<GoogleProfile | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [emailTaken, setEmailTaken] = useState<string | null>(null);
  const [checkingTaxId, setCheckingTaxId] = useState(false);
  const [taxIdTaken, setTaxIdTaken] = useState<string | null>(null);
  // Validación reactiva: un campo vacío se marca recién al salir de él (o al intentar enviar);
  // un formato inválido se marca mientras se escribe, igual que el registro del comprador.
  const [touched, setTouched] = useState<Partial<Record<keyof FormState, boolean>>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [emailAvailable, setEmailAvailable] = useState(false);
  const [taxIdAvailable, setTaxIdAvailable] = useState(false);

  // Verificación de correo
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resent, setResent] = useState(false);

  // Sesión creada
  const [session, setSession] = useState<Session | null>(null);

  // Planes de tienda a la venta; con ellos se valida el plan que traía elegido de la página de planes.
  useEffect(() => {
    let vivo = true;
    getPlanesPublicosApi()
      .then((r: any) => {
        if (!vivo) return;
        const lista = (Array.isArray(r) ? r : [])
          .filter((p: any) => p.perfil === 'TIENDA' && p.disponible)
          .sort((x: any, y: any) => x.mensualidad - y.mensualidad);
        setPlanes(lista);
        // Sin planes a la venta no hay nada que elegir: se sigue al registro y el servidor asigna el de siempre.
        if (!lista.length) setActivePhase((fase) => (fase === 0 ? 1 : fase));
        setPlanElegido((actual) => {
          if (actual && !lista.some((p: any) => p.codigo === actual)) {
            try { window.sessionStorage.removeItem('rt_plan_elegido'); } catch { /* sin sesión de navegador */ }
            return '';
          }
          return actual;
        });
      })
      .catch(() => { if (vivo) setActivePhase((fase) => (fase === 0 ? 1 : fase)); });
    return () => { vivo = false; };
  }, []);

  // Si el plan que traía ya no se vende, vuelve a la fase de elegir (siempre que aún no haya creado la cuenta).
  useEffect(() => {
    if (planes.length && !planElegido && activePhase === 1 && !session && !pendingEmail) setActivePhase(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planes, planElegido]);
  const [phaseNotice, setPhaseNotice] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);
  // true solo cuando la verificación ya fue APPROVED de verdad (no la fase 3 informativa antes de aprobar).
  const [alreadyApproved, setAlreadyApproved] = useState(false);

  // Sesion ya iniciada en la web (el panel manda aca a la tienda sin aprobar).
  const [bootstrappingSession, setBootstrappingSession] = useState(false);

  // Retomar postulación (correo/RUT ya registrados)
  const [showResume, setShowResume] = useState(false);
  const [resumePrefill, setResumePrefill] = useState<{ taxId: string; email: string; password: string }>({
    taxId: '', email: '', password: '',
  });

  // Geografía
  const [regiones, setRegiones] = useState<UbicacionOption[]>([]);
  const [comunas, setComunas] = useState<UbicacionOption[]>([]);
  const [geoError, setGeoError] = useState('');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Deep-link desde el correo de "necesita corrección": ?rut=... abre directo el flujo de retomar postulación.
  useEffect(() => {
    const rut = new URLSearchParams(window.location.search).get('rut');
    if (!rut) return;
    setResumePrefill((prev) => ({ ...prev, taxId: formatRut(rut) }));
    setShowResume(true);
  }, []);

  // Cargar país (Chile) + regiones
  useEffect(() => {
    let alive = true;
    fetchPaises()
      .then((paises) => {
        if (!alive) return;
        const chile = paises.find((p) => /chile/i.test(p.nombre)) ?? paises[0];
        if (!chile) return;
        return fetchRegiones(chile.id).then((r) => alive && setRegiones(r));
      })
      .catch(() => alive && setGeoError('No pudimos cargar las regiones. Verifica tu conexión.'));
    return () => { alive = false; };
  }, []);

  // Cargar comunas al cambiar región
  useEffect(() => {
    if (!form.regionId) { setComunas([]); return; }
    let alive = true;
    fetchComunas(form.regionId)
      .then((c) => alive && setComunas(c))
      .catch(() => alive && setGeoError('No pudimos cargar las comunas.'));
    return () => { alive = false; };
  }, [form.regionId]);

  // Viene del modal de acceso: entro con Google, el correo no tenia cuenta y eligio "Tienda". Se
  // retoma con ese mismo perfil, como si hubiera usado el boton de Google de este paso (404).
  useEffect(() => {
    if (pendingEmail) return;
    const profile = tomarGoogleParaTienda();
    if (!profile) return;
    setGoogle(profile);
    setAuthProvider('GOOGLE');
    setForm((f) => ({
      ...f,
      email: profile.email || f.email,
      responsibleName: f.responsibleName || profile.name || '',
    }));
    // Solo al entrar a la pagina.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    if (key === 'email') { setEmailTaken(null); setEmailAvailable(false); }
    if (key === 'taxId') { setTaxIdTaken(null); setTaxIdAvailable(false); }
    if (key === 'referral') { setReferralStatus('idle'); setReferralAlias(null); }
    // Selectores y casillas no tienen "salir escribiendo": cuentan como tocados al cambiar.
    if (key === 'giro' || key === 'regionId' || key === 'comunaId' || key === 'acceptsTerms') {
      setTouched((t) => ({ ...t, [key]: true }));
    }
  };

  const touch = (key: keyof FormState) => setTouched((t) => ({ ...t, [key]: true }));

  const emailLocked = authProvider === 'GOOGLE';

  const fieldErrors = validarRegistro(form, { authProvider, emailTaken, taxIdTaken });
  // Lo que se muestra: el error de envío o del backend (p. ej. referido) manda; si no, el de la
  // validación reactiva, pero un campo vacío sólo después de tocarlo o de intentar enviar.
  const visibleErrors: FormErrors = {};
  (Object.keys(fieldErrors) as (keyof FormState)[]).forEach((key) => {
    const value = form[key];
    const tieneValor = typeof value === 'boolean' ? value : String(value ?? '').trim().length > 0;
    if (touched[key] || submitAttempted || tieneValor) visibleErrors[key] = fieldErrors[key];
  });
  (Object.keys(errors) as (keyof FormState)[]).forEach((key) => {
    if (errors[key]) visibleErrors[key] = errors[key];
  });
  const isFormValid = Object.keys(fieldErrors).length === 0 && !checkingEmail && !checkingTaxId;
  const pendiente = ORDEN_CAMPOS.find((key) => fieldErrors[key]);
  const resumenPendiente: string | null = (pendiente ? fieldErrors[pendiente] : undefined)
    ?? (checkingEmail || checkingTaxId ? 'Verificando disponibilidad…' : null);

  // Disponibilidad mientras se escribe (con una pausa, para no consultar en cada tecla): el
  // comprador lo sabe antes de salir del campo y la tienda lo sabía recién al salir de él.
  useEffect(() => {
    if (emailLocked || !EMAIL_REGEX.test(form.email.trim())) return;
    const timer = setTimeout(() => { void checkEmailNow(form.email); }, 500);
    return () => clearTimeout(timer);
  }, [form.email, emailLocked]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isValidRut(form.taxId.trim())) return;
    const timer = setTimeout(() => { void checkTaxIdNow(form.taxId); }, 500);
    return () => clearTimeout(timer);
  }, [form.taxId]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Avisa de inmediato (sin esperar al envío del formulario) si el correo ya está registrado. */
  async function checkEmailNow(email: string) {
    const clean = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) return;
    setCheckingEmail(true);
    try {
      const result = await checkEmailAvailability(clean);
      if (result.exists) {
        const message = result.message || 'Este correo ya está registrado.';
        setEmailTaken(message);
        setErrors((e) => ({ ...e, email: message }));
      } else {
        setEmailAvailable(true);
      }
    } catch {
      /* si falla la verificación rápida, el envío del formulario igual detecta el duplicado */
    } finally {
      setCheckingEmail(false);
    }
  }

  /** Avisa de inmediato si ya existe una tienda con ese RUT, para no duplicar tiendas por RUT. */
  async function checkTaxIdNow(taxId: string) {
    const clean = taxId.trim();
    if (!/^[0-9.]+-[0-9kK]$/.test(clean)) return;
    setCheckingTaxId(true);
    try {
      const result = await lookupSellerByTaxId(clean);
      if (result.found) {
        const message = 'Este RUT ya está registrado en RepuesTop.';
        setTaxIdTaken(message);
        setErrors((e) => ({ ...e, taxId: message }));
      } else {
        setTaxIdAvailable(true);
      }
    } catch {
      /* si falla la verificación rápida, el envío del formulario igual detecta el duplicado */
    } finally {
      setCheckingTaxId(false);
    }
  }

  /** Toma una sesión recién autenticada (login normal, por RUT o Google) y la ubica en la fase correcta. */
  async function resolveSellerSession(sellerSession: SellerSession) {
    if (sellerSession.sellerBlocked) {
      setBlocked(sellerSession.sellerBlockReason || 'Tu cuenta está bloqueada. Escríbenos para revisar tu caso.');
      setShowResume(false);
      return;
    }
    const verification = await fetchVerificacionStatus(sellerSession.sellerId, sellerSession.token);
    // Sin respuesta cruda viene de la sesion guardada (bootstrap), que el contexto ya tiene.
    if (sellerSession.authResponse) adoptSession(sellerSession.authResponse, 'SELLER');
    setSession({
      sellerId: sellerSession.sellerId,
      token: sellerSession.token,
      storeName: sellerSession.storeName,
      founder: sellerSession.founder,
    });
    setPhaseNotice(verificationFailureReason(verification));
    setAlreadyApproved((verification?.reviewStatus || '').toUpperCase() === 'APPROVED');
    setActivePhase(phaseForVerification(verification));
    setShowResume(false);
    setPendingEmail(null);
  }

  /**
   * Levanta la sesion que ya existe en la web.
   *
   * El panel manda aca a la tienda que el backoffice todavia no aprueba, y sin esto caia
   * en la fase 0 -"Crea tu cuenta"-: a un vendedor con sesion iniciada se le pedia
   * registrarse otra vez. `resolveSellerSession` ya sabe ubicarlo en su fase, pero solo
   * se ejecutaba cuando la autenticacion ocurria en esta pantalla (login, RUT o Google).
   */
  useEffect(() => {
    if (session || bootstrappingSession) return;
    const token = localStorage.getItem('repuestop_token');
    if (!token) return;
    let stored: any = null;
    try {
      stored = JSON.parse(localStorage.getItem('repuestop_user') || 'null');
    } catch {
      stored = null;
    }
    const sellerId = stored?.sellerId || stored?.proveedorId;
    if (!sellerId) return;

    setBootstrappingSession(true);
    resolveSellerSession({
      sellerId: String(sellerId),
      token,
      storeName: stored?.storeName || '',
      founder: Boolean(stored?.founder),
      sellerBlocked: Boolean(stored?.sellerBlocked),
      sellerBlockReason: stored?.sellerBlockReason || '',
    } as SellerSession)
      // Si el estado no se puede leer se deja la pantalla como estaba: es preferible
      // mostrar el registro a dejar al vendedor mirando un spinner eterno.
      .catch(() => undefined)
      .finally(() => setBootstrappingSession(false));
  }, [session, bootstrappingSession]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ------------------------- validación ------------------------- */
  function validate(): boolean {
    // Mismas reglas que la validación reactiva; al intentar enviar se muestran también los
    // campos vacíos que nunca se tocaron.
    setSubmitAttempted(true);
    return isFormValid;
  }

  /* ------------------------- submit registro ------------------------- */
  async function handleSubmit() {
    setFormError('');
    if (!validate()) return;
    if (minimoDespacho.incompleto) {
      setFormError(minimoDespacho.incompleto);
      return;
    }
    setSubmitting(true);
    try {
      const referral = form.referral.trim().toUpperCase();
      if (referral) {
        try {
          const result = await validateReferral(referral);
          if (!result.valido) throw new Error('El código no pertenece a un captador aprobado.');
        } catch (error: any) {
          setErrors((current) => ({ ...current, referral: error?.message || 'Código de referido inválido.' }));
          return;
        }
      }
      const payload: SellerRegistrationPayload = {
        responsibleName: form.responsibleName.trim(),
        cargo: form.cargo.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone,
        authProvider,
        storeName: form.storeName.trim(),
        taxId: form.taxId.trim(),
        giro: form.giro === 'other' ? form.giroOtro.trim() : form.giro,
        direccion: {
          comunaId: Number(form.comunaId),
          calleYNumero: form.address.trim(),
          codigoPostal: form.codigoPostal.trim() || undefined,
        },
        hours: formatOpeningHours(schedule) || undefined,
        shippingMethods: buildShippingMethodsString(shippingSelections) || undefined,
        minimoDespacho: minimoDespacho.valor ?? undefined,
        vendeUsados: form.sellsUsed === 'si',
        specialistBrandIds: specialistBrands.length ? specialistBrands.map((b) => b.id) : undefined,
        planCodigo: planElegido || undefined,
        acceptsTerms: true,
        termsVersion: LEGAL_VERSION_CODE,
        origin: 'SITIO_WEB',
        referral: referral || undefined,
        referralChannel: referral ? 'CASA_REPUESTOS' : undefined,
      };
      if (authProvider === 'GOOGLE' && google) {
        payload.idToken = google.idToken;
        payload.userProfileUrl = google.picture;
      } else {
        payload.password = form.password;
      }

      const result = await registerSeller(payload);
      clearStoredCaptadorReferral();
      window.sessionStorage.removeItem('rt_plan_elegido');
      if (isPendingVerification(result)) {
        setPendingEmail(result.email);
      } else {
        adoptSession(result, 'SELLER');
        setSession({
          sellerId: result.sellerId,
          token: result.token,
          storeName: result.storeName,
          founder: result.founder,
        });
        setAlreadyApproved(false);
        setActivePhase(2);
      }
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 409) {
        // Ya existe una postulación con este correo o RUT: ofrecemos retomarla con los mismos datos que acaba de escribir.
        setResumePrefill({ taxId: form.taxId.trim(), email: form.email.trim().toLowerCase(), password: form.password });
        setShowResume(true);
        setFormError('');
      } else {
        setFormError(err?.message || 'No pudimos crear tu cuenta. Intenta nuevamente.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerify() {
    if (code.trim().length !== 6 || !pendingEmail) return;
    setVerifying(true);
    setFormError('');
    try {
      const result = await verifyRegistrationCode(pendingEmail, code.trim());
      adoptSession(result, 'SELLER');
      setSession({
        sellerId: result.sellerId,
        token: result.token,
        storeName: result.storeName,
        founder: result.founder,
      });
      setPendingEmail(null);
      setAlreadyApproved(false);
      setActivePhase(2);
    } catch (err: any) {
      setFormError(err?.message || 'El código no es válido o expiró.');
    } finally {
      setVerifying(false);
    }
  }

  async function handleResend() {
    if (!pendingEmail) return;
    try {
      await resendRegistrationCode(pendingEmail);
      setResent(true);
      setTimeout(() => setResent(false), 4000);
    } catch { /* noop */ }
  }

  /* ================================================================= */
  return (
    <div className="founder-reg">
      <header className="founder-reg-topbar">
        <button className="founder-reg-back" onClick={onBack}>
          <ArrowLeft size={18} /> Volver al inicio
        </button>
        <button type="button" className="founder-reg-brand" aria-label="RepuesTop, inicio" onClick={onBack}>
          <img src="/about-assets/repuestop-icon.jpg" alt="" /><span>Repues<span>Top</span></span>
        </button>
      </header>

      <div className={`founder-reg-shell${activePhase === 2 && session ? ' founder-reg-shell--igual' : ''}${activePhase === 0 ? ' founder-reg-shell--planes' : ''}`}>
        {/* ---------------- columna izquierda: contexto + timeline ---------------- */}
        <aside className="founder-reg-aside">
          <span className="founder-reg-ribbon"><Sparkles size={13} /> Postulación tienda fundadora</span>
          <h1>Únete como <em>tienda fundadora</em> de RepuesTop</h1>
          <p className="founder-reg-lead">
            Completa tu registro y sigue las 5 fases para activar tu tienda con beneficios de fundador:
            tarifa de servicio RepuesTop 0% (gratis) durante tu marcha blanca de {founderOfferLabel()} (primeras {founderQuota()} tiendas aprobadas), distintivo oficial y mayor visibilidad. Después: {standardRateLabel()} + IVA por venta; el costo de Flow se mantiene.
          </p>
          <Timeline activePhase={activePhase} />

          {activePhase === 0 && (
            <div className="founder-reg-fundadora">
              <strong><Crown size={14} /> Primeras {founderQuota()} tiendas</strong>
              <ul>{beneficiosFundadora().map((b) => <li key={String(b)}>{b}</li>)}</ul>
            </div>
          )}

          {activePhase <= 1 && !blocked && (
            <button type="button" className="founder-reg-resume-link" onClick={() => setShowResume(true)}>
              <span className="founder-reg-resume-link-icon"><RotateCcw size={16} /></span>
              <span className="founder-reg-resume-link-text">
                <strong>¿Ya iniciaste tu postulación?</strong>
                <span>Continuar donde quedé</span>
              </span>
            </button>
          )}
        </aside>

        {/* ---------------- columna derecha: contenido por fase ---------------- */}
        <section className="founder-reg-main">
          {blocked ? (
            <BlockedInfo reason={blocked} />
          ) : showResume ? (
            <ResumeCard
              prefill={resumePrefill}
              onResolved={resolveSellerSession}
              onClose={() => setShowResume(false)}
            />
          ) : (
            <>
              {activePhase === 0 && (
                <ElegirPlanRegistro
                  planes={planes}
                  elegido={planElegido}
                  onElegir={(codigo: string) => {
                    window.sessionStorage.setItem('rt_plan_elegido', codigo);
                    setPlanElegido(codigo);
                    setActivePhase(1);
                  }}
                />
              )}

              {activePhase === 1 && !pendingEmail && (
                <PlanElegidoFranja plan={planes.find((p) => p.codigo === planElegido)} onCambiar={() => setActivePhase(0)} />
              )}

              {activePhase === 1 && !pendingEmail && (
                <RegistrationForm
                  form={form} errors={visibleErrors} update={update} touch={touch}
                  isFormValid={isFormValid} pendingSummary={resumenPendiente}
                  emailAvailable={emailAvailable && !emailTaken} taxIdAvailable={taxIdAvailable && !taxIdTaken}
                  authProvider={authProvider} emailLocked={emailLocked}
                  google={google}
                  showPassword={showPassword} setShowPassword={setShowPassword}
                  regiones={regiones} comunas={comunas} geoError={geoError}
                  onRegionChange={(regionId) => setForm((f) => ({ ...f, regionId, comunaId: '' }))}
                  schedule={schedule} onScheduleChange={setSchedule}
                  shippingSelections={shippingSelections} onShippingChange={setShippingSelections}
                  minimoDespacho={minimoDespacho}
                  specialistBrands={specialistBrands} onSpecialistBrandsChange={setSpecialistBrands}
                  submitting={submitting} formError={formError}
                  onSubmit={handleSubmit}
                  onOpenLegal={setLegal}
                  onEmailBlur={checkEmailNow} checkingEmail={checkingEmail}
                  onTaxIdBlur={checkTaxIdNow} checkingTaxId={checkingTaxId}
                  referralStatus={referralStatus} referralAlias={referralAlias}
                  onReferralBlur={() => void checkReferral(form.referral)}
                />
              )}

              {activePhase === 1 && pendingEmail && (
                <VerifyCode
                  email={pendingEmail} code={code} setCode={setCode}
                  verifying={verifying} formError={formError} resent={resent}
                  onVerify={handleVerify} onResend={handleResend}
                  onBack={() => { setPendingEmail(null); setCode(''); setFormError(''); }}
                />
              )}

              {activePhase === 2 && session && (
                <DocumentsUpload
                  session={session}
                  notice={phaseNotice}
                  onDone={() => { setPhaseNotice(null); setActivePhase(3); }}
                />
              )}

              {activePhase === 3 && (
                <ReviewInfo storeName={session?.storeName} onFinish={() => setActivePhase(4)} />
              )}

              {activePhase === 4 && (
                <ApprovedInfo approved={alreadyApproved} onHome={onBack} />
              )}
            </>
          )}
        </section>
      </div>

      <LegalModal
        open={legal !== null}
        title={legal === 'privacy' ? 'Política de privacidad' : 'Términos y condiciones'}
        text={legal === 'privacy' ? PRIVACIDAD_POLICY : VENDEDOR_TERMS}
        onClose={() => setLegal(null)}
      />
    </div>
  );
}

/* ==================================================================== *
 * Timeline
 * ==================================================================== */
/** Plan que quedó elegido en esta pestaña (lo guarda la página de planes o la fase 1). */
function leerPlanElegido(): string {
  try { return window.sessionStorage.getItem('rt_plan_elegido') || ''; } catch { return ''; }
}

/** Franja de la fase de registro: el plan ya elegido y cómo cambiarlo. */
function PlanElegidoFranja({ plan, onCambiar }: { plan?: { nombre: string; mensualidad: number }; onCambiar: () => void }) {
  if (!plan) return null;
  return (
    <div className="founder-reg-plan-franja">
      <span><Check size={16} /> Plan elegido: <strong>{plan.nombre}</strong> · {montoCLP(plan.mensualidad)} al mes</span>
      <button type="button" onClick={onCambiar}>Cambiar</button>
    </div>
  );
}

function Timeline({ activePhase }: { activePhase: number }) {
  return (
    <ol className="founder-timeline">
      {PHASES.map((phase, i) => {
        const state = i < activePhase ? 'done' : i === activePhase ? 'active' : 'todo';
        return (
          <li key={phase.title} className={`founder-timeline-step is-${state}`}>
            <span className="founder-timeline-marker">
              {state === 'done' ? <Check size={16} /> : phase.icon}
            </span>
            <div className="founder-timeline-body">
              <strong>Fase {i + 1} · {phase.title}</strong>
              <span>{phase.text}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* ==================================================================== *
 * Fase 1a — Elegir método de creación de cuenta
 * ==================================================================== */
function GoogleGIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.9 32.9 29.4 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.1 8 3l5.7-5.7C34.5 6.5 29.5 4.5 24 4.5 12.9 4.5 4 13.4 4 24.5S12.9 44.5 24 44.5c11 0 20.5-8 20.5-20.5 0-1.4-.1-2.7-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 15.9 18.9 13 24 13c3.1 0 5.8 1.1 8 3l5.7-5.7C34.5 6.5 29.5 4.5 24 4.5c-7.6 0-14.1 4.3-17.4 10.2z" />
      <path fill="#4CAF50" d="M24 44.5c5.4 0 10.3-1.8 14-4.9l-6.5-5.5C29.6 35.9 26.9 37 24 37c-5.4 0-9.9-3.1-11.4-7.5l-6.6 5.1C9.8 40.2 16.3 44.5 24 44.5z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-1.1 3.1-3.5 5.7-6.7 6.6l6.5 5.5C37.9 38.2 40.5 32 40.5 24.5c0-1.4-.1-2.7-.4-3.5z" />
    </svg>
  );
}

/* ==================================================================== *
 * Fase 1b — Formulario de registro
 * ==================================================================== */
type RegFormProps = {
  form: FormState; errors: Partial<Record<keyof FormState, string>>;
  update: <K extends keyof FormState>(k: K, v: FormState[K]) => void;
  authProvider: 'EMAIL_PASSWORD' | 'GOOGLE'; emailLocked: boolean;
  google: GoogleProfile | null;
  showPassword: boolean; setShowPassword: (v: boolean) => void;
  regiones: UbicacionOption[]; comunas: UbicacionOption[]; geoError: string;
  onRegionChange: (regionId: string) => void;
  schedule: ReturnType<typeof createDefaultSchedule>;
  onScheduleChange: (value: ReturnType<typeof createDefaultSchedule>) => void;
  shippingSelections: ReturnType<typeof defaultShippingSelections>;
  onShippingChange: (value: ReturnType<typeof defaultShippingSelections>) => void;
  minimoDespacho: ReturnType<typeof useMinimoDespachoField>;
  specialistBrands: VehicleBrandOption[];
  onSpecialistBrandsChange: (brands: VehicleBrandOption[]) => void;
  submitting: boolean; formError: string; onSubmit: () => void;
  onOpenLegal: (doc: LegalDoc) => void;
  onEmailBlur: (email: string) => void; checkingEmail: boolean;
  onTaxIdBlur: (taxId: string) => void; checkingTaxId: boolean;
  touch: (k: keyof FormState) => void;
  isFormValid: boolean; pendingSummary: string | null;
  emailAvailable: boolean; taxIdAvailable: boolean;
  referralStatus: 'idle' | 'checking' | 'valid' | 'invalid';
  referralAlias: string | null;
  onReferralBlur: () => void;
};

function RegistrationForm(p: RegFormProps) {
  const { form, errors, update, touch, referralStatus, referralAlias, onReferralBlur } = p;
  // Mensaje verde cuando el campo quedó bien, como en el registro del comprador.
  const ok = (key: keyof FormState, message: string) =>
    !errors[key] && String(form[key] ?? '').trim().length > 0 ? message : undefined;
  const fuerza = fuerzaContrasena(form.password);

  // Al elegir una dirección sugerida se completan región y comuna. La comuna no se
  // puede fijar al tiro porque su lista llega recién después de cambiar la región,
  // así que queda pendiente hasta que `p.comunas` la traiga.
  const pendingComunaRef = useRef('');
  const handleAddressLocation = ({ comuna, region }: { comuna?: string; region?: string }) => {
    const objetivo = normalizarNombreGeografico(region);
    const regionMatch = region
      ? p.regiones.find((r) => {
        const nombre = normalizarNombreGeografico(r.nombre);
        return nombre === objetivo || nombre.includes(objetivo) || objetivo.includes(nombre);
      })
      : null;
    if (comuna) pendingComunaRef.current = comuna;
    if (regionMatch && String(regionMatch.id) !== String(form.regionId)) {
      p.onRegionChange(String(regionMatch.id));
    }
  };
  useEffect(() => {
    const pendiente = pendingComunaRef.current;
    if (!pendiente || p.comunas.length === 0) return;
    const objetivo = normalizarNombreGeografico(pendiente);
    const comunaMatch = p.comunas.find((c) => normalizarNombreGeografico(c.nombre) === objetivo)
      || p.comunas.find((c) => normalizarNombreGeografico(c.nombre).includes(objetivo));
    if (!comunaMatch) return;
    pendingComunaRef.current = '';
    update('comunaId', String(comunaMatch.id));
  }, [p.comunas, update]);

  const regionNombre = p.regiones.find((r) => String(r.id) === String(form.regionId))?.nombre;
  const comunaNombre = p.comunas.find((c) => String(c.id) === String(form.comunaId))?.nombre;

  return (
    <div className="founder-reg-card">
      <div className="founder-reg-head">
        <h2>Crea tu cuenta de tienda fundadora</h2>
        <p>Ingresa los datos del responsable y de tu tienda. Podrás subir los documentos en el siguiente paso.</p>
      </div>

      <div className="founder-reg-method-pill">
        {p.authProvider === 'GOOGLE' && p.google ? (
          <>
            <GoogleGIcon />
            <div><strong>{p.google.email}</strong><span>Cuenta con Google · iniciarás sesión con Google</span></div>
          </>
        ) : (
          <>
            <Mail size={20} />
            <div><strong>Registro manual</strong><span>Iniciarás sesión con tu correo y contraseña</span></div>
          </>
        )}
      </div>

      <div className="founder-reg-grid">
        <Field label="Nombre del responsable" required error={errors.responsibleName}
          success={ok('responsibleName', 'Nombre completo válido')}>
          <input value={form.responsibleName} placeholder="Nombre y apellido" maxLength={80}
            onChange={(e) => update('responsibleName', e.target.value)}
            onBlur={() => touch('responsibleName')} />
        </Field>
        <Field label="Cargo" required error={errors.cargo} success={ok('cargo', 'Cargo válido')}>
          <input value={form.cargo} placeholder="Ej: Gerente, Administrador" maxLength={60}
            onChange={(e) => update('cargo', e.target.value)}
            onBlur={() => touch('cargo')} />
        </Field>

        <Field label="Correo electrónico" required error={errors.email}
          success={p.emailLocked ? undefined : p.emailAvailable && !errors.email ? 'Correo disponible' : undefined}
          hint={p.emailLocked ? 'Verificado con tu cuenta de Google' : p.checkingEmail ? 'Comprobando disponibilidad...' : undefined}>
          <input type="email" value={form.email} placeholder="ejemplo@correo.com" disabled={p.emailLocked} maxLength={120}
            onChange={(e) => update('email', e.target.value)}
            onBlur={(e) => { touch('email'); if (!p.emailLocked) p.onEmailBlur(e.target.value); }} />
        </Field>
        <Field label="Teléfono" required error={errors.phone} success={ok('phone', 'Teléfono válido')}>
          <div className="founder-reg-phone">
            <span>🇨🇱 +56</span>
            <input type="tel" value={form.phone} placeholder="9 1234 5678" maxLength={9}
              onChange={(e) => {
                let v = e.target.value.replace(/\D/g, '');
                if (v.length && v[0] !== '9') v = '9' + v;
                update('phone', v.slice(0, 9));
              }}
              onBlur={() => touch('phone')} />
          </div>
        </Field>

        {p.authProvider === 'EMAIL_PASSWORD' && (
          <Field label="Contraseña" required error={errors.password} className="founder-reg-col-full"
            success={ok('password', 'Longitud válida')}>
            <div className="founder-reg-password">
              <input type={p.showPassword ? 'text' : 'password'} value={form.password}
                placeholder={`Mínimo ${PASSWORD_MIN} caracteres`} maxLength={PASSWORD_MAX}
                onChange={(e) => update('password', e.target.value)}
                onBlur={() => touch('password')} />
              <button type="button" onClick={() => p.setShowPassword(!p.showPassword)} aria-label="Ver contraseña">
                {p.showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {form.password.length > 0 && (
              <div className="password-strength-container">
                <div className={`password-strength-meter strength-${fuerza.score}`}>
                  <div className="bar" />
                  <div className="bar" />
                  <div className="bar" />
                </div>
                <div className="password-strength-meta">
                  <small style={{ color: fuerza.color, fontWeight: 600 }}>Seguridad: {fuerza.label}</small>
                  <small className="char-counter">{form.password.length}/{PASSWORD_MIN} mín.</small>
                </div>
              </div>
            )}
          </Field>
        )}

        <div className="founder-reg-divider founder-reg-col-full"><Store size={15} /> Datos de la tienda</div>

        <Field label="Nombre de la tienda" required error={errors.storeName} success={ok('storeName', 'Nombre válido')}>
          <input value={form.storeName} placeholder="Nombre de tu tienda o negocio" maxLength={100}
            onChange={(e) => update('storeName', e.target.value)}
            onBlur={() => touch('storeName')} />
        </Field>
        <Field label="RUT de la empresa" required error={errors.taxId}
          success={p.taxIdAvailable && !errors.taxId ? 'RUT válido y disponible' : undefined}
          hint={p.checkingTaxId ? 'Comprobando disponibilidad...' : undefined}>
          <input value={form.taxId} placeholder="12.345.678-9" inputMode="text" maxLength={12}
            onChange={(e) => update('taxId', formatRut(e.target.value))}
            onBlur={(e) => { touch('taxId'); p.onTaxIdBlur(e.target.value); }} />
        </Field>

        <Field label="Giro comercial" required error={errors.giro} className="founder-reg-col-full">
          <select value={form.giro} onChange={(e) => update('giro', e.target.value)} onBlur={() => touch('giro')}>
            <option value="">Selecciona el giro de tu tienda</option>
            {GIRO_OPTIONS.map((g) => <option key={g} value={g}>{g}</option>)}
            <option value="other">Otro</option>
          </select>
        </Field>
        {form.giro === 'other' && (
          <Field label="Especificar giro" required error={errors.giroOtro} className="founder-reg-col-full">
            <input value={form.giroOtro} placeholder="Escribe tu giro comercial" maxLength={100}
              onChange={(e) => update('giroOtro', e.target.value)}
              onBlur={() => touch('giroOtro')} />
          </Field>
        )}

        <Field label="Región" required error={errors.regionId}>
          <select value={form.regionId} onChange={(e) => p.onRegionChange(e.target.value)} onBlur={() => touch('regionId')}>
            <option value="">{p.regiones.length ? 'Selecciona una región' : 'Cargando...'}</option>
            {p.regiones.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
          </select>
        </Field>
        <Field label="Comuna" required error={errors.comunaId}>
          <select value={form.comunaId} disabled={!form.regionId}
            onChange={(e) => update('comunaId', e.target.value)} onBlur={() => touch('comunaId')}>
            <option value="">{form.regionId ? 'Selecciona una comuna' : 'Elige región primero'}</option>
            {p.comunas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </Field>

        <Field label="Dirección" required error={errors.address} success={ok('address', 'Dirección ingresada')}>
          <AddressAutocompleteInput
            id="founder-address"
            value={form.address}
            onChange={(valor: string) => update('address', valor)}
            onBlur={() => touch('address')}
            onSelectLocation={handleAddressLocation}
            comuna={comunaNombre}
            region={regionNombre}
            placeholder="Av. Principal 123"
            maxLength={160}
            required
          />
        </Field>
        <Field label="Código postal" hint="Opcional">
          <input value={form.codigoPostal} placeholder="Opcional"
            onChange={(e) => update('codigoPostal', e.target.value)} />
        </Field>

        <Field label="Código de referido" hint={referralStatus === 'valid' ? undefined : "Opcional"} error={errors.referral} className="founder-reg-col-full">
          <input value={form.referral} placeholder="Ej: RT-CAPTADOR-00001" maxLength={40}
            autoCapitalize="characters" autoComplete="off"
            onChange={(e) => update('referral', e.target.value.toUpperCase())}
            onBlur={onReferralBlur} />
          {referralStatus === 'checking' && (
            <small style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 4, color: '#64748b', fontSize: '0.8125rem' }}>
              <RefreshCw size={12} className="spin-icon" /> Validando código...
            </small>
          )}
          {referralStatus === 'valid' && (
            <small style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 4, color: '#16a34a', fontSize: '0.8125rem', fontWeight: 600 }}>
              <Check size={13} /> Código de captador aplicado{referralAlias ? ` · captador @${referralAlias}` : ''}
            </small>
          )}
        </Field>
      </div>

      {p.geoError && <p className="founder-reg-hint-error">{p.geoError}</p>}

      {/* Mismo selector que el registro de la app: dias y horas se eligen, no se
          escriben, para que el texto guardado sea comparable entre plataformas. */}
      <Field label="Horario de atención" hint="Elige los días y las horas en que atiendes.">
        <OpeningHoursPicker schedule={p.schedule} onChange={p.onScheduleChange} />
      </Field>

      {/* Los pide el registro de la app y faltaban aca. Es el mismo selector que el panel
          de la tienda, para que las dos escriban el CSV identico que espera el backend. */}
      <Field as="div" label="Métodos de envío" hint="Elige los que ofrece tu tienda. Deja el precio en blanco si es gratuito.">
        <ShippingMethodsPicker selections={p.shippingSelections} onChange={p.onShippingChange} />
      </Field>

      {/* Mínimo de despacho (22-nov): opcional, igual que en Configuración → Envíos. */}
      <MinimoDespachoSlot field={p.minimoDespacho} />

      {/* 23-nov: si responde que sí, su Contrato de Adhesión suma la declaración expresa. */}
      <Field as="div" label="¿Vendes repuestos usados o reacondicionados?" required error={errors.sellsUsed}
        hint={form.sellsUsed === 'si'
          ? 'Tu Contrato de Adhesión incluirá tu declaración y las obligaciones para vender estos repuestos: informar su estado real, respaldar su procedencia y responder por la postventa.'
          : undefined}>
        <div className="pcond-yesno" role="radiogroup" aria-label="¿Vendes repuestos usados o reacondicionados?">
          <button type="button" role="radio" aria-checked={form.sellsUsed === 'si'} onClick={() => update('sellsUsed', 'si')}>Sí</button>
          <button type="button" role="radio" aria-checked={form.sellsUsed === 'no'} onClick={() => update('sellsUsed', 'no')}>No, solo nuevos</button>
        </div>
      </Field>

      {/* Marcas especialistas: idéntico al registro de la app y sincronizado con el backend */}
      <Field as="div" label="Marcas especialistas" hint="Selecciona las marcas vehiculares en las que tu tienda se especializa para destacarlas en el catálogo.">
        <SpecialistBrandsManager
          selectionOnly
          initialBrands={p.specialistBrands}
          onBrandsChange={p.onSpecialistBrandsChange}
        />
      </Field>

      <div className="founder-reg-terms">
        <input id="acceptsTerms" type="checkbox" checked={form.acceptsTerms}
          onChange={(e) => update('acceptsTerms', e.target.checked)} />
        <label htmlFor="acceptsTerms">
          Acepto los{' '}
          <button type="button" className="founder-reg-link" onClick={() => p.onOpenLegal('terms')}>términos y condiciones</button>
          {' '}y la{' '}
          <button type="button" className="founder-reg-link" onClick={() => p.onOpenLegal('privacy')}>política de privacidad</button>
          {' '}de RepuesTop.
        </label>
      </div>
      {errors.acceptsTerms && <p className="founder-reg-hint-error">{errors.acceptsTerms}</p>}

      {/* Igual que el registro del comprador: dice qué falta y el botón espera a que esté todo. */}
      {!p.isFormValid && p.pendingSummary && (
        <div className="auth-validation-summary">
          <span><AlertTriangle size={13} /> {p.pendingSummary}</span>
        </div>
      )}

      {p.formError && <div className="founder-reg-alert">{p.formError}</div>}

      <button className="button founder-reg-submit" onClick={p.onSubmit}
        disabled={p.submitting || !p.isFormValid}
        title={!p.isFormValid ? 'Completa todos los campos obligatorios para activar este botón' : undefined}>
        {p.submitting ? 'Creando cuenta...' : <>Crear cuenta y continuar <ArrowRight size={18} /></>}
      </button>
    </div>
  );
}

/* ==================================================================== *
 * Verificación de correo
 * ==================================================================== */
function VerifyCode(p: {
  email: string; code: string; setCode: (v: string) => void;
  verifying: boolean; formError: string; resent: boolean;
  onVerify: () => void; onResend: () => void; onBack: () => void;
}) {
  return (
    <div className="founder-reg-card founder-reg-centered">
      <div className="founder-reg-icon-badge"><MailCheck size={28} /></div>
      <h2>Verifica tu correo</h2>
      <p>Te enviamos un código de 6 dígitos a <strong>{p.email}</strong>. Ingrésalo para activar tu cuenta.</p>
      <input className="founder-reg-code" inputMode="numeric" maxLength={6} placeholder="000000"
        value={p.code} onChange={(e) => p.setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
      {p.formError && <div className="founder-reg-alert">{p.formError}</div>}
      {p.resent && <p className="founder-reg-hint-ok">Código reenviado con éxito.</p>}
      <button className="button founder-reg-submit" onClick={p.onVerify}
        disabled={p.verifying || p.code.length !== 6}>
        {p.verifying ? 'Verificando...' : 'Verificar código'}
      </button>
      <div className="founder-reg-verify-actions">
        <button onClick={p.onResend}>Reenviar código</button>
        <button onClick={p.onBack}>Corregir datos</button>
      </div>
    </div>
  );
}

/* ==================================================================== *
 * Retomar postulación (correo/RUT ya registrados)
 * ==================================================================== */
type ResumePrefill = { taxId: string; email: string; password: string };

function ResumeCard({ prefill, onResolved, onClose }: {
  prefill: ResumePrefill;
  onResolved: (session: SellerSession) => Promise<void>;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<'rut' | 'email'>('rut');

  // Búsqueda por RUT
  const [taxId, setTaxId] = useState(prefill.taxId);
  const [lookup, setLookup] = useState<SellerLookup | null>(null);
  const [looking, setLooking] = useState(false);
  const [lookupError, setLookupError] = useState('');

  // Login (RUT+contraseña o correo+contraseña)
  const [email, setEmail] = useState(prefill.email);
  const [password, setPassword] = useState(prefill.password);
  const [showPassword, setShowPassword] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Olvidé mi contraseña (solo disponible vía RUT, igual que el backend)
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStage, setForgotStage] = useState<'send' | 'code' | 'newpass'>('send');
  // Identificador OPACO de la solicitud de recuperacion, no el correo. `send-code` dejo de
  // devolver el correo del titular (SEC-MARKET-016): con un RUT -- secuencial en Chile --
  // cualquiera obtenia el correo de cualquier vendedor. Es de un solo uso y dura 15 minutos.
  const [forgotSolicitudId, setForgotSolicitudId] = useState<string | null>(null);
  const [forgotCode, setForgotCode] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotError, setForgotError] = useState('');

  // Google
  const googleRef = useRef<HTMLDivElement | null>(null);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googleError, setGoogleError] = useState('');
  const [googleRemountKey, setGoogleRemountKey] = useState(0);

  // Si llegamos con un RUT precargado (ej. desde el link del correo de corrección), busca de una vez.
  useEffect(() => {
    if (prefill.taxId && /^[0-9.]+-[0-9kK]$/.test(prefill.taxId)) {
      handleLookup();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // El iframe de Google no sobrevive un back/forward restaurado desde bfcache; forzamos remount.
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) setGoogleRemountKey((k) => k + 1);
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  useEffect(() => {
    // Ya no se condiciona a `lookup.authProvider === 'GOOGLE'`: el servidor dejo de decir con
    // que metodo se registro la tienda (SEC-MARKET-015), asi que el boton se monta siempre que
    // haya una tienda encontrada y es la persona quien elige su via de ingreso.
    if (mode !== 'rut' || !lookup?.found || !googleRef.current) return;
    renderGoogleResumeButton(googleRef.current, async (session) => {
      setGoogleBusy(true);
      setGoogleError('');
      try {
        await onResolved(session);
      } catch (e: any) {
        setGoogleError(e?.message || 'No pudimos continuar tu postulación.');
      } finally {
        setGoogleBusy(false);
      }
    }, setGoogleError);
  }, [mode, lookup, googleRemountKey]);

  async function handleLookup() {
    if (looking) return;
    setLookupError('');
    setLookup(null);
    if (!/^[0-9.]+-[0-9kK]$/.test(taxId.trim())) { setLookupError('Ingresa un RUT con formato 12.345.678-9'); return; }
    setLooking(true);
    try {
      const result = await lookupSellerByTaxId(taxId.trim());
      if (!result.found) setLookupError('No encontramos ninguna tienda con ese RUT.');
      setLookup(result);
    } catch (e: any) {
      setLookupError(e?.message || 'No pudimos buscar ese RUT. Intenta nuevamente.');
    } finally {
      setLooking(false);
    }
  }

  async function handleLoginByTaxId() {
    setLoginError('');
    if (!password) { setLoginError('Ingresa tu contraseña'); return; }
    setLoggingIn(true);
    try {
      const session = await loginSellerByTaxId(taxId.trim(), password);
      await onResolved(session);
    } catch (e: any) {
      setLoginError(e?.message || 'No pudimos iniciar sesión.');
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleLoginByEmail() {
    setLoginError('');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) { setLoginError('Ingresa un correo válido'); return; }
    if (!password) { setLoginError('Ingresa tu contraseña'); return; }
    setLoggingIn(true);
    try {
      const session = await loginSeller(email.trim().toLowerCase(), password);
      await onResolved(session);
    } catch (e: any) {
      setLoginError(e?.message || 'No pudimos iniciar sesión.');
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleSendForgot() {
    setForgotError('');
    if (!/^[0-9.]+-[0-9kK]$/.test(taxId.trim())) { setForgotError('Ingresa el RUT de tu tienda con formato 12.345.678-9'); return; }
    setForgotBusy(true);
    try {
      const res = await sendSellerRecoverCode(taxId.trim());
      setForgotSolicitudId(res.solicitudId);
      setForgotStage('code');
    } catch (e: any) {
      setForgotError(e?.message || 'No pudimos enviar el código.');
    } finally {
      setForgotBusy(false);
    }
  }

  async function handleVerifyForgot() {
    setForgotError('');
    if (!forgotSolicitudId || forgotCode.length !== 6) return;
    setForgotBusy(true);
    try {
      await verifySellerRecoverCode(forgotSolicitudId, forgotCode);
      setForgotStage('newpass');
    } catch (e: any) {
      setForgotError(e?.message || 'El código no es válido o expiró.');
    } finally {
      setForgotBusy(false);
    }
  }

  async function handleResetForgot() {
    setForgotError('');
    if (!forgotSolicitudId) return;
    if (forgotNewPassword.length < 8) { setForgotError('Mínimo 8 caracteres'); return; }
    setForgotBusy(true);
    try {
      await resetSellerPassword(forgotSolicitudId, forgotCode, forgotNewPassword);
      const session = await loginSellerByTaxId(taxId.trim(), forgotNewPassword);
      await onResolved(session);
    } catch (e: any) {
      setForgotError(e?.message || 'No pudimos restablecer tu contraseña.');
    } finally {
      setForgotBusy(false);
    }
  }

  return (
    <div className="founder-reg-card">
      <div className="founder-reg-resume-head">
        <div>
          <h2>Retomar postulación</h2>
          <p>Si ya empezaste a postular, continúa exactamente donde quedaste.</p>
        </div>
        <button type="button" className="founder-reg-resume-close" onClick={onClose} aria-label="Cerrar"><X size={18} /></button>
      </div>

      <div className="founder-reg-resume-tabs">
        <button type="button" className={mode === 'rut' ? 'is-active' : ''} onClick={() => { setMode('rut'); setLoginError(''); }}>RUT de mi tienda</button>
        <button type="button" className={mode === 'email' ? 'is-active' : ''} onClick={() => { setMode('email'); setLoginError(''); }}>Correo electrónico</button>
      </div>

      {mode === 'rut' && !forgotOpen && (
        <div className="founder-reg-resume-body">
          <Field label="RUT de la empresa" error={lookupError}>
            <div className="founder-reg-resume-search">
              <input value={taxId} placeholder="12.345.678-9" maxLength={12}
                onChange={(e) => { setTaxId(formatRut(e.target.value)); setLookup(null); }} />
              <button type="button" className="button" onClick={handleLookup} disabled={looking}>
                {looking ? 'Buscando...' : <><Search size={16} /> Buscar</>}
              </button>
            </div>
          </Field>

          {/* Una sola rama que ofrece las DOS vias de ingreso.
              Antes habia dos bloques excluyentes, cada uno condicionado a `lookup.authProvider`,
              y el correo enmascarado se pintaba como confirmacion. El servidor dejo de mandar
              esos dos campos (SEC-MARKET-015: permitian recorrer RUTs y saber a quien atacar por
              contrasena y a quien por Google), asi que con `authProvider` en null las dos ramas
              quedaban falsas y, como `found` seguia siendo true, no se pintaba NADA ni habia
              error: el reingreso quedaba sin salida.
              Mostrar las dos opciones es ademas mejor que preguntarle al servidor cual
              corresponde: asi no lo dice nunca, ni a un atacante ni a nadie. La persona sabe con
              que se registro. */}
          {lookup?.found && (
            <>
              <p className="founder-reg-hint-ok">
                Encontramos tu tienda. Continúa con tu contraseña o con Google, según cómo la registraste.
              </p>
              <Field label="Contraseña" error={loginError}>
                <div className="founder-reg-password">
                  <input type={showPassword ? 'text' : 'password'} value={password}
                    placeholder="Tu contraseña" onChange={(e) => setPassword(e.target.value)} />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label="Ver contraseña">
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </Field>
              <button className="button founder-reg-submit" onClick={handleLoginByTaxId} disabled={loggingIn}>
                {loggingIn ? 'Ingresando...' : 'Continuar postulación'}
              </button>
              {/* El enlace se muestra a todos, tambien a quien se registro con Google.
                  Ocultarselo exigiria saber su `authProvider`, que es justo el dato que se dejo
                  de pedir: seria recrear el oraculo dentro del cliente.
                  Que pasa si la usa una cuenta de Google: el backend responde 200 como a
                  cualquiera y le manda el aviso POR CORREO, no por la respuesta HTTP (el mensaje
                  explicito de SEC-BACKEND-128 revelaba el proveedor y se retiro). Desde el cliente
                  ese caso es indistinguible a proposito, asi que no se detecta: lo cubre la nota
                  permanente del paso del codigo. El boton de Google esta en esta misma pantalla.
                  Este comentario ya se corrigio dos veces; comprobar el backend antes de fiarse. */}
              <button type="button" className="founder-reg-link founder-reg-forgot"
                onClick={() => {
                  setForgotOpen(true); setForgotStage('send'); setForgotError('');
                  // Se descarta la solicitud anterior: volver al paso 1 emite una nueva y deja
                  // muerta la vieja, asi que conservarla solo sirve para fallar mas tarde.
                  setForgotSolicitudId(null); setForgotCode('');
                }}>
                <KeyRound size={13} /> Olvidé mi contraseña
              </button>

              <div key={googleRemountKey} ref={googleRef} className="founder-reg-google-btn" />
              {googleBusy && <p className="founder-reg-hint-ok">Ingresando...</p>}
              {googleError && <p className="founder-reg-hint-error">{googleError}</p>}
            </>
          )}
        </div>
      )}

      {mode === 'rut' && forgotOpen && (
        <div className="founder-reg-resume-body">
          {forgotStage === 'send' && (
            <>
              <p>Enviaremos un código de recuperación al correo asociado al RUT <strong>{taxId}</strong>.</p>
              {forgotError && <p className="founder-reg-hint-error">{forgotError}</p>}
              <button className="button founder-reg-submit" onClick={handleSendForgot} disabled={forgotBusy}>
                {forgotBusy ? 'Enviando...' : 'Enviar código'}
              </button>
            </>
          )}
          {forgotStage === 'code' && (
            <>
              {/* No se nombra el correo: el backend dejo de decirlo a proposito, y mostrar a
                  quien fue -- o distinguir "existe" de "no existe" -- reabre la enumeracion por
                  RUT que este cambio cierra. El texto es condicional. */}
              <p>Si el RUT está registrado, enviamos un código de 6 dígitos al correo asociado a esa tienda.</p>
              {/* Ver la nota equivalente en AuthModal: la pantalla no puede asumir que siempre
                  llega un codigo. Ni el RUT equivocado ni la cuenta de Google producen ya un error
                  en la respuesta, y detectarlos exigiria el dato que se dejo de pedir. */}
              <p className="founder-reg-hint">¿No te llega el código? Revisa la carpeta de spam. Y si tu cuenta ingresa con Google, te enviamos un correo explicándote cómo entrar: vuelve y usa «Continuar con Google».</p>
              <input className="founder-reg-code" inputMode="numeric" maxLength={6} placeholder="000000"
                value={forgotCode} onChange={(e) => setForgotCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
              {forgotError && <p className="founder-reg-hint-error">{forgotError}</p>}
              <button className="button founder-reg-submit" onClick={handleVerifyForgot} disabled={forgotBusy || forgotCode.length !== 6}>
                {forgotBusy ? 'Verificando...' : 'Verificar código'}
              </button>
            </>
          )}
          {forgotStage === 'newpass' && (
            <>
              <Field label="Nueva contraseña" error={forgotError}>
                <input type="password" value={forgotNewPassword} placeholder="Mínimo 8 caracteres"
                  onChange={(e) => setForgotNewPassword(e.target.value)} />
              </Field>
              <button className="button founder-reg-submit" onClick={handleResetForgot} disabled={forgotBusy}>
                {forgotBusy ? 'Guardando...' : 'Restablecer y continuar'}
              </button>
            </>
          )}
          <button type="button" className="founder-reg-link founder-reg-forgot" onClick={() => setForgotOpen(false)}>Volver</button>
        </div>
      )}

      {mode === 'email' && (
        <div className="founder-reg-resume-body">
          <Field label="Correo electrónico">
            <input type="email" value={email} placeholder="ejemplo@correo.com" onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Contraseña" error={loginError}>
            <div className="founder-reg-password">
              <input type={showPassword ? 'text' : 'password'} value={password}
                placeholder="Tu contraseña" onChange={(e) => setPassword(e.target.value)} />
              <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label="Ver contraseña">
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </Field>
          <button className="button founder-reg-submit" onClick={handleLoginByEmail} disabled={loggingIn}>
            {loggingIn ? 'Ingresando...' : 'Continuar postulación'}
          </button>
          <p className="founder-reg-hint">
            ¿Olvidaste tu contraseña?{' '}
            <button type="button" className="founder-reg-link" onClick={() => setMode('rut')}>Usa el RUT de tu tienda</button> para recuperarla.
          </p>
        </div>
      )}
    </div>
  );
}

function BlockedInfo({ reason }: { reason: string }) {
  return (
    <div className="founder-reg-card founder-reg-centered">
      <div className="founder-reg-icon-badge founder-reg-icon-blocked"><AlertTriangle size={28} /></div>
      <h2>Tu cuenta está bloqueada</h2>
      <p>{reason}</p>
      <p>Escríbenos a <strong>contacto@repuestop.cl</strong> para revisar tu caso.</p>
    </div>
  );
}

/* ==================================================================== *
 * Fase 2 — Subida de documentos
 * ==================================================================== */
type DocKey = 'representativeDocument' | 'inicioActividadesDoc' | 'patenteDoc' | 'boletaFacturaDoc' | 'certificadoCumplimientoDoc';
const DOC_FIELDS: { key: DocKey; label: string; hint: string; required: boolean }[] = [
  { key: 'representativeDocument', label: 'Cédula del representante', hint: 'Foto o PDF de la cédula por ambos lados.', required: true },
  { key: 'inicioActividadesDoc', label: 'Inicio de actividades (SII)', hint: 'Documento de inicio de actividades.', required: true },
  { key: 'patenteDoc', label: 'Patente comercial', hint: 'Patente municipal vigente.', required: true },
  // El backend la exige al crear la verificacion (PerfilProveedorService.validarVerificacion): como
  // opcional, la web dejaba enviar sin ella y el servidor respondia 400.
  { key: 'boletaFacturaDoc', label: 'Boleta o factura', hint: 'Ejemplo de boleta o factura de tu tienda.', required: true },
  // Res. SII 168 de 2025: la plataforma debe exigirlo al contratar.
  { key: 'certificadoCumplimientoDoc', label: 'Certificado de cumplimiento tributario',
    hint: 'Descárgalo desde tu sitio personal en sii.cl y súbelo en PDF.', required: true },
];

const COMMENT_MAX = 100;

function DocumentsUpload({ session, notice, onDone }: { session: Session; notice?: string | null; onDone: () => void }) {
  const [files, setFiles] = useState<Record<DocKey, File | null>>({
    representativeDocument: null, inicioActividadesDoc: null, patenteDoc: null, boletaFacturaDoc: null,
    certificadoCumplimientoDoc: null,
  });
  // Declaracion de contribuyente de IVA (Circular SII 39 de 2025). Si ya la hizo, no se pide.
  const [declaraIva, setDeclaraIva] = useState(false);
  // Se marca lo que falta recien al intentar enviar, no apenas se abre el paso.
  const [mostrarFaltantes, setMostrarFaltantes] = useState(false);
  const [existing, setExisting] = useState<VerificacionResponse | null>(null);
  const [socialLinks, setSocialLinks] = useState<Record<string, any>>(EMPTY_SOCIAL_LINKS);
  const [socialErrors, setSocialErrors] = useState<Record<string, string>>({});
  const [comment, setComment] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchVerificacionStatus(session.sellerId, session.token)
      .then((v) => { if (!cancelled) { setExisting(v); setSocialLinks(socialLinksFromVerification(v)); } })
      .catch(() => { /* si falla, tratamos como sin documentos previos */ });
    return () => { cancelled = true; };
  }, [session.sellerId, session.token]);

  // Un doc requerido está satisfecho si se eligió un archivo nuevo o ya existe uno guardado (ej. tras una corrección parcial).
  const ivaYaDeclarada = Boolean(existing?.declaracionIvaAt);
  const docsFaltantes = DOC_FIELDS.filter((d) => d.required && !files[d.key] && !existing?.[d.key]);
  const faltaIva = !ivaYaDeclarada && !declaraIva;
  const requiredReady = docsFaltantes.length === 0 && !faltaIva;

  async function submit() {
    setError('');
    if (!requiredReady) {
      // Dice exactamente que falta: antes el boton quedaba deshabilitado y no explicaba nada.
      setMostrarFaltantes(true);
      const faltantes = [
        ...docsFaltantes.map((d) => d.label),
        ...(faltaIva ? ['la declaración de contribuyente de IVA'] : []),
      ];
      setError(`Para enviar falta: ${faltantes.join(', ')}.`);
      return;
    }
    
    // Solo enlaces del dominio de cada red: se muestran como enlace en el perfil público.
    const nextSocialErrors = validateSocialLinks(socialLinks);
    setSocialErrors(nextSocialErrors);
    if (Object.keys(nextSocialErrors).length > 0) {
      setError('Revisa los enlaces de tus redes sociales.');
      return;
    }

    setUploading(true);
    try {
      await uploadVerificacion(session.sellerId, session.token, {
        ...files,
        declaraContribuyenteIva: declaraIva,
        ...socialLinksPayload(socialLinks),
        mensaje: comment.trim() || undefined,
      });
      onDone();
    } catch (err: any) {
      setError(err?.message || 'No pudimos subir los documentos. Intenta nuevamente.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="founder-reg-card">
      <div className="founder-reg-head">
        <div className="founder-reg-success-pill"><Check size={14} /> Cuenta creada{session.founder ? ' · Fundador' : ''}</div>
        <h2>Sube los documentos de tu tienda</h2>
        <p>Verificamos cada tienda antes de abrirla para proteger a compradores y proveedores. Al enviarlos recibirás un correo de confirmación.</p>
      </div>

      {notice && (
        <div className="founder-reg-notice">
          <AlertTriangle size={16} />
          <div><strong>El equipo pidió una corrección</strong><span>{notice}</span></div>
        </div>
      )}

      <div className="founder-reg-docs">
        {DOC_FIELDS.map((doc) => (
          <FileField key={doc.key} label={doc.label} hint={doc.hint} required={doc.required}
            file={files[doc.key]} existingUrl={existing?.[doc.key] ?? null}
            missing={mostrarFaltantes && docsFaltantes.some((d) => d.key === doc.key)}
            onChange={(f) => { setFiles((prev) => ({ ...prev, [doc.key]: f })); setError(''); }} />
        ))}
      </div>

      <SocialLinksFields
        value={socialLinks}
        errors={socialErrors}
        fieldClassName="founder-field"
        labelClassName="founder-field-label"
        onChange={(next: Record<string, any>) => { setSocialLinks(next); setSocialErrors({}); setError(''); }}
      />

      {!ivaYaDeclarada && (
        <div className="founder-reg-terms">
          <input id="declaraContribuyenteIva" type="checkbox" checked={declaraIva}
            onChange={(e) => { setDeclaraIva(e.target.checked); setError(''); }} />
          <label htmlFor="declaraContribuyenteIva">{DECLARACION_IVA_TEXTO} <i className="founder-req">*</i></label>
        </div>
      )}
      {mostrarFaltantes && faltaIva && (
        <p className="founder-reg-hint-error">Marca la declaración de IVA: sin ella el SII no nos permite habilitar tu tienda.</p>
      )}

      {notice && (
        <Field label="Comentario para el equipo" hint={`${comment.length}/${COMMENT_MAX} · Opcional`}>
          <textarea value={comment} rows={2} maxLength={COMMENT_MAX}
            placeholder="Cuéntanos qué corregiste o agrega contexto para la revisión."
            onChange={(e) => setComment(e.target.value.slice(0, COMMENT_MAX))} />
        </Field>
      )}

      {error && <div className="founder-reg-alert">{error}</div>}

      {/* Solo se habilita con los documentos obligatorios y la declaración de IVA; los obligatorios llevan asterisco. */}
      <button className="button founder-reg-submit" onClick={submit} disabled={uploading || !requiredReady}>
        {uploading ? 'Enviando documentos...' : <>Enviar documentos <ArrowRight size={18} /></>}
      </button>
    </div>
  );
}

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB límite defensivo
const ALLOWED_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg', '.webp'];

function FileField({ label, hint, required, file, existingUrl, missing = false, onChange }: {
  label: string; hint: string; required: boolean; file: File | null; existingUrl?: string | null;
  /** Se intento enviar sin este documento obligatorio. */
  missing?: boolean;
  onChange: (f: File | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const hasFile = Boolean(file || existingUrl);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] ?? null;
    setFileError(null);
    if (!selected) {
      onChange(null);
      return;
    }
    // Validar tamaño máximo (10 MB)
    if (selected.size > MAX_FILE_SIZE_BYTES) {
      setFileError(`El archivo "${selected.name}" supera el límite de 10 MB.`);
      onChange(null);
      return;
    }
    // Validar extensión de archivo permitida
    const ext = selected.name.substring(selected.name.lastIndexOf('.')).toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setFileError(`Formato no permitido para "${selected.name}". Usa PDF, PNG o JPG.`);
      onChange(null);
      return;
    }
    onChange(selected);
  };

  return (
    <div className={`founder-file ${hasFile ? 'has-file' : ''} ${fileError || missing ? 'has-error' : ''}`}>
      <input ref={inputRef} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" hidden
        onChange={handleFileChange} />
      <button type="button" className="founder-file-drop" onClick={() => inputRef.current?.click()}>
        <span className="founder-file-icon">{hasFile ? <FileText size={20} /> : <UploadCloud size={20} />}</span>
        <span className="founder-file-text">
          <strong>{label}{required && <i className="founder-req">*</i>}</strong>
          <small>{fileError ? <span className="founder-field-error">{fileError}</span>
            : missing ? <span className="founder-field-error">Falta este documento. {hint}</span>
              : file ? file.name : existingUrl ? 'Ya adjuntado · toca para reemplazar' : hint}</small>
        </span>
        {hasFile && !fileError && <span className="founder-file-check"><Check size={16} /></span>}
      </button>
    </div>
  );
}

/* ==================================================================== *
 * Fase 3 — En revisión
 * ==================================================================== */
function ReviewInfo({ storeName, onFinish }: { storeName?: string; onFinish: () => void }) {
  return (
    <div className="founder-reg-card founder-reg-centered">
      <div className="founder-reg-icon-badge founder-reg-icon-review"><ClipboardCheck size={28} /></div>
      <h2>¡Documentos recibidos!</h2>
      <p>
        {storeName ? <><strong>{storeName}</strong> quedó en revisión. </> : 'Tu tienda quedó en revisión. '}
        Nuestro equipo de Mediación y Confianza validará tu documentación. Te enviaremos un correo con el
        veredicto final apenas termine la revisión.
      </p>
      <ul className="founder-reg-checklist">
        <li><MailCheck size={16} /> Recibiste un correo confirmando la recepción de tus documentos.</li>
        <li><ShieldCheck size={16} /> El equipo revisa que todo esté correcto (normalmente en 24-48h).</li>
        <li><PartyPopper size={16} /> Cuando se apruebe, podrás ingresar al panel de vendedores.</li>
      </ul>
      <button className="button button-outline founder-reg-submit" onClick={onFinish}>
        Ver qué sigue <ArrowRight size={18} />
      </button>
    </div>
  );
}

/* ==================================================================== *
 * Fase 4 — Aprobación (informativa)
 * ==================================================================== */
function ApprovedInfo({ approved, onHome }: { approved: boolean; onHome: () => void }) {
  useRemoteData(); // repinta los textos cuando llegan las tasas vigentes
  const navigate = useNavigate();
  if (approved) {
    // Perfil e inicio son rutas de este mismo Market, así que quedan en el deploy de la rama
    // (main -> repuestop.cl, dev -> dev-repuestop); el panel sale de INVENTORY_PANEL_URL,
    // que también se elige por rama.
    return (
      <div className="founder-reg-card founder-reg-centered">
        <div className="founder-reg-icon-badge founder-reg-icon-approved"><Crown size={28} /></div>
        <h2>¡Tu tienda ya está aprobada!</h2>
        <p>
          Tu cuenta de tienda fundadora ya fue validada por nuestro equipo. Revisa tu <strong>perfil</strong> o entra
          al <strong>panel de carga masiva</strong> para cargar tu inventario y empezar a vender. Si tu tienda está entre
          las primeras {founderQuota()} aprobadas, tienes <strong>{founderOfferLabel()} de servicio gratis</strong> desde la aprobación: 0% de tarifa
          RepuesTop, solo pagas Flow ({flowRateLabel()} + IVA). Después: {standardRateLabel()} + IVA por venta.
        </p>
        <button type="button" className="button founder-reg-submit" onClick={() => navigate(ROUTES.profile)}>
          <UserRound size={18} /> Ir a mi perfil
        </button>
        <a className="button button-outline founder-reg-submit" href={INVENTORY_PANEL_URL}>
          <Boxes size={18} /> Ir al panel de carga masiva
        </a>
        <button type="button" className="button button-outline founder-reg-submit" onClick={() => navigate(ROUTES.home)}>
          <House size={18} /> Ir al home
        </button>
      </div>
    );
  }
  return (
    <div className="founder-reg-card founder-reg-centered">
      <div className="founder-reg-icon-badge founder-reg-icon-approved"><Crown size={28} /></div>
      <h2>Último paso: aprobación e ingreso</h2>
      <p>
        Cuando el equipo apruebe tu tienda, recibirás un correo con el acceso al <strong>panel de vendedores</strong>,
        donde podrás cargar tu inventario y empezar a vender. Las primeras {founderQuota()} tiendas aprobadas tienen {founderOfferLabel()} de marcha blanca con tarifa de servicio RepuesTop 0% desde la aprobación; después, {standardRateLabel()} + IVA por venta.
      </p>
      <ul className="founder-reg-checklist">
        <li><Check size={16} /> Servicio RepuesTop gratis por {founderOfferLabel()}: solo pagas Flow ({flowRateLabel()} + IVA).</li>
        <li><Check size={16} /> Distintivo oficial de Fundador en tus publicaciones.</li>
        <li><Check size={16} /> Mayor visibilidad en las búsquedas por patente.</li>
        <li><Check size={16} /> Acceso anticipado a la gestión de inventario.</li>
      </ul>
      <button className="button founder-reg-submit" onClick={onHome}>Volver al inicio</button>
    </div>
  );
}

/* ==================================================================== *
 * Modal legal (términos / privacidad)
 * ==================================================================== */
function LegalModal({ open, title, text, onClose }: {
  open: boolean; title: string; text: string; onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="founder-legal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className="founder-legal" onClick={(e) => e.stopPropagation()}>
        <header className="founder-legal-head">
          <h3>{title}</h3>
          <button onClick={onClose} aria-label="Cerrar"><X size={20} /></button>
        </header>
        <div className="founder-legal-body">
          {text.split('\n\n').map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ==================================================================== *
 * Campo reutilizable
 * ==================================================================== */
/**
 * `as` existe porque este campo es un <label>: sirve para un input suelto, pero cuando el
 * contenido trae SUS PROPIOS <label> -como el selector de metodos de envio- quedan
 * etiquetas anidadas, que es HTML invalido y el navegador acomoda como puede. En ese caso
 * se renderiza como <div>.
 */
function Field({ label, required, error, hint, success, className, children, as: Tag = 'label' }: {
  label: string; required?: boolean; error?: string; hint?: string; success?: string; className?: string;
  children: ReactNode; as?: 'label' | 'div';
}) {
  return (
    <Tag className={`founder-field ${className ?? ''} ${error ? 'has-error' : success ? 'has-success' : ''}`}>
      <span className="founder-field-label">{label}{required && <i className="founder-req">*</i>}</span>
      {children}
      {error ? <span className="founder-field-error"><AlertTriangle size={12} /> {error}</span>
        : hint ? <span className="founder-field-hint">{hint}</span>
          : success ? <span className="founder-field-success"><Check size={12} /> {success}</span> : null}
    </Tag>
  );
}
