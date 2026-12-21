import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle, ArrowLeft, BadgeCheck, Bike, Building2, CarFront, Check, CheckCircle2, ClipboardList, Eye, EyeOff, FileCheck2,
  Handshake, Inbox, KeyRound, Lock, Mail, MapPin, PenLine, ShieldCheck, Sparkles, Truck, UserPlus, UserRound,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import '../styles/registro-beneficios.css';
import '../styles/registro-automotora.css';
import AddressAutocompleteInput from '../components/AddressAutocompleteInput';
import CaptadorCodeField, { useCaptadorCode } from '../components/CaptadorCodeField';
import { clearStoredCaptadorReferral, getStoredCaptadorReferral } from '../utils/captadorReferral';
import { checkEmailAvailabilityApi, getComunasApi, getPaisesApi, getRegionesApi } from '../services/api';
import { resolverUbicacionPorNombre } from '../services/geoLookup';
import { formatRut, isValidRut } from '../services/adapters';
import { ROUTES } from '../routes/paths';
import { useDocumentTitle } from '../routes/useDocumentTitle';
import { guardarBorradorAutomotora } from '../utils/borradorAutomotora';

/**
 * `/automotora/registro`: crea la cuenta de una automotora, con el mismo formato que el registro de taller
 * (`WorkshopRegisterPage`). El alta (`/auth/register/dealer`) guarda la cuenta y el nombre de la automotora; los datos
 * de la empresa (RUT, razón social, giro y dirección) quedan en un borrador que llena la solicitud de acreditación de
 * «Mi automotora», donde se suben los documentos. El correo se verifica con un código, como el resto.
 */
const DEALER_GIROS = [
  'Compraventa de vehículos usados',
  'Venta de vehículos nuevos',
  'Vehículos en consignación',
  'Compraventa de motos',
  'Camionetas y vehículos de trabajo',
];
const GIRO_ICONS = [CarFront, Sparkles, Handshake, Bike, Truck];

/** Lo que gana la automotora: el panel lateral responde "¿para qué me registro?". */
const DEALER_BENEFITS = [
  { icon: CarFront, title: 'Publica tu flota', text: 'Hasta 30 vehículos a la vista de los compradores de RepuesTop.' },
  { icon: Inbox, title: 'Todo en una bandeja', text: 'Preguntas, ofertas y mensajes de cada auto en un solo lugar.' },
  { icon: ClipboardList, title: 'Autos con historial', text: 'Cada auto lleva su ficha y su Garage: el comprador decide con confianza.' },
  { icon: BadgeCheck, title: 'Sello de automotora verificada', text: 'Al acreditar tu empresa, tus avisos llevan el sello.' },
];
const DEALER_STEPS = [
  { icon: UserPlus, title: 'Crea tu cuenta', text: 'Hoy, en menos de 3 minutos.' },
  { icon: FileCheck2, title: 'Acredita tu automotora', text: 'Sube los documentos desde Mi automotora.' },
  { icon: KeyRound, title: 'Publica y vende', text: 'Tus autos quedan a la vista con el sello.' },
];
const OTHER_GIRO = 'other';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Misma regla y barra de seguridad que el registro de comprador y de taller. */
function passwordStrength(password) {
  if (password.length < 8) return { score: 1, label: 'Débil', color: '#ef4444' };
  const letters = /[a-zA-Z]/.test(password);
  const numbers = /\d/.test(password);
  const special = /[^a-zA-Z0-9]/.test(password);
  if ((letters && numbers && special) || password.length >= 10) return { score: 3, label: 'Segura', color: '#10b981' };
  if (letters && numbers) return { score: 2, label: 'Aceptable', color: '#f59e0b' };
  return { score: 1, label: 'Débil', color: '#ef4444' };
}

/** Aviso bajo un campo: en rojo si hay error, en verde si está correcto. */
function FieldHint({ error, success }) {
  if (error) return <small className="auth-field-error"><AlertCircle size={13} /> {error}</small>;
  if (success) return <small className="auth-field-success"><Check size={13} /> {success}</small>;
  return null;
}

