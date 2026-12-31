import React, { useState, useEffect } from 'react';
import {
  Car, Store, ChevronRight, X, Eye, EyeOff, Lock, Mail,
  ShieldCheck, ArrowLeft, AlertCircle, CheckCircle2, UserPlus, LogIn, Check,
  KeyRound, RefreshCw, AlertTriangle, Building2, Wrench
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AddressAutocompleteInput from './AddressAutocompleteInput';
import { resolverUbicacionPorNombre } from '../services/geoLookup';
import CaptadorCodeField, { useCaptadorCode } from './CaptadorCodeField';
import { clearStoredCaptadorReferral, getStoredCaptadorReferral } from '../utils/captadorReferral';
import { decodeGoogleIdToken, guardarCorreoParaTienda, guardarGoogleParaTaller, guardarGoogleParaTienda } from '../utils/googleIdToken';
import GoogleSignInButton from './GoogleSignInButton';
import RepuesTopLogo from './RepuesTopLogo';
import { formatRut, isValidRut } from '../services/adapters';
import { COMUNIDAD_ACTIVA } from '../config/comunidad';
import { ROUTES } from '../routes/paths';
import {
  recoverPasswordSendCodeApi,
  recoverPasswordVerifyCodeApi,
  recoverPasswordResetApi,
  checkEmailAvailabilityApi,
  getPaisesApi,
  getRegionesApi,
  getComunasApi,
} from '../services/api';

// ID de cliente OAuth de RepuesTop en Google Cloud (mismo usado por mobile/backoffice/vendedor_panel
// y configurado en el backend vía repuestop.google.client-id). No es un secreto: los client IDs de
// Google son públicos por diseño, la validación real ocurre en el backend contra el idToken firmado.
//
// Se importa de `founderConfig` (ver el bloque de imports) en vez de repetir el literal: estaba
// escrito dos veces, y solo la otra copia admitía `VITE_GOOGLE_CLIENT_ID`, así que apuntar dev y
// producción a client ids distintos -- que es lo que permite restringir los orígenes autorizados
// de cada uno -- arreglaba el registro de vendedor y dejaba este modal con el id de siempre.

const BUYER_FEATURES = [
  'Busca repuestos compatibles por patente',
  'Cotiza en tiempo real con varias tiendas',
  'Pagos protegidos hasta recibir tu pedido',
  'Sigue tus envíos y compras en un solo lugar',
];

const DEALER_FEATURES = ['Hasta 30 vehículos publicados', 'Preguntas, ofertas y mensajes en una bandeja', 'Sello de automotora verificada'];
const WORKSHOP_FEATURES = [
  'Diagnostica las fallas que registran los clientes',
  'Publica tus servicios con precio y aparece en el buscador',
  'Recibe citas agendadas con la falla del cliente',
  'Compra repuestos y publica tus búsquedas',
];

const SELLER_FEATURES = [
  'Publica tu catálogo e inventario en minutos',
  'Recibe solicitudes de cotización de compradores',
  'Administra pedidos, pagos y despachos',
  'Aparece como tienda verificada en la vitrina',
];

/** «G» de Google a color (lucide no incluye logos de marcas). */
function GoogleMark({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.4-4.7 7l7.2 5.6c4.3-3.9 6.8-9.7 6.8-17.1z" />
      <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.2-5.6c-2 1.4-4.7 2.3-8.7 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}

export default function AuthModal({ isOpen, onClose, modalOptions, onOpenSellerRegister, onLoginSuccess }) {
  // El acceso comienza en login_form salvo cuando se abre directamente para crear cuenta o referido.
  const [step, setStep] = useState(modalOptions?.initialStep || 'login_form');
  const [selectedRole, setSelectedRole] = useState(modalOptions?.selectedRole || 'BUYER'); // 'BUYER' | 'SELLER' | 'WORKSHOP' | 'DEALER'
  // La automotora es una cuenta de comprador con su negocio: mismo formulario, con el nombre y sin dirección de despacho.
  const esAutomotora = COMUNIDAD_ACTIVA && selectedRole === 'DEALER';
  const [dealerName, setDealerName] = useState('');
  const isDealerNameValid = !esAutomotora || dealerName.trim().length >= 2;
  const [isRegistrationFlow, setIsRegistrationFlow] = useState(Boolean(modalOptions?.isRegistrationFlow));
  
  const { login, loginWithGoogle, registerBuyer, verifyRegisterEmail, resendRegisterCode } = useAuth();
  const navigate = useNavigate();

  // Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // La tienda puede entrar con su RUT si no recuerda el correo (igual que en la app).
  const [loginMode, setLoginMode] = useState('email'); // 'email' | 'taxId'
  const [taxId, setTaxId] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  // Cómo entra la persona: «Con Google» (izquierda) o «manualmente» con sus datos (derecha). Siempre parte en
  // Google, en escritorio y en móvil. El perfil (comprador, tienda o taller) NO se elige: lo decide la cuenta.
  const [loginMethod, setLoginMethodState] = useState('google');
  const setLoginMethod = (method) => {
    setLoginMethodState(method);
    setErrorMessage(null);
  };
  
  // Buyer Register Extra State
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  /**
   * Cuenta de Google que quiso entrar pero todavia no existe en RepuesTop. Guarda
   * el idToken para reusarlo en el alta —el backend lo verifica y saca el correo
   * de ahi— y el perfil ya decodificado, solo para mostrarlo.
   */
  const [googlePending, setGooglePending] = useState(null);
  // Que campos pedirle al usuario se decide UNA sola vez, con lo que Google entrego
  // en el idToken. Si se recalcula en cada render contra `googlePending.firstName`/
  // `lastName` -que el propio input va llenando-, el campo se autodesmonta apenas se
  // escribe el primer caracter: la condicion que lo mostraba pasa a ser falsa.
  const [googleMissingFields, setGoogleMissingFields] = useState({ firstName: false, lastName: false });
  const [googleTermsAccepted, setGoogleTermsAccepted] = useState(false);
  // El backend exige direccion (comunaId + calle) y aceptacion de terminos para crear
  // la cuenta: `validarComprador` los valida antes de tocar la base.
  const [buyerStreet, setBuyerStreet] = useState('');
  // Región y comuna se eligen ANTES de la dirección: la búsqueda se acota a esa comuna,
  // que es lo que la hace precisa (sin comuna, "Los Huertos 670" sale en Curicó y no en
  // Chillán). Además la comuna es la que exige el backend para guardar la dirección.
  const [buyerRegionId, setBuyerRegionId] = useState('');
  const [buyerComunaId, setBuyerComunaId] = useState('');
  const [buyerRegiones, setBuyerRegiones] = useState([]);
  const [buyerComunas, setBuyerComunas] = useState([]);
  // La calle se escribe primero (20-dic): al elegir una sugerencia se completan la región y la comuna.
  const completarUbicacionComprador = async ({ comuna, region }) => {
    const r = await resolverUbicacionPorNombre({ comuna, region });
    if (r.regiones?.length) setBuyerRegiones(r.regiones);
    if (r.comunas?.length) setBuyerComunas(r.comunas);
    if (r.regionId) setBuyerRegionId(String(r.regionId));
    if (r.comunaId) setBuyerComunaId(String(r.comunaId));
  };
  const [buyerGeoError, setBuyerGeoError] = useState('');
  const [acceptsTerms, setAcceptsTerms] = useState(false);
  // Codigo de captador opcional (registro manual y con Google). Parte con el `?ref=` del
  // link que compartio el captador, si lo hubo.
  const captadorReferral = useCaptadorCode(getStoredCaptadorReferral());
  const resetCaptadorReferral = captadorReferral.reset;
  useEffect(() => {
    if (isOpen) {
      if (modalOptions?.initialStep) {
        // «Crear cuenta» desde la Comunidad, Talleres, Planes o `?registro`: primero se elige cómo crearla
        // (Google o correo) y después el perfil, igual que desde el acceso.
        const registro = modalOptions.initialStep === 'select_role' && modalOptions.isRegistrationFlow;
        setStep(registro ? 'register_method' : modalOptions.initialStep);
      } else {
        setStep('login_form');
      }
      if (modalOptions?.isRegistrationFlow !== undefined) {
        setIsRegistrationFlow(Boolean(modalOptions.isRegistrationFlow));
      } else {
        setIsRegistrationFlow(false);
      }
      if (modalOptions?.selectedRole) {
        setSelectedRole(modalOptions.selectedRole);
      } else {
        setSelectedRole('BUYER');
      }
      resetCaptadorReferral(getStoredCaptadorReferral());
      // Cada vez que se abre, el login parte en «Iniciar con Google».
      setLoginMethodState('google');
    }
  }, [isOpen, modalOptions, resetCaptadorReferral]);
  
  // Password Recovery State
  // `recoverIdentifier` es lo que el usuario ESCRIBE (correo del comprador o RUT de la
  // tienda) y es lo unico que acepta `send-code`; `recoverSolicitudId` es el identificador
  // OPACO que responde el backend y el unico que aceptan `verify-code` y `reset`.
  //
  // Antes ese segundo valor era el correo registrado del titular. El backend dejo de
  // devolverlo (SEC-MARKET-016 / SEC-BACKEND-125): con rol PROVEEDOR el identificador es un
  // RUT, y los RUT chilenos son secuenciales, asi que entregaba el correo de cualquier
  // vendedor sin ninguna prueba de posesion. El token es base64 url-safe, de un solo uso,
  // dura 15 minutos, distingue mayusculas y NO se normaliza nunca.
  const [recoverIdentifier, setRecoverIdentifier] = useState('');
  const [recoverSolicitudId, setRecoverSolicitudId] = useState('');
  const [recoverRole, setRecoverRole] = useState('CLIENTE'); // 'CLIENTE' | 'PROVEEDOR'
  const [recoverCode, setRecoverCode] = useState('');
  const [recoverNewPassword, setRecoverNewPassword] = useState('');
  const [recoverConfirmPassword, setRecoverConfirmPassword] = useState('');
  const [showRecoverPassword, setShowRecoverPassword] = useState(false);
  const [recoverCooldown, setRecoverCooldown] = useState(0);
  const [isResendingCode, setIsResendingCode] = useState(false);

  // Email check state (Buyer Register)
  const [emailTakenWarning, setEmailTakenWarning] = useState(null);
  const [isCheckingEmail, setIsCheckingEmail] = useState(false);
  const [emailIsAvailable, setEmailIsAvailable] = useState(null);
  const [buyerTouched, setBuyerTouched] = useState({
    name: false,
    email: false,
    phone: false,
    password: false,
    address: false,
  });

  // Validaciones reactivas para registro de comprador
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const isNameValid = buyerName.trim().split(/\s+/).filter(Boolean).length >= 2;
  const isEmailFormatValid = emailRegex.test(email.trim());
  const isEmailValid = isEmailFormatValid && !emailTakenWarning;
  // 8 como minimo: es lo que exige el backend al restablecer (SEC-BACKEND-087) y lo que pide la
  // app; con 6 se podia crear una clave que despues no servia para recuperar la cuenta.
  const isPasswordLengthValid = password.length >= 8 && password.length <= 32;
  const buyerRegionNombre = buyerRegiones.find((r) => String(r.id) === String(buyerRegionId))?.nombre;
  const buyerComunaNombre = buyerComunas.find((c) => String(c.id) === String(buyerComunaId))?.nombre;
  const isAddressValid = Boolean(buyerStreet.trim().length > 0 && buyerComunaId);

  // Regiones de Chile al abrir el registro de comprador, y comunas al elegir región.
  useEffect(() => {
    if (step !== 'register_buyer' || buyerRegiones.length > 0) return undefined;
    let activo = true;
    getPaisesApi()
      .then((paises) => {
        const lista = Array.isArray(paises) ? paises : [];
        const chile = lista.find((pais) => /chile/i.test(pais.nombre)) || lista[0];
        return chile ? getRegionesApi(chile.id) : [];
      })
      .then((data) => { if (activo) setBuyerRegiones(Array.isArray(data) ? data : []); })
      .catch(() => { if (activo) setBuyerGeoError('No pudimos cargar las regiones. Revisa tu conexión.'); });
    return () => { activo = false; };
  }, [step, buyerRegiones.length]);

  useEffect(() => {
    if (!buyerRegionId) { setBuyerComunas([]); return undefined; }
    let activo = true;
    getComunasApi(buyerRegionId)
      .then((data) => { if (activo) setBuyerComunas(Array.isArray(data) ? data : []); })
      .catch(() => { if (activo) setBuyerGeoError('No pudimos cargar las comunas. Revisa tu conexión.'); });
    return () => { activo = false; };
  }, [buyerRegionId]);

  const getPasswordStrength = (pwd) => {
    if (!pwd || pwd.length < 8) return { score: 1, label: 'Débil', color: '#ef4444' };
    let score = 1;
    const hasLetters = /[a-zA-Z]/.test(pwd);
    const hasNumbers = /\d/.test(pwd);
    const hasSpecial = /[^a-zA-Z0-9]/.test(pwd);
    if (pwd.length >= 8 && hasLetters && hasNumbers) score = 2;
    if (pwd.length >= 8 && ((hasLetters && hasNumbers && hasSpecial) || pwd.length >= 10)) score = 3;

    if (score === 3) return { score: 3, label: 'Segura', color: '#10b981' };
    if (score === 2) return { score: 2, label: 'Aceptable', color: '#f59e0b' };
    return { score: 1, label: 'Mínimo 6 car.', color: '#ef4444' };
  };
  const passwordStrength = getPasswordStrength(password);

  const isBuyerFormValid = Boolean(
    isNameValid &&
    isEmailValid &&
    isPasswordLengthValid &&
    isDealerNameValid &&
    (esAutomotora || isAddressValid) &&
    acceptsTerms
  );

  // Scheduled Deletion State
  const [scheduledDeletionData, setScheduledDeletionData] = useState(null);
  const [reactivateTermsAccepted, setReactivateTermsAccepted] = useState(false);

  // UI status
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  // Mensaje de cuenta bloqueada por intentos: mientras se muestra, lleva al lado «Olvidé mi contraseña».
  const [mensajeBloqueo, setMensajeBloqueo] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Register Email Verification State
  const [registerVerifyCode, setRegisterVerifyCode] = useState('');
  // El paso de verificacion se abrio desde el login (cuenta sin activar), no desde el registro.
  const [verifyFromLogin, setVerifyFromLogin] = useState(false);
  const [registerCooldown, setRegisterCooldown] = useState(0);
  const [isResendingRegisterCode, setIsResendingRegisterCode] = useState(false);

  // Countdown timer for resending recovery code
  useEffect(() => {
    if (recoverCooldown <= 0) return undefined;
    const timer = window.setInterval(() => {
      setRecoverCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [recoverCooldown]);

  // Countdown timer for resending registration code
  useEffect(() => {
    if (registerCooldown <= 0) return undefined;
    const timer = window.setInterval(() => {
      setRegisterCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [registerCooldown]);

  if (!isOpen) return null;

  const resetForm = () => {
    setStep('login_form');
    setSelectedRole('BUYER');
    setIsRegistrationFlow(false);
    setEmail('');
    setPassword('');
    setLoginMode('email');
    setTaxId('');
    setBuyerName('');
    setBuyerPhone('');
    setBuyerStreet('');
    setBuyerRegionId('');
    setBuyerComunaId('');
    setAcceptsTerms(false);
    setGooglePending(null);
    setGoogleMissingFields({ firstName: false, lastName: false });
    setGoogleTermsAccepted(false);
    setScheduledDeletionData(null);
    setReactivateTermsAccepted(false);
    setErrorMessage(null);
    setSuccessMessage(null);
    setShowPassword(false);
    setRecoverSolicitudId('');
    setRecoverRole('CLIENTE');
    setRecoverCode('');
    setRecoverNewPassword('');
    setRecoverConfirmPassword('');
    setShowRecoverPassword(false);
    setRecoverCooldown(0);
    setRecoverIdentifier('');
    setEmailTakenWarning(null);
    setEmailIsAvailable(null);
    setIsCheckingEmail(false);
    setBuyerTouched({ name: false, email: false, phone: false, password: false, address: false });
    setRegisterVerifyCode('');
    setRegisterCooldown(0);
    setIsResendingRegisterCode(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSelectRole = (role) => {
    setSelectedRole(role);
  };

  /**
   * La tienda se registra en `/vender` (cuenta fundadora: RUT, dirección y documentos), nunca
   * con el registro de comprador. Se cierra el modal y se lleva allá con lo que ya entregó.
   */
  const goToSellerRegister = ({ googleIdToken, email: correo } = {}) => {
    if (googleIdToken) guardarGoogleParaTienda(googleIdToken);
    else if (correo) guardarCorreoParaTienda(correo);
    setErrorMessage(null);
    handleClose();
    onOpenSellerRegister();
  };

  /** El taller se registra en `/taller/registro` (RUT, direccion del taller), no con el registro de comprador. */
  const goToWorkshopRegister = ({ email: correo, googleIdToken } = {}) => {
    if (googleIdToken) guardarGoogleParaTaller(googleIdToken);
    setErrorMessage(null);
    handleClose();
    navigate(ROUTES.workshopRegister, { state: correo ? { email: correo } : undefined });
  };

  /** La automotora se registra en `/automotora/registro` (empresa, RUT y dirección), con el formato del taller. */
  const goToDealerRegister = () => {
    setErrorMessage(null);
    handleClose();
    navigate(ROUTES.dealerRegister);
  };

  const handleContinueFromRole = () => {
    setErrorMessage(null);
    if (isRegistrationFlow) {
      if (selectedRole === 'SELLER') {
        goToSellerRegister();
      } else if (selectedRole === 'WORKSHOP') {
        goToWorkshopRegister();
      } else if (esAutomotora) {
        goToDealerRegister();
      } else {
        setStep('register_buyer');
      }
      return;
    }
    setStep('login_form');
  };

  const handleStartRecovery = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    const nextRole = loginMode === 'taxId' ? 'PROVEEDOR' : 'CLIENTE';
    setRecoverRole(nextRole);
    // Con rol tienda el campo pide el RUT: prellenarlo con el correo del login dejaba
    // un email dentro de un campo de RUT.
    setRecoverIdentifier(nextRole === 'PROVEEDOR' ? '' : (email ? email.trim() : ''));
    setRecoverSolicitudId('');
    setRecoverCode('');
    setRecoverNewPassword('');
    setRecoverConfirmPassword('');
    setStep('recover_email');
  };

  const handleSendRecoveryCode = async (e) => {
    e.preventDefault();
    const cleanIdentifier = recoverIdentifier.trim();
    if (!cleanIdentifier) {
      setErrorMessage(recoverRole === 'PROVEEDOR'
        ? 'Ingresa el RUT de tu tienda.'
        : 'Ingresa tu correo electrónico registrado.');
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const res = await recoverPasswordSendCodeApi(cleanIdentifier, recoverRole);
      setRecoverSolicitudId(res?.solicitudId || '');
      // Texto condicional a proposito: decir "te enviamos un codigo" confirma que el
      // identificador existe, y con RUT eso es el oraculo de enumeracion que se acaba de cerrar.
      setSuccessMessage('Si el identificador está registrado, enviamos un código al correo asociado. Revisa tu bandeja de entrada o spam.');
      setRecoverCooldown(60);
      setStep('recover_code');
    } catch (err) {
      setErrorMessage(err.message || 'No se pudo enviar el código. Verifica el correo e inténtalo nuevamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendRecoveryCode = async () => {
    if (recoverCooldown > 0 || isResendingCode) return;
    // Se reenvia con el identificador ORIGINAL: con rol PROVEEDOR el backend resuelve
    // por RUT (`findByTaxId`) y el correo registrado le da 404.
    const cleanIdentifier = recoverIdentifier.trim();
    if (!cleanIdentifier) return;
    setIsResendingCode(true);
    setErrorMessage(null);
    try {
      // El reenvio emite un solicitudId NUEVO e invalida el anterior: hay que pisar el
      // guardado o el usuario tipea el codigo nuevo contra un identificador ya muerto.
      const res = await recoverPasswordSendCodeApi(cleanIdentifier, recoverRole);
      if (res?.solicitudId) setRecoverSolicitudId(res.solicitudId);
      setSuccessMessage('Si el identificador está registrado, enviamos un código nuevo al correo asociado.');
      setRecoverCooldown(60);
    } catch (err) {
      setErrorMessage(err.message || 'No pudimos reenviar el código.');
    } finally {
      setIsResendingCode(false);
    }
  };

  const handleVerifyRecoveryCode = async (e) => {
    e.preventDefault();
    const cleanCode = recoverCode.trim();
    if (!cleanCode || cleanCode.length !== 6) {
      setErrorMessage('Ingresa el código de 6 dígitos que recibiste.');
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      // Sin `.trim().toLowerCase()`: normalizar el token opaco lo vuelve irresoluble y el
      // backend responde "codigo invalido o expiro", que manda a buscar el problema al lado
      // equivocado.
      await recoverPasswordVerifyCodeApi(recoverSolicitudId, cleanCode, recoverRole);
      setSuccessMessage('Código verificado correctamente.');
      setStep('recover_new_password');
    } catch (err) {
      setErrorMessage(err.message || 'Código inválido o expirado. Revisa tu correo o solicita uno nuevo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    if (!recoverNewPassword || recoverNewPassword.length < 8) {
      setErrorMessage('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (recoverNewPassword !== recoverConfirmPassword) {
      setErrorMessage('Las contraseñas no coinciden.');
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await recoverPasswordResetApi(
        recoverSolicitudId,
        recoverCode.trim(),
        recoverNewPassword,
        recoverRole
      );
      setSuccessMessage('¡Contraseña restablecida exitosamente! Ya puedes iniciar sesión con tu nueva clave.');
      // El prefill ya no puede salir del token. Solo aplica a CLIENTE, donde el identificador
      // que la persona escribio ES su correo; con PROVEEDOR es un RUT y no sirve de correo.
      if (recoverRole !== 'PROVEEDOR') setEmail(recoverIdentifier.trim().toLowerCase());
      setPassword('');
      setStep('login_form');
    } catch (err) {
      setErrorMessage(err.message || 'No se pudo restablecer la contraseña. Inténtalo de nuevo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCheckEmailAvailability = async (emailToCheck) => {
    const clean = String(emailToCheck || '').trim().toLowerCase();
    if (!clean || !emailRegex.test(clean)) {
      setEmailTakenWarning(null);
      setEmailIsAvailable(null);
      return;
    }
    setIsCheckingEmail(true);
    try {
      const res = await checkEmailAvailabilityApi(clean);
      if (res?.exists) {
        setEmailTakenWarning('Este correo ya está registrado en RepuesTop.');
        setEmailIsAvailable(false);
      } else {
        setEmailTakenWarning(null);
        setEmailIsAvailable(true);
      }
    } catch {
      setEmailTakenWarning(null);
      setEmailIsAvailable(null);
    } finally {
      setIsCheckingEmail(false);
    }
  };

  const isAccountNotFound = (result) => {
    if (result?.status === 404) return true;
    return /(?:usuario|correo|cuenta|account|user).{0,40}(?:no existe|no encontrada|not found)/i.test(result?.error || '');
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    const byTaxId = loginMode === 'taxId';
    if (byTaxId) {
      if (!isValidRut(taxId)) {
        setErrorMessage('Ingresa un RUT válido (con dígito verificador).');
        return;
      }
      if (!password) {
        setErrorMessage('Ingresa tu contraseña.');
        return;
      }
    } else if (!email || !password) {
      setErrorMessage('Por favor completa todos los campos.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    // Sin elegir perfil: el backend responde con el rol de la cuenta (comprador, tienda o taller).
    const result = await login(byTaxId
      ? { taxId: formatRut(taxId), password }
      : { email, password });

    if (result.code === 'CUENTA_BLOQUEADA') {
      setIsSubmitting(false);
      setMensajeBloqueo(result.error);
      setErrorMessage(result.error);
      return;
    }

    if (byTaxId && !result.success && !result.deletionScheduled) {
      setIsSubmitting(false);
      // Por RUT no se ofrece crear cuenta ni se pasa al codigo de verificacion (no hay correo
      // escrito): se muestra el error tal cual y la tienda puede volver a "Con correo".
      setErrorMessage(isAccountNotFound(result)
        ? 'No encontramos una tienda con ese RUT. Revisa el número o entra con tu correo.'
        : (result.error || 'RUT o contraseña incorrectos.'));
      return;
    }

    setIsSubmitting(false);

    if (result.success) {
      // El perfil lo decide la cuenta: se le dice con cuál entró.
      const entroComoTienda = Boolean(result.user?.sellerId);
      const entroComoTaller = result.user?.role === 'WORKSHOP';
      setSuccessMessage(`¡Bienvenido de nuevo! Has iniciado sesión como ${entroComoTaller ? 'Taller' : entroComoTienda ? 'Tienda / Vendedor' : 'Comprador'}.`);
      setTimeout(() => {
        handleClose();
        onLoginSuccess?.();
      }, 1200);
    } else if (result.deletionScheduled) {
      setScheduledDeletionData({
        daysRemaining: result.daysRemaining,
        scheduledDeletionAt: result.scheduledDeletionAt,
        user: result.user,
        authType: 'EMAIL_PASSWORD',
      });
      setReactivateTermsAccepted(false);
      setStep('deletion_scheduled_feedback');
    } else if (/verificar tu correo/i.test(result.error || '')) {
      // Cuenta creada pero sin activar: antes solo se mostraba el error y quien cerro el modal
      // tras registrarse quedaba atascado. Como la app (useLoginScreen -> verify-email), se lleva
      // al paso del codigo, con la opcion de pedir uno nuevo.
      setVerifyFromLogin(true);
      setRegisterVerifyCode('');
      setRegisterCooldown(0);
      setErrorMessage(null);
      setSuccessMessage('Tu cuenta aún no está activada. Ingresa el código que te enviamos por correo o pide uno nuevo.');
      setStep('register_verify_email');
    } else if (result.requiresRegistration) {
      setIsRegistrationFlow(true);
      setErrorMessage('Tu perfil anterior fue eliminado. Para volver a usar RepuesTop, crea tu perfil nuevamente.');
      setStep('select_role');
    } else if (isAccountNotFound(result)) {
      setIsRegistrationFlow(true);
      setErrorMessage('No encontramos una cuenta con este correo. Elige cómo quieres crearla.');
      setStep('select_role');
    } else {
      setErrorMessage(result.error || 'Credenciales inválidas. Verifica tu correo y contraseña.');
    }
  };

  const handleGoogleCredential = async (idToken) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    const result = await loginWithGoogle(idToken);

    setIsSubmitting(false);

    if (result.success) {
      setSuccessMessage('¡Bienvenido! Has iniciado sesión con Google.');
      setTimeout(() => {
        handleClose();
        onLoginSuccess?.();
      }, 1200);
      return;
    }

    if (result.deletionScheduled) {
      setScheduledDeletionData({
        daysRemaining: result.daysRemaining,
        scheduledDeletionAt: result.scheduledDeletionAt,
        user: result.user,
        authType: 'GOOGLE',
        idToken,
      });
      setReactivateTermsAccepted(false);
      setStep('deletion_scheduled_feedback');
      return;
    }

    // 404 es "no hay cuenta con este correo", la unica situacion en la que
    // ofrecer crearla tiene sentido. Antes cualquier fallo terminaba en un
    // mensaje que mandaba a la persona a registrarse por su cuenta, escribiendo
    // de nuevo el nombre y el correo que Google ya habia entregado.
    // `requiresRegistration`: la cuenta existe pero su perfil fue eliminado; se crea de nuevo.
    const perfil = result.status === 404 || result.requiresRegistration ? decodeGoogleIdToken(idToken) : null;
    if (perfil) {
      setGooglePending({ ...perfil, idToken });
      setGoogleMissingFields({ firstName: !perfil.firstName?.trim(), lastName: !perfil.lastName?.trim() });
      setGoogleTermsAccepted(false);
      // Como la app (pantalla "Tipo de cuenta"): con un correo nuevo se pregunta si la cuenta es
      // de comprador o de tienda. Antes iba directo a crear una cuenta de comprador.
      setStep('google_role');
      return;
    }

    setErrorMessage(result.error || 'No pudimos iniciar sesión con Google. Intenta nuevamente.');
  };

  const handleReactivateSubmit = async () => {
    if (!reactivateTermsAccepted) {
      setErrorMessage('Debes aceptar los Términos y Condiciones y el Contrato de Servicio para reactivar tu cuenta.');
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      let result;
      if (scheduledDeletionData?.authType === 'GOOGLE') {
        result = await loginWithGoogle(scheduledDeletionData.idToken, {
          reactivateAccount: true,
          acceptsTerms: true,
        });
      } else {
        result = await login({
          email,
          password,
          reactivateAccount: true,
          acceptsTerms: true,
        });
      }
      if (result.success) {
        setSuccessMessage('¡Cuenta reactivada exitosamente! Has iniciado sesión.');
        setTimeout(() => {
          handleClose();
          onLoginSuccess?.();
        }, 1200);
      } else {
        setErrorMessage(result.error || 'No se pudo reactivar la cuenta. Inténtalo nuevamente.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * Alta con la cuenta de Google, sin formulario de identidad.
   *
   * Google entrega nombre, correo y foto; el telefono y la direccion no los da y
   * ya eran opcionales en el registro por correo, asi que no se piden aca: la
   * direccion se completa en el checkout, que no deja pagar sin una.
   *
   * Los TERMINOS si se piden con casilla explicita. No se pueden dar por
   * aceptados: quedan registrados en `RT_aceptacion_terminos` con su version, y
   * marcarlos por el usuario seria falsear ese registro.
   */
  const handleGoogleSignup = async () => {
    if (!googlePending || !googleTermsAccepted) return;
    const firstName = googlePending.firstName?.trim();
    const lastName = googlePending.lastName?.trim();
    if (!firstName || !lastName) {
      setErrorMessage('Para crear tu cuenta necesitamos indicar tu nombre y apellido.');
      return;
    }
    if (!isDealerNameValid) {
      setErrorMessage('Escribe el nombre de tu automotora.');
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(null);

    const captador = await captadorReferral.codeForSubmit();
    if (!captador.ok) {
      setIsSubmitting(false);
      setErrorMessage('El código de captador no es válido. Corrígelo o déjalo vacío para continuar.');
      return;
    }

    const registro = await registerBuyer({
      dealerName: esAutomotora ? dealerName : undefined,
      email: googlePending.email,
      firstName,
      lastName,
      userProfileUrl: googlePending.picture,
      authProvider: 'GOOGLE',
      idToken: googlePending.idToken,
      acceptsTerms: true,
      referral: captador.code,
    });

    if (!registro.success) {
      setIsSubmitting(false);
      setErrorMessage(registro.error || 'No pudimos crear tu cuenta con Google.');
      return;
    }
    clearStoredCaptadorReferral();

    // El registro con Google no manda codigo de verificacion (el correo ya lo
    // verifico el proveedor), pero no siempre devuelve sesion iniciada: se entra
    // con el mismo idToken, que sigue vigente.
    const acceso = await loginWithGoogle(googlePending.idToken);
    setIsSubmitting(false);

    if (!acceso.success) {
      setErrorMessage('Creamos tu cuenta, pero no pudimos iniciar sesión. Vuelve a entrar con Google.');
      setGooglePending(null);
      setStep('login_form');
      return;
    }

    setSuccessMessage('¡Listo! Tu cuenta quedó creada con Google.');
    setTimeout(() => {
      handleClose();
      onLoginSuccess?.();
    }, 1200);
  };

  const handleBuyerRegisterSubmit = async (e) => {
    e.preventDefault();
    setBuyerTouched({ name: true, email: true, phone: true, password: true, address: true });

    const cleanName = buyerName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = buyerPhone.trim();
    const cleanPassword = password;

    if (!isBuyerFormValid) {
      if (!cleanName || !cleanEmail || !cleanPassword) {
        setErrorMessage('Por favor completa todos los campos obligatorios.');
      } else if (!isEmailFormatValid) {
        setErrorMessage('Ingresa un correo electrónico válido.');
      } else if (emailTakenWarning) {
        setErrorMessage('Este correo ya está registrado en RepuesTop. Inicia sesión.');
      } else if (!isNameValid) {
        setErrorMessage('Ingresa tu nombre y apellido separados por un espacio.');
      } else if (!isPasswordLengthValid) {
        setErrorMessage('La contraseña debe tener al menos 8 caracteres.');
      } else if (!isDealerNameValid) {
        setErrorMessage('Escribe el nombre de tu automotora.');
      } else if (!esAutomotora && !isAddressValid) {
        setErrorMessage('Elige tu región y comuna, y luego escribe tu dirección de despacho.');
      } else if (!acceptsTerms) {
        setErrorMessage('Debes aceptar los Términos y Condiciones para crear tu cuenta.');
      }
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    const captador = await captadorReferral.codeForSubmit();
    if (!captador.ok) {
      setIsSubmitting(false);
      setErrorMessage('El código de captador no es válido. Corrígelo o déjalo vacío para continuar.');
      return;
    }

    const result = await registerBuyer({
      dealerName: esAutomotora ? dealerName : undefined,
      email: cleanEmail,
      password: cleanPassword,
      name: cleanName,
      phone: cleanPhone || undefined,
      acceptsTerms,
      direccion: esAutomotora ? undefined : { calleYNumero: buyerStreet.trim(), comunaId: Number(buyerComunaId) },
      referral: captador.code,
    });

    setIsSubmitting(false);

    if (result.success) {
      clearStoredCaptadorReferral();
      if (result.data?.pendingEmailVerification) {
        setRegisterVerifyCode('');
        setRegisterCooldown(60);
        setSuccessMessage('¡Cuenta creada! Enviamos un código de 6 dígitos a tu correo para activar tu cuenta.');
        setVerifyFromLogin(false);
        setStep('register_verify_email');
        return;
      }
      setSuccessMessage('¡Cuenta creada exitosamente! Ya puedes empezar.');
      setTimeout(() => {
        handleClose();
        onLoginSuccess?.();
      }, 1200);
    } else {
      setErrorMessage(result.error || 'Error al registrar la cuenta. Inténtalo nuevamente.');
    }
  };

  const handleVerifyRegisterCode = async (e) => {
    e.preventDefault();
    const cleanCode = registerVerifyCode.trim();
    if (!cleanCode || cleanCode.length !== 6) {
      setErrorMessage('Ingresa el código de 6 dígitos que enviamos a tu correo.');
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const res = await verifyRegisterEmail(email.trim().toLowerCase(), cleanCode);
      if (res.success) {
        setSuccessMessage('¡Correo verificado con éxito! Bienvenido a RepuesTop.');
        setTimeout(() => {
          handleClose();
          onLoginSuccess?.();
        }, 1200);
      } else {
        setErrorMessage(res.error || 'Código incorrecto o expirado. Revisa tu correo o solicita uno nuevo.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'No se pudo verificar el código. Inténtalo de nuevo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendRegisterCode = async () => {
    if (registerCooldown > 0 || isResendingRegisterCode) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;
    setIsResendingRegisterCode(true);
    setErrorMessage(null);
    try {
      await resendRegisterCode(cleanEmail);
      setSuccessMessage('Nuevo código enviado. Revisa tu bandeja de entrada o spam.');
      setRegisterCooldown(60);
    } catch (err) {
      setErrorMessage(err.message || 'No pudimos reenviar el código. Inténtalo de nuevo.');
    } finally {
      setIsResendingRegisterCode(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={handleClose}>
      <div
        className={`auth-modal-card ${step === 'select_role' || step === 'google_role' ? 'auth-modal-card--wide' : step === 'login_form' ? 'auth-modal-card--login' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button className="modal-close-btn" onClick={handleClose}>
          <X size={20} />
        </button>

        {/* Modal Header */}
        <div className="auth-modal-header">
          {step === 'login_form' ? (
            <div className="auth-login-brand"><RepuesTopLogo height={52} /></div>
          ) : (
            <div className="auth-brand-badge">
              <ShieldCheck size={14} /> PORTAL REPUESTOP ACCOUNTS
            </div>
          )}
          
          {step === 'select_role' && (
            <>
              <h2>{isRegistrationFlow ? 'Crea tu cuenta' : 'Elige el tipo de cuenta'}</h2>
              <p>{isRegistrationFlow
                ? 'Selecciona el tipo de cuenta que quieres crear en Repuestop.'
                : 'Selecciona cómo deseas ingresar a Repuestop para personalizar tu experiencia.'}
              </p>
            </>
          )}

          {step === 'login_form' && (
            <>
              <h2>Iniciar sesión</h2>
              <p>Un solo acceso para compradores, tiendas y talleres: detectamos tu perfil automáticamente.</p>
            </>
          )}

          {step === 'recover_email' && (
            <>
              <div className="selected-role-pill">
                <span className={recoverRole === 'PROVEEDOR' ? 'pill-seller' : 'pill-buyer'}>
                  <KeyRound size={14} /> Recuperar Contraseña ({recoverRole === 'PROVEEDOR' ? 'Tienda' : 'Comprador'})
                </span>
              </div>
              <h2>Recuperar Contraseña</h2>
              <p>{recoverRole === 'PROVEEDOR'
                ? 'Ingresa el RUT de tu tienda y enviaremos un código de seguridad al correo registrado.'
                : 'Ingresa el correo electrónico de tu cuenta para enviarte un código de seguridad.'}</p>
            </>
          )}

          {step === 'recover_code' && (
            <>
              <div className="selected-role-pill">
                <span className="pill-buyer"><ShieldCheck size={14} /> Paso 2 de 3 · Verificación</span>
              </div>
              <h2>Ingresa el Código</h2>
              <p>Si el identificador está registrado, enviamos un código de 6 dígitos al correo asociado.</p>
              {/* Nota PERMANENTE, sin condicionar a nada. Esta pantalla ya no puede dar por hecho
                  que siempre llega un codigo, y hay dos casos en que no llega: quien se equivoco de
                  identificador -- el backend ya no devuelve error, para no confirmar si existe -- y
                  una cuenta que ingresa con Google, a la que el aviso le llega por correo y no por
                  la respuesta HTTP. Detectar cualquiera de los dos exigiria saber si la cuenta
                  existe o con que proveedor entra, que es justo el dato que se dejo de pedir: seria
                  recrear el oraculo dentro del cliente. Un solo texto, mostrado siempre, cubre los
                  dos sin revelar nada. */}
              <p>¿No te llega el código? Revisa la carpeta de spam. Y si tu cuenta ingresa con Google, te enviamos un correo explicándote cómo entrar: vuelve y usa «Continuar con Google».</p>
            </>
          )}

          {step === 'recover_new_password' && (
            <>
              <div className="selected-role-pill">
                <span className="pill-buyer"><Lock size={14} /> Paso 3 de 3 · Nueva Contraseña</span>
              </div>
              <h2>Crear Nueva Contraseña</h2>
              <p>Ingresa tu nueva clave de acceso de al menos 8 caracteres.</p>
            </>
          )}

          {step === 'register_buyer' && (
            <>
              <h2>{esAutomotora ? 'Crear cuenta de automotora' : 'Crear Cuenta de Comprador'}</h2>
              <p>{esAutomotora ? 'Arma tu flota hoy. Al verificar tu empresa, tus autos quedan a la vista de los compradores.' : 'Busca por patente, cotiza repuestos y recibe envíos garantizados a todo Chile.'}</p>
            </>
          )}

          {step === 'register_verify_email' && (
            <>
              <div className="selected-role-pill">
                <span className="pill-buyer"><ShieldCheck size={14} /> Paso 2 de 2 · Activación de Cuenta</span>
              </div>
              <h2>Verifica tu Correo</h2>
              <p>Enviamos un código de 6 dígitos a <strong>{email}</strong>.</p>
            </>
          )}

          {step === 'google_role' && (
            <>
              <h2>¿Qué cuenta quieres crear?</h2>
              <p>No encontramos una cuenta con {googlePending?.email}. Elige cómo quieres usar RepuesTop.</p>
            </>
          )}

          {step === 'register_method' && (
            <>
              <h2>Crea tu cuenta</h2>
              <p>Elige cómo quieres crearla. Después eliges el perfil: {COMUNIDAD_ACTIVA ? 'comprador, tienda, taller o automotora' : 'comprador, tienda o taller'}.</p>
            </>
          )}

          {step === 'google_register' && (
            <>
              <h2>Crea tu cuenta con Google</h2>
              <p>Elige tu cuenta de Google y luego el tipo de cuenta: {COMUNIDAD_ACTIVA ? 'comprador, tienda, taller o automotora' : 'comprador, tienda o taller'}.</p>
            </>
          )}

          {step === 'google_signup' && (
            <>
              <h2>Crea tu cuenta con Google</h2>
              <p>Confirma tus datos y acepta los términos para crear tu cuenta.</p>
            </>
          )}

          {step === 'deletion_scheduled_feedback' && (
            <>
              <div className="selected-role-pill">
                <span className="pill-seller" style={{ background: '#fef3c7', color: '#92400e', borderColor: '#fde68a' }}>
                  <AlertTriangle size={14} /> Cuenta Programada para Eliminación
                </span>
              </div>
              <h2>Recuperación de Cuenta</h2>
              <p>Tu cuenta se encuentra en período de gracia antes de su eliminación definitiva.</p>
            </>
          )}
        </div>

        {/* Error / Success Notifications */}
        {errorMessage && (
          <div className="auth-alert alert-error">
            <AlertCircle size={18} />
            <span>
              {errorMessage}
              {errorMessage === mensajeBloqueo && (
                <button type="button" className="forgot-password-link" style={{ display: 'block', background: 'none', border: 'none', padding: '6px 0 0' }} onClick={handleStartRecovery}>
                  Olvidé mi contraseña
                </button>
              )}
            </span>
          </div>
        )}

        {successMessage && (
          <div className="auth-alert alert-success">
            <CheckCircle2 size={18} />
            <span>{successMessage}</span>
          </div>
        )}

        {/* CREAR CUENTA: primero el método. Google sigue a «google_role» con los datos de su cuenta;
            con correo sigue a «select_role» y al formulario de cada perfil. */}
        {step === 'register_method' && (
          <div className="auth-modal-body">
            <div className="auth-google-panel">
              <GoogleSignInButton onCredential={handleGoogleCredential} disabled={isSubmitting} text="signup_with" />
              <small className="auth-method-note">Rápido y sin contraseña. Si ese correo ya tiene cuenta, entrarás directamente.</small>
            </div>
            <div className="auth-divider">o</div>
            <button
              type="button"
              className="btn-auth-secondary auth-method-manual"
              onClick={() => { setErrorMessage(null); setStep('select_role'); }}
            >
              <Mail size={18} /> <span>Crear cuenta con correo y contraseña</span> <ChevronRight size={18} />
            </button>
            <div className="auth-footer-switch">
              <p>
                ¿Ya tienes cuenta?{' '}
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    setErrorMessage(null);
                    setIsRegistrationFlow(false);
                    setStep('login_form');
                  }}
                >
                  Iniciar sesión
                </button>
              </p>
            </div>
          </div>
        )}

        {/* ALTA DESDE LA PESTAÑA GOOGLE: primero la cuenta de Google; si ya existe entra directo,
            si no, sigue a «google_role» (comprador, tienda o taller) con los datos de Google. */}
        {step === 'google_register' && (
          <div className="auth-modal-body">
            <div className="auth-google-panel">
              <GoogleSignInButton onCredential={handleGoogleCredential} disabled={isSubmitting} text="signup_with" />
              <small className="auth-method-note">Si ese correo ya tiene cuenta en RepuesTop, entrarás directamente.</small>
            </div>
            <div className="auth-footer-switch">
              <p>
                ¿Ya tienes cuenta?{' '}
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    setErrorMessage(null);
                    setIsRegistrationFlow(false);
                    setStep('login_form');
                  }}
                >
                  Iniciar sesión
                </button>
              </p>
            </div>
          </div>
        )}

        {/* STEP 1: ROLE SELECTION (COMPRADOR VS VENDEDOR) */}
        {step === 'google_role' && googlePending && (
          <div className="auth-modal-body">
            <div className="role-selection-grid">
              <button type="button" className="role-option-card buyer-card"
                onClick={() => { setErrorMessage(null); setSelectedRole('BUYER'); setStep('google_signup'); }}>
                <div className="role-card-header">
                  <div className="role-icon-box buyer-icon"><Car size={30} /></div>
                </div>
                <div className="role-card-content">
                  <h3>Comprador</h3>
                  <p>Busca por patente, cotiza repuestos compatibles y compra de forma segura para tu vehículo.</p>
                </div>
                <div className="role-badge-tag">Para conductores</div>
              </button>
              <button type="button" className="role-option-card seller-card"
                onClick={() => {
                  // La tienda se registra en /vender, que pide RUT, dirección y documentos. Se le
                  // pasa el idToken para que no tenga que elegir la cuenta de Google otra vez.
                  goToSellerRegister({ googleIdToken: googlePending.idToken });
                }}>
                <div className="role-card-header">
                  <div className="role-icon-box seller-icon"><Store size={30} /></div>
                </div>
                <div className="role-card-content">
                  <h3>Tienda de repuestos</h3>
                  <p>Registra tu tienda, sube tus documentos y vende tus repuestos en RepuesTop.</p>
                </div>
                <div className="role-badge-tag">Para tiendas con inicio de actividades</div>
              </button>
              <button type="button" className="role-option-card workshop-card"
                onClick={() => goToWorkshopRegister({ googleIdToken: googlePending.idToken })}>
                <div className="role-card-header">
                  <div className="role-icon-box workshop-icon"><Wrench size={30} /></div>
                </div>
                <div className="role-card-content">
                  <h3>Taller automotriz</h3>
                  <p>Registra tu taller, publica tus servicios, diagnostica fallas y recibe solicitudes de atención.</p>
                </div>
                <div className="role-badge-tag workshop-tag">Para talleres automotrices</div>
              </button>
              {COMUNIDAD_ACTIVA && (
                <button type="button" className="role-option-card dealer-card"
                  onClick={() => { setErrorMessage(null); setSelectedRole('DEALER'); setStep('google_signup'); }}>
                  <div className="role-card-header">
                    <div className="role-icon-box dealer-icon"><Building2 size={30} /></div>
                  </div>
                  <div className="role-card-content">
                    <h3>Automotora</h3>
                    <p>Publica tu flota, responde ofertas y vende vehículos como automotora verificada.</p>
                  </div>
                  <div className="role-badge-tag dealer-tag">Para compraventa de vehículos</div>
                </button>
              )}
            </div>
          </div>
        )}

        {step === 'select_role' && (
          <div className="auth-modal-body">
            <div className="role-selection-grid">
              {/* Buyer Card */}
              <div
                className={`role-option-card buyer-card ${selectedRole === 'BUYER' ? 'selected' : ''}`}
                onClick={() => {
                  if (isRegistrationFlow && selectedRole === 'BUYER') {
                    setErrorMessage(null);
                    setStep('register_buyer');
                  } else {
                    handleSelectRole('BUYER');
                  }
                }}
              >
                <div className="role-card-header">
                  <div className="role-icon-box buyer-icon">
                    <Car size={30} />
                  </div>
                  <div className="role-radio">
                    <div className={`radio-dot ${selectedRole === 'BUYER' ? 'active' : ''}`} />
                  </div>
                </div>
                <div className="role-card-content">
                  <h3>Modo Comprador</h3>
                  <p>Busca por patente, cotiza repuestos compatibles y compra de forma segura para tu vehículo.</p>
                </div>
                <ul className="role-feature-list">
                  {BUYER_FEATURES.map((feature) => (
                    <li key={feature}>
                      <Check size={13} />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <div className="role-badge-tag">Para conductores</div>
              </div>

              {/* Seller Card */}
              <div
                className={`role-option-card seller-card ${selectedRole === 'SELLER' ? 'selected' : ''}`}
                onClick={() => {
                  // Al crear cuenta, elegir Tienda lleva directo al registro de tienda fundadora.
                  if (isRegistrationFlow) {
                    goToSellerRegister();
                  } else {
                    handleSelectRole('SELLER');
                  }
                }}
              >
                <div className="role-card-header">
                  <div className="role-icon-box seller-icon">
                    <Store size={30} />
                  </div>
                  <div className="role-radio">
                    <div className={`radio-dot ${selectedRole === 'SELLER' ? 'active' : ''}`} />
                  </div>
                </div>
                <div className="role-card-content">
                  <h3>Modo Proveedor</h3>
                  <p>Publica productos, recibe solicitudes de cotizaciones y vende directamente desde tu tienda.</p>
                </div>
                <ul className="role-feature-list seller-feature-list">
                  {SELLER_FEATURES.map((feature) => (
                    <li key={feature}>
                      <Check size={13} />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <div className="role-badge-tag seller-tag">Para casas de repuestos</div>
              </div>

              {/* Workshop Card */}
              <div
                className={`role-option-card buyer-card ${selectedRole === 'WORKSHOP' ? 'selected' : ''}`}
                onClick={() => {
                  // Al crear cuenta, elegir Taller lleva directo al registro del taller.
                  if (isRegistrationFlow) goToWorkshopRegister();
                  else handleSelectRole('WORKSHOP');
                }}
              >
                <div className="role-card-header">
                  <div className="role-icon-box buyer-icon">
                    <Wrench size={30} />
                  </div>
                  <div className="role-radio">
                    <div className={`radio-dot ${selectedRole === 'WORKSHOP' ? 'active' : ''}`} />
                  </div>
                </div>
                <div className="role-card-content">
                  <h3>Modo Taller</h3>
                  <p>Diagnostica fallas de clientes, ofrece tus servicios y recibe citas con la falla ya descrita.</p>
                </div>
                <ul className="role-feature-list">
                  {WORKSHOP_FEATURES.map((feature) => (
                    <li key={feature}>
                      <Check size={13} />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <div className="role-badge-tag">Para talleres automotrices</div>
              </div>
              {COMUNIDAD_ACTIVA && isRegistrationFlow && (
                <button type="button" className={`role-option-card dealer-card ${selectedRole === 'DEALER' ? 'selected' : ''}`}
                  // Como el taller: elegir Automotora lleva directo a su formulario de registro.
                  onClick={goToDealerRegister}>
                  <div className="role-card-header">
                    <div className="role-icon-box dealer-icon"><Building2 size={30} /></div>
                    <div className="role-radio">
                      <div className={`radio-dot ${selectedRole === 'DEALER' ? 'active' : ''}`} />
                    </div>
                  </div>
                  <div className="role-card-content">
                    <h3>Automotora</h3>
                    <p>Publica tu flota, responde ofertas y vende vehículos como automotora verificada.</p>
                  </div>
                  <ul className="role-feature-list">
                    {DEALER_FEATURES.map((feature) => <li key={feature}><Check size={13} /><span>{feature}</span></li>)}
                  </ul>
                  <div className="role-badge-tag dealer-tag">Para compraventa de vehículos</div>
                </button>
              )}
            </div>

            <div className="auth-action-row">
              <button 
                type="button" 
                className="btn-auth-primary"
                onClick={handleContinueFromRole}
              >
                <span>
                  {isRegistrationFlow
                    ? (selectedRole === 'SELLER' ? 'Continuar a crear cuenta de Proveedor / Tienda' : selectedRole === 'WORKSHOP' ? 'Continuar a crear cuenta de Taller' : esAutomotora ? 'Continuar a crear cuenta de Automotora' : 'Continuar a crear cuenta de Comprador')
                    : 'Continuar a Iniciar Sesión'}
                </span>
                <ChevronRight size={18} />
              </button>
            </div>

            {/* Quien llegó aquí desde «Crear cuenta» puede volver al acceso sin cerrar el modal. */}
            <div className="auth-footer-switch">
              <p>
                ¿Ya tienes cuenta?{' '}
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    setErrorMessage(null);
                    setIsRegistrationFlow(false);
                    setStep('login_form');
                  }}
                >
                  Iniciar sesión
                </button>
              </p>
            </div>
          </div>
        )}

        {/* STEP 2: LOGIN. Igual que la app: un solo acceso, sin elegir perfil (lo decide la cuenta). A la izquierda
            «Iniciar con Google» y a la derecha «Iniciar manualmente»; «Crear cuenta» queda fijo abajo, siempre a la vista. */}
        {step === 'login_form' && (
          <>
            <div className="auth-modal-body auth-login-body">
              <div className="auth-method-tabs" role="tablist" aria-label="Cómo quieres iniciar sesión">
                <button
                  type="button"
                  role="tab"
                  id="auth-tab-google"
                  aria-selected={loginMethod === 'google'}
                  aria-controls="auth-panel-login"
                  className={loginMethod === 'google' ? 'active' : ''}
                  onClick={() => setLoginMethod('google')}
                >
                  <GoogleMark /> <span>Iniciar con Google</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  id="auth-tab-manual"
                  aria-selected={loginMethod === 'manual'}
                  aria-controls="auth-panel-login"
                  className={loginMethod === 'manual' ? 'active' : ''}
                  onClick={() => setLoginMethod('manual')}
                >
                  <KeyRound size={16} /> <span>Iniciar manualmente</span>
                </button>
              </div>

              <div id="auth-panel-login" role="tabpanel" aria-labelledby={loginMethod === 'google' ? 'auth-tab-google' : 'auth-tab-manual'} className="auth-login-panel">
                {loginMethod === 'google' ? (
                  <div className="auth-google-panel">
                    <p className="auth-method-hint">Entra con tu cuenta de Google en un toque, sin recordar contraseña.</p>
                    <GoogleSignInButton onCredential={handleGoogleCredential} disabled={isSubmitting} />
                    <small className="auth-method-note">Si ese correo aún no tiene cuenta en RepuesTop, te ayudamos a crearla.</small>
                  </div>
                ) : (
                  <form onSubmit={handleLoginSubmit} className="auth-manual-form" noValidate={false}>
                    <div className="auth-login-mode" role="tablist" aria-label="Con qué datos entras">
                      {[
                        { key: 'email', label: 'Con correo', icon: <Mail size={14} /> },
                        { key: 'taxId', label: 'Tienda con RUT', icon: <Building2 size={14} /> },
                      ].map((option) => (
                        <button
                          key={option.key}
                          type="button"
                          role="tab"
                          aria-selected={loginMode === option.key}
                          className={loginMode === option.key ? 'active' : ''}
                          onClick={() => {
                            setLoginMode(option.key);
                            setErrorMessage(null);
                          }}
                        >
                          {option.icon} {option.label}
                        </button>
                      ))}
                    </div>

                    {loginMode === 'taxId' ? (
                      <div className="form-group">
                        <label htmlFor="auth-login-taxid">RUT de la tienda *</label>
                        <div className="input-with-icon">
                          <Building2 size={18} className="field-icon" />
                          <input
                            id="auth-login-taxid"
                            type="text"
                            inputMode="text"
                            autoComplete="username"
                            required
                            placeholder="Ej. 76.123.456-7"
                            maxLength={12}
                            value={taxId}
                            onChange={(e) => setTaxId(formatRut(e.target.value))}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="form-group">
                        <label htmlFor="auth-login-email">Correo electrónico *</label>
                        <div className="input-with-icon">
                          <Mail size={18} className="field-icon" />
                          <input
                            id="auth-login-email"
                            type="email"
                            autoComplete="email"
                            required
                            placeholder="ejemplo@correo.com"
                            maxLength={254}
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                          />
                        </div>
                      </div>
                    )}

                    <div className="form-group">
                      <label htmlFor="auth-login-password">Contraseña *</label>
                      <div className="input-with-icon">
                        <Lock size={18} className="field-icon" />
                        <input
                          id="auth-login-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          required
                          placeholder="Ingresa tu contraseña"
                          maxLength={128}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn-toggle-eye"
                          aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                          onClick={() => setShowPassword(!showPassword)}
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>

                    <div className="form-secondary-actions">
                      <button
                        type="button"
                        className="forgot-password-link"
                        style={{ background: 'none', border: 'none', padding: 0 }}
                        onClick={handleStartRecovery}
                      >
                        ¿Olvidaste tu contraseña?
                      </button>
                    </div>

                    <div className="auth-action-row gap-2">
                      <button type="submit" className="btn-auth-primary" disabled={isSubmitting}>
                        {isSubmitting ? (
                          <span>Conectando...</span>
                        ) : (
                          <>
                            <LogIn size={18} />
                            <span>Iniciar sesión</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>

            {/* Fijo abajo (sticky): aunque el formulario haga scroll en pantallas bajas, «Crear cuenta» siempre se ve. */}
            <div className="auth-login-footer">
              <p>¿No tienes cuenta?</p>
              <button
                type="button"
                className="btn-auth-create"
                onClick={() => {
                  setErrorMessage(null);
                  setIsRegistrationFlow(true);
                  // Sigue la pestaña activa: en «Iniciar con Google» la cuenta se crea con Google;
                  // en «Iniciar manualmente» sigue el alta de siempre (elegir tipo de cuenta y formulario).
                  setStep(loginMethod === 'google' ? 'google_register' : 'select_role');
                }}
              >
                <UserPlus size={17} /> Crear cuenta
              </button>
              <span className="auth-login-trust"><ShieldCheck size={14} /> Seguro, rápido y confiable</span>
            </div>
          </>
        )}

        {/* STEP: DELETION SCHEDULED FEEDBACK & REACTIVATION */}
        {step === 'deletion_scheduled_feedback' && (
          <div className="auth-modal-body">
            <div style={{
              background: '#fffbeb',
              border: '1px solid #fde68a',
              borderRadius: '12px',
              padding: '20px',
              textAlign: 'center',
              marginBottom: '16px',
            }}>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                background: '#fef3c7',
                color: '#b45309',
                marginBottom: '12px',
              }}>
                <AlertTriangle size={26} />
              </div>
              <h3 style={{ fontSize: '1.125rem', fontWeight: '700', color: '#92400e', margin: '0 0 8px' }}>
                Faltan {scheduledDeletionData?.daysRemaining ?? 30} días para la eliminación definitiva
              </h3>
              <p style={{ fontSize: '0.875rem', color: '#78350f', margin: 0, lineHeight: 1.5 }}>
                Tienes un periodo de gracia de 30 días para recuperar tu cuenta. Si deseas conservarla y volver a utilizar los servicios de RepuesTop, puedes cancelar la eliminación e iniciar sesión nuevamente aceptando los términos y condiciones.
              </p>
            </div>

            <label className="auth-terms" style={{ marginBottom: '20px' }}>
              <input
                type="checkbox"
                checked={reactivateTermsAccepted}
                onChange={(e) => setReactivateTermsAccepted(e.target.checked)}
              />
              <span>
                Acepto expresamente reactivar mi cuenta, los <a href={ROUTES.terms} target="_blank" rel="noreferrer">Términos y Condiciones</a>
                {', '}el <a href={ROUTES.terms} target="_blank" rel="noreferrer">Contrato de Servicio</a>
                {' '}y la <a href={ROUTES.privacy} target="_blank" rel="noreferrer">Política de Privacidad</a>.
              </span>
            </label>

            <div className="auth-action-row gap-2">
              <button
                type="button"
                className="btn-auth-secondary"
                onClick={() => {
                  setScheduledDeletionData(null);
                  setReactivateTermsAccepted(false);
                  setStep('login_form');
                }}
                disabled={isSubmitting}
              >
                <span>Cancelar</span>
              </button>

              <button
                type="button"
                className="btn-auth-primary"
                disabled={!reactivateTermsAccepted || isSubmitting}
                onClick={handleReactivateSubmit}
              >
                {isSubmitting ? (
                  <span>Reactivando cuenta...</span>
                ) : (
                  <>
                    <LogIn size={18} />
                    <span>Iniciar sesión nuevamente</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* RECOVER PASSWORD STEP 1: EMAIL */}
        {step === 'recover_email' && (
          <form onSubmit={handleSendRecoveryCode} className="auth-modal-body">
            <div className="form-group">
              <label>Tipo de cuenta a recuperar</label>
              <div className="role-recovery-toggle">
                <button
                  type="button"
                  className={`btn-role-tab ${recoverRole === 'CLIENTE' ? 'active' : ''}`}
                  onClick={() => { setRecoverRole('CLIENTE'); setRecoverIdentifier(''); setErrorMessage(null); }}
                >
                  <Car size={15} />
                  <span>Comprador</span>
                </button>
                <button
                  type="button"
                  className={`btn-role-tab ${recoverRole === 'PROVEEDOR' ? 'active' : ''}`}
                  onClick={() => { setRecoverRole('PROVEEDOR'); setRecoverIdentifier(''); setErrorMessage(null); }}
                >
                  <Store size={15} />
                  <span>Tienda / Proveedor</span>
                </button>
              </div>
            </div>

            <div className="form-group">
              {/* Con rol PROVEEDOR el backend busca SOLO por RUT (`findByTaxId`), nunca
                  por correo: ofrecer las dos opciones dejaba a la tienda con un
                  "Proveedor no encontrado con el RUT ingresado" tras escribir su email. */}
              <label>
                {recoverRole === 'PROVEEDOR' ? 'RUT de la Tienda *' : 'Correo Electrónico Registrado *'}
              </label>
              <div className="input-with-icon">
                {recoverRole === 'PROVEEDOR'
                  ? <Building2 size={18} className="field-icon" />
                  : <Mail size={18} className="field-icon" />}
                <input
                  type={recoverRole === 'PROVEEDOR' ? 'text' : 'email'}
                  required
                  autoFocus
                  placeholder={recoverRole === 'PROVEEDOR' ? '76.123.456-7' : 'ejemplo@correo.com'}
                  value={recoverIdentifier}
                  onChange={(e) => setRecoverIdentifier(e.target.value)}
                />
              </div>
            </div>

            <div className="auth-action-row gap-2">
              <button
                type="button"
                className="btn-auth-secondary"
                onClick={() => { setErrorMessage(null); setStep('login_form'); }}
              >
                <ArrowLeft size={16} />
                <span>Volver al Login</span>
              </button>

              <button
                type="submit"
                className="btn-auth-primary"
                disabled={isSubmitting || !recoverIdentifier.trim()}
              >
                {isSubmitting ? (
                  <span>Enviando código...</span>
                ) : (
                  <>
                    <KeyRound size={18} />
                    <span>Enviar Código</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* RECOVER PASSWORD STEP 2: CODE VERIFICATION */}
        {step === 'recover_code' && (
          <form onSubmit={handleVerifyRecoveryCode} className="auth-modal-body">
            <div className="form-group">
              <label>Código de verificación (6 dígitos) *</label>
              <div className="input-with-icon">
                <ShieldCheck size={18} className="field-icon" />
                <input
                  type="text"
                  required
                  autoFocus
                  maxLength={6}
                  placeholder="000000"
                  value={recoverCode}
                  onChange={(e) => setRecoverCode(e.target.value.replace(/\D/g, ''))}
                  style={{ letterSpacing: '4px', fontSize: '18px', fontWeight: 'bold', textAlign: 'center' }}
                />
              </div>
              <small className="auth-address-hint">Revisa también tu carpeta de spam o promociones.</small>
            </div>

            <div className="form-secondary-actions" style={{ justifyContent: 'space-between', alignItems: 'center', marginTop: '2px' }}>
              <button
                type="button"
                className="link-btn"
                onClick={handleResendRecoveryCode}
                disabled={recoverCooldown > 0 || isResendingCode}
              >
                {isResendingCode ? (
                  <><RefreshCw size={12} className="spin-icon" /> Reenviando...</>
                ) : recoverCooldown > 0 ? (
                  `Reenviar código en ${recoverCooldown}s`
                ) : (
                  '¿No recibiste el código? Reenviar'
                )}
              </button>
            </div>

            <div className="auth-action-row gap-2">
              <button
                type="button"
                className="btn-auth-secondary"
                onClick={() => { setErrorMessage(null); setSuccessMessage(null); setStep('recover_email'); }}
              >
                <ArrowLeft size={16} />
                <span>{recoverRole === 'PROVEEDOR' ? 'Cambiar RUT' : 'Cambiar Correo'}</span>
              </button>

              <button
                type="submit"
                className="btn-auth-primary"
                disabled={isSubmitting || recoverCode.trim().length !== 6}
              >
                {isSubmitting ? (
                  <span>Verificando...</span>
                ) : (
                  <>
                    <CheckCircle2 size={18} />
                    <span>Verificar Código</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* RECOVER PASSWORD STEP 3: NEW PASSWORD */}
        {step === 'recover_new_password' && (
          <form onSubmit={handleResetPasswordSubmit} className="auth-modal-body">
            <div className="form-group">
              <label>Nueva Contraseña (mínimo 8 caracteres) *</label>
              <div className="input-with-icon">
                <Lock size={18} className="field-icon" />
                <input
                  type={showRecoverPassword ? 'text' : 'password'}
                  required
                  autoFocus
                  minLength={8}
                  placeholder="Ingresa tu nueva contraseña"
                  value={recoverNewPassword}
                  onChange={(e) => setRecoverNewPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="btn-toggle-eye"
                  onClick={() => setShowRecoverPassword(!showRecoverPassword)}
                >
                  {showRecoverPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label>Confirmar Nueva Contraseña *</label>
              <div className="input-with-icon">
                <Lock size={18} className="field-icon" />
                <input
                  type={showRecoverPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  placeholder="Repite tu nueva contraseña"
                  value={recoverConfirmPassword}
                  onChange={(e) => setRecoverConfirmPassword(e.target.value)}
                />
              </div>
            </div>

            <div className="auth-action-row gap-2">
              <button
                type="button"
                className="btn-auth-secondary"
                onClick={() => { setErrorMessage(null); setStep('login_form'); }}
              >
                <ArrowLeft size={16} />
                <span>Cancelar</span>
              </button>

              <button
                type="submit"
                className="btn-auth-primary"
                disabled={isSubmitting || !recoverNewPassword || !recoverConfirmPassword}
              >
                {isSubmitting ? (
                  <span>Guardando...</span>
                ) : (
                  <>
                    <Check size={18} />
                    <span>Restablecer Contraseña</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* STEP 2b: ALTA CON GOOGLE (cuando el correo todavia no tiene cuenta) */}
        {step === 'google_signup' && googlePending && (
          <div className="auth-modal-body">
            <div className="google-account-card">
              {googlePending.picture
                ? <img src={googlePending.picture} alt="" referrerPolicy="no-referrer" />
                : <span className="google-account-initials">{(googlePending.nombre || googlePending.email).charAt(0).toUpperCase()}</span>}
              <div>
                <strong>{googlePending.nombre || 'Cuenta de Google'}</strong>
                <span>{googlePending.email}</span>
              </div>
            </div>

            <p className="google-signup-note">
              No pedimos contraseña: entras siempre con Google.{!esAutomotora && ' Tu dirección de despacho la eliges al momento de comprar.'}
            </p>

            {esAutomotora && (
              <div className="form-group">
                <label htmlFor="dealer-name-google">Nombre de la automotora *</label>
                <input id="dealer-name-google" type="text" required maxLength={120} placeholder="Ej: Automotora Los Andes" value={dealerName} onChange={(e) => setDealerName(e.target.value)} />
                <small className="auth-address-hint">Después te pediremos los datos de la empresa y tres documentos para verificarla.</small>
              </div>
            )}


            {/* Algunas cuentas de Google no publican `family_name` (por ejemplo,
                perfiles con un solo nombre). El esquema de comprador sí exige ambos
                datos, así que los completamos explícitamente antes de enviar. */}
            {googleMissingFields.firstName && (
              <div className="form-group">
                <label>Nombre *</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  autoComplete="given-name"
                  placeholder="Ingresa tu nombre"
                  value={googlePending.firstName || ''}
                  onChange={(e) => setGooglePending((pending) => ({ ...pending, firstName: e.target.value }))}
                />
                <small className="auth-address-hint">Google no entregó este dato y es necesario para tu perfil.</small>
              </div>
            )}
            {googleMissingFields.lastName && (
              <div className="form-group">
                <label>Apellido *</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  autoComplete="family-name"
                  placeholder="Ingresa tu apellido"
                  value={googlePending.lastName || ''}
                  onChange={(e) => setGooglePending((pending) => ({ ...pending, lastName: e.target.value }))}
                />
                <small className="auth-address-hint">Google no entregó este dato y es necesario para tu perfil.</small>
              </div>
            )}

            <CaptadorCodeField referral={captadorReferral} disabled={isSubmitting} variant="buyer" />

            {/* Aceptacion explicita, igual que en el registro por correo: queda en
                `RT_aceptacion_terminos` con su version, asi que marcarla por el
                usuario seria falsear ese registro. */}
            <label className="auth-terms">
              <input
                type="checkbox"
                checked={googleTermsAccepted}
                onChange={(e) => setGoogleTermsAccepted(e.target.checked)}
              />
              <span>
                He leído y acepto los <a href={ROUTES.terms} target="_blank" rel="noreferrer">Términos y Condiciones</a>
                {' '}y la <a href={ROUTES.privacy} target="_blank" rel="noreferrer">Política de Privacidad</a>.
              </span>
            </label>

            <button
              type="button"
              className="btn-auth-primary"
              disabled={!googleTermsAccepted || isSubmitting}
              onClick={handleGoogleSignup}
            >
              {isSubmitting ? 'Creando tu cuenta...' : 'Crear mi cuenta'}
            </button>

            <button
              type="button"
              className="btn-auth-secondary"
              onClick={() => { setGooglePending(null); setStep('login_form'); }}
            >
              Usar otro correo
            </button>
          </div>
        )}

        {/* STEP 3: BUYER REGISTER FORM. Es el alta manual: solo el formulario (22-nov, se quitó «Continuar con
            Google»; quien quiere Google usa la pestaña «Iniciar con Google» → Crear cuenta). */}
        {step === 'register_buyer' && (
          <form onSubmit={handleBuyerRegisterSubmit} className="auth-modal-body">
            {esAutomotora && (
              <div className="form-group">
                <label htmlFor="dealer-name">Nombre de la automotora *</label>
                <input id="dealer-name" type="text" required maxLength={120} placeholder="Ej: Automotora Los Andes" value={dealerName} onChange={(e) => setDealerName(e.target.value)} />
                <small className="auth-address-hint">Después te pediremos los datos de la empresa y tres documentos para verificarla.</small>
              </div>
            )}

            <div className="form-group">
              <label>Nombre y Apellido *</label>
              <input
                type="text"
                required
                maxLength={80}
                placeholder="Ej: Juan Pérez"
                value={buyerName}
                className={((buyerTouched.name && !buyerName.trim()) || (buyerName.trim().length > 0 && !isNameValid)) ? 'has-error' : (isNameValid ? 'has-success' : '')}
                onChange={(e) => setBuyerName(e.target.value)}
                onBlur={() => setBuyerTouched((prev) => ({ ...prev, name: true }))}
              />
              {buyerTouched.name && !buyerName.trim() && (
                <small className="auth-field-error">
                  <AlertCircle size={13} /> El nombre y apellido son obligatorios.
                </small>
              )}
              {buyerName.trim().length > 0 && !isNameValid && (
                <small className="auth-field-error">
                  <AlertCircle size={13} /> Ingresa tu nombre y apellido separados por un espacio.
                </small>
              )}
              {isNameValid && (
                <small className="auth-field-success">
                  <Check size={13} /> Nombre completo válido
                </small>
              )}
            </div>

            <div className="form-group">
              <label>Correo Electrónico *</label>
              <div className={`input-with-icon ${(buyerTouched.email && !email.trim()) || (email.trim().length > 0 && !isEmailFormatValid) || emailTakenWarning ? 'has-error' : (isEmailValid && emailIsAvailable ? 'has-success' : '')}`}>
                <Mail size={18} className="field-icon" />
                <input
                  type="email"
                  required
                  maxLength={120}
                  placeholder="ejemplo@correo.com"
                  value={email}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEmail(val);
                    if (emailTakenWarning) setEmailTakenWarning(null);
                    setEmailIsAvailable(null);
                    if (emailRegex.test(val.trim())) {
                      handleCheckEmailAvailability(val);
                    }
                  }}
                  onBlur={() => {
                    setBuyerTouched((prev) => ({ ...prev, email: true }));
                    if (email.trim() && emailRegex.test(email.trim())) {
                      handleCheckEmailAvailability(email);
                    }
                  }}
                />
              </div>
              {buyerTouched.email && !email.trim() && (
                <small className="auth-field-error">
                  <AlertCircle size={13} /> El correo electrónico es obligatorio.
                </small>
              )}
              {email.trim().length > 0 && !isEmailFormatValid && (
                <small className="auth-field-error">
                  <AlertCircle size={13} /> Ingresa un correo electrónico válido (ej: nombre@correo.com).
                </small>
              )}
              {isCheckingEmail && (
                <small className="auth-field-hint">
                  <RefreshCw size={12} className="spin-icon" /> Comprobando disponibilidad...
                </small>
              )}
              {isEmailFormatValid && emailIsAvailable && !emailTakenWarning && (
                <small className="auth-field-success">
                  <Check size={13} /> Correo disponible
                </small>
              )}
              {emailTakenWarning && (
                <div className="auth-alert alert-error" style={{ margin: '6px 0 0', padding: '8px 12px' }}>
                  <AlertTriangle size={15} />
                  <span>
                    {emailTakenWarning}{' '}
                    <button
                      type="button"
                      className="link-btn"
                      style={{ color: '#991b1b', textDecoration: 'underline', fontWeight: 'bold' }}
                      onClick={() => { setErrorMessage(null); setStep('login_form'); }}
                    >
                      Iniciar Sesión
                    </button>
                  </span>
                </div>
              )}
            </div>

            <div className="form-group">
              <label>{esAutomotora ? 'Celular (opcional)' : 'Teléfono (opcional para envíos)'}</label>
              <input
                type="tel"
                maxLength={15}
                placeholder="+56 9 1234 5678"
                value={buyerPhone}
                onChange={(e) => setBuyerPhone(e.target.value.replace(/[^\d+ ]/g, ''))}
                onBlur={() => setBuyerTouched((prev) => ({ ...prev, phone: true }))}
              />
              {buyerPhone.trim().length > 0 && buyerPhone.replace(/\D/g, '').length < 8 && (
                <small className="auth-field-warning">
                  <AlertCircle size={13} /> Se recomienda ingresar el número completo (ej: +56 9 1234 5678).
                </small>
              )}
            </div>

            {!esAutomotora && <>
            <div className="form-grid-2">
              <div className="form-group">
                <label htmlFor="buyer-region">Región *</label>
                <select
                  id="buyer-region"
                  value={buyerRegionId}
                  onChange={(e) => { setBuyerRegionId(e.target.value); setBuyerComunaId(''); }}
                  required
                >
                  <option value="">{buyerRegiones.length ? 'Selecciona tu región' : 'Cargando regiones...'}</option>
                  {buyerRegiones.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="buyer-comuna">Comuna *</label>
                <select
                  id="buyer-comuna"
                  value={buyerComunaId}
                  onChange={(e) => setBuyerComunaId(e.target.value)}
                  disabled={!buyerRegionId}
                  required
                >
                  <option value="">{buyerRegionId ? 'Selecciona tu comuna' : 'Elige región primero'}</option>
                  {buyerComunas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label>Dirección de despacho *</label>
              <AddressAutocompleteInput
                value={buyerStreet}
                onChange={(valor) => {
                  setBuyerStreet(valor);
                  setBuyerTouched((prev) => ({ ...prev, address: true }));
                }}
                comuna={buyerComunaNombre}
                region={buyerRegionNombre}
                placeholder="Escribe tu calle y número"
                maxLength={160}
                onSelectLocation={completarUbicacionComprador}
                required
              />
              {buyerGeoError ? (
                <small className="auth-field-warning"><AlertCircle size={13} /> {buyerGeoError}</small>
              ) : isAddressValid ? (
                <small className="auth-address-hint is-ok">
                  <Check size={13} /> {buyerComunaNombre}{buyerRegionNombre ? `, ${buyerRegionNombre}` : ''}
                </small>
              ) : (
                <small className="auth-address-hint">
                  Elige tu región y comuna: las sugerencias de dirección se buscan dentro de esa comuna.
                </small>
              )}
            </div>
            </>}

            <div className="form-group">
              <label>Contraseña *</label>
              <div className={`input-with-icon ${(buyerTouched.password && !password) || (password.length > 0 && !isPasswordLengthValid) ? 'has-error' : (isPasswordLengthValid ? 'has-success' : '')}`}>
                <Lock size={18} className="field-icon" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  maxLength={32}
                  placeholder="Crea una contraseña segura (mín. 8 caracteres)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onBlur={() => setBuyerTouched((prev) => ({ ...prev, password: true }))}
                />
                <button
                  type="button"
                  className="btn-toggle-eye"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              {password.length > 0 && (
                <div className="password-strength-container">
                  <div className={`password-strength-meter strength-${passwordStrength.score}`}>
                    <div className="bar" />
                    <div className="bar" />
                    <div className="bar" />
                  </div>
                  <div className="password-strength-meta">
                    <small style={{ color: passwordStrength.color, fontWeight: 600 }}>
                      Seguridad: {passwordStrength.label}
                    </small>
                    <small className="char-counter">
                      {password.length}/8 mín.
                    </small>
                  </div>
                </div>
              )}

              {buyerTouched.password && !password && (
                <small className="auth-field-error">
                  <AlertCircle size={13} /> La contraseña es obligatoria.
                </small>
              )}
              {password.length > 0 && !isPasswordLengthValid && (
                <small className="auth-field-error">
                  <AlertCircle size={13} /> La contraseña debe tener al menos 8 caracteres (llevas {password.length}/8).
                </small>
              )}
              {isPasswordLengthValid && (
                <small className="auth-field-success">
                  <Check size={13} /> Longitud válida
                </small>
              )}
            </div>

            <CaptadorCodeField referral={captadorReferral} disabled={isSubmitting} variant="buyer" />

            {/* Aceptacion explicita: el backend la exige (`validarTerminos`) y la guarda
                en `accepts_terms` / `terms_accepted_at`. */}
            <label className="auth-terms">
              <input
                type="checkbox"
                checked={acceptsTerms}
                onChange={(e) => setAcceptsTerms(e.target.checked)}
              />
              <span>
                He leído y acepto los <a href={ROUTES.terms} target="_blank" rel="noreferrer">Términos y Condiciones</a>
                {' '}y la <a href={ROUTES.privacy} target="_blank" rel="noreferrer">Política de Privacidad</a>.
              </span>
            </label>

            {!isBuyerFormValid && (
              <div className="auth-validation-summary">
                {!isNameValid ? (
                  <span><AlertCircle size={13} /> Falta ingresar nombre y apellido</span>
                ) : !isEmailFormatValid ? (
                  <span><AlertCircle size={13} /> Falta ingresar un correo electrónico válido</span>
                ) : emailTakenWarning ? (
                  <span><AlertCircle size={13} /> El correo ya está registrado en RepuesTop</span>
                ) : !isDealerNameValid ? (
                  <span><AlertCircle size={13} /> Falta el nombre de tu automotora</span>
                ) : !esAutomotora && !isAddressValid ? (
                  <span><AlertCircle size={13} /> Falta tu región, comuna o dirección de despacho</span>
                ) : !isPasswordLengthValid ? (
                  <span><AlertCircle size={13} /> La contraseña debe tener al menos 8 caracteres ({password.length}/8)</span>
                ) : !acceptsTerms ? (
                  <span><AlertCircle size={13} /> Debes aceptar los Términos y Condiciones</span>
                ) : null}
              </div>
            )}

            <div className="auth-action-row gap-2">
              <button
                type="button"
                className="btn-auth-secondary"
                onClick={() => setStep(isRegistrationFlow ? 'select_role' : 'login_form')}
              >
                <ArrowLeft size={16} />
                <span>{isRegistrationFlow ? 'Cambiar tipo de cuenta' : 'Volver al Login'}</span>
              </button>

              <button
                type="submit"
                className="btn-auth-primary"
                disabled={isSubmitting || !isBuyerFormValid}
                title={!isBuyerFormValid ? "Completa todos los campos obligatorios para activar este botón" : undefined}
              >
                {isSubmitting ? (
                  <span>Registrando...</span>
                ) : (
                  <>
                    <UserPlus size={18} />
                    <span>Crear Mi Cuenta</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* STEP 4: REGISTER EMAIL VERIFICATION */}
        {step === 'register_verify_email' && (
          <form onSubmit={handleVerifyRegisterCode} className="auth-modal-body">
            <div className="form-group">
              <label>Código de verificación (6 dígitos) *</label>
              <div className="input-with-icon">
                <ShieldCheck size={18} className="field-icon" />
                <input
                  type="text"
                  required
                  autoFocus
                  maxLength={6}
                  placeholder="000000"
                  value={registerVerifyCode}
                  onChange={(e) => setRegisterVerifyCode(e.target.value.replace(/\D/g, ''))}
                  style={{ letterSpacing: '4px', fontSize: '18px', fontWeight: 'bold', textAlign: 'center' }}
                />
              </div>
              <small className="auth-address-hint">Revisa también tu carpeta de spam o promociones.</small>
            </div>

            <div className="form-secondary-actions" style={{ justifyContent: 'space-between', alignItems: 'center', marginTop: '2px' }}>
              <button
                type="button"
                className="link-btn"
                onClick={handleResendRegisterCode}
                disabled={registerCooldown > 0 || isResendingRegisterCode}
              >
                {isResendingRegisterCode ? (
                  <><RefreshCw size={12} className="spin-icon" /> Reenviando...</>
                ) : registerCooldown > 0 ? (
                  `Reenviar código en ${registerCooldown}s`
                ) : (
                  '¿No recibiste el código? Reenviar'
                )}
              </button>
            </div>

            <div className="auth-action-row gap-2">
              <button
                type="button"
                className="btn-auth-secondary"
                onClick={() => { setErrorMessage(null); setSuccessMessage(null); setStep(verifyFromLogin ? 'login_form' : 'register_buyer'); }}
              >
                <ArrowLeft size={16} />
                <span>{verifyFromLogin ? 'Volver' : 'Volver a Editar'}</span>
              </button>

              <button
                type="submit"
                className="btn-auth-primary"
                disabled={isSubmitting || registerVerifyCode.trim().length !== 6}
              >
                {isSubmitting ? (
                  <span>Verificando...</span>
                ) : (
                  <>
                    <CheckCircle2 size={18} />
                    <span>Activar Cuenta</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
