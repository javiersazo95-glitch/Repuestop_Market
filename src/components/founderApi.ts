import { API_URL, GOOGLE_CLIENT_ID } from './founderConfig';

/* ------------------------------------------------------------------ *
 * Tipos
 * ------------------------------------------------------------------ */

export type UbicacionOption = { id: string; nombre: string };

export type DireccionPayload = {
  comunaId: number;
  calleYNumero: string;
  codigoPostal?: string;
};

export type SellerRegistrationPayload = {
  responsibleName: string;
  cargo: string;
  email: string;
  phone: string;
  password?: string;
  authProvider: 'EMAIL_PASSWORD' | 'GOOGLE';
  idToken?: string;
  userProfileUrl?: string;
  storeName: string;
  taxId: string;
  giro: string;
  direccion: DireccionPayload;
  hours?: string;
  shippingMethods?: string;
  /** Mínimo de despacho en pesos (22-nov); sin él la tienda despacha sin mínimo. */
  minimoDespacho?: number;
  /** La tienda declara si vende repuestos usados o reacondicionados (23-nov). */
  vendeUsados?: boolean;
  specialistBrandIds?: number[];
  /** Plan de tienda elegido en la fase 1; sin él el servidor asigna el primero que se vende. */
  planCodigo?: string;
  referral?: string;
  referralChannel?: 'CASA_REPUESTOS';
  acceptsTerms: boolean;
  /** Version de los terminos aceptados (LEGAL_VERSION_CODE), para el registro append-only de RT_aceptacion_terminos. */
  termsVersion?: string;
  /** Le dice al backend que esta tienda se postuló desde la web, para enrutar bien el correo de resultado de verificación. */
  origin: 'SITIO_WEB';
};

export type EmailVerificationPending = {
  pendingEmailVerification: true;
  email: string;
  message: string;
};

export type RegistrationResponse = {
  token: string;
  tokenType: string;
  sellerId: string;
  responsibleName: string;
  storeName: string;
  founder: boolean;
  status: string;
  [key: string]: unknown;
};

export type RegistrationResult = EmailVerificationPending | RegistrationResponse;

export function isPendingVerification(r: RegistrationResult): r is EmailVerificationPending {
  return (r as EmailVerificationPending).pendingEmailVerification === true;
}

export type VerificacionResponse = {
  verificationId: string;
  proveedorId: string;
  representativeDocument: string | null;
  inicioActividadesDoc: string | null;
  patenteDoc: string | null;
  boletaFacturaDoc: string | null;
  /** Certificado de cumplimiento tributario del SII (Res. 168/2025). */
  certificadoCumplimientoDoc?: string | null;
  /** Cuando la tienda declaro ser contribuyente de IVA; null si no lo ha hecho. */
  declaracionIvaAt?: string | null;
  websiteOrSocialUrl: string | null;
  instagramUrl?: string | null;
  facebookUrl?: string | null;
  tiktokUrl?: string | null;
  reviewStatus: string | null;
  reviewNotes: string | null;
  submittedAt: string | null;
};

/* ------------------------------------------------------------------ *
 * HTTP helper
 * ------------------------------------------------------------------ */

/** Error de API con status HTTP + código (`ApiErrorDTO.error`, ej. "DUPLICATE_RESOURCE") para poder ramificar sin parsear texto. */
export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/** Tope de espera, igual que el de `fetchApi`. Sin esto una respuesta que nunca llega dejaba el formulario de `/vender` en "enviando" para siempre. */
const TIMEOUT_MS = 15000;

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      // Respeta un signal propio si quien llama ya trajo el suyo (una subida de
      // documentos necesita mas de 15s).
      signal: init.signal ?? AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e: any) {
    if (e?.name === 'TimeoutError' || e?.name === 'AbortError') {
      throw new ApiError('El servidor tardó demasiado en responder. Intenta nuevamente.', 0);
    }
    throw new ApiError('No pudimos conectar con el servidor. Revisa tu conexión.', 0);
  }
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const message =
      (data && (data.message || data.detail)) ||
      (typeof data === 'string' && data) ||
      'No pudimos completar la solicitud. Intenta nuevamente.';
    throw new ApiError(message, res.status, data?.error);
  }
  return data as T;
}