export default function DealerRegisterPage() {
  useDocumentTitle('Registra tu automotora');
  const navigate = useNavigate();
  const location = useLocation();
  const { isLoggedIn, user, role, registerBuyer, verifyRegisterEmail, resendRegisterCode } = useAuth();
  const [form, setForm] = useState({
    responsibleName: '', dealerName: '', razonSocial: '', taxId: '', giro: '', giroOtro: '',
    email: location.state?.email || '', phone: '', password: '', address: '',
  });
  const [regiones, setRegiones] = useState([]);
  const [comunas, setComunas] = useState([]);
  const [regionId, setRegionId] = useState('');
  const [comunaId, setComunaId] = useState('');
  // La calle se escribe primero (20-dic): al elegir una sugerencia se completan la región y la comuna.
  const completarUbicacion = async ({ comuna, region }) => {
    const r = await resolverUbicacionPorNombre({ comuna, region });
    if (r.regiones?.length) setRegiones(r.regiones);
    if (r.comunas?.length) setComunas(r.comunas);
    if (r.regionId) setRegionId(String(r.regionId));
    if (r.comunaId) setComunaId(String(r.comunaId));
  };
  const [accepts, setAccepts] = useState(false);
  const referral = useCaptadorCode(getStoredCaptadorReferral());
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({});
  const [emailStatus, setEmailStatus] = useState({ checking: false, available: null });
  const [pendingEmail, setPendingEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    let active = true;
    getPaisesApi()
      .then((paises) => {
        const lista = Array.isArray(paises) ? paises : [];
        const chile = lista.find((pais) => /chile/i.test(pais.nombre)) || lista[0];
        return chile ? getRegionesApi(chile.id) : [];
      })
      .then((data) => { if (active) setRegiones(Array.isArray(data) ? data : []); })
      .catch(() => { if (active) setError('No pudimos cargar las regiones. Revisa tu conexión.'); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!regionId) { setComunas([]); return undefined; }
    let active = true;
    getComunasApi(regionId)
      .then((data) => { if (active) setComunas(Array.isArray(data) ? data : []); })
      .catch(() => { if (active) setError('No pudimos cargar las comunas. Revisa tu conexión.'); });
    return () => { active = false; };
  }, [regionId]);

  useEffect(() => { if (pendingEmail || done) window.scrollTo(0, 0); }, [pendingEmail, done]);

  // El panel es más alto que muchas pantallas: baja con la página hasta mostrar su final y ahí queda fijo.
  const observador = useRef(null);
  const panelRef = useCallback((panel) => {
    observador.current?.();
    observador.current = null;
    if (!panel) return;
    const fijar = () => {
      panel.style.top = '';
      if (getComputedStyle(panel).position === 'sticky') panel.style.top = `${Math.min(92, window.innerHeight - panel.offsetHeight - 12)}px`;
    };
    const tamano = new ResizeObserver(fijar);
    tamano.observe(panel);
    window.addEventListener('resize', fijar);
    observador.current = () => { tamano.disconnect(); window.removeEventListener('resize', fijar); };
  }, []);

  const checkEmail = async (value) => {
    const clean = value.trim().toLowerCase();
    if (!EMAIL_REGEX.test(clean)) { setEmailStatus({ checking: false, available: null }); return; }
    setEmailStatus({ checking: true, available: null });
    try {
      const res = await checkEmailAvailabilityApi(clean);
      setEmailStatus({ checking: false, available: !res?.exists });
    } catch {
      setEmailStatus({ checking: false, available: null });
    }
  };

  // Un comprador con sesión puede abrir su automotora con una cuenta aparte, como el taller y la tienda.
  const rol = String(role || user?.role || '').toUpperCase();
  const esComprador = isLoggedIn && !['SELLER', 'WORKSHOP'].includes(rol) && !user?.dealerName;
  if (isLoggedIn && !esComprador && !done) return <Navigate to={`${ROUTES.profile}/resumen`} replace />;

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  const giroValue = (form.giro === OTHER_GIRO ? form.giroOtro : form.giro).trim();

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    const responsibleName = form.responsibleName.trim();
    const correo = form.email.trim().toLowerCase();
    if (responsibleName.split(/\s+/).length < 2) return setError('Indica tu nombre y apellido.');
    if (form.dealerName.trim().length < 2) return setError('Indica el nombre de tu automotora.');
    if (form.razonSocial.trim().length < 2) return setError('Indica la razón social de la empresa.');
    if (!isValidRut(form.taxId)) return setError('Ingresa un RUT válido (con dígito verificador).');
    if (!giroValue) return setError('Selecciona el giro de tu automotora.');
    if (!EMAIL_REGEX.test(correo)) return setError('Ingresa un correo válido.');
    if (!/^9\d{8}$/.test(form.phone.replace(/\D/g, ''))) return setError('Ingresa un celular chileno de 9 dígitos que empiece con 9.');
    if (form.password.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.');
    if (!regionId || !comunaId) return setError('Elige la región y la comuna de la automotora.');
    if (!form.address.trim() || !/\d/.test(form.address)) return setError('Escribe la dirección con calle y número.');
    if (!accepts) return setError('Debes aceptar los Términos y Condiciones para crear tu cuenta.');
    setBusy(true);
    const captador = await referral.codeForSubmit();
    if (!captador.ok) { setBusy(false); return setError('El código de captador no es válido. Corrígelo o déjalo vacío para continuar.'); }
    const phone = form.phone.replace(/\D/g, '');
    const result = await registerBuyer({
      dealerName: form.dealerName.trim(),
      name: responsibleName,
      email: correo,
      password: form.password,
      phone,
      acceptsTerms: true,
      referral: captador.code,
    });
    setBusy(false);
    if (!result.success) return setError(result.error || 'No pudimos crear la cuenta de la automotora.');
    clearStoredCaptadorReferral();
    // Los datos de la empresa esperan aquí: llenan la solicitud de acreditación en «Mi automotora».
    guardarBorradorAutomotora(result.data?.email || correo, {
      nombreFantasia: form.dealerName.trim(), razonSocial: form.razonSocial.trim(), rutEmpresa: form.taxId, giro: giroValue,
      responsable: responsibleName, regionId: Number(regionId), comunaId: Number(comunaId), direccion: form.address.trim(), telefono: phone,
    });
    if (result.data?.pendingEmailVerification) setPendingEmail(result.data.email || correo);
    else setDone(true);
  };

  const verify = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    const result = await verifyRegisterEmail(pendingEmail, code);
    setBusy(false);
    if (!result.success) return setError(result.error || 'El código no es válido.');
    setPendingEmail('');
    setDone(true);
  };

  /** Panel lateral con identidad de automotora: foto del local, beneficios y los pasos para vender. */
  const showcase = (
    <aside ref={panelRef} className="taller-reg-showcase automotora-reg-showcase" aria-label="Beneficios de registrar tu automotora">
      <div className="taller-reg-showcase-inner">
        <span className="taller-reg-kicker"><Building2 size={14} /> Para automotoras</span>
        <h1>Vende tus autos donde los buscan</h1>
        <p>Publica tu flota frente a quienes ya mantienen su auto en RepuesTop, y atiende preguntas y ofertas desde un solo lugar.</p>
        <ul className="taller-reg-benefits">
          {DEALER_BENEFITS.map(({ icon: Icon, title, text }) => (
            <li key={title}><span className="taller-reg-benefit-icon"><Icon size={18} /></span><div><strong>{title}</strong><small>{text}</small></div></li>
          ))}
        </ul>
        <ol className="taller-reg-steps">
          {DEALER_STEPS.map(({ icon: Icon, title, text }, index) => (
            <li key={title}><span className="taller-reg-step-number">{index + 1}</span><div><strong><Icon size={14} /> {title}</strong><small>{text}</small></div></li>
          ))}
        </ol>
        <p className="taller-reg-free"><ShieldCheck size={15} /> Registrarte es gratis. Tus datos están protegidos.</p>
      </div>
    </aside>
  );

  const shell = (title, subtitle, body, { compact = false, wide = false } = {}) => (
    <div className="taller-register-page automotora-register-page">
      <div className={`taller-reg-layout${compact ? ' is-compact' : ''}${wide ? ' is-wide' : ''}`}>
        {compact || wide ? null : showcase}
        <section className="taller-reg-card">
          <header className="taller-reg-card-header">
            <span className="taller-reg-card-icon"><Building2 size={22} /></span>
            <div>
              <span className="taller-reg-card-kicker">Registro de automotora</span>
              <h2>{title}</h2>
              <p>{subtitle}</p>
            </div>
          </header>
          {body}
        </section>
      </div>
    </div>
  );

  const errorBox = error && <div className="auth-alert alert-error" role="alert"><AlertCircle size={16} /> <span>{error}</span></div>;

  if (done) {
    return shell('¡Tu automotora ya tiene cuenta!', 'Un último paso para publicar tu flota con el sello: acredita tu empresa desde Mi automotora.', (
      <div className="auth-modal-body">
        <ol className="taller-reg-next">
          <li className="is-done"><CheckCircle2 size={28} /><div><strong>Cuenta creada</strong><small>Ya puedes entrar con tu correo.</small></div></li>
          <li><FileCheck2 size={28} /><div><strong>Sube tus documentos</strong><small>Cédula del representante, inicio de actividades y patente municipal. Los datos de tu empresa ya van escritos.</small></div></li>
          <li><BadgeCheck size={28} /><div><strong>Publica con el sello</strong><small>Te avisamos apenas revisemos tu acreditación.</small></div></li>
        </ol>
        <button type="button" className="btn-auth-primary" onClick={() => navigate(`${ROUTES.profile}/mi_automotora`, { replace: true })}><CheckCircle2 size={18} /> <span>Ir a Mi automotora y acreditar</span></button>
      </div>
    ), { wide: true });
  }

  if (pendingEmail) {
    return shell('Verifica tu correo', `Te enviamos un código de 6 dígitos a ${pendingEmail}.`, (
      <form className="auth-modal-body" onSubmit={verify}>
        {errorBox}
        <div className="form-group">
          <label htmlFor="dealer-code">Código de verificación *</label>
          <input id="dealer-code" type="text" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
        </div>
        <div className="auth-action-row gap-2">
          <button type="button" className="btn-auth-secondary" disabled={busy} onClick={async () => { const r = await resendRegisterCode(pendingEmail); setError(r?.success === false ? (r.error || 'No pudimos reenviar el código.') : ''); }}>Reenviar código</button>
          <button type="submit" className="btn-auth-primary" disabled={busy || code.length < 6}>{busy ? 'Verificando…' : 'Verificar código'}</button>
        </div>
      </form>
    ), { compact: true });
  }

  const touch = (key) => () => setTouched((current) => ({ ...current, [key]: true }));

  const nameValue = form.responsibleName.trim();
  const phoneDigits = form.phone.replace(/\D/g, '');
  const emailValue = form.email.trim();
  const required = (key, value, message) => (touched[key] && !value ? message : null);
  const errors = {
    responsibleName: required('responsibleName', nameValue, 'El nombre del responsable es obligatorio.')
      || (nameValue && nameValue.split(/\s+/).length < 2 ? 'Ingresa nombre y apellido separados por un espacio.' : null),
    email: required('email', emailValue, 'El correo electrónico es obligatorio.')
      || (emailValue && !EMAIL_REGEX.test(emailValue) ? 'Ingresa un correo electrónico válido (ej: nombre@correo.com).' : null)
      || (emailStatus.available === false ? 'Este correo ya está registrado en RepuesTop.' : null),
    phone: required('phone', phoneDigits, 'El celular es obligatorio.')
      || (phoneDigits && !/^9\d{8}$/.test(phoneDigits) ? 'Ingresa un celular de 9 dígitos que empiece con 9.' : null),
    password: required('password', form.password, 'La contraseña es obligatoria.')
      || (form.password && form.password.length < 8 ? `La contraseña debe tener al menos 8 caracteres (llevas ${form.password.length}/8).` : null),
    dealerName: required('dealerName', form.dealerName.trim(), 'El nombre de la automotora es obligatorio.'),
    razonSocial: required('razonSocial', form.razonSocial.trim(), 'La razón social es obligatoria.'),
    taxId: required('taxId', form.taxId.trim(), 'El RUT es obligatorio.')
      || (touched.taxId && form.taxId.trim() && !isValidRut(form.taxId) ? 'El RUT no es válido: revisa el dígito verificador.' : null),
    giro: required('giro', giroValue, form.giro === OTHER_GIRO ? 'Describe el giro de tu automotora.' : 'Selecciona el giro de tu automotora.'),
    region: required('region', regionId, 'Selecciona la región.'),
    comuna: required('comuna', comunaId, 'Selecciona la comuna.'),
    address: required('address', form.address.trim(), 'La dirección es obligatoria.')
      || (touched.address && form.address.trim() && !/\d/.test(form.address) ? 'Incluye el número de la calle.' : null),
  };
  const valid = {
    responsibleName: nameValue.split(/\s+/).length >= 2,
    email: EMAIL_REGEX.test(emailValue) && emailStatus.available === true,
    phone: /^9\d{8}$/.test(phoneDigits),
    password: form.password.length >= 8 && form.password.length <= 32,
    dealerName: form.dealerName.trim().length >= 2,
    razonSocial: form.razonSocial.trim().length >= 2,
    taxId: isValidRut(form.taxId),
    giro: Boolean(giroValue),
    region: Boolean(regionId),
    comuna: Boolean(comunaId),
    address: Boolean(form.address.trim()) && /\d/.test(form.address),
  };
  const missing = !valid.responsibleName ? 'Falta el nombre y apellido del responsable'
    : !valid.email ? (emailStatus.checking ? 'Comprobando el correo…' : emailStatus.available === false ? 'El correo ya está registrado en RepuesTop' : 'Falta un correo electrónico válido')
      : !valid.phone ? 'Falta un celular válido'
        : !valid.password ? 'La contraseña debe tener al menos 8 caracteres'
          : !valid.dealerName ? 'Falta el nombre de la automotora'
            : !valid.razonSocial ? 'Falta la razón social'
              : !valid.taxId ? 'Falta un RUT válido'
                : !valid.giro ? 'Falta el giro de la automotora'
                  : !valid.region || !valid.comuna ? 'Falta la región o la comuna'
                    : !valid.address ? 'Falta la dirección con calle y número'
                      : !accepts ? 'Debes aceptar los Términos y Condiciones' : null;
  const sections = [
    { key: 'owner', label: 'Responsable', done: valid.responsibleName && valid.email && valid.phone && valid.password },
    { key: 'dealer', label: 'Automotora', done: valid.dealerName && valid.razonSocial && valid.taxId && valid.giro },
    { key: 'place', label: 'Ubicación', done: valid.region && valid.comuna && valid.address },
  ];
  const doneSections = sections.filter((section) => section.done).length;
  const stateClass = (key) => (errors[key] ? 'has-error' : valid[key] ? 'has-success' : '');
  const strength = passwordStrength(form.password);
  const comunaNombre = comunas.find((item) => String(item.id) === String(comunaId))?.nombre || '';
  const regionNombre = regiones.find((item) => String(item.id) === String(regionId))?.nombre || '';

  const sectionHead = (number, Icon, title, hint, listo) => (
    <div className="taller-reg-section-head">
      <span className={`taller-reg-section-number${listo ? ' is-done' : ''}`}>{listo ? <Check size={14} /> : number}</span>
      <div><h3><Icon size={16} /> {title}</h3><small>{hint}</small></div>
    </div>
  );

  return shell('Crea la cuenta de tu automotora', 'Completa tres secciones. Los documentos de acreditación se suben después, desde Mi automotora.', (
    <form className="auth-modal-body taller-reg-form" onSubmit={submit}>
      <div className="taller-reg-progress" aria-label={`${doneSections} de ${sections.length} secciones completas`}>
        {sections.map((section) => (
          <span key={section.key} className={section.done ? 'is-done' : ''}>{section.done ? <Check size={12} /> : null}{section.label}</span>
        ))}
        <div className="taller-reg-progress-bar"><i style={{ width: `${(doneSections / sections.length) * 100}%` }} /></div>
      </div>
      {esComprador && (
        <p className="taller-reg-cuenta">
          <UserRound size={18} aria-hidden="true" />
          <span>Estás en tu cuenta de comprador{user?.email ? <> (<b>{user.email}</b>)</> : null}. Tu automotora lleva una cuenta aparte: usa otro correo. Al crearla, seguirás en la de la automotora.</span>
        </p>
      )}
      {errorBox}

      <fieldset className="taller-reg-section">
        {sectionHead(1, UserRound, 'Responsable de la automotora', 'Quien administra la cuenta y recibe los avisos.', sections[0].done)}
        <div className="form-group">
          <label htmlFor="dealer-responsible">Nombre del responsable *</label>
          <input id="dealer-responsible" type="text" className={stateClass('responsibleName')} value={form.responsibleName} maxLength={80} placeholder="Ej: Juan Pérez" autoComplete="name" onChange={set('responsibleName')} onBlur={touch('responsibleName')} />
          <FieldHint error={errors.responsibleName} success={valid.responsibleName && 'Nombre completo válido'} />
        </div>
        <div className="form-group">
          <label htmlFor="dealer-email">Correo Electrónico *</label>
          <div className={`input-with-icon ${stateClass('email')}`}>
            <Mail size={18} className="field-icon" />
            <input
              id="dealer-email"
              type="email"
              value={form.email}
              maxLength={120}
              placeholder="ejemplo@correo.com"
              autoComplete="email"
              onChange={(e) => { setForm((c) => ({ ...c, email: e.target.value })); checkEmail(e.target.value); }}
              onBlur={touch('email')}
            />
          </div>
          {emailStatus.checking
            ? <small className="auth-field-hint">Comprobando disponibilidad...</small>
            : <FieldHint error={errors.email} success={valid.email && 'Correo disponible'} />}
        </div>
        <div className="form-grid-2">
          <div className="form-group">
            <label htmlFor="dealer-phone">Celular *</label>
            <input id="dealer-phone" type="tel" inputMode="numeric" className={stateClass('phone')} value={form.phone} maxLength={9} placeholder="912345678" autoComplete="tel" onChange={(e) => setForm((c) => ({ ...c, phone: e.target.value.replace(/\D/g, '') }))} onBlur={touch('phone')} />
            <FieldHint error={errors.phone} success={valid.phone && 'Celular válido'} />
          </div>
          <div className="form-group">
            <label htmlFor="dealer-password">Contraseña *</label>
            <div className={`input-with-icon ${stateClass('password')}`}>
              <Lock size={18} className="field-icon" />
              <input id="dealer-password" type={showPassword ? 'text' : 'password'} value={form.password} maxLength={32} placeholder="Mínimo 8 caracteres" autoComplete="new-password" onChange={set('password')} onBlur={touch('password')} />
              <button type="button" className="btn-toggle-eye" aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {form.password.length > 0 && (
              <div className="password-strength-container">
                <div className={`password-strength-meter strength-${strength.score}`}>
                  <div className="bar" />
                  <div className="bar" />
                  <div className="bar" />
                </div>
                <div className="password-strength-meta">
                  <small style={{ color: strength.color, fontWeight: 600 }}>Seguridad: {strength.label}</small>
                  <small className="char-counter">{form.password.length}/8 mín.</small>
                </div>
              </div>
            )}
            <FieldHint error={errors.password} success={valid.password && 'Longitud válida'} />
          </div>
        </div>
      </fieldset>

      <fieldset className="taller-reg-section">
        {sectionHead(2, Building2, 'Datos de la automotora', 'Así te verán los compradores en tus avisos.', sections[1].done)}
        <div className="form-group">
          <label htmlFor="dealer-name">Nombre de la automotora *</label>
          <input id="dealer-name" type="text" className={stateClass('dealerName')} value={form.dealerName} maxLength={120} placeholder="Ej: Automotora Los Andes" onChange={set('dealerName')} onBlur={touch('dealerName')} />
          <FieldHint error={errors.dealerName} />
        </div>
        <div className="form-grid-2">
          <div className="form-group">
            <label htmlFor="dealer-razon">Razón social *</label>
            <input id="dealer-razon" type="text" className={stateClass('razonSocial')} value={form.razonSocial} maxLength={180} placeholder="Como aparece en el SII" onChange={set('razonSocial')} onBlur={touch('razonSocial')} />
            <FieldHint error={errors.razonSocial} />
          </div>
          <div className="form-group">
            <label htmlFor="dealer-rut">RUT de la empresa *</label>
            <input id="dealer-rut" type="text" className={stateClass('taxId')} value={form.taxId} maxLength={12} placeholder="76.123.456-7" onChange={(e) => setForm((c) => ({ ...c, taxId: formatRut(e.target.value) }))} onBlur={touch('taxId')} />
            <FieldHint error={errors.taxId} success={valid.taxId && 'RUT válido'} />
          </div>
        </div>
        <div className="form-group">
          <label id="dealer-giro-label">Giro *</label>
          <div className={`taller-reg-giros ${form.giro === OTHER_GIRO ? '' : stateClass('giro')}`} role="radiogroup" aria-labelledby="dealer-giro-label">
            {DEALER_GIROS.map((item, index) => {
              const Icon = GIRO_ICONS[index] || CarFront;
              const selected = form.giro === item;
              return (
                <button
                  type="button"
                  key={item}
                  role="radio"
                  aria-checked={selected}
                  className={selected ? 'is-selected' : ''}
                  onClick={() => { setForm((c) => ({ ...c, giro: item, giroOtro: '' })); setTouched((c) => ({ ...c, giro: true })); }}
                >
                  <Icon size={18} /><span>{item}</span>{selected ? <Check size={14} className="taller-reg-giro-check" /> : null}
                </button>
              );
            })}
            <button
              type="button"
              role="radio"
              aria-checked={form.giro === OTHER_GIRO}
              className={form.giro === OTHER_GIRO ? 'is-selected' : ''}
              onClick={() => setForm((c) => ({ ...c, giro: OTHER_GIRO }))}
            >
              <PenLine size={18} /><span>Otro giro</span>{form.giro === OTHER_GIRO ? <Check size={14} className="taller-reg-giro-check" /> : null}
            </button>
          </div>
          {form.giro !== OTHER_GIRO && <FieldHint error={errors.giro} />}
        </div>
        {form.giro === OTHER_GIRO && (
          <div className="form-group">
            <label htmlFor="dealer-giro-other">Especifica el giro de tu automotora *</label>
            <input id="dealer-giro-other" type="text" className={stateClass('giro')} value={form.giroOtro} maxLength={180} placeholder="Describe el giro de tu automotora" onChange={set('giroOtro')} onBlur={touch('giro')} />
            <FieldHint error={errors.giro} />
          </div>
        )}
      </fieldset>

      <fieldset className="taller-reg-section">
        {sectionHead(3, MapPin, 'Ubicación de la automotora', 'Los compradores ven en qué comuna están tus autos.', sections[2].done)}
        <div className="form-grid-2">
          <div className="form-group">
            <label htmlFor="dealer-region">Región *</label>
            <select id="dealer-region" className={stateClass('region')} value={regionId} onBlur={touch('region')} onChange={(e) => { setRegionId(e.target.value); setComunaId(''); }}>
              <option value="">{regiones.length ? 'Selecciona la región' : 'Cargando regiones...'}</option>
              {regiones.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
            </select>
            <FieldHint error={errors.region} />
          </div>
          <div className="form-group">
            <label htmlFor="dealer-comuna">Comuna *</label>
            <select id="dealer-comuna" className={stateClass('comuna')} value={comunaId} disabled={!regionId} onBlur={touch('comuna')} onChange={(e) => setComunaId(e.target.value)}>
              <option value="">{regionId ? 'Selecciona la comuna' : 'Elige región primero'}</option>
              {comunas.map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
            </select>
            <FieldHint error={errors.comuna} />
          </div>
        </div>
        <div className="form-group">
          <label>Dirección de la automotora *</label>
          <div className={`taller-register-address ${stateClass('address')}`} onBlur={touch('address')}>
            <AddressAutocompleteInput
              value={form.address}
              onChange={(value) => setForm((c) => ({ ...c, address: value }))}
              comuna={comunaNombre}
              region={regionNombre}
              placeholder="Calle y número"
              maxLength={160}
              onSelectLocation={completarUbicacion}
            />
          </div>
          <FieldHint error={errors.address} success={valid.address && comunaId && `${comunaNombre}, ${regionNombre}`} />
        </div>
      </fieldset>

      <CaptadorCodeField referral={referral} disabled={busy} />

      <label className="auth-terms">
        <input type="checkbox" checked={accepts} onChange={(e) => setAccepts(e.target.checked)} />
        <span>He leído y acepto los <a href={ROUTES.terms} target="_blank" rel="noreferrer">Términos y Condiciones</a> y la <a href={ROUTES.privacy} target="_blank" rel="noreferrer">Política de Privacidad</a>.</span>
      </label>

      {missing && <div className="auth-validation-summary"><span><AlertCircle size={13} /> {missing}</span></div>}

      <div className="auth-action-row gap-2">
        <button type="button" className="btn-auth-secondary" onClick={() => navigate(-1)}><ArrowLeft size={16} /> <span>Volver</span></button>
        <button type="submit" className="btn-auth-primary" disabled={busy || Boolean(missing)} title={missing ? 'Completa todos los campos obligatorios para activar este botón' : undefined}><UserPlus size={18} /> <span>{busy ? 'Creando cuenta…' : 'Crear cuenta de automotora'}</span></button>
      </div>
    </form>
  ));
}