/* ------------------------------------------------------------------ *
 * Registro
 * ------------------------------------------------------------------ */

export function registerSeller(payload: SellerRegistrationPayload): Promise<RegistrationResult> {
  return request<RegistrationResult>('/auth/register/seller', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function validateReferral(value: string): Promise<{ valido: boolean; codigo?: string; captadorAlias?: string }> {
  return request(`/referrals/validate?value=${encodeURIComponent(value)}`);
}

export function verifyRegistrationCode(email: string, code: string): Promise<RegistrationResponse> {
  return request<RegistrationResponse>('/auth/register/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, code }),
  });
}

export function resendRegistrationCode(email: string): Promise<{ message: string }> {
  return request('/auth/register/resend-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
}

/* ------------------------------------------------------------------ *
 * Geografía (público) — necesitamos comunaId real desde el backend
 * ------------------------------------------------------------------ */

export function fetchPaises(): Promise<UbicacionOption[]> {
  return request<UbicacionOption[]>('/geografia/paises');
}

export function fetchRegiones(paisId: string): Promise<UbicacionOption[]> {
  return request<UbicacionOption[]>(`/geografia/paises/${encodeURIComponent(paisId)}/regiones`);
}

export function fetchComunas(regionId: string): Promise<UbicacionOption[]> {
  return request<UbicacionOption[]>(`/geografia/regiones/${encodeURIComponent(regionId)}/comunas`);
}

/* ------------------------------------------------------------------ *
 * Catálogo de Marcas de Vehículo
 * ------------------------------------------------------------------ */

export type VehicleBrandOption = { id: number; nombre: string };

export function fetchVehicleBrands(): Promise<VehicleBrandOption[]> {
  return request<VehicleBrandOption[]>('/catalogos/inventario/marcas-vehiculo');
}

/* ------------------------------------------------------------------ *
 * Verificación de tienda (documentos) — requiere Bearer
 * ------------------------------------------------------------------ */

export type VerificacionFiles = {
  representativeDocument?: File | null;
  inicioActividadesDoc?: File | null;
  patenteDoc?: File | null;
  boletaFacturaDoc?: File | null;
  certificadoCumplimientoDoc?: File | null;
  /** La tienda declara ser contribuyente de IVA. La IP y la fecha las toma el servidor. */
  declaraContribuyenteIva?: boolean;
  websiteOrSocialUrl?: string;
  /** Redes sociales: vacía la quita del perfil; sin enviar, no cambia. */
  instagramUrl?: string;
  facebookUrl?: string;
  tiktokUrl?: string;
  mensaje?: string;
};

export function uploadVerificacion(
  sellerId: string,
  token: string,
  files: VerificacionFiles,
): Promise<VerificacionResponse> {
  const form = new FormData();
  if (files.representativeDocument) form.append('representativeDocument', files.representativeDocument);
  if (files.inicioActividadesDoc) form.append('inicioActividadesDoc', files.inicioActividadesDoc);
  if (files.patenteDoc) form.append('patenteDoc', files.patenteDoc);
  if (files.boletaFacturaDoc) form.append('boletaFacturaDoc', files.boletaFacturaDoc);
  if (files.certificadoCumplimientoDoc) form.append('certificadoCumplimientoDoc', files.certificadoCumplimientoDoc);
  if (files.declaraContribuyenteIva) form.append('declaraContribuyenteIva', 'true');
  if (files.websiteOrSocialUrl) form.append('websiteOrSocialUrl', files.websiteOrSocialUrl);
  if (files.instagramUrl !== undefined) form.append('instagramUrl', files.instagramUrl);
  if (files.facebookUrl !== undefined) form.append('facebookUrl', files.facebookUrl);
  if (files.tiktokUrl !== undefined) form.append('tiktokUrl', files.tiktokUrl);
  if (files.mensaje) form.append('mensaje', files.mensaje);

  return request<VerificacionResponse>(`/proveedores/${encodeURIComponent(sellerId)}/verificacion`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
    // Hasta cuatro documentos en una sola peticion: los 15s por defecto se quedan cortos,
    // igual que en las subidas de imagen que pasan por fetchApi.
    signal: AbortSignal.timeout(60000),
  });
}

/* ------------------------------------------------------------------ *
 * Retomar postulación (correo/RUT con solicitud en curso)
 * ------------------------------------------------------------------ */

export type SellerSession = {
  token: string;
  sellerId: string;
  storeName: string;
  founder: boolean;
  sellerBlocked: boolean;
  sellerBlockReason?: string | null;
  /** Respuesta completa del login, para dejar la sesión iniciada en todo el sitio (`adoptSession`). */
  authResponse?: unknown;
};

function extractSellerSession(data: any): SellerSession {
  return {
    authResponse: data,
    token: data.token,
    sellerId: data.sellerId,
    storeName: data.storeName,
    founder: Boolean(data.founder),
    sellerBlocked: Boolean(data.sellerBlocked),
    sellerBlockReason: data.sellerBlockReason ?? null,
  };
}

/** Login normal por correo. Falla con ApiError si la cuenta no existe, la clave es incorrecta o el correo no está verificado. */
export async function loginSeller(email: string, password: string): Promise<SellerSession> {
  const data = await request<any>('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, authProvider: 'EMAIL_PASSWORD' }),
  });
  return extractSellerSession(data);
}

/** Login por el RUT de la tienda en vez del correo — para cuando el vendedor no recuerda con qué correo se registró. */
export async function loginSellerByTaxId(taxId: string, password: string): Promise<SellerSession> {
  const data = await request<any>('/auth/login-by-taxid', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ taxId, password }),
  });
  return extractSellerSession(data);
}

/** Login con Google: si ya existe una cuenta con ese correo, retorna la sesión directamente (sirve para retomar). */
export async function loginSellerWithGoogle(idToken: string): Promise<SellerSession> {
  const data = await request<any>('/auth/google', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
  });
  return extractSellerSession(data);
}

/**
 * El endpoint responde SOLO `{found}`.
 *
 * `maskedEmail` y `authProvider` se quitaron del tipo a proposito (SEC-MARKET-015). El servidor
 * sigue declarandolos en su DTO como `null` para no romper clientes viejos, pero declararlos aqui
 * invita a volver a leerlos, que es lo que dejo muerto el reingreso cuando el servidor dejo de
 * poblarlos. El RUT chileno es secuencial, asi que con esos dos campos el padron completo de
 * tiendas era enumerable con correo parcial y metodo de registro.
 */
export type SellerLookup = { found: boolean };

/** Búsqueda pública y de solo lectura por RUT: confirma únicamente si ese RUT ya tiene tienda, para ofrecer "retomar postulación". */
export function lookupSellerByTaxId(taxId: string): Promise<SellerLookup> {
  return request<SellerLookup>(`/auth/seller-lookup?taxId=${encodeURIComponent(taxId)}`);
}

export type EmailCheck = {
  exists: boolean;
  isApproved: boolean;
  status: string | null;
  role: string | null;
  message: string | null;
};

/** Verificación rápida de disponibilidad de correo (sin crear nada), para avisar de inmediato si ya está registrado. */
export function checkEmailAvailability(email: string): Promise<EmailCheck> {
  return request<EmailCheck>(`/auth/check-email?email=${encodeURIComponent(email)}`);
}

/** Estado de la verificación documental. `null` si el vendedor todavía no sube documentos (404 del backend). */
export async function fetchVerificacionStatus(sellerId: string, token: string): Promise<VerificacionResponse | null> {
  try {
    return await request<VerificacionResponse>(`/proveedores/${encodeURIComponent(sellerId)}/verificacion`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

/**
 * Envía un código de recuperación. Con rol PROVEEDOR el backend espera el RUT de la tienda en
 * el campo `email` (resuelve por `findByTaxId`), así que el request NO cambia.
 *
 * Devuelve `{ message, solicitudId }`. Antes declaraba `email` y el backend mandaba el correo
 * real del titular a cambio de un RUT: los RUT chilenos son secuenciales, así que eso exponía
 * el correo de cualquier vendedor sin prueba de posesión (SEC-MARKET-016 / SEC-BACKEND-125).
 */
export function sendSellerRecoverCode(taxId: string): Promise<{ message: string; solicitudId: string }> {
  return request('/auth/recover-password/send-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: taxId, rol: 'PROVEEDOR' }),
  });
}

/** El token es base64 url-safe y distingue mayúsculas: se manda tal cual, sin normalizar. */
export function verifySellerRecoverCode(solicitudId: string, code: string): Promise<{ message: string }> {
  return request('/auth/recover-password/verify-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ solicitudId, rol: 'PROVEEDOR', code }),
  });
}

export function resetSellerPassword(solicitudId: string, code: string, newPassword: string): Promise<{ message: string }> {
  return request('/auth/recover-password/reset', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ solicitudId, rol: 'PROVEEDOR', code, newPassword }),
  });
}

/* ------------------------------------------------------------------ *
 * Google Identity Services
 * ------------------------------------------------------------------ */

export const googleEnabled = Boolean(GOOGLE_CLIENT_ID);

export type GoogleProfile = { idToken: string; email: string; name: string; picture?: string };

let gisPromise: Promise<void> | null = null;

function loadGoogleIdentity(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Sin ventana'));
  if ((window as any).google?.accounts?.id) return Promise.resolve();
  if (gisPromise) return gisPromise;
  gisPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('No se pudo cargar Google Sign-In'));
    document.head.appendChild(script);
  });
  return gisPromise;
}

/**
 * Decodifica de forma defensiva la carga útil (payload) de un token JWT sin usar la función obsoleta escape().
 * Retorna un objeto vacío si el token no es válido o contiene formato incorrecto.
 */
function decodeJwt(token: string): Record<string, any> {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return {};
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const paddedBase64 = base64.padEnd(base64.length + (4 - (base64.length % 4)) % 4, '=');
    const jsonPayload = decodeURIComponent(
      atob(paddedBase64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return {};
  }
}

/** Monta el botón oficial de Google en `container` e invoca `onCredential` con el id_token crudo cada vez que el usuario elige una cuenta. */
async function mountGoogleButton(
  container: HTMLElement,
  onCredential: (idToken: string) => void,
  onError?: (message: string) => void,
  buttonText: 'continue_with' | 'signin_with' = 'continue_with',
): Promise<void> {
  if (!googleEnabled) return;
  try {
    await loadGoogleIdentity();
    const google = (window as any).google;
    google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: (resp: { credential: string }) => onCredential(resp.credential),
    });
    container.innerHTML = '';
    google.accounts.id.renderButton(container, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: buttonText,
      shape: 'pill',
      logo_alignment: 'center',
      width: container.clientWidth || 360,
      locale: 'es',
    });
  } catch (e: any) {
    onError?.(e?.message || 'No se pudo iniciar Google Sign-In');
  }
}

/**
 * Renderiza el botón oficial de Google dentro de `container` para prellenar el formulario de registro.
 * `onProfile` recibe el id_token + datos decodificados (no autentica todavía; eso ocurre al enviar el registro).
 */
export function renderGoogleButton(
  container: HTMLElement,
  onProfile: (profile: GoogleProfile) => void,
  onError?: (message: string) => void,
): Promise<void> {
  return mountGoogleButton(container, (idToken) => {
    try {
      const claims = decodeJwt(idToken);
      onProfile({
        idToken,
        email: claims.email,
        name: claims.name || `${claims.given_name ?? ''} ${claims.family_name ?? ''}`.trim(),
        picture: claims.picture,
      });
    } catch {
      onError?.('No pudimos leer tu cuenta de Google.');
    }
  }, onError);
}

/**
 * Renderiza el botón de Google para RETOMAR una postulación: autentica de inmediato contra
 * `/auth/google`. Si no existe una cuenta RepuesTop con ese correo, informa un error claro
 * en vez de crear una cuenta nueva silenciosamente.
 */
export function renderGoogleResumeButton(
  container: HTMLElement,
  onSession: (session: SellerSession) => void,
  onError: (message: string) => void,
): Promise<void> {
  return mountGoogleButton(container, (idToken) => {
    loginSellerWithGoogle(idToken)
      .then(onSession)
      .catch((e: any) => {
        if (e instanceof ApiError && e.status === 404) {
          onError('No encontramos una tienda RepuesTop asociada a esa cuenta de Google.');
        } else {
          onError(e?.message || 'No pudimos iniciar sesión con Google.');
        }
      });
  }, onError, 'signin_with');
}
