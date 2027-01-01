import { avisarSiEsLimite } from '../utils/limitePlan';
import { avisarGuardado } from '../utils/permisosTienda';
import { fijarPlanes } from '../utils/planesServidor';
import { LEGAL_VERSION_CODE } from '../data/legalTexts';
import { compressImageFile } from '../utils/imageCompression';
import { origenParaRegistro } from '../utils/origenVisita';
// La URL base vive en un modulo aparte porque founderApi.ts tambien la necesita y antes
// cada uno resolvia la suya, con fallbacks que apuntaban a ambientes distintos.
import { API_BASE_URL, apiOrigin } from './apiBaseUrl';

// Registros antiguos guardaron la URL ABSOLUTA del backend que subio el archivo,
// asi que una foto cargada contra un backend local o de otro ambiente apunta a
// ese host y no se ve desde otra build (y si el host quedo en http://, el
// navegador la bloquea por contenido mixto). Del proxy propio solo importa la
// ruta. Contraparte de `resolveImageUri()` en `mobile/utils/images.ts` y de
// `TallerPerfilService.normalizarRutaImagen()`, que arregla el dato en el origen.
const PROXY_ABSOLUTE_URL = /^https?:\/\/[^/]+(\/api\/v1\/uploads\/.*)$/i;

// El backend persiste rutas de R2 como `/api/v1/uploads/...`. En desarrollo el
// marketplace vive en otro origen (Vite), por eso las convertimos en URLs de la
// API antes de entregarlas a un <img>. Las URLs externas y data/blob se preservan.
export function resolveMediaUrl(value) {
  if (!value || typeof value !== 'string') return value || null;

  const legacyProxyPath = value.match(PROXY_ABSOLUTE_URL);
  if (legacyProxyPath) return `${apiOrigin()}${legacyProxyPath[1]}`;

  if (/^(https?:|data:|blob:)/i.test(value)) return value;
  return `${apiOrigin()}${value.startsWith('/') ? value : `/${value}`}`;
}

/**
 * Inverso de `resolveMediaUrl`: deja la ruta relativa que guarda el backend.
 *
 * Lo que se muestra en pantalla es la URL absoluta que arma `resolveMediaUrl`,
 * pero al reenviarla en un PUT quedaria persistida con el origen de este
 * ambiente; un anuncio editado en local terminaria apuntando a localhost en
 * produccion. Las URLs externas (http de otro dominio, data:, blob:) se dejan
 * intactas: no son del proxy de archivos.
 */
export function toMediaPath(value) {
  if (!value || typeof value !== 'string') return null;
  const proxyPath = value.match(PROXY_ABSOLUTE_URL);
  if (proxyPath) return proxyPath[1];
  return value.startsWith(apiOrigin()) ? value.slice(apiOrigin().length) : value;
}

/**
 * Custom error class for API errors
 */
export class ApiError extends Error {
  constructor(message, status, data = null, options = {}) {
    super(message, options);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

let refreshPromise = null;

/**
 * Renueva la sesión enviando el JWT actual a POST /auth/refresh.
 * Garantiza una sola petición concurrente (single flight) para múltiples llamadas simultáneas.
 */
export async function refreshSessionApi(currentJwt) {
  const tokenToRefresh = currentJwt || localStorage.getItem('repuestop_token');
  if (!tokenToRefresh) return null;

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: tokenToRefresh, refreshToken: tokenToRefresh }),
        });

        if (!response.ok) {
          if ([400, 401, 403].includes(response.status)) {
            localStorage.removeItem('repuestop_token');
            window.dispatchEvent(new CustomEvent('repuestop:session_expired'));
            return null;
          }
          return null;
        }

        const data = await response.json();
        if (data && data.token) {
          localStorage.setItem('repuestop_token', data.token);
          window.dispatchEvent(new CustomEvent('repuestop:token_refreshed', { detail: data }));
          return data.token;
        }
        return null;
      } catch (err) {
        console.warn('Error intentando renovar sesión:', err);
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
}

/**
 * Generic fetch wrapper for backend endpoints
 */
export async function fetchApi(endpoint, options = {}) {
  // `anonymous`: endpoints publicos que se consultan solos (config del mantenedor). Sin token,
  // un JWT vencido no dispara el refresh de sesion ni el aviso de "sesion expirada".
  const token = options.anonymous ? null : localStorage.getItem('repuestop_token');
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  
  const isCustomSignal = Boolean(options.signal);
  const signal = options.signal ?? (typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(15000) : undefined);

  const requestId = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `req-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    'X-Request-Id': requestId,
    // Identifica al cliente ante el backend (contrato del mantenedor, seccion 6.6). Solo `app`
    // cambia comportamiento hoy (`ClientOriginFilter`: retorno de Flow al deep link); `market`
    // deja el origen explicito en los logs. CORS ya admite cualquier cabecera.
    'X-Client': 'market',
    ...options.headers,
  };

  const config = {
    credentials: 'include',
    ...options,
    headers,
    ...(signal ? { signal } : {}),
  };

  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;

  try {
    const response = await fetch(url, config);

    // Respuestas binarias (PDF). `fetchApi` lee texto cuando no es JSON, y eso corrompe
    // un binario: se devuelve el Blob antes de tocar el cuerpo. Si la respuesta no es OK
    // se sigue de largo para que el error se parsee y se maneje como cualquier otro.
    if (options.asBlob && response.ok) {
      return await response.blob();
    }

    const contentType = response.headers.get('content-type');
    let data = null;

    if (contentType && contentType.includes('application/json')) {
      data = await response.json();
    } else {
      data = await response.text();
    }

    if (!response.ok) {
      // Si recibimos 401 y hay token, intentamos renovar con POST /auth/refresh
      // (siempre que la llamada no provenga del grupo /auth/ ni sea un reintento previo).
      if (response.status === 401 && token && !endpoint.includes('/auth/') && !options._retry) {
        const newToken = await refreshSessionApi(token);
        if (newToken) {
          return fetchApi(endpoint, { ...options, _retry: true });
        }
      }

      if (response.status === 401 && token && !endpoint.includes('/auth/login')) {
        window.dispatchEvent(new CustomEvent('repuestop:unauthorized'));
      }
      // Los 4xx son errores de negocio y su mensaje esta escrito para el usuario
      // ("No hay stock suficiente"), asi que se muestra tal cual. Los 5xx NO: ahi el
      // backend puede devolver el texto de una excepcion con nombres de tabla, de
      // restriccion o una traza, y eso termina pintado en la pantalla del comprador.
      // Para esos se usa un texto propio y el detalle queda en `data` para el log.
      const esFalloDelServidor = response.status >= 500;
      const errorMessage = esFalloDelServidor
        ? 'El servidor no pudo procesar la solicitud. Intenta nuevamente en unos minutos.'
        : (typeof data === 'object' && (data?.message || data?.error))
          || (typeof data === 'string' && data)
          || `Error HTTP ${response.status}`;
      avisarSiEsLimite(options.method, response.status, data);
      throw new ApiError(errorMessage, response.status, data);
    }

    if (!['', 'GET'].includes(String(options.method || '').toUpperCase())) avisarGuardado();
    return data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (isCustomSignal && error.name === 'AbortError') {
      throw error;
    }
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      throw new ApiError(
        'La petición al servidor ha superado el tiempo límite de espera (15s).',
        0,
        null,
        { cause: error }
      );
    }
    // Network or connection error
    throw new ApiError(
      'No se pudo conectar con el servidor backend. Por favor verifica tu conexión.',
      0,
      null,
      { cause: error }
    );
  }
}

/**
 * Auth API endpoints
 */
export async function loginApi({ email, password, reactivateAccount, acceptsTerms }) {
  return fetchApi('/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: email.trim(),
      password,
      authProvider: 'EMAIL_PASSWORD',
      reactivateAccount: Boolean(reactivateAccount),
      acceptsTerms: Boolean(acceptsTerms),
    }),
  });
}

/**
 * Login de la tienda con su RUT en vez del correo (igual que la app): para cuando el vendedor no
 * recuerda con qué correo se registró. Responde lo mismo que `/auth/login`.
 */
export async function loginByTaxIdApi({ taxId, password }) {
  return fetchApi('/auth/login-by-taxid', {
    method: 'POST',
    body: JSON.stringify({ taxId: String(taxId || '').trim(), password }),
  });
}

export async function loginGoogleApi({ idToken, reactivateAccount, acceptsTerms }) {
  return fetchApi('/auth/google', {
    method: 'POST',
    body: JSON.stringify({
      idToken,
      reactivateAccount: Boolean(reactivateAccount),
      acceptsTerms: Boolean(acceptsTerms),
    }),
  });
}

/**
 * Registro de comprador. El contrato del backend (`validarComprador` en AuthService)
 * exige firstName, lastName, email, password, `direccion` con comunaId y calleYNumero, y
 * `acceptsTerms` en true. Mandaba `userName` y ningun otro de esos campos, asi que el
 * registro fallaba con 400 antes de llegar al servidor de correo.
 */
export async function registerBuyerApi(buyerData) {
  const nombreCompleto = String(buyerData.name || buyerData.userName || '').trim();
  const partes = nombreCompleto.split(/\s+/);
  const authProvider = buyerData.authProvider || 'EMAIL_PASSWORD';

  // Con `dealerName` la cuenta nace como automotora: el mismo registro más el nombre de su negocio.
  const dealerName = buyerData.dealerName?.trim();
  return fetchApi(dealerName ? '/auth/register/dealer' : '/auth/register/buyer', {
    method: 'POST',
    body: JSON.stringify({
      ...(dealerName ? { dealerName } : {}),
      email: buyerData.email.trim(),
      password: buyerData.password || '',
      firstName: buyerData.firstName || partes[0] || '',
      lastName: buyerData.lastName || partes.slice(1).join(' ') || '',
      // Nulo y no cadena vacia cuando no hay telefono: es opcional, y `Usuario.telefono`
      // guardaba "" en vez de null, con lo que "no tiene telefono" dejaba de ser
      // distinguible mirando el campo. Se vio en el primer alta con Google.
      phone: buyerData.phone?.trim() || null,
      authProvider,
      // Con Google el backend NO se fia del correo del formulario: lo saca del
      // idToken que verifica el mismo (`resolverEmailVerificado`), para que nadie
      // registre una cuenta con un correo ajeno. Sin este campo el alta falla.
      idToken: buyerData.idToken || null,
      userProfileUrl: buyerData.userProfileUrl || null,
      acceptsTerms: buyerData.acceptsTerms === true,
      // Codigo de captador opcional; el backend lo valida y rechaza uno inexistente.
      referral: buyerData.referral?.trim().toUpperCase() || null,
      referralChannel: buyerData.referral ? 'WEB' : null,
      termsVersion: LEGAL_VERSION_CODE,
      // El alta con Google puede venir SIN direccion, y entonces hay que MANDARLA
      // NULA: `validarComprador()` solo se salta la validacion cuando el campo
      // llega nulo, asi que un objeto con calle vacia y comuna nula —que es lo
      // que se enviaba siempre— hace fallar el registro igual que antes.
      direccion: buyerData.direccion?.comunaId
        ? {
          calleYNumero: buyerData.direccion.calleYNumero || '',
          comunaId: Number(buyerData.direccion.comunaId),
          codigoPostal: buyerData.direccion.codigoPostal || '',
        }
        : null,
    }),
  });
}

/**
 * Plan que la tienda eligio en la pagina de beneficios («Elegir Medio» lleva a `?plan=MEDIO`). Se guarda en la
 * sesion del navegador para que sobreviva a la navegacion hasta el registro; el servidor valida que se venda.
 */
function planElegidoEnLaUrl() {
  if (typeof window === 'undefined') return undefined;
  try {
    const plan = new URLSearchParams(window.location.search).get('plan');
    if (plan && /^[A-Za-z0-9_]{1,30}$/.test(plan)) window.sessionStorage.setItem('rt_plan_elegido', plan.toUpperCase());
    return window.sessionStorage.getItem('rt_plan_elegido') || undefined;
  } catch {
    return undefined;
  }
}
planElegidoEnLaUrl();

export async function registerSellerApi(sellerData) {
  return fetchApi('/auth/register/seller', {
    method: 'POST',
    body: JSON.stringify({
      ...origenParaRegistro(),
      planCodigo: sellerData.planCodigo || planElegidoEnLaUrl(),
      email: sellerData.email.trim(),
      password: sellerData.password,
      userName: sellerData.userName || sellerData.nombreTienda,
      storeName: sellerData.storeName || sellerData.nombreTienda,
      taxId: sellerData.taxId || sellerData.rutEmpresa,
      phone: sellerData.phone || sellerData.telefono,
      region: sellerData.region || 'Región Metropolitana',
      comuna: sellerData.comuna || sellerData.ciudad,
      address: sellerData.address || '',
      shippingMethods: sellerData.shippingMethods || 'Starken, Chilexpress, Retiro en Tienda',
      specialistBrandIds: sellerData.specialistBrandIds || undefined,
      authProvider: 'EMAIL_PASSWORD',
    }),
  });
}

// Anónimos: es el código de una cuenta nueva, y un 401 con otra sesión abierta la cerraría.
export async function verifyRegisterEmailApi(email, code) {
  return fetchApi('/auth/register/verify-email', {
    method: 'POST',
    anonymous: true,
    body: JSON.stringify({
      email: String(email || '').trim().toLowerCase(),
      code: String(code || '').trim(),
    }),
  });
}

export async function resendRegisterCodeApi(email) {
  return fetchApi('/auth/register/resend-code', {
    method: 'POST',
    anonymous: true,
    body: JSON.stringify({
      email: String(email || '').trim().toLowerCase(),
    }),
  });
}

export async function getRecentSellersApi() {
  return fetchApi('/auth/recent-sellers', {
    method: 'GET',
  });
}

/**
 * Envía un código de 6 dígitos al correo registrado para iniciar la recuperación de contraseña.
 * @param {string} email Correo electrónico (o RUT en caso de tienda)
 * @param {string} [rol] 'CLIENTE' o 'PROVEEDOR'
 */
/**
 * Pide el codigo de recuperacion. Devuelve `{ message, solicitudId }`; el `solicitudId` es
 * lo que hay que guardar y pasar a verify-code y reset. YA NO devuelve el correo del
 * titular. El `message` del backend es deliberadamente condicional ("si el identificador
 * esta registrado"): cualquier texto que distinga "existe" de "no existe" reabre el
 * oraculo de enumeracion por RUT.
 */
export async function recoverPasswordSendCodeApi(email, rol = 'CLIENTE') {
  return fetchApi('/auth/recover-password/send-code', {
    method: 'POST',
    body: JSON.stringify({
      email: String(email || '').trim().toLowerCase(),
      rol: rol || 'CLIENTE',
    }),
  });
}

/**
 * Valida el codigo de 6 digitos contra la SOLICITUD, no contra un correo.
 *
 * `solicitudId` es el identificador opaco que devuelve `send-code` (SEC-BACKEND-125 /
 * SEC-MARKET-016). Antes se mandaba el correo del titular, que el backend devolvia a cambio
 * de un RUT: como los RUT chilenos son secuenciales, eso entregaba el correo de cualquier
 * vendedor sin prueba de posesion.
 *
 * OJO: al token NO se le aplica `.toLowerCase()`. Es base64 url-safe y distingue
 * mayusculas; normalizarlo lo vuelve irresoluble y el backend responde "codigo invalido o
 * expiro", que apunta al lado equivocado del problema.
 *
 * `rol` se sigue mandando: el backend lo valida contra la cuenta resuelta.
 */
export async function recoverPasswordVerifyCodeApi(solicitudId, code, rol = 'CLIENTE') {
  return fetchApi('/auth/recover-password/verify-code', {
    method: 'POST',
    body: JSON.stringify({
      solicitudId: String(solicitudId || ''),
      code: String(code || '').trim(),
      rol: rol || 'CLIENTE',
    }),
  });
}

/**
 * Restablece la contraseña del usuario tras validar el código.
 */
export async function recoverPasswordResetApi(solicitudId, code, newPassword, rol = 'CLIENTE') {
  return fetchApi('/auth/recover-password/reset', {
    method: 'POST',
    body: JSON.stringify({
      solicitudId: String(solicitudId || ''),
      code: String(code || '').trim(),
      newPassword: String(newPassword || ''),
      rol: rol || 'CLIENTE',
    }),
  });
}

/** Crea la contraseña con el enlace de soporte. Sin sesión: la credencial es el token, que va en el cuerpo. */
export async function restablecerClavePorEnlaceApi(token, password) {
  return fetchApi('/auth/password/restablecer-enlace', { method: 'POST', anonymous: true, body: JSON.stringify({ token, password }) });
}

/**
 * Verificación rápida de disponibilidad de correo antes de crear cuenta.
 * @returns {Promise<{exists: boolean, provider?: string, role?: string}>}
 */
export async function checkEmailAvailabilityApi(email) {
  const trimmed = String(email || '').trim().toLowerCase();
  return fetchApi(`/auth/check-email?email=${encodeURIComponent(trimmed)}`, {
    method: 'GET',
  });
}

/**
 * Estado de bloqueo de la tienda. Es la UNICA fuente de verdad que sobrevive a un
 * refresco: `GET /users/perfil` (PerfilUsuarioDTO) no trae ningun campo de bloqueo y
 * pisa el `user` completo al montar, asi que el `sellerBlocked` del login se pierde.
 *
 * Devuelve `{ sellerBlocked, blockReason }`. El backend lo marca por dos vias:
 * `proveedor.status` en 'suspended'/'rejected', o una mediacion con
 * `cuentaBloqueada = true` (de ahi sale el motivo).
 */
export async function getSellerAccountStatusApi(proveedorId, { signal } = {}) {
  return fetchApi(`/proveedores/${proveedorId}/estado-cuenta`, {
    method: 'GET',
    signal,
  });
}

/**
 * Envía solicitud de revisión cuando la cuenta del vendedor está bloqueada.
 */
export async function requestBlockedAccountReviewApi(proveedorId, { mensaje, contactoAlternativo } = {}) {
  const finalMessage = [mensaje, contactoAlternativo ? `Contacto alternativo: ${contactoAlternativo}` : '']
    .filter(Boolean)
    .join(' | ');
  return fetchApi(`/proveedores/${proveedorId}/cuenta-bloqueada/solicitud-revision`, {
    method: 'POST',
    body: JSON.stringify({ mensaje: finalMessage || 'Solicito revisión de cuenta bloqueada' }),
  });
}

/**
 * Contraparte de getSellerAccountStatusApi para el lado comprador. Devuelve
 * `{ buyerBlocked, blockReason }`.
 */
export async function getBuyerAccountStatusApi(compradorId, { signal } = {}) {
  return fetchApi(`/compradores/${compradorId}/estado-cuenta`, {
    method: 'GET',
    signal,
  });
}

/**
 * Envía solicitud de revisión cuando la cuenta del comprador está bloqueada.
 */
export async function requestBuyerBlockedAccountReviewApi(compradorId, { mensaje, contactoAlternativo } = {}) {
  const finalMessage = [mensaje, contactoAlternativo ? `Contacto alternativo: ${contactoAlternativo}` : '']
    .filter(Boolean)
    .join(' | ');
  return fetchApi(`/compradores/${compradorId}/cuenta-bloqueada/solicitud-revision`, {
    method: 'POST',
    body: JSON.stringify({ mensaje: finalMessage || 'Solicito revisión de cuenta bloqueada' }),
  });
}

export async function logoutApi(token) {
  try {
    return await fetchApi('/auth/logout', {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch (err) {
    console.warn('Logout remoto omitido o fallido:', err);
    return null;
  }
}

export async function getProfileApi() {
  return fetchApi('/users/perfil', {
    method: 'GET',
  });
}

/**
 * Registra que el usuario acepto la version vigente de los terminos. Se llama cuando el
 * perfil devuelve `requiereAceptarTerminos: true`, o sea cuando cambio el documento
 * desde la ultima vez que acepto.
 */
export async function acceptTermsApi() {
  return fetchApi('/users/perfil/aceptar-terminos', {
    method: 'POST',
    body: JSON.stringify({ termsVersion: LEGAL_VERSION_CODE }),
  });
}

export async function updateProfileApi(payload) {
  return fetchApi('/users/perfil', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

/** Desactiva la cuenta autenticada y anonimiza sus credenciales en el backend. */
export async function deleteAccountApi(userId) {
  return fetchApi(`/auth/users/${userId}`, { method: 'DELETE' });
}

export async function getAccountClosureSummaryApi(perfil) {
  return fetchApi(`/auth/account-closure?perfil=${encodeURIComponent(perfil)}`, { method: 'GET' });
}

export async function requestAccountClosureApi({ perfil, action, reason }) {
  return fetchApi('/auth/account-closure', { method: 'POST', body: JSON.stringify({ perfil, action, reason }) });
}

export async function reactivateAccountApi(perfil) {
  return fetchApi(`/auth/account-closure/reactivate?perfil=${encodeURIComponent(perfil)}`, { method: 'POST' });
}

/** Sube el logo/avatar del perfil. Las portadas se eligen desde plantillas R2. */
export async function uploadProfileImageApi(file) {
  const token = localStorage.getItem('repuestop_token');
  const formData = new FormData();
  formData.append('file', await compressImageFile(file));
  const response = await fetch(`${API_BASE_URL}/users/perfil/foto`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(data?.message || data?.error || 'No se pudo subir la imagen.', response.status, data);
  }
  return data;
}

export async function getPersonalizacionTiendaApi(sellerId) {
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/personalizacion`, { method: 'GET' });
}

/** Un campo ausente no se toca; vacio lo borra. */
export async function guardarPersonalizacionTiendaApi(sellerId, cambios) {
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/personalizacion`, {
    method: 'PUT',
    body: JSON.stringify(cambios),
  });
}

export async function subirPortadaTiendaApi(sellerId, file) {
  const formData = new FormData();
  formData.append('file', await compressImageFile(file));
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/personalizacion/portada`, {
    method: 'POST',
    body: formData,
    signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(60000) : undefined,
  });
}

export async function subirFotoTiendaApi(sellerId, file) {
  const formData = new FormData();
  formData.append('file', await compressImageFile(file));
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/personalizacion/fotos`, {
    method: 'POST',
    body: formData,
    signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(60000) : undefined,
  });
}

export async function quitarFotoTiendaApi(sellerId, url) {
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/personalizacion/fotos/quitar`, {
    method: 'POST',
    body: JSON.stringify({ url }),
  });
}

export async function subirBannerTiendaApi(sellerId, file) {
  const formData = new FormData();
  formData.append('file', await compressImageFile(file));
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/personalizacion/banner`, {
    method: 'POST',
    body: formData,
    signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(60000) : undefined,
  });
}

export async function quitarBannerTiendaApi(sellerId) {
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/personalizacion/banner/quitar`, { method: 'POST' });
}

export async function getSobreTiendaApi(storeId) {
  return fetchApi(`/tiendas/${encodeURIComponent(storeId)}/sobre`, { method: 'GET' });
}

/** Respuestas con caché de un minuto: `fresco` la salta y la renueva, para que la tienda vea al tiro lo que guardó. */
export async function getDestacadosTiendaApi(storeId, { fresco = false } = {}) {
  return fetchApi(`/tiendas/${encodeURIComponent(storeId)}/destacados`, { method: 'GET', ...(fresco && { cache: 'reload' }) });
}

/** Promociones propias: plantillas de banner, las publicadas con sus repuestos y los máximos. */
export async function getPromocionesPropiasApi(sellerId) {
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/promociones`, { method: 'GET' });
}

/** Sin `promocionId` crea una; con él, la reemplaza. */
export async function guardarPromocionApi(sellerId, promocionId, cambios) {
  const base = `/proveedores/${encodeURIComponent(sellerId)}/promociones`;
  return fetchApi(promocionId ? `${base}/${encodeURIComponent(promocionId)}` : base, {
    method: promocionId ? 'PUT' : 'POST',
    body: JSON.stringify(cambios),
  });
}

export async function quitarPromocionApi(sellerId, promocionId) {
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/promociones/${encodeURIComponent(promocionId)}`, { method: 'DELETE' });
}

export async function getPromocionesTiendaApi(storeId, { fresco = false } = {}) {
  return fetchApi(`/tiendas/${encodeURIComponent(storeId)}/promociones`, { method: 'GET', ...(fresco && { cache: 'reload' }) });
}

export async function getProductosPromocionApi(storeId, promocionId, { fresco = false } = {}) {
  return fetchApi(`/tiendas/${encodeURIComponent(storeId)}/promociones/${encodeURIComponent(promocionId)}/productos`, { method: 'GET', ...(fresco && { cache: 'reload' }) });
}

export async function getStoreCoverTemplatesApi() {
  return fetchApi('/users/perfil/portadas-plantilla', { method: 'GET' });
}

export async function selectStoreCoverTemplateApi(templateId) {
  return fetchApi('/users/perfil/portada-plantilla', {
    method: 'PUT',
    body: JSON.stringify({ templateId }),
  });
}

/**
 * Perfil: Pedidos, favoritos e inventario/tienda del proveedor
 */
export async function getBuyerOrdersApi(usuarioId, { signal } = {}) {
  // Sin `size` el backend responde su pagina por defecto (20) y la web mostraba solo las ultimas 20
  // compras sin avisar (U2, 5-oct). Mismo lote que las ventas, hasta paginar en el cliente.
  return fetchApi(`/usuarios/${usuarioId}/pedidos?size=100`, { method: 'GET', signal });
}

/**
 * Detalle de un pedido puntual. Usado por PurchaseSuccessPage al volver de Flow: si
 * sessionStorage no tiene el pedido (otra pestaña/dispositivo, storage limpiado), esto
 * lo trae directo por id en vez de depender del listado completo.
 */
export async function getBuyerOrderByIdApi(usuarioId, orderId, { signal } = {}) {
  return fetchApi(`/usuarios/${usuarioId}/pedidos/${orderId}`, { method: 'GET', signal });
}

/**
 * O72 (pruebas de lanzamiento, 25-sep): el detalle por el NUMERO PUBLICO del pedido
 * ("4827193605", con o sin espacios), que es lo que va en la URL del perfil y en el retorno de
 * Flow. Misma validacion de dueno y el mismo 404 que por id.
 */
export async function getBuyerOrderByNumberApi(usuarioId, numero, { signal } = {}) {
  return fetchApi(`/usuarios/${usuarioId}/pedidos/numero/${encodeURIComponent(String(numero ?? '').replace(/\s/g, ''))}`, { method: 'GET', signal });
}

/** O72: la venta por su numero publico, con la vista de la tienda (solo una tienda participante). */
export async function getSellerOrderByNumberApi(proveedorId, numero, { signal } = {}) {
  return fetchApi(`/proveedores/${proveedorId}/pedidos/numero/${encodeURIComponent(String(numero ?? '').replace(/\s/g, ''))}`, { method: 'GET', signal });
}

/**
 * Detalle por la referencia que venga en una URL: el numero publico (10 digitos) o, en enlaces
 * antiguos, el id. Un numero corto que no sea un numero publico va por id: el backend igual
 * responde 404 si no es del usuario, asi que no revela nada.
 */
export async function getBuyerOrderByRefApi(usuarioId, ref, options = {}) {
  const limpio = String(ref ?? '').replace(/[\s-]/g, '');
  if (/^\d{10}$/.test(limpio)) return getBuyerOrderByNumberApi(usuarioId, limpio, options);
  return getBuyerOrderByIdApi(usuarioId, ref, options);
}

/**
 * Pide una intencion de pago NUEVA para un pedido que quedo en PENDIENTE y
 * devuelve el `PedidoResponseDTO` con un `urlPago` fresco de Flow.
 *
 * Contraparte de `retryOrderPayment()` en `mobile/utils/orders.ts`. La web no lo
 * usaba: sin esto, un pedido del CARRITO que quedaba pendiente era impagable,
 * porque la idempotencia de `PedidoCheckoutCotizacionSupport` —que si renueva el
 * `urlPago`— cuelga de `conversacion_id` y solo cubre a las cotizaciones.
 *
 * `PedidoPagoSupport.reintentarPago()` responde 409 si el pedido ya no esta
 * PENDIENTE, y tambien si pasaron los 30 minutos de la ventana de pago, en cuyo
 * caso ademas lo cancela y restaura el stock. Ese mensaje viene del backend y hay
 * que mostrarlo tal cual: explica que el pedido quedo cancelado.
 */
export async function retryOrderPaymentApi(usuarioId, orderId) {
  return fetchApi(`/usuarios/${usuarioId}/pedidos/${orderId}/reintentar-pago`, { method: 'POST' });
}

/**
 * Fuerza la confirmacion del pago contra la pasarela y devuelve el pedido ya
 * actualizado.
 *
 * En el movil esto se llama en un sondeo de 60 intentos cada 2s porque Flow se
 * abre en un navegador incrustado y la pantalla nunca se destruye. En la web la
 * pagina se va entera a Flow y vuelve a `?status=...&orderId=...`, asi que basta
 * UNA llamada al volver: el sondeo no tendria donde correr.
 */
export async function confirmOrderPaymentApi(usuarioId, orderId) {
  return fetchApi(`/usuarios/${usuarioId}/pedidos/${orderId}/confirmar-pago`, { method: 'POST' });
}

export async function getSellerOrdersApi(proveedorId, { signal } = {}) {
  // Igual que mobile: el backend pagina este historial y permite hasta 100 filas.
  // Se carga el lote máximo para que búsqueda y filtros operen sobre el historial visible completo.
  return fetchApi(`/proveedores/${proveedorId}/pedidos?size=100`, { method: 'GET', signal });
}

export async function getFavoritesApi(usuarioId, { signal } = {}) {
  return fetchApi(`/usuarios/${usuarioId}/favoritos`, { method: 'GET', signal });
}

/**
 * Local Storage Key for Address Fallback
 */
function getLocalAddressKey(usuarioId) {
  return `repuestop_user_addresses_${usuarioId || 'guest'}`;
}

/**
 * ¿El backend simplemente no tiene este recurso, o no hay red?
 *
 * Solo en esos dos casos tiene sentido que las direcciones caigan a la copia local:
 * 404 es un backend antiguo sin el endpoint, y 0 es el navegador sin conexion.
 *
 * El 500 se EXCLUYE a proposito. Antes entraba aqui, y eso convertia un error del
 * servidor en un "direccion guardada": la persona veia la confirmacion, el dato quedaba
 * solo en su navegador y nunca llegaba a la base. Un 500 tiene que verse.
 */
function backendSinEsteRecurso(err) {
  return err?.status === 404 || err?.status === 0;
}

function getLocalAddresses(usuarioId) {
  try {
    const raw = localStorage.getItem(getLocalAddressKey(usuarioId));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalAddresses(usuarioId, items) {
  try {
    localStorage.setItem(getLocalAddressKey(usuarioId), JSON.stringify(items));
  } catch {
    // ignore
  }
}

function getAddressTypeMap(usuarioId) {
  try {
    const raw = localStorage.getItem(`repuestop_address_type_map_${usuarioId || 'guest'}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveAddressTypeMeta(usuarioId, addressId, streetName, tipo) {
  if (!tipo) return;
  try {
    const map = getAddressTypeMap(usuarioId);
    if (addressId) map[String(addressId)] = tipo;
    if (streetName) map[String(streetName).trim().toLowerCase()] = tipo;
    localStorage.setItem(`repuestop_address_type_map_${usuarioId || 'guest'}`, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function resolveAddressType(usuarioId, address) {
  if (!address) return 'PERSONAL';
  if (address.tipoDireccion) return address.tipoDireccion;
  if (address.tipo) return address.tipo;
  const map = getAddressTypeMap(usuarioId);
  if (address.id && map[String(address.id)]) return map[String(address.id)];
  if (address.calleYNumero && map[String(address.calleYNumero).trim().toLowerCase()]) {
    return map[String(address.calleYNumero).trim().toLowerCase()];
  }
  return 'PERSONAL';
}

/**
 * Direcciones guardadas del comprador (agregar/editar/eliminar/marcar principal).
 */
export async function getAddressesApi(usuarioId, options = {}) {
  if (!usuarioId) return getLocalAddresses(usuarioId).map((item) => ({ ...item, tipoDireccion: resolveAddressType(usuarioId, item) }));
  try {
    const data = await fetchApi(`/usuarios/${usuarioId}/direcciones`, { method: 'GET', ...options });
    const serverItems = Array.isArray(data) ? data : [];
    const localItems = getLocalAddresses(usuarioId);
    const combined = serverItems.map((srv) => {
      const locMatch = localItems.find((loc) => String(loc.id) === String(srv.id));
      const resolved = resolveAddressType(usuarioId, srv) || locMatch?.tipoDireccion || 'PERSONAL';
      return {
        ...srv,
        tipoDireccion: resolved
      };
    });
    localItems.forEach((loc) => {
      if (!combined.some((srv) => String(srv.id) === String(loc.id))) {
        combined.push({
          ...loc,
          tipoDireccion: resolveAddressType(usuarioId, loc)
        });
      }
    });
    return combined;
  } catch (err) {
    if (backendSinEsteRecurso(err)) {
      return getLocalAddresses(usuarioId).map((item) => ({ ...item, tipoDireccion: resolveAddressType(usuarioId, item) }));
    }
    throw err;
  }
}

export async function createAddressApi(usuarioId, payload, options = {}) {
  if (payload?.tipoDireccion) {
    saveAddressTypeMeta(usuarioId, null, payload.calleYNumero, payload.tipoDireccion);
  }
  try {
    const res = await fetchApi(`/usuarios/${usuarioId}/direcciones`, { method: 'POST', body: JSON.stringify(payload), ...options });
    const tipo = payload?.tipoDireccion || res?.tipoDireccion || res?.tipo || 'PERSONAL';
    const newAddress = {
      ...(res || {}),
      tipoDireccion: tipo
    };
    if (newAddress.id) {
      saveAddressTypeMeta(usuarioId, newAddress.id, payload.calleYNumero, tipo);
    }
    return newAddress;
  } catch (err) {
    if (backendSinEsteRecurso(err)) {
      const local = getLocalAddresses(usuarioId);
      const isFirst = local.length === 0;
      const tipo = payload?.tipoDireccion || 'PERSONAL';
      const newAddress = {
        id: `addr_${Date.now()}`,
        usuarioId: Number(usuarioId),
        comunaId: payload.comunaId,
        comunaNombre: payload.comunaNombre || 'Comuna',
        regionNombre: payload.regionNombre || '',
        calleYNumero: payload.calleYNumero,
        codigoPostal: payload.codigoPostal || null,
        tipoDireccion: tipo,
        esPrincipal: isFirst,
        createdAt: new Date().toISOString()
      };
      saveAddressTypeMeta(usuarioId, newAddress.id, payload.calleYNumero, tipo);
      local.push(newAddress);
      saveLocalAddresses(usuarioId, local);
      return newAddress;
    }
    throw err;
  }
}

export async function updateAddressApi(usuarioId, direccionId, payload, options = {}) {
  if (payload?.tipoDireccion) {
    saveAddressTypeMeta(usuarioId, direccionId, payload.calleYNumero, payload.tipoDireccion);
  }
  try {
    const res = await fetchApi(`/usuarios/${usuarioId}/direcciones/${direccionId}`, { method: 'PUT', body: JSON.stringify(payload), ...options });
    const tipo = payload?.tipoDireccion || res?.tipoDireccion || res?.tipo || 'PERSONAL';
    saveAddressTypeMeta(usuarioId, direccionId, payload.calleYNumero, tipo);
    const updatedAddress = {
      ...(res || {}),
      tipoDireccion: tipo
    };
    let local = getLocalAddresses(usuarioId);
    local = local.map((item) => String(item.id) === String(direccionId) ? { ...item, ...updatedAddress } : item);
    saveLocalAddresses(usuarioId, local);
    return updatedAddress;
  } catch (err) {
    if (backendSinEsteRecurso(err)) {
      let local = getLocalAddresses(usuarioId);
      const tipo = payload?.tipoDireccion || 'PERSONAL';
      saveAddressTypeMeta(usuarioId, direccionId, payload.calleYNumero, tipo);
      local = local.map((item) => {
        if (String(item.id) === String(direccionId)) {
          return {
            ...item,
            comunaId: payload.comunaId || item.comunaId,
            comunaNombre: payload.comunaNombre || item.comunaNombre,
            regionNombre: payload.regionNombre || item.regionNombre,
            calleYNumero: payload.calleYNumero || item.calleYNumero,
            codigoPostal: payload.codigoPostal !== undefined ? payload.codigoPostal : item.codigoPostal,
            tipoDireccion: tipo
          };
        }
        return item;
      });
      saveLocalAddresses(usuarioId, local);
      return local.find((item) => String(item.id) === String(direccionId));
    }
    throw err;
  }
}

export async function deleteAddressApi(usuarioId, direccionId, options = {}) {
  try {
    const result = await fetchApi(`/usuarios/${usuarioId}/direcciones/${direccionId}`, { method: 'DELETE', ...options });
    const local = getLocalAddresses(usuarioId).filter((item) => String(item.id) !== String(direccionId));
    saveLocalAddresses(usuarioId, local);
    return result;
  } catch (err) {
    if (backendSinEsteRecurso(err)) {
      let local = getLocalAddresses(usuarioId);
      local = local.filter((item) => String(item.id) !== String(direccionId));
      if (local.length > 0 && !local.some((item) => item.esPrincipal)) {
        local[0].esPrincipal = true;
      }
      saveLocalAddresses(usuarioId, local);
      return { success: true };
    }
    throw err;
  }
}

export async function setDefaultAddressApi(usuarioId, direccionId, options = {}) {
  try {
    return await fetchApi(`/usuarios/${usuarioId}/direcciones/${direccionId}/principal`, { method: 'PATCH', ...options });
  } catch (err) {
    if (backendSinEsteRecurso(err)) {
      let local = getLocalAddresses(usuarioId);
      local = local.map((item) => ({
        ...item,
        esPrincipal: String(item.id) === String(direccionId)
      }));
      saveLocalAddresses(usuarioId, local);
      return { success: true };
    }
    throw err;
  }
}

/**
 * Sugerencias de direccion para autocompletar. Por detras el backend busca en su
 * catastro de direcciones (datos INE, con numeros de casa reales) y cae a TomTom y
 * OpenStreetMap; cacheado en el backend. Endpoint publico: tambien sirve sin sesion.
 * Devuelve `{ direccion, comuna, region, latitud, longitud, numeroVerificado, fuente }`.
 * `numeroVerificado === false` significa que la calle existe pero ese numero no esta
 * en el catastro: se conserva lo escrito y conviene avisarlo.
 */
export async function getDireccionSugerenciasApi(texto, { comuna, region, sesion, signal } = {}) {
  const params = new URLSearchParams({ texto });
  if (comuna) params.set('comuna', comuna);
  if (region) params.set('region', region);
  // Con sesion (20-dic) responde como el viaje: primero Google, con su `placeId`, y debajo el catastro.
  if (sesion) params.set('sesion', sesion);
  return fetchApi(`/ubicaciones/direcciones?${params.toString()}`, { method: 'GET', signal });
}

/**
 * Comuna, region y coordenadas de una sugerencia de Google al elegirla (cierra la sesion de la busqueda).
 * Null si no se pudo: la direccion queda escrita y la persona elige la comuna a mano.
 */
export async function getDireccionLugarApi(placeId, sesion) {
  const params = new URLSearchParams({ placeId });
  if (sesion) params.set('sesion', sesion);
  try {
    const data = await fetchApi(`/ubicaciones/direcciones/lugar?${params.toString()}`, { method: 'GET' });
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

/**
 * Direccion aproximada de unas coordenadas (boton "usar mi ubicacion"). Requiere sesion.
 * Devuelve `{ direccion, comuna, region, latitud, longitud }` o null si no se pudo resolver
 * (el backend responde 204): quien llama deja la direccion para escribirla a mano.
 */
export async function getDireccionInversaApi(latitud, longitud) {
  const params = new URLSearchParams({ lat: String(latitud), lng: String(longitud) });
  const data = await fetchApi(`/ubicaciones/direcciones/inversa?${params.toString()}`, { method: 'GET' });
  return data && typeof data === 'object' ? data : null;
}

export async function getPaisesApi(options = {}) {
  return fetchApi('/geografia/paises', { method: 'GET', ...options });
}

export async function getRegionesApi(paisId, options = {}) {
  return fetchApi(`/geografia/paises/${encodeURIComponent(paisId)}/regiones`, { method: 'GET', ...options });
}

/** Regiones que comparten limite con la dada (para "Sumar vecinas" al elegir a que regiones avisar una falla). */
export async function getRegionVecinasApi(regionId, options = {}) {
  return fetchApi(`/geografia/regiones/${encodeURIComponent(regionId)}/vecinas`, { method: 'GET', ...options });
}

export async function getComunasApi(regionId, options = {}) {
  return fetchApi(`/geografia/regiones/${encodeURIComponent(regionId)}/comunas`, { method: 'GET', ...options });
}

/**
 * Checkout del carrito: crea el pedido a partir de la dirección elegida por
 * el comprador (o la principal si no se especifica ninguna).
 */
export async function checkoutCartApi(usuarioId, payload) {
  return fetchApi(`/usuarios/${usuarioId}/pedidos/checkout`, { method: 'POST', body: JSON.stringify(payload) });
}

/**
 * ¿Cada repuesto le sirve al vehículo elegido? Público (con sesión el token va igual).
 * `items`: [{ productoId, vehiculo: { vehiculoCatalogoId, marca, modelo, anio } }], máximo 50.
 * Responde { resultados: [{ productoId, resultado: COMPATIBLE | NO_COINCIDE | SIN_DATOS | UNIVERSAL }] }.
 */
export async function evaluateCompatibilityApi(items, { signal } = {}) {
  return fetchApi('/compatibilidad/evaluar', { method: 'POST', body: JSON.stringify({ items }), signal });
}

export async function getCartApi(usuarioId) {
  return fetchApi(`/usuarios/${usuarioId}/carrito`, { method: 'GET' });
}

export async function addCartItemApi(usuarioId, payload) {
  return fetchApi(`/usuarios/${usuarioId}/carrito/items`, { method: 'POST', body: JSON.stringify(payload) });
}

export async function removeCartItemApi(usuarioId, itemId) {
  return fetchApi(`/usuarios/${usuarioId}/carrito/items/${itemId}`, { method: 'DELETE' });
}

export async function updateCartItemApi(usuarioId, itemId, payload) {
  return fetchApi(`/usuarios/${usuarioId}/carrito/items/${itemId}`, { method: 'PUT', body: JSON.stringify(payload) });
}

export async function getSellerInventoryApi(proveedorId, { page = 0, size = 12, texto, categoriaId, signal } = {}) {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  if (texto) params.set('texto', texto);
  // La categoria la filtra el servidor: el inventario viene paginado, asi que acotarlo en el
  // navegador solo dejaria los de esa categoria que cayeron en la pagina actual.
  if (categoriaId) params.set('categoriaId', String(categoriaId));
  return fetchApi(`/proveedores/${proveedorId}/inventario?${params.toString()}`, { method: 'GET', signal });
}

/**
 * Inventario COMPLETO del vendedor (sin paginar): el backend lo devuelve asi cuando no se piden
 * `page`/`size`. Lo usan los filtros por estado y el orden del panel de productos, que el servidor
 * no resuelve; es lo mismo que hace la app (`productos.tsx`).
 */
export async function getSellerFullInventoryApi(proveedorId, { signal } = {}) {
  const data = await fetchApi(`/proveedores/${proveedorId}/inventario`, { method: 'GET', signal });
  return Array.isArray(data) ? data : (data?.content || []);
}

/**
 * Categorias que el vendedor tiene publicadas, con su conteo
 * (`[{ categoriaId, categoriaNombre, total }]`). Alimenta el filtro por categoria del panel
 * de productos; se piden aparte del listado para que las opciones no cambien al filtrar.
 */
export async function getSellerInventoryCategoriesApi(proveedorId, { signal } = {}) {
  return fetchApi(`/proveedores/${proveedorId}/inventario/categorias`, { method: 'GET', signal });
}

export async function getSellerInventorySummaryApi(proveedorId, { signal, umbralBajoStock } = {}) {
  // `umbralBajoStock` (igual que la app): hasta cuantas unidades se cuenta un producto como "bajo stock".
  const query = umbralBajoStock != null ? `?umbralBajoStock=${encodeURIComponent(umbralBajoStock)}` : '';
  return fetchApi(`/proveedores/${proveedorId}/inventario/resumen${query}`, { method: 'GET', signal });
}

export async function updateSellerProductTopApi(proveedorId, productId, destacado, renovar = false) {
  return fetchApi(`/proveedores/${proveedorId}/inventario/${productId}/top`, {
    method: 'PATCH',
    body: JSON.stringify({ destacado: Boolean(destacado), renovar: Boolean(renovar) }),
  });
}

export async function getSellerProductTopSummaryApi(proveedorId, { signal } = {}) {
  return fetchApi(`/proveedores/${proveedorId}/inventario/top/resumen`, { method: 'GET', signal });
}

export async function getSellerConversationsApi(proveedorId, { signal } = {}) {
  try {
    const res = await fetchApi(`/proveedores/${proveedorId}/conversaciones`, { method: 'GET', signal });
    return Array.isArray(res) ? res : (res?.content || []);
  } catch (err) {
    if (err.status === 404) return [];
    throw err;
  }
}

export async function getBuyerConversationsApi(usuarioId, { signal } = {}) {
  try {
    const res = await fetchApi(`/usuarios/${usuarioId}/conversaciones`, { method: 'GET', signal });
    return Array.isArray(res) ? res : (res?.content || []);
  } catch (err) {
    if (err.status === 404) return [];
    throw err;
  }
}

/**
 * Sin `forceNew`, el backend REUTILIZA la conversacion ABIERTA que ya exista para ese
 * producto (`crearOObtenerConversacion`). Eso esta bien mientras la cotizacion siga
 * viva, pero deja al comprador atrapado cuando vencio: pedia una nueva y le devolvian
 * el hilo viejo. La condicion la decide quien llama, que es el unico que sabe si la
 * oferta anterior sigue vigente.
 */
export async function createConversationApi(proveedorId, productoId, { forceNew = false, motivo = null } = {}) {
  return fetchApi('/conversaciones', {
    method: 'POST',
    body: JSON.stringify({
      proveedorId: Number(proveedorId),
      productoId: Number(productoId),
      forceNew: Boolean(forceNew),
      // 'STOCK' = consulta por stock de un repuesto sin stock que la tienda encarga (28-nov).
      ...(motivo ? { motivo } : {}),
    }),
  });
}

/** Una conversación del participante (comprador o tienda): el chat la relee para ver el repuesto ofrecido en vivo. */
export async function getConversationApi(conversationId) {
  return fetchApi(`/conversaciones/${conversationId}`, { method: 'GET' });
}

export async function getConversationMessagesApi(conversationId) {
  return fetchApi(`/conversaciones/${conversationId}/mensajes`, { method: 'GET' });
}

export async function sendConversationMessageApi(conversationId, texto) {
  return fetchApi(`/conversaciones/${conversationId}/mensajes`, {
    method: 'POST',
    body: JSON.stringify({ texto }),
  });
}

/**
 * Registra (o modifica) la solicitud de cotización: unidades, método de envío, chasis y nota.
 * El backend la guarda como datos y publica en el chat el mensaje en lista. Devuelve la
 * conversación con su `solicitud`.
 */
export async function sendQuoteRequestApi(conversationId, { cantidad, metodoEnvio, patente, chasis, nota }) {
  return fetchApi(`/conversaciones/${conversationId}/solicitud`, {
    method: 'POST',
    body: JSON.stringify({
      cantidad: Number(cantidad) || 1,
      metodoEnvio,
      patente: patente?.trim() || null,
      chasis: chasis?.trim() || null,
      nota: nota?.trim() || null,
    }),
  });
}

/** Lo que pidió el comprador (null si la conversación no tiene solicitud). */
export async function getQuoteRequestApi(conversationId) {
  const result = await fetchApi(`/conversaciones/${conversationId}/solicitud`, { method: 'GET' });
  return result && typeof result === 'object' ? result : null;
}

/** El comprador retira su solicitud de modificación: la cotización original sale de la pausa. */
export async function cancelQuoteModificationApi(conversationId) {
  return fetchApi(`/conversaciones/${conversationId}/modificacion`, { method: 'DELETE' });
}

/** La tienda mantiene su cotización original (con un motivo) en vez de enviar una nueva. */
export async function keepOriginalQuoteApi(conversationId, motivo) {
  return fetchApi(`/conversaciones/${conversationId}/modificacion/mantener`, {
    method: 'POST',
    body: JSON.stringify({ motivo: String(motivo || '').trim() }),
  });
}

export async function saveConversationQuoteApi(conversationId, payload) {
  return fetchApi(`/conversaciones/${conversationId}/cotizacion`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

/**
 * Elimina la cotizacion enviada en la conversacion (solo el vendedor que la emitio; el backend lo
 * valida). La app ya lo permitia; en la web solo se podia editar.
 */
export async function deleteConversationQuoteApi(conversationId) {
  return fetchApi(`/conversaciones/${conversationId}/cotizacion`, { method: 'DELETE' });
}

export async function getConversationQuoteApi(conversationId) {
  const result = await fetchApi(`/conversaciones/${conversationId}/cotizacion`, { method: 'GET' });
  return result && typeof result === 'object' ? result : null;
}

/**
 * Pregunta de disponibilidad (Repuestín, conversación `consulta_repuesto`): la tienda ofrece un repuesto
 * suyo como el principal de la pregunta (o lo cambia). Devuelve la conversación ya con el producto.
 */
export async function offerInquiryProductApi(conversationId, productoId) {
  return fetchApi(`/conversaciones/${conversationId}/producto`, {
    method: 'PUT',
    body: JSON.stringify({ productoId: Number(productoId) }),
  });
}

/** Otro repuesto del inventario ofrecido como mensaje del chat de la pregunta. Devuelve el mensaje. */
export async function offerInquiryExtraProductApi(conversationId, productoId) {
  return fetchApi(`/conversaciones/${conversationId}/repuestos-ofrecidos`, {
    method: 'POST',
    body: JSON.stringify({ productoId: Number(productoId) }),
  });
}

/** La tienda responde "no lo tengo": queda como estado de la pregunta y el comprador recibe el aviso. */
export async function markInquiryNoStockApi(conversationId) {
  return fetchApi(`/conversaciones/${conversationId}/sin-repuesto`, { method: 'PUT' });
}

export async function markConversationReadApi(conversationId) {
  return fetchApi(`/conversaciones/${conversationId}/leidos`, { method: 'PUT' });
}

export async function checkoutConversationQuoteApi(usuarioId, payload) {
  return fetchApi(`/usuarios/${usuarioId}/pedidos/cotizacion/checkout`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// Preguntas públicas asociadas a productos del catálogo del vendedor.
export async function getSellerProductQuestionsApi(proveedorId, { signal } = {}) {
  try {
    const res = await fetchApi(`/proveedores/${proveedorId}/preguntas-productos`, { method: 'GET', signal });
    return Array.isArray(res) ? res : (res?.content || []);
  } catch (err) {
    if (err.status === 404) return [];
    throw err;
  }
}

export async function getProductQuestionsApi(productoId, { signal } = {}) {
  return fetchApi(`/inventario/productos/${productoId}/preguntas`, { method: 'GET', signal });
}

export async function createProductQuestionApi(productoId, question) {
  return fetchApi(`/inventario/productos/${productoId}/preguntas`, {
    method: 'POST',
    body: JSON.stringify(question),
  });
}

export async function getSellerStoreApi(proveedorId, { signal } = {}) {
  try {
    return await fetchApi(`/proveedores/${proveedorId}/tienda`, { method: 'GET', signal });
  } catch (err) {
    if (err.status === 404 || err.status === 0 || err.status === 500) {
      try {
        return await fetchApi(`/tiendas/${proveedorId}`, { method: 'GET', signal });
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Alerta de retiro fallido del header: el último retiro cuyo depósito rebotó en el banco y que el
 * vendedor todavía no vuelve a solicitar. Con `activa: false` no hay nada que corregir.
 */
export async function getSellerWithdrawalAlertApi(proveedorId) {
  try {
    const res = await fetchApi(`/proveedores/${proveedorId}/retiros/alerta-rechazo`, { method: 'GET' });
    return res && typeof res === 'object' ? res : { activa: false };
  } catch (err) {
    return { activa: false };
  }
}

/** Fondos de pedidos finalizados que todavía no han sido incluidos en un retiro. */
export async function getSellerPendingWithdrawalsApi(proveedorId) {
  try {
    return await fetchApi(`/proveedores/${proveedorId}/retiros/pendientes`, { method: 'GET' });
  } catch (err) {
    return { acumuladoActual: 0, disponibleRetiro: 0, pendientesLiquidacion: 0, items: [] };
  }
}

/**
 * U3 (5-oct): saldo de la tienda por etapa (disponible, retenido, en curso, en transferencia y
 * retirado), calculado en el backend con la misma liquidacion que el retiro. Reemplaza a "Mis
 * ganancias", que sumaba en el navegador lo pagado de los ultimos 100 pedidos.
 */
export async function getSellerBalanceApi(proveedorId) {
  return fetchApi(`/proveedores/${proveedorId}/retiros/saldo`, { method: 'GET' });
}

export async function getSellerWithdrawalsApi(proveedorId) {
  try {
    const res = await fetchApi(`/proveedores/${proveedorId}/retiros`, { method: 'GET' });
    return Array.isArray(res) ? res : (res?.content || []);
  } catch (err) {
    return [];
  }
}

export async function getSellerWithdrawalDetailApi(proveedorId, retiroId) {
  return fetchApi(`/proveedores/${proveedorId}/retiros/${retiroId}`, { method: 'GET' });
}

export async function createSellerWithdrawalApi(proveedorId) {
  return fetchApi(`/proveedores/${proveedorId}/retiros`, { method: 'POST' });
}

export async function getSellerBankAccountApi(proveedorId) {
  try {
    return await fetchApi(`/proveedores/${proveedorId}/cuenta-bancaria`, { method: 'GET' });
  } catch (err) {
    return null;
  }
}

export async function updateSellerBankAccountApi(proveedorId, payload) {
  return fetchApi(`/proveedores/${proveedorId}/cuenta-bancaria`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

// El backend expone PUT /pedidos/{pedidoId}/estado (PedidoController). Con PATCH
// responde 405. El `pin` es opcional y solo lo exigen algunas transiciones de estado.
//
// `proveedorId` acota la transicion a UNA tienda y es del COMPRADOR: es como confirma la
// recepcion y finaliza tienda por tienda. Al vendedor el backend se lo ignora, porque su
// subordén se resuelve sola por su usuario. Sin el campo la transicion alcanza a todas las
// subordenes vivas, que es lo que siguen haciendo el pedido de una sola tienda y el movil.
export async function updateOrderStatusApi(orderId, estado, pin, proveedorId) {
  const payload = { estado };
  if (pin) payload.pin = pin;
  if (proveedorId != null) payload.proveedorId = Number(proveedorId);
  return fetchApi(`/pedidos/${orderId}/estado`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

/**
 * El comprador cancela su compra a UNA tienda del pedido.
 *
 * Va por subordén y no por pedido: en un carrito de dos tiendas, cancelarle a una no
 * puede matar la compra de la otra. El backend se encarga del reembolso y de dejar el
 * pedido cancelado solo si cae la última tienda viva.
 *
 * El motivo no se pregunta: es `SOLICITUD_DEL_COMPRADOR` por definición. El detalle es
 * opcional y solo sirve para que el vendedor sepa qué pasó.
 */
export async function cancelBuyerSubOrderApi(orderId, proveedorId, { reasonDetail } = {}) {
  return fetchApi(`/pedidos/${orderId}/proveedores/${proveedorId}/cancelacion-comprador`, {
    method: 'POST',
    body: JSON.stringify({ reasonDetail: reasonDetail ? String(reasonDetail).trim() : null }),
  });
}

/**
 * Cancelación del pedido por parte de la tienda vendedora.
 * Requiere un código de motivo formal (`MotivoCancelacionPedido`).
 */
export async function cancelSellerOrderApi(proveedorId, orderId, { reasonCode, reasonDetail } = {}) {
  return fetchApi(`/proveedores/${proveedorId}/pedidos/${orderId}/cancelacion`, {
    method: 'POST',
    body: JSON.stringify({
      reasonCode: String(reasonCode || 'OTRO').toUpperCase(),
      reasonDetail: reasonDetail ? String(reasonDetail).trim() : null,
    }),
  });
}

/**
 * Registra el despacho del pedido por courier con número de seguimiento y comprobante opcional.
 */
export async function registerOrderDispatchApi(orderId, { courier, trackingNumber, valorEnvio, comprobante } = {}) {
  const formData = new FormData();
  formData.append('courier', String(courier || '').trim());
  formData.append('trackingNumber', String(trackingNumber || '').trim());
  if (valorEnvio !== undefined && valorEnvio !== null && valorEnvio !== '') {
    formData.append('valorEnvio', String(valorEnvio));
  }
  if (comprobante instanceof File || comprobante instanceof Blob) {
    formData.append('comprobante', comprobante);
  }
  return fetchApi(`/pedidos/${orderId}/envio`, {
    method: 'POST',
    body: formData,
  });
}

/**
 * El vendedor sube (o reemplaza) la boleta / factura de su venta. Es obligatoria para
 * confirmar el pedido (el backend rechaza el paso a EN_PREPARACION sin ella).
 */
export async function registerSaleReceiptApi(orderId, file) {
  if (!(file instanceof File)
    || file.type !== 'application/pdf'
    || !file.name.toLowerCase().endsWith('.pdf')) {
    throw new Error('La boleta debe ser un archivo PDF.');
  }
  const formData = new FormData();
  formData.append('boleta', file);
  return fetchApi(`/pedidos/${orderId}/boleta-venta`, {
    method: 'POST',
    body: formData,
  });
}

/**
 * 9-oct: notas de credito de la tienda, una por cada reembolso de su venta que anula su boleta.
 * Devuelve `[{ pagoReembolsoId, origen, montoReembolso, venceEl, vencida, estado
 * (PENDIENTE|REGISTRADA|RECHAZADA), motivoRechazo, notaId, folio, fechaEmision, monto,
 * montoPropuesto, montoMaximo }]`; vacio si la venta no requiere nota.
 */
export async function getSellerCreditNotesApi(orderId) {
  return fetchApi(`/pedidos/${orderId}/notas-credito`, { method: 'GET' });
}

/** La tienda sube su nota de credito: queda registrada al instante (el equipo puede rechazarla). */
export async function uploadSellerCreditNoteApi(orderId, { pagoReembolsoId, folio, fechaEmision, monto }, file) {
  if (!(file instanceof File)
    || file.type !== 'application/pdf'
    || !file.name.toLowerCase().endsWith('.pdf')) {
    throw new Error('La nota de crédito debe ser un archivo PDF.');
  }
  const formData = new FormData();
  formData.append('pagoReembolsoId', String(pagoReembolsoId));
  formData.append('folio', folio);
  formData.append('fechaEmision', fechaEmision);
  if (monto != null) formData.append('monto', String(monto));
  formData.append('archivo', file);
  return fetchApi(`/pedidos/${orderId}/notas-credito`, { method: 'POST', body: formData });
}

/** URL de un solo uso (5 min) del PDF de la nota de credito. Devuelve `{ url }`. */
export async function getSellerCreditNoteUrlApi(orderId, notaId) {
  return fetchApi(`/pedidos/${orderId}/notas-credito/${notaId}/url`, { method: 'GET' });
}

/**
 * URL de descarga de un solo uso (5 min) para la boleta de venta. El comprador debe indicar
 * la tienda con `proveedorId`; al vendedor se le resuelve la suya. Devuelve `{ url }`.
 */
export async function getSaleReceiptUrlApi(orderId, { proveedorId } = {}) {
  const query = proveedorId != null ? `?proveedorId=${Number(proveedorId)}` : '';
  return fetchApi(`/pedidos/${orderId}/boleta-venta-url${query}`, { method: 'GET' });
}

/**
 * O87 (pruebas de lanzamiento, 27-sep): URL firmada de un solo uso del comprobante de envío
 * que subió la tienda (imagen o PDF), para el COMPRADOR del pedido. Devuelve `{ url }`.
 *
 * O90 (27-sep): el comprobante es de cada tienda. `proveedorId` es obligatorio cuando el pedido
 * tiene varias tiendas (el backend responde 400 sin él) y opcional con una sola.
 */
export async function getShippingReceiptUrlApi(usuarioId, orderId, { proveedorId } = {}) {
  const query = proveedorId != null ? `?proveedorId=${Number(proveedorId)}` : '';
  return fetchApi(`/usuarios/${usuarioId}/pedidos/${orderId}/comprobante-envio-url${query}`, { method: 'GET' });
}

/**
 * El vendedor reporta que un courier externo (Uber Flash, Didi, un fletero propio) ya
 * entrego el pedido. Arranca la ventana de veto de 48 horas: el comprador puede confirmarla
 * o vetarla (abrir un reclamo); si no responde, el backend la confirma sola.
 *
 * No cambia el estado del pedido -sigue "Enviado" hasta que se resuelve de una de esas tres
 * formas-, asi que la respuesta trae `entregaDeclaradaAt` y con eso la pantalla arma el
 * banner de veto (ver `storeAutoCloseNotice` en `data/orderDeadlines.js`).
 */
export async function declareOrderDeliveryApi(orderId) {
  return fetchApi(`/pedidos/${orderId}/entrega-declarada`, { method: 'POST' });
}

/**
 * Marketplace Endpoints (Unificados con Spring Boot Backend)
 */

export async function getPublicStoresApi({
  page = 0, size = 12, texto, comuna, region, giro, metodoEnvio, marcaEspecialista,
  marcaVehiculo, catalogoId, anioVehiculo, signal,
} = {}) {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  if (texto) params.set('texto', texto);
  if (comuna) params.set('comuna', comuna);
  // Filtros del panel del directorio: el backend compara exacto sin distinguir mayusculas
  // (metodoEnvio contra un metodo completo de la lista de la tienda), asi el total y la
  // paginacion salen exactos sobre todas las tiendas.
  if (region) params.set('region', region);
  if (giro) params.set('giro', giro);
  if (metodoEnvio) params.set('metodoEnvio', metodoEnvio);
  if (marcaEspecialista) params.set('marcaEspecialista', marcaEspecialista);
  // Marca del vehiculo resuelto por patente: el backend deja solo las tiendas con stock que
  // le sirva a ese auto (universales incluidos) y devuelve `productCount` con ese mismo
  // criterio. Es lo que pinta el "N Para {marca}" de cada card.
  if (marcaVehiculo) params.set('marcaVehiculo', marcaVehiculo);
  // Con el vehiculo ya resuelto en catalogo, `catalogoId` manda sobre `marcaVehiculo`: el
  // conteo sale del mismo cruce relacional que despues usa la ficha de la tienda, asi que la
  // card no promete 264 repuestos para terminar mostrando 9.
  if (catalogoId) params.set('catalogoId', String(catalogoId));
  // Mismo anio que manda el listado por patente, para que el conteo de la card coincida.
  if (catalogoId && Number(anioVehiculo) > 0) params.set('anioVehiculo', String(Number(anioVehiculo)));
  return fetchApi(`/tiendas/publicas?${params.toString()}`, { method: 'GET', signal });
}

/**
 * Opciones del panel del directorio de tiendas con su conteo, sobre TODAS las tiendas publicas.
 * Los conteos ignoran lo elegido en el panel y respetan el contexto (texto + vehiculo).
 * Responde { total, comunas, regiones, giros, metodosEnvio, marcasEspecialistas }, cada item
 * { nombre, region|null, tiendas }.
 */
export async function getPublicStoreFilterOptionsApi({ texto, marcaVehiculo, catalogoId, anioVehiculo, signal } = {}) {
  const params = new URLSearchParams();
  if (texto) params.set('texto', texto);
  if (marcaVehiculo) params.set('marcaVehiculo', marcaVehiculo);
  if (catalogoId) params.set('catalogoId', String(catalogoId));
  if (catalogoId && Number(anioVehiculo) > 0) params.set('anioVehiculo', String(Number(anioVehiculo)));
  const query = params.toString();
  return fetchApi(`/tiendas/publicas/opciones-filtro${query ? `?${query}` : ''}`, { method: 'GET', signal });
}

/**
 * "Compartir cotizacion" (5-oct): enlace del Market para ver o descargar el PDF de la cotizacion
 * vigente. Solo lo emite un participante de la conversacion; vence a los 30 dias.
 * Responde { url, token, expiraEn }.
 */
export async function createQuoteShareLinkApi(conversacionId) {
  return fetchApi(`/conversaciones/${conversacionId}/cotizacion/enlace`, { method: 'POST' });
}

// ---- Acceso asistido (17-nov): soporte carga repuestos por el vendedor, con su permiso ----

const ACCESO_ASISTIDO_JSON = { headers: { 'Content-Type': 'application/json' } };

/** Solicitud viva (si hay) e historial de la tienda, con lo que cargo soporte en cada acceso. */
export async function getAccesoAsistidoApi(sellerId) {
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/acceso-asistido`, { method: 'GET' });
}

/**
 * El vendedor pide que soporte le cargue repuestos: { nivel, duracionHoras, justificacion }, con la lista de
 * repuestos como adjunto opcional (Excel, PDF o foto, hasta 10 MB). Con adjunto va como multipart.
 */
export async function solicitarAyudaCargaApi(sellerId, body, adjunto = null) {
  const url = `/proveedores/${encodeURIComponent(sellerId)}/acceso-asistido/solicitar`;
  if (adjunto) {
    const form = new FormData();
    form.append('nivel', body.nivel);
    form.append('duracionHoras', String(body.duracionHoras));
    form.append('justificacion', body.justificacion);
    form.append('adjunto', adjunto);
    return fetchApi(url, { method: 'POST', body: form });
  }
  return fetchApi(url, { method: 'POST', ...ACCESO_ASISTIDO_JSON, body: JSON.stringify(body) });
}

/** Autoriza una solicitud de soporte: { duracionHoras, nivel? } (el nivel solo puede bajar). */
export async function autorizarAccesoAsistidoApi(sellerId, accesoId, body) {
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/acceso-asistido/${accesoId}/autorizar`, {
    method: 'POST', ...ACCESO_ASISTIDO_JSON, body: JSON.stringify(body),
  });
}

export async function rechazarAccesoAsistidoApi(sellerId, accesoId, comentario) {
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/acceso-asistido/${accesoId}/rechazar`, {
    method: 'POST', ...ACCESO_ASISTIDO_JSON, body: JSON.stringify({ comentario: comentario || null }),
  });
}

/** Corta un acceso activo o retira la propia solicitud de ayuda. */
export async function revocarAccesoAsistidoApi(sellerId, accesoId) {
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/acceso-asistido/${accesoId}/revocar`, { method: 'POST' });
}

/** Pagina del enlace del correo (publica: el token firmado es la autorizacion). */
export async function getActivacionTiendaApi(sellerId) {
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/suscripcion`, { method: 'GET' });
}

/** Lo que el plan de la cuenta con sesion permite, cuanto lleva usado y que planes traen lo que falta. */
export async function getPermisosCuentaApi() {
  return fetchApi('/cuenta/permisos', { method: 'GET' });
}
/** Lo mismo en un servidor antiguo, que solo lo sabe de las tiendas. */
export async function getPermisosTiendaApi() {
  return fetchApi('/tienda/permisos', { method: 'GET' });
}

/** Plan comercial vigente (I8): con el modelo apagado responde modeloActivo=false y los textos no cambian. */
export async function getPlanComercialPublicoApi() {
  return fetchApi('/config/plan-comercial', { method: 'GET' });
}

/** Guia de inicio de la tienda (I10): los pasos para dejarla lista y cuales lleva completos. */
export async function getGuiaInicioTiendaApi(sellerId) {
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/guia-inicio`, { method: 'GET' });
}

/** La tienda copio su enlace, lo mando por WhatsApp o imprimio el cartel: marca ese paso de la guia. */
export async function marcarTiendaCompartidaApi(sellerId) {
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/guia-inicio/compartida`, { method: 'POST' });
}

/** Enlace de un solo uso a la factura o boleta de un cobro del plan (solo la dueña de la tienda). */
export async function getDocumentoCobroTiendaApi(sellerId, cobroId) {
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/suscripcion/cobros/${encodeURIComponent(cobroId)}/documento/url`, { method: 'GET' });
}

/** Antes de pagar: cambiar cuál plan quedó elegido (`GRATIS` parte sin pagar). */
export async function elegirPlanTiendaApi(sellerId, planCodigo) {
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/suscripcion/plan`, {
    method: 'PUT',
    body: JSON.stringify({ planCodigo }),
  });
}

/** Clave de la API de integracion de la tienda (plan Avanzado). */
export async function getClaveApiTiendaApi(sellerId) {
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/integracion/clave`, { method: 'GET' });
}
export async function crearClaveApiTiendaApi(sellerId) {
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/integracion/clave`, { method: 'POST' });
}
export async function revocarClaveApiTiendaApi(sellerId) {
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/integracion/clave`, { method: 'DELETE' });
}

/** Aviso de cada venta al sistema de la tienda. */
const rutaAvisoVenta = (sellerId) => `/proveedores/${encodeURIComponent(sellerId)}/integracion/aviso-venta`;
export async function getAvisoVentaApi(sellerId) {
  return fetchApi(rutaAvisoVenta(sellerId), { method: 'GET' });
}
export async function guardarAvisoVentaApi(sellerId, url) {
  return fetchApi(rutaAvisoVenta(sellerId), { method: 'PUT', body: JSON.stringify({ url }) });
}
export async function probarAvisoVentaApi(sellerId) {
  return fetchApi(`${rutaAvisoVenta(sellerId)}/prueba`, { method: 'POST' });
}
export async function quitarAvisoVentaApi(sellerId) {
  return fetchApi(rutaAvisoVenta(sellerId), { method: 'DELETE' });
}

/**
 * Planes que se muestran al publico (precio, lanzamiento y si hoy se venden). De paso los deja puestos, con el nombre
 * de cada permiso y si los de tiendas ya rigen; si eso no se puede leer, quedan como la copia de `utils/planesRespaldo`.
 */
export async function getPlanesPublicosApi() {
  const [planes, permisos, comercial] = await Promise.all([
    fetchApi('/config/planes', { method: 'GET' }),
    fetchApi('/config/planes/permisos', { method: 'GET' }).catch(() => null),
    getPlanComercialPublicoApi().catch(() => null),
  ]);
  if (Array.isArray(planes)) fijarPlanes(planes, Array.isArray(permisos) ? permisos : null, comercial ? comercial.modeloActivo === true : null);
  return planes;
}

/**
 * Subir, bajar o cancelar el plan de una tienda (pasar al `GRATIS`). `cargoHoy` y `mensualidad` son los que vio en pantalla:
 * si ya no son esos, el servidor lo rechaza. `motivo`: por qué cancela. Toca Flow: puede tardar mas que los 15 s por defecto.
 */
export async function cambiarPlanTiendaApi(sellerId, planCodigo, { cargoHoy, mensualidad, motivo } = {}) {
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/suscripcion/cambio-plan`, {
    method: 'POST',
    body: JSON.stringify({ planCodigo, cargoHoy, mensualidad, motivo }),
    signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(60000) : undefined,
  });
}

/** Pagina de Flow para reemplazar la tarjeta de la mensualidad. */
export async function cambiarTarjetaTiendaApi(sellerId) {
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/suscripcion/tarjeta`, { method: 'POST' });
}

export async function activarTiendaApi(sellerId, body) {
  return fetchApi(`/proveedores/${encodeURIComponent(sellerId)}/suscripcion/activacion`, {
    method: 'POST',
    body: JSON.stringify(body),
    // Puede incluir un cobro y la creacion de la suscripcion en Flow: mas que los 15 s por defecto.
    signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(60000) : undefined,
  });
}

export async function getConsentimientoAccesoApi(token) {
  return fetchApi(`/acceso-asistido/consentimiento/${encodeURIComponent(token)}`, { method: 'GET' });
}

export async function autorizarPorEnlaceApi(token, body) {
  return fetchApi(`/acceso-asistido/consentimiento/${encodeURIComponent(token)}/autorizar`, {
    method: 'POST', ...ACCESO_ASISTIDO_JSON, body: JSON.stringify(body),
  });
}

export async function rechazarPorEnlaceApi(token, comentario) {
  return fetchApi(`/acceso-asistido/consentimiento/${encodeURIComponent(token)}/rechazar`, {
    method: 'POST', ...ACCESO_ASISTIDO_JSON, body: JSON.stringify({ comentario: comentario || null }),
  });
}

/** Cotizacion de un enlace compartido (publico: el token firmado es la autorizacion). */
export async function getSharedQuoteApi(token) {
  return fetchApi(`/cotizaciones/compartidas/${encodeURIComponent(token)}`, { method: 'GET' });
}

/** Tiendas cuyo plan las pone en la portada; vienen barajadas. */
export async function getPortadaStoresApi({ signal } = {}) {
  return fetchApi('/tiendas/portada', { method: 'GET', signal, anonymous: true });
}

export async function getStoreProfileApi(storeId) {
  return fetchApi(`/tiendas/${storeId}`, { method: 'GET' });
}

export async function getStoreProductsApi(storeId, { page = 0, size = 12, texto, categoriaId, marca, sort, signal } = {}) {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  if (texto) params.set('texto', texto);
  if (categoriaId) params.set('categoriaId', String(categoriaId));
  // `marca` es la marca de VEHICULO, no la del repuesto: el backend la resuelve como filtro
  // de compatibilidad, asi que el resultado incluye ademas los repuestos universales.
  if (marca) params.set('marca', marca);
  if (sort) params.set('sort', sort);
  // El `signal` llegaba y se descartaba: al cambiar de tienda rapido quedaban peticiones
  // vivas que ya no le sirven a nadie.
  return fetchApi(`/tiendas/${storeId}/productos?${params.toString()}`, { method: 'GET', signal });
}

/** Los repuestos que pagaron por salir en las ofertas del inicio; vienen barajados para que se turnen. */
export async function getRepuestosEnPortadaApi({ signal } = {}) {
  return fetchApi('/inventario/productos/portada', { method: 'GET', signal, anonymous: true });
}

export async function getPublicProductsApi({ page = 0, size = 12, texto, patente, soloCotizacion, soloDestacados, categoriaId, subcategoriaId, marcaId, precioMin, precioMax, comunaId, proveedorId, compatibilidadMarca, compatibilidadModelo, compatibilidadAnio, compatibilidadVersionIds, condicion, origen, sort, signal } = {}) {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  // Sin `sort` el backend usa precio ascendente en el catalogo general y, con vehiculo, la regla
  // del 5-oct (compatible con Top, compatible, universal con Top, universal; lo mas vendido
  // primero dentro de cada grupo).
  if (sort) params.set('sort', sort);
  if (texto) params.set('texto', texto);
  if (patente) params.set('patente', patente);
  // Compatibilidad de vehiculo resuelta en el servidor (Specification `compatibilidadVehiculo`,
  // que ademas incluye los repuestos universales). Filtrar esto en el cliente sobre la pagina
  // actual daria resultados falsos apenas el catalogo crezca.
  if (compatibilidadMarca) params.set('compatibilidadMarca', compatibilidadMarca);
  if (compatibilidadModelo) params.set('compatibilidadModelo', compatibilidadModelo);
  if (compatibilidadAnio) params.set('compatibilidadAnio', String(compatibilidadAnio));
  // Versiones elegidas en el filtro avanzado (ids de filas del catalogo, una o varias). Regla del
  // 5-oct: es el unico filtro que distingue un GLI de otro; trae exactamente esas versiones mas lo
  // publicado sin version.
  const versionIds = Array.isArray(compatibilidadVersionIds)
    ? compatibilidadVersionIds.filter(Boolean)
    : String(compatibilidadVersionIds || '').split(',').filter(Boolean);
  if (versionIds.length) params.set('compatibilidadVersionIds', versionIds.join(','));
  if (soloCotizacion !== undefined) params.set('soloCotizacion', String(soloCotizacion));
  if (soloDestacados) params.set('soloDestacados', 'true');
  if (categoriaId) params.set('categoriaId', String(categoriaId));
  if (subcategoriaId !== undefined && subcategoriaId !== null && subcategoriaId !== '') params.set('subcategoriaId', String(subcategoriaId));
  if (marcaId) params.set('marcaId', String(marcaId));
  if (precioMin) params.set('precioMin', String(precioMin));
  if (precioMax) params.set('precioMax', String(precioMax));
  if (comunaId) params.set('comunaId', String(comunaId));
  // Filtro "Tienda" de los filtros avanzados, resuelto en el servidor sobre todo el catalogo.
  if (proveedorId) params.set('proveedorId', String(proveedorId));
  if (condicion) params.set('condicion', condicion);
  if (origen) params.set('origen', origen);
  return fetchApi(`/inventario/productos?${params.toString()}`, { method: 'GET', signal });
}

/**
 * Ficha pública de un producto. Se usa al entrar por URL directa
 * (`/repuestos/{id}-{slug}`), cuando no venimos navegando desde el catálogo.
 * Si el backend aún no expone el detalle unitario, el llamador cae al listado.
 */
export async function getPublicProductApi(productId, { signal } = {}) {
  return fetchApi(`/inventario/productos/${productId}`, { method: 'GET', signal });
}

/**
 * Sugerencias del buscador "para vehículo": "Aceite de caja para Toyota Yaris 2013-2025". El servidor entiende el
 * texto aunque venga con el vehículo ("aceite de caja toyota yaris 2015") o a medio escribir ("... toy").
 */
export async function getVehicleSuggestionsApi({ q, marca, modelo, anio, limite = 8, signal } = {}) {
  const params = new URLSearchParams({ q: String(q || '').trim(), limite: String(limite) });
  if (marca) params.set('marca', marca);
  if (modelo) params.set('modelo', modelo);
  if (anio) params.set('anio', String(anio));
  return fetchApi(`/inventario/productos/sugerencias?${params.toString()}`, { method: 'GET', signal, anonymous: true });
}

export async function getPublicCategoryCountsApi() {
  return fetchApi('/inventario/productos/resumen-categorias', { method: 'GET' });
}

/**
 * Paises de origen presentes hoy en el catalogo. `MarcaRepuesto.paisOrigen` es texto libre,
 * asi que la lista tiene que venir del backend en vez de estar escrita en el cliente.
 */
/**
 * Tiendas y comunas de TODO el catalogo publico para los filtros avanzados (Tienda/Comuna),
 * igual que la app: no salen de la pagina de productos ya cargada.
 * Responde { tiendas: [{id, nombre, comunaId, comuna, productos}], comunas: [{id, nombre, region, tiendas}] }.
 */
export async function getCatalogFilterOptionsApi({ signal } = {}) {
  return fetchApi('/inventario/productos/filtros', { method: 'GET', signal });
}

/**
 * Opciones de los filtros avanzados con una patente activa (regla del 4-oct): categorias,
 * subcategorias, marcas, condiciones, origenes, tiendas, comunas y rango de precio que existen
 * en el universo compatible con el auto, para no ofrecer filtros que devuelvan cero.
 */
export async function getVehicleFilterOptionsApi(catalogoId, { anio, proveedorId, signal } = {}) {
  const params = new URLSearchParams();
  if (Number(anio) > 0) params.set('anio', String(Number(anio)));
  // En la vista de una tienda las opciones se acotan a la tienda Y al vehiculo a la vez.
  if (proveedorId) params.set('proveedorId', String(proveedorId));
  const query = params.toString();
  return fetchApi(`/vehiculos-catalogo/${catalogoId}/repuestos/filtros${query ? `?${query}` : ''}`, { method: 'GET', signal });
}

/**
 * Marca, modelo, año y versión de vehículo que tienen repuestos publicados registrados como
 * compatibles (los universales no cuentan). Un paso de la cascada por llamada: sin marca trae
 * `marcas`; con marca, `modelos`; con marca+modelo, `anios`; con los tres, `versiones`.
 * Cada opción viene como { id, nombre, productos }.
 */
export async function getVehicleCascadeOptionsApi({ proveedorId, marcaId, modelo, anio, signal } = {}) {
  const params = new URLSearchParams();
  if (proveedorId) params.set('proveedorId', String(proveedorId));
  if (marcaId) params.set('marcaId', String(marcaId));
  if (modelo) params.set('modelo', modelo);
  if (anio) params.set('anio', String(anio));
  const query = params.toString();
  return fetchApi(`/inventario/productos/opciones-vehiculo${query ? `?${query}` : ''}`, { method: 'GET', signal });
}

/**
 * Opciones de los filtros avanzados del catálogo general con su conteo, solo con lo publicado:
 * mismo formato que `getVehicleFilterOptionsApi` más `condicionesConteo` y `origenesConteo`.
 * Con vehículo del panel se acota a lo compatible + universal (igual que el listado), y con
 * `proveedorId` a una sola tienda.
 */
export async function getPublishedFilterOptionsApi({
  proveedorId, compatibilidadMarca, compatibilidadModelo, compatibilidadAnio, compatibilidadVersionIds, signal,
} = {}) {
  const params = new URLSearchParams();
  if (proveedorId) params.set('proveedorId', String(proveedorId));
  if (compatibilidadMarca) params.set('compatibilidadMarca', compatibilidadMarca);
  if (compatibilidadModelo) params.set('compatibilidadModelo', compatibilidadModelo);
  if (compatibilidadAnio) params.set('compatibilidadAnio', String(compatibilidadAnio));
  String(compatibilidadVersionIds || '').split(',').filter(Boolean)
    .forEach((id) => params.append('compatibilidadVersionIds', id));
  const query = params.toString();
  return fetchApi(`/inventario/productos/opciones-filtro${query ? `?${query}` : ''}`, { method: 'GET', signal });
}

export async function getPublicPartOriginsApi({ signal } = {}) {
  return fetchApi('/inventario/productos/origenes', { method: 'GET', signal });
}

export async function getPartCategoriesApi() {
  return fetchApi('/catalogos/inventario/categorias-repuesto', { method: 'GET' });
}

export async function getPartBrandsApi(categoria) {
  const query = categoria ? `?categoria=${encodeURIComponent(categoria)}` : '';
  return fetchApi(`/catalogos/inventario/marcas-repuesto${query}`, { method: 'GET' });
}

export async function getPartSubcategoriesApi(categoriaId) {
  return fetchApi(`/catalogos/inventario/categorias-repuesto/${categoriaId}/subcategorias`, { method: 'GET' });
}

export async function getVehicleModelsApi(marcaId) {
  return fetchApi(`/catalogos/inventario/marcas-vehiculo/${marcaId}/modelos`, { method: 'GET' });
}

export async function getVehicleVersionsApi({ marca, modelo, anioDesde, anioHasta }) {
  const params = new URLSearchParams({ marca, modelo });
  if (anioDesde) params.set('anioDesde', String(anioDesde));
  if (anioHasta) params.set('anioHasta', String(anioHasta));
  return fetchApi(`/catalogos/inventario/versiones?${params.toString()}`, { method: 'GET' });
}

export async function getVehicleMotorsApi({ marca, modelo, anioDesde, anioHasta }) {
  const params = new URLSearchParams({ marca, modelo });
  if (anioDesde) params.set('anioDesde', String(anioDesde));
  if (anioHasta) params.set('anioHasta', String(anioHasta));
  return fetchApi(`/catalogos/inventario/motores?${params.toString()}`, { method: 'GET' });
}

/** Crea un producto personalizado mediante el mismo flujo multipart del panel de inventario. */
export async function createSellerInventoryProductApi(proveedorId, formData) {
  return fetchApi(`/proveedores/${proveedorId}/inventario/personalizado`, {
    method: 'POST',
    body: formData,
  });
}

/** Edita un producto personalizado, manteniendo las imágenes actuales si no se adjuntan nuevas. */
export async function updateSellerInventoryProductApi(proveedorId, productId, formData) {
  return fetchApi(`/proveedores/${proveedorId}/inventario/${productId}/editar`, {
    method: 'POST',
    body: formData,
  });
}

/** Marcas de vehículo disponibles para declarar la especialidad de una tienda. */
export async function getVehicleBrandsApi({ signal } = {}) {
  return fetchApi('/catalogos/inventario/marcas-vehiculo', { method: 'GET', signal });
}

/** Nombre y horario de la tienda autenticada (`PUT /proveedores/{id}/datos-tienda`, el mismo que usa la app). */
export async function updateStoreDataApi(sellerId, body) {
  return fetchApi(`/proveedores/${sellerId}/datos-tienda`, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
}

/** Reemplaza las marcas especialistas de la tienda autenticada. */
export async function updateStoreSpecialistBrandsApi(sellerId, marcaIds) {
  return fetchApi(`/proveedores/${sellerId}/marcas-especialistas`, {
    method: 'PUT',
    body: JSON.stringify({ marcaIds }),
  });
}

/**
 * Redes sociales de la tienda autenticada. Vacía quita la red. El servidor rechaza (400) todo
 * enlace que no sea del dominio de su red.
 */
export async function updateStoreSocialLinksApi(sellerId, links) {
  return fetchApi(`/proveedores/${sellerId}/redes-sociales`, {
    method: 'PUT',
    body: JSON.stringify(links),
  });
}

export async function sendDirectQuotationApi(quoteData) {
  return fetchApi('/cotizaciones/directa', {
    method: 'POST',
    body: JSON.stringify(quoteData),
  });
}

/**
 * Identificación por patente. Desde el 24-sep el backend la responde también sin sesión, con topes
 * diarios para las patentes nuevas (cada una es una consulta pagada a la API externa): superado el
 * tope responde 429 con un mensaje ya escrito para el usuario ("usa la búsqueda manual o inicia
 * sesión"), que se muestra tal cual. El 401 queda por compatibilidad con un backend anterior.
 */
export async function searchVehicleByPatenteApi(patente) {
  try {
    return await fetchApi(`/vehiculos/patente/${encodeURIComponent(patente)}`, { method: 'GET' });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      throw new ApiError(
        'Inicia sesión para identificar tu vehículo por patente.',
        401,
        error.data
      );
    }
    throw error;
  }
}

// Soporte y notificaciones del usuario autenticado.
export async function getMySupportTicketsApi(userId) {
  return fetchApi(`/support/tickets/mine/${userId}`, { method: 'GET' });
}

export async function getSupportTicketDetailApi(userId, ticketId) {
  return fetchApi(`/support/tickets/mine/${userId}/${ticketId}`, { method: 'GET' });
}

export async function getSupportTicketMessagesApi(userId, ticketId) {
  return fetchApi(`/support/tickets/mine/${userId}/${ticketId}/messages`, { method: 'GET' });
}

/** O39: archivos que soporte adjuntó al ticket (el dueño los puede ver). */
export async function getSupportTicketAttachmentsApi(userId, ticketId) {
  return fetchApi(`/support/tickets/mine/${userId}/${ticketId}/attachments`, { method: 'GET' });
}

export async function sendSupportTicketMessageApi(userId, ticketId, { mensaje, autorNombre } = {}) {
  return fetchApi(`/support/tickets/mine/${userId}/${ticketId}/messages`, {
    method: 'POST',
    body: JSON.stringify({
      autorTipo: 'USUARIO',
      autorNombre: autorNombre || 'Usuario',
      mensaje: String(mensaje || '').trim(),
    }),
  });
}

export async function closeSupportTicketApi(userId, ticketId) {
  return fetchApi(`/support/tickets/mine/${userId}/${ticketId}/close`, { method: 'PUT' });
}

export async function markSupportTicketReadApi(userId, ticketId) {
  return fetchApi(`/support/tickets/mine/${userId}/${ticketId}/read`, { method: 'PUT' });
}

export async function createSupportTicketApi(ticket) {
  return fetchApi('/support/tickets', {
    method: 'POST',
    body: JSON.stringify(ticket),
  });
}

/** Feedback autenticado sobre la experiencia general de la plataforma. */
export async function createSystemFeedbackApi({ calificacion, comentario }) {
  return fetchApi('/feedback', {
    method: 'POST',
    body: JSON.stringify({ calificacion, comentario }),
  });
}

export async function getMySystemFeedbackApi() {
  return fetchApi('/feedback/mine', { method: 'GET' });
}

export async function getPublicSystemFeedbackApi() {
  return fetchApi('/feedback/public', { method: 'GET' });
}

// O71b (pruebas de lanzamiento, 27-sep): `claim.proveedorId` es la tienda del reclamo; obligatoria
// en un pedido de varias tiendas (el reclamo es de la subordén), opcional con una sola.
export async function createOrderClaimApi(userId, orderId, claim) {
  return fetchApi(`/usuarios/${userId}/pedidos/${orderId}/reclamo`, {
    method: 'POST',
    body: JSON.stringify(claim),
  });
}

/** Califica los productos y la atención del vendedor para un pedido entregado/finalizado. */
export async function rateOrderApi(userId, orderId, items) {
  return fetchApi(`/usuarios/${userId}/pedidos/${orderId}/calificaciones`, {
    method: 'POST',
    body: JSON.stringify({ items }),
  });
}

// Reportes y disputas reales del usuario (antes se adivinaban filtrando texto
// libre de los tickets de soporte / el estado del pedido; ver ProfileSupportPanel).
export async function getMyReportsApi(userId) {
  return fetchApi(`/usuarios/${userId}/reportes/mios`, { method: 'GET' });
}

/** Crea un reporte contextual (pedido, producto, tienda o usuario). */
export async function createContextualReportApi(userId, { tipoObjeto, objetoId, motivo, descripcion }) {
  return fetchApi(`/usuarios/${userId}/reportes`, {
    method: 'POST',
    body: JSON.stringify({ tipoObjeto, objetoId: Number(objetoId), motivo, descripcion }),
  });
}

export async function getMyMediationsApi(userId) {
  return fetchApi(`/usuarios/${userId}/mediaciones/mias`, { method: 'GET' });
}

/** Reporta a la otra persona de una conversación (chat de cotización). */
export async function reportConversationApi(conversacionId, { motivo, descripcion }) {
  return fetchApi(`/conversaciones/${conversacionId}/reportar`, {
    method: 'POST',
    body: JSON.stringify({ motivo, descripcion }),
  });
}

// `proveedorId` (opcional): la tienda del pedido con la que es el chat. Solo hace
// falta en pedidos de varias tiendas; si se omite el backend usa la primera.
function proveedorQuery(proveedorId) {
  return proveedorId != null && proveedorId !== '' ? `?proveedorId=${proveedorId}` : '';
}
function appendProveedor(formData, proveedorId) {
  if (proveedorId != null && proveedorId !== '') formData.append('proveedorId', String(proveedorId));
}

export async function getMediationChatApi(pedidoId, proveedorId) {
  return fetchApi(`/pedidos/${pedidoId}/mediacion-chat${proveedorQuery(proveedorId)}`, { method: 'GET' });
}

/**
 * Paso 1 del checklist del vendedor: confirma stock y condiciones de entrega.
 * Ver docs/planes/plan_validacion_compatibilidad_pedido.md en el monorepo.
 */
export async function confirmOrderStockDeliveryApi(pedidoId) {
  return fetchApi(`/pedidos/${pedidoId}/confirmaciones/stock-entrega`, { method: 'POST' });
}

/**
 * Paso 2: confirma la compatibilidad de los repuestos con el vehículo del comprador.
 * Sin `pedidoItemIds` confirma todos los ítems del vendedor en ese pedido.
 */
export async function confirmOrderCompatibilityApi(pedidoId, pedidoItemIds) {
  return fetchApi(`/pedidos/${pedidoId}/confirmaciones/compatibilidad`, {
    method: 'POST',
    body: JSON.stringify({ pedidoItemIds: pedidoItemIds ?? null }),
  });
}

/**
 * Deshace el paso 2 del checklist del vendedor (lo marcó por error). El backend solo lo permite
 * antes de confirmar la venta y devuelve el pedido con el checklist reabierto.
 */
export async function unconfirmOrderCompatibilityApi(pedidoId) {
  return fetchApi(`/pedidos/${pedidoId}/confirmaciones/compatibilidad`, { method: 'DELETE' });
}

/** Inicia explícitamente el chat postventa comprador-vendedor. */
export async function startSellerChatApi(pedidoId, proveedorId) {
  return fetchApi(`/pedidos/${pedidoId}/chat-vendedor${proveedorQuery(proveedorId)}`, { method: 'POST' });
}

/**
 * Lista los chats con vendedor del usuario (con o sin mediación asociada).
 * `rol` = 'comprador' | 'vendedor' acota al perfil activo; sin rol devuelve ambos.
 */
export async function getMySellerChatsApi(userId, rol) {
  const query = rol ? `?rol=${rol}` : '';
  return fetchApi(`/usuarios/${userId}/chats-vendedor${query}`, { method: 'GET' });
}

/** Sube una imagen al chat peer-to-peer de la mediación. */
export async function uploadMediationChatImageApi(conversacionId, file) {
  const formData = new FormData();
  formData.append('imagen', file);
  return fetchApi(`/conversaciones/${conversacionId}/mediacion-imagenes`, {
    method: 'POST',
    body: formData,
    signal: AbortSignal.timeout(30000),
  });
}

/**
 * 13-oct: `respuesta` (y `texto` si la opcion lo pide) es la opcion elegida en la primera pregunta
 * del cuestionario (`preguntaInicial` del caso); con ella, motivo y descripcion son opcionales.
 */
export async function escalateMediationApi(pedidoId, { motivo, descripcion, imagenes, proveedorId, respuesta, texto }) {
  const formData = new FormData();
  if (motivo) formData.append('motivo', motivo);
  if (descripcion) formData.append('descripcion', descripcion);
  if (respuesta) formData.append('respuesta', respuesta);
  if (texto) formData.append('texto', texto);
  appendProveedor(formData, proveedorId);
  (imagenes || []).forEach((file) => formData.append('imagenes', file));
  // Timeout mas largo que el default de fetchApi (15s): son varias imagenes.
  return fetchApi(`/pedidos/${pedidoId}/mediacion-escalar`, {
    method: 'POST',
    body: formData,
    signal: AbortSignal.timeout(30000),
  });
}

// O79 (pruebas de lanzamiento, 27-sep): solo el comprador, con el reclamo abierto y antes de pedir
// un mediador; el backend rechaza a la tienda (403) y un caso en mediacion (400). `proveedorId`
// elige la tienda del caso en un pedido de varias, como el resto de los endpoints de mediacion.
export async function resolveMediationApi(pedidoId, { motivoResolucion, evidencias, proveedorId }) {
  const formData = new FormData();
  formData.append('motivoResolucion', motivoResolucion);
  appendProveedor(formData, proveedorId);
  (evidencias || []).forEach((file) => formData.append('evidencias', file));
  return fetchApi(`/pedidos/${pedidoId}/mediacion-resolver`, {
    method: 'POST',
    body: formData,
    signal: AbortSignal.timeout(30000),
  });
}

// Hilo con el mediador de RepuesTop. No tiene GET propio: se lee desde
// getMediationChatApi (`mensajesMediadorComprador` / `mensajesMediadorVendedor`
// segun el rol). El backend recibe `mensaje` como @RequestParam, asi que va
// como FormData igual que el resto de los endpoints de mediacion.
export async function sendMediatorMessageApi(pedidoId, mensaje, proveedorId) {
  const formData = new FormData();
  formData.append('mensaje', mensaje);
  appendProveedor(formData, proveedorId);
  return fetchApi(`/pedidos/${pedidoId}/mediacion-mensajes`, {
    method: 'POST',
    body: formData,
  });
}

/**
 * 12-oct (flujos guiados): la parte toca una opcion de una pregunta del mediador. `texto` y
 * `fotos` solo cuando la opcion los pide. El backend manda solo el siguiente paso a la otra
 * parte y devuelve el caso completo.
 */
export async function answerMediationQuestionApi(pedidoId, mensajeId, { respuesta, texto, fotos, proveedorId } = {}) {
  const formData = new FormData();
  formData.append('respuesta', respuesta);
  if (texto && String(texto).trim()) formData.append('texto', String(texto).trim());
  (fotos || []).forEach((file) => formData.append('fotos', file));
  appendProveedor(formData, proveedorId);
  return fetchApi(`/pedidos/${pedidoId}/mediacion-preguntas/${mensajeId}/responder`, {
    method: 'POST',
    body: formData,
    signal: AbortSignal.timeout(30000),
  });
}

/**
 * O63 (pruebas de lanzamiento, 25-sep): pasado el plazo del mediador y dentro de los 6 meses
 * de la garantia legal, el comprador pide ayuda a soporte desde el caso. Crea un ticket de
 * soporte ligado al pedido (o devuelve el que ya esta abierto) y responde el caso actualizado.
 */
export async function requestWarrantySupportApi(pedidoId, { comentario, proveedorId } = {}) {
  const formData = new FormData();
  if (comentario) formData.append('comentario', comentario);
  appendProveedor(formData, proveedorId);
  return fetchApi(`/pedidos/${pedidoId}/soporte-garantia`, {
    method: 'POST',
    body: formData,
  });
}

/** Aporta evidencia al expediente durante la mediacion (endpoint aparte del mensaje). */
export async function uploadMediationEvidenceApi(pedidoId, imagenes, proveedorId) {
  const formData = new FormData();
  appendProveedor(formData, proveedorId);
  (imagenes || []).forEach((file) => formData.append('imagenes', file));
  return fetchApi(`/pedidos/${pedidoId}/mediacion-evidencias`, {
    method: 'POST',
    body: formData,
    signal: AbortSignal.timeout(30000),
  });
}

export async function getNotificationsApi(userId, { soloNoLeidas = false } = {}) {
  return fetchApi(`/usuarios/${userId}/notificaciones${soloNoLeidas ? '?soloNoLeidas=true' : ''}`, { method: 'GET' });
}

export async function getUnreadNotificationsCountApi(userId) {
  return fetchApi(`/usuarios/${userId}/notificaciones/unread-count`, { method: 'GET' });
}

export async function markNotificationReadApi(userId, notificationId) {
  return fetchApi(`/usuarios/${userId}/notificaciones/${notificationId}/leida`, { method: 'PUT' });
}

/** Sin `ids` marca todas; con `ids` solo esas (lo visible segun la moderacion por perfil). */
export async function markAllNotificationsReadApi(userId, ids) {
  return fetchApi(`/usuarios/${userId}/notificaciones/leidas`, {
    method: 'PUT',
    ...(Array.isArray(ids) ? { body: JSON.stringify({ ids }) } : {}),
  });
}

/** Moderacion de notificaciones por perfil: `{ vendedor, comprador }` con TODAS | IMPORTANTES | NINGUNA. */
export async function getNotificationPreferencesApi(userId) {
  return fetchApi(`/usuarios/${userId}/preferencias-notificaciones`, { method: 'GET' });
}

export async function updateNotificationPreferencesApi(userId, payload) {
  return fetchApi(`/usuarios/${userId}/preferencias-notificaciones`, { method: 'PUT', body: JSON.stringify(payload) });
}

export async function deleteReadNotificationsApi(userId) {
  return fetchApi(`/usuarios/${userId}/notificaciones/leidas`, { method: 'DELETE' });
}

/** Un aviso abierto (se navego a su destino) se elimina: la campana solo muestra lo que aun no se abre. */
export async function deleteNotificationApi(userId, notificationId) {
  return fetchApi(`/usuarios/${userId}/notificaciones/${notificationId}`, { method: 'DELETE' });
}

// -------------------------------------------------------------
// TALLERES (buscador y perfil publico)
// -------------------------------------------------------------

/**
 * Buscador publico de talleres. El backend entrega solo talleres acreditados que ya publicaron
 * al menos un servicio (`TallerPerfilService.listarPublicos()`); no pagina.
 */
export async function getTalleresApi({ signal } = {}) {
  return fetchApi('/talleres', { method: 'GET', signal });
}

/** Perfil publico de un taller. Da 404 si no esta acreditado o aun no publica servicios. */
export async function getTallerApi(tallerId, { signal } = {}) {
  return fetchApi(`/talleres/${tallerId}`, { method: 'GET', signal });
}

/** Perfil del taller de la sesion, tambien cuando aun no es publico (sin servicios). 404 si no esta acreditado. */
export async function getMiTallerPerfilApi({ signal } = {}) {
  return fetchApi('/automotive-services/me/perfil', { method: 'GET', signal });
}

/**
 * Edita el perfil publico del taller de la sesion (`PUT /automotive-services/me/perfil`).
 * Los campos que no vienen no se tocan. Devuelve el perfil publico ya guardado.
 */
export async function updateMiTallerPerfilApi(payload) {
  return fetchApi('/automotive-services/me/perfil', { method: 'PUT', body: JSON.stringify(payload) });
}

/**
 * Sube fotos del taller a R2 y devuelve `{ imagenes: [{ key, url }] }` con rutas relativas al
 * proxy del backend. Timeout largo: son varias imagenes de hasta 5MB.
 */
/** Portadas oficiales exclusivas de talleres (`GET /automotive-services/me/portadas-plantilla`). */
export async function getTallerCoverTemplatesApi() {
  return fetchApi('/automotive-services/me/portadas-plantilla', { method: 'GET' });
}

/** Pone como portada del taller una de sus plantillas oficiales. Devuelve el perfil publico guardado. */
export async function selectTallerCoverTemplateApi(templateId) {
  return fetchApi('/automotive-services/me/portada-plantilla', { method: 'PUT', body: JSON.stringify({ templateId }) });
}

export async function uploadTallerPhotosApi(files) {
  const formData = new FormData();
  const comprimidas = await Promise.all((files || []).map((file) => compressImageFile(file)));
  comprimidas.forEach((file) => formData.append('imagenes', file));
  return fetchApi('/automotive-services/me/fotos', {
    method: 'POST',
    body: formData,
    signal: AbortSignal.timeout(30000),
  });
}

// -------------------------------------------------------------
// AGENDAMIENTO DE CITAS EN TALLERES
// -------------------------------------------------------------

/**
 * Reservas de un taller. La respuesta depende de QUIEN pregunta
 * (`AgendamientoService.listarPorTaller()`):
 *
 * - el dueño del taller recibe todas las reservas, de cualquier fecha y estado, con los datos
 *   completos del cliente. Es su agenda.
 * - cualquier otra sesion recibe solo las futuras en `pending` o `accepted`, con los datos del
 *   cliente CENSURADOS. Sirve para tachar los bloques ocupados sin exponer a quien reservo.
 */
export async function getTallerAppointmentsApi(tallerId, { signal } = {}) {
  return fetchApi(`/agendamientos/talleres/${tallerId}`, { method: 'GET', signal });
}

/** Reservas de la sesion: las que pidio como cliente y las que le hicieron a su taller, en una lista. */
export async function getMyAppointmentsApi({ signal } = {}) {
  return fetchApi('/agendamientos/mias', { method: 'GET', signal });
}

/** El taller anota el avance del trabajo por fases (la checklist completa). Devuelve el avance con las horas del servidor. */
export async function saveAppointmentProgressApi(appointmentId, avance) {
  return fetchApi(`/agendamientos/${appointmentId}/avance`, { method: 'PUT', body: JSON.stringify(avance) });
}

/** Mensajes privados de una cita vigente, visibles solo para cliente y taller. */
export async function getAppointmentMessagesApi(appointmentId, { signal } = {}) {
  return fetchApi(`/agendamientos/${appointmentId}/mensajes`, { method: 'GET', signal });
}

/** Envia un mensaje al otro participante de una cita vigente. */
export async function sendAppointmentMessageApi(appointmentId, text) {
  return fetchApi(`/agendamientos/${appointmentId}/mensajes`, {
    method: 'POST',
    body: JSON.stringify({ texto: text.trim() })
  });
}

/**
 * Reserva una hora. Exige sesion y falla con 400 si el taller no recibe reservas en linea, si el
 * bloque no pertenece a su horario, si ya paso o si es tu propio taller. Un 409 significa que
 * alguien tomo ese bloque mientras se llenaba el formulario.
 */
export async function createTallerAppointmentApi(tallerId, payload) {
  return fetchApi(`/agendamientos/talleres/${tallerId}`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

/**
 * Responde o cancela una reserva: `accepted` y `rejected` solo el taller y solo mientras siga
 * `pending`; `cancelled` el cliente (o el taller si ya la habia confirmado) fuera de las 24 horas.
 */
export async function updateAppointmentStatusApi(appointmentId, status, reason) {
  return fetchApi(`/agendamientos/${appointmentId}/estado`, {
    method: 'PATCH',
    body: JSON.stringify({ status, reason: reason?.trim() || undefined })
  });
}

/** El cliente califica al taller de una cita confirmada que ya comenzo (una vez por cita): estrellas 1-5 y comentario opcional. */
export async function rateAppointmentWorkshopApi(appointmentId, stars, comment) {
  return fetchApi(`/agendamientos/${appointmentId}/opinion`, {
    method: 'POST',
    body: JSON.stringify({ estrellas: stars, comentario: comment?.trim() || null })
  });
}

/**
 * El taller registra lo que pasó con una cita ya empezada (una vez). `mode` 'DIAGNOSTICO' deja `partsToBuy` para que el
 * cliente las compre; 'RESUELTO' anota el trabajo en el historial de su auto y pone al día `maintenanceItems`.
 */
export async function registerAppointmentResultApi(appointmentId, { outcome, detail, km, maintenanceItems, customerRating, diagnosis, notes, mode, partsToBuy }) {
  return fetchApi(`/agendamientos/${appointmentId}/resultado`, {
    method: 'POST',
    body: JSON.stringify({ resultado: outcome, detalle: detail?.trim(), kmIngreso: km ?? null, itemsMantencion: maintenanceItems ?? null, calificacionCliente: customerRating ?? null,
      diagnostico: diagnosis || null, observaciones: notes || null, modo: mode || null, repuestosAComprar: partsToBuy || null })
  });
}

/**
 * Mueve una cita propia a otro bloque del mismo taller. Una sola operacion en el backend:
 * cancela la anterior, crea la nueva enlazada y avisa al taller del cambio.
 */
export async function rescheduleAppointmentApi(appointmentId, payload) {
  return fetchApi(`/agendamientos/${appointmentId}/reagendar`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

/**
 * Horas que el taller de la sesion anoto a mano (`CLIENTE`) o bloqueo (`BLOQUEO`) entre dos fechas, y los feriados del rango en
 * que no atiende: `{ horas: [{id, tipo, fecha, hora, termino, nombre, telefono, patente, vehiculo, nota}], feriados: ['AAAA-MM-DD'] }`.
 */
export async function getOwnHoursApi(desde, hasta, { signal } = {}) {
  return fetchApi(`/agendamientos/horas-propias?desde=${desde}&hasta=${hasta}`, { method: 'GET', signal });
}

/** Anota a un cliente o bloquea; `horas` son los inicios de cada bloque. Se guardan todas o ninguna (409 si una ya esta tomada). */
export async function createOwnHoursApi(datos) {
  return fetchApi('/agendamientos/horas-propias', { method: 'POST', body: JSON.stringify(datos) });
}

export async function updateOwnHourApi(id, datos) {
  return fetchApi(`/agendamientos/horas-propias/${id}`, { method: 'PUT', body: JSON.stringify(datos) });
}

export async function deleteOwnHourApi(id) {
  return fetchApi(`/agendamientos/horas-propias/${id}`, { method: 'DELETE' });
}

/** Contadores de citas vigentes de la sesion: `{ cliente: {pendientes, aceptadas}, taller: {porResponder, aceptadas, hoy} }`. */
export async function getAppointmentsSummaryApi({ signal } = {}) {
  return fetchApi('/agendamientos/resumen', { method: 'GET', signal });
}

/**
 * Manda el resumen de la cita por correo al cliente y al taller. Es solo el despacho del mail:
 * la reserva ya quedo guardada por el POST.
 */
export async function sendAppointmentSummaryEmailsApi(payload) {
  return fetchApi('/agendamientos/notificaciones', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

/** Crea una notificacion in-app para un usuario. Responde 204 sin cuerpo. */
export async function createUserNotificationApi(userId, payload) {
  return fetchApi(`/usuarios/${userId}/notificaciones`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

/**
 * Igual que la anterior pero apuntando a un proveedor: el backend la entrega al
 * usuario dueño de ese proveedor (`NotificationController.crearParaProveedor()`).
 */
export async function createProviderNotificationApi(proveedorId, payload) {
  return fetchApi(`/proveedores/${proveedorId}/notificaciones`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

// -------------------------------------------------------------
// MONEDERO DE FICHAS
// -------------------------------------------------------------

/**
 * Saldo del monedero. El backend lo calcula sumando `RT_movimiento_ficha`, no lo
 * guarda en una columna, asi que no hay dos numeros que puedan discrepar.
 *
 * Devuelve tambien `costosPorTier`: el tarifario de publicacion. Mientras la web
 * lo replique a mano en `UPGRADE_TOKEN_COSTS`, cambiar un precio obliga a
 * desplegar las tres plataformas a la vez.
 *
 * Esta consulta es de solo lectura: las cuentas nuevas comienzan con saldo cero
 * hasta que compren Monedas o reciban un crédito explícito.
 */
export async function getFichasBalanceApi({ signal } = {}) {
  return fetchApi('/fichas/saldo', { method: 'GET', signal });
}

/** Saldo + historial de movimientos, del mas nuevo al mas viejo. */
export async function getFichasMovimientosApi({ signal } = {}) {
  return fetchApi('/fichas/movimientos', { method: 'GET', signal });
}

/**
 * Informa una compra de monedas ya pagada. El backend la registra para
 * Administracion Contable Y acredita las monedas en el monedero.
 *
 * `referenciaPago` es la llave de idempotencia: si la misma referencia llega dos
 * veces, la compra no se registra ni se acredita de nuevo.
 */
/** Catalogo de packs de Monedas. Unica fuente de verdad del precio. */
export async function getFichasPacksApi() {
  return fetchApi('/fichas/packs', { method: 'GET' });
}

/**
 * Arranca el cobro de una recarga. Devuelve `{ url, token }`: la URL es la de la pasarela, a
 * donde hay que mandar al usuario. No acredita nada.
 */
/**
 * Enlace de un solo uso para ver y descargar el documento tributario de una recarga.
 *
 * Es el equivalente de `getSaleReceiptUrlApi` para el documento #3 (la boleta o factura que
 * RepuesTop emite por la compra de Monedas). El backend comprueba que la compra sea del usuario
 * autenticado antes de emitir el token.
 */
export async function getRechargeReceiptUrlApi(compraId) {
  return fetchApi(`/fichas/compras/${compraId}/documento-url`, { method: 'GET' });
}

/** Que documento sugerirle al comprador y con que datos prellenar el formulario. */
export async function getDatosDocumentoRecargaApi({ signal } = {}) {
  return fetchApi('/fichas/recargas/datos-documento', { method: 'GET', signal });
}

export async function iniciarRecargaFichasApi(payload) {
  return fetchApi('/fichas/recargas', { method: 'POST', body: JSON.stringify(payload) });
}

// ------------------------------------------------------------- Tiendita RepuesTop

/** Lo que la Tiendita le vende a esta cuenta, con su precio de verdad. */
export async function getCatalogoTienditaApi({ signal } = {}) {
  return fetchApi('/tiendita/catalogo', { method: 'GET', signal });
}

/** Lo que se puede elegir para una oferta (sus repuestos, encargos o fallas), con el motivo de lo que no sirve. */
export async function getElegiblesTienditaApi({ oferta, tipo, texto, orden, signal }) {
  const params = new URLSearchParams({ oferta, tipo });
  if (texto) params.set('texto', texto);
  if (orden) params.set('orden', orden);
  return fetchApi(`/tiendita/elegibles?${params}`, { method: 'GET', signal });
}

/** Arranca el pago de la bolsa: `{ url, token }` de Flow. Si repite algo responde 409 con `repetidas`. */
export async function iniciarCompraTienditaApi(payload) {
  return fetchApi('/tiendita/compras', { method: 'POST', body: JSON.stringify(payload) });
}

/** Lo que compró la cuenta: lo activo, lo pendiente de usar y lo que se está confirmando. */
export async function getMisComprasTienditaApi({ signal } = {}) {
  return fetchApi('/tiendita/mis-compras', { method: 'GET', signal });
}

/** Elige el repuesto, el encargo o la falla donde se usa una compra. */
export async function usarCompraTienditaApi(id, destino, detalle) {
  return fetchApi(`/tiendita/mis-compras/${id}/uso`, { method: 'PATCH', body: JSON.stringify({ destino: String(destino), detalle }) });
}

/** Lo que quiere en su reel. */
export async function pedirReelTienditaApi(id, texto) {
  return fetchApi(`/tiendita/mis-compras/${id}/reel`, { method: 'PATCH', body: JSON.stringify({ texto }) });
}

export async function avisoTienditaVistoApi() {
  return fetchApi('/tiendita/mis-compras/aviso-visto', { method: 'POST' });
}

/** Ids de las tiendas o talleres que compraron «Primero en el directorio». */
export async function getPrimerosDirectorioApi(tipo, { signal } = {}) {
  return fetchApi(`/${tipo}/primeros`, { method: 'GET', signal, anonymous: true });
}

// -------------------------------------------------------------
// FASE 4: HERRAMIENTAS DE VENDEDOR, INVENTARIO Y VERIFICACIÓN
// -------------------------------------------------------------

/**
 * Responde una pregunta pública realizada sobre un producto del catálogo.
 */
export async function answerProductQuestionApi(productoId, preguntaId, payload) {
  return fetchApi(`/inventario/productos/${productoId}/preguntas/${preguntaId}/respuesta`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

/**
 * Pausa temporalmente un producto del inventario para que no aparezca en búsquedas públicas.
 */
export async function pauseSellerProductApi(proveedorId, productoId) {
  return fetchApi(`/proveedores/${proveedorId}/inventario/${productoId}/pausa`, {
    method: 'POST',
  });
}

/**
 * Retoma o despausa un producto del inventario.
 */
export async function resumeSellerProductApi(proveedorId, productoId) {
  return fetchApi(`/proveedores/${proveedorId}/inventario/${productoId}/retomar`, {
    method: 'POST',
  });
}

/** Un producto del inventario propio (tambien si esta pausado). */
export async function getSellerProductApi(proveedorId, productoId, { signal } = {}) {
  return fetchApi(`/proveedores/${proveedorId}/inventario/${productoId}`, { method: 'GET', signal });
}

/**
 * Elimina un producto del inventario. Es una baja LOGICA en el backend
 * (`InventarioProveedorController.eliminarProducto`): la fila queda inactiva para conservar la
 * trazabilidad de pedidos y cotizaciones. La app ya lo ofrecia; la web solo podia pausar.
 */
export async function deleteSellerProductApi(proveedorId, productoId) {
  return fetchApi(`/proveedores/${proveedorId}/inventario/${productoId}`, {
    method: 'DELETE',
  });
}

// No hay `GET /proveedores/{id}/shipping-methods`: PerfilProveedorController solo expone
// el PUT. Habia un getter apuntando ahi que hubiera dado 405 (no 404, que era lo unico
// que atajaba). Los metodos configurados llegan dentro de `GET /proveedores/{id}/tienda`.

/**
 * Actualiza los métodos de envío que acepta la tienda y, si se pasa, el mínimo de despacho (22-nov): un monto en
 * pesos, o `null` para apagarlo. Sin el tercer argumento el mínimo guardado no se toca.
 */
export async function updateSellerShippingMethodsApi(proveedorId, shippingMethods, minimoDespacho, minimoEncargo) {
  // Mínimo para encargo (28-nov): igual que el de despacho, sin el argumento el guardado no se toca.
  const body = { shippingMethods };
  if (minimoDespacho !== undefined) body.minimoDespacho = minimoDespacho;
  if (minimoEncargo !== undefined) body.minimoEncargo = minimoEncargo;
  return fetchApi(`/proveedores/${proveedorId}/shipping-methods`, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
}

/**
 * Contrato de adhesión en PDF para leerlo ANTES de aceptarlo.
 *
 * Lo genera el backend con el mismo generador que produce el PDF firmado, asi que el
 * vendedor lee exactamente lo que va a aceptar. El texto del contrato vive solo alla:
 * traerlo al cliente seria una segunda version del mismo documento legal.
 */
export async function getSellerAdhesionPreviewApi(proveedorId, { signal } = {}) {
  return fetchApi(`/proveedores/${proveedorId}/adhesion/preview`, {
    method: 'GET',
    asBlob: true,
    signal,
  });
}

/**
 * Documentos cargados de la tienda, ya en el orden en que se muestran (los del registro y, al final, el contrato firmado).
 * Mismo endpoint que `utils/store-documents.ts` de la app.
 */
export async function getStoreDocumentsApi(proveedorId, { signal } = {}) {
  const data = await fetchApi(`/proveedores/${encodeURIComponent(proveedorId)}/documentos`, { method: 'GET', signal });
  return Array.isArray(data) ? data : [];
}

/** Enlace de un solo uso (5 minutos) para ver un documento privado de la tienda. */
export async function getStoreDocumentUrlApi(proveedorId, tipo) {
  return fetchApi(`/proveedores/${encodeURIComponent(proveedorId)}/documentos/${encodeURIComponent(tipo)}/url`, { method: 'GET' });
}

/**
 * Consulta el estado de verificación y revisión documental del proveedor.
 */
export async function getSellerVerificationStatusApi(proveedorId, { signal } = {}) {
  try {
    return await fetchApi(`/proveedores/${proveedorId}/verificacion`, { method: 'GET', signal });
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

/**
 * Sube documentos de verificación comercial del proveedor (multipart).
 */
export async function submitSellerVerificationApi(proveedorId, formData) {
  return fetchApi(`/proveedores/${proveedorId}/verificacion`, {
    method: 'POST',
    body: formData,
    signal: AbortSignal.timeout(30000),
  });
}

/**
 * Actualiza documentos de verificación en caso de correcciones solicitadas.
 */
export async function updateSellerVerificationApi(proveedorId, formData) {
  return fetchApi(`/proveedores/${proveedorId}/verificacion`, {
    method: 'PUT',
    body: formData,
    signal: AbortSignal.timeout(30000),
  });
}

/**
 * Envía una apelación formal ante una verificación rechazada.
 */
export async function appealSellerVerificationApi(proveedorId, apelacion) {
  return fetchApi(`/proveedores/${proveedorId}/verificacion/apelar`, {
    method: 'POST',
    body: JSON.stringify({ apelacion }),
  });
}

/**
 * Registra la aceptación del Contrato de Adhesión del proveedor.
 */
export async function acceptSellerAdhesionApi(proveedorId) {
  return fetchApi(`/proveedores/${proveedorId}/adhesion`, {
    method: 'POST',
  });
}

/**
 * La tienda declara ser contribuyente de IVA (Circular SII 39 de 2025). Para tiendas ya aprobadas
 * que no la hicieron al subir sus documentos. La IP y la fecha las registra el servidor.
 */
export async function declareSellerIvaApi(proveedorId) {
  return fetchApi(`/proveedores/${proveedorId}/declaracion-iva`, {
    method: 'POST',
  });
}

// -------------------------------------------------------------
// FASE 6: CHATS CON IMAGEN
// -------------------------------------------------------------

/**
 * Sube una imagen al chat de conversación / cotización.
 */
export async function uploadConversationImageApi(conversacionId, file, { signal } = {}) {
  const formData = new FormData();
  formData.append('imagen', file);
  return fetchApi(`/conversaciones/${conversacionId}/imagenes`, {
    method: 'POST',
    body: formData,
    signal: signal || AbortSignal.timeout(30000),
  });
}

// -------------------------------------------------------------
// FASE 5: DESCUBRIMIENTO, VEHÍCULOS Y FAVORITOS
// -------------------------------------------------------------

/**
 * Obtiene las preguntas públicas realizadas por el comprador autenticado.
 */
export async function getBuyerProductQuestionsApi({ signal } = {}) {
  try {
    const res = await fetchApi('/usuarios/me/preguntas-productos', { method: 'GET', signal });
    return Array.isArray(res) ? res : (res?.content || []);
  } catch (err) {
    if (err.status === 404) return [];
    throw err;
  }
}

/**
 * OJO: estas dos funciones TODAVIA NO LAS USA NINGUNA VISTA.
 *
 * Son la mitad de la busqueda por vehiculo (A16 del plan de paridad). En la app, elegir
 * un vehiculo filtra el catalogo, la tienda y el directorio; en la web `activeVehicle`
 * es decorativo (muestra "Compatible con {patente}" y nada mas), y su `catalogoId` se
 * adapta pero no se consume.
 *
 * Quedan escritas a proposito para quien conecte la vista, pero A16 sigue PENDIENTE:
 * que existan aca no significa que la funcion exista para el usuario. Conectarlas
 * implica una segunda fuente de datos en PartsCatalogView, porque
 * `/vehiculos-catalogo/{id}/repuestos` devuelve `RepuestoOfertaPageDTO` con las ofertas
 * anidadas, no el listado plano de `/inventario/productos`.
 */

/**
 * Consulta información detallada de vehículos en catálogo por sus IDs.
 */
export async function getInventoryVehicleCatalogsApi(ids, { signal } = {}) {
  if (!ids || !ids.length) return [];
  const params = new URLSearchParams({ ids: ids.join(',') });
  return fetchApi(`/catalogos/inventario/vehiculo-catalogos?${params.toString()}`, { method: 'GET', signal });
}

/**
 * Retorna las ofertas de repuestos compatibles con un vehiculo_catalogo específico.
 */
export async function getVehicleCatalogPartsApi(catalogoId, { anio, sort, categoriaId, subcategoriaId, marcaId, precioMin, precioMax, texto, condicion, origen, comunaId, soloCotizacion, proveedorId, page = 0, size = 20, signal } = {}) {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  // Anio del auto del comprador. El catalogoId es una version con un rango de anios: con el
  // anio real el backend trae lo registrado en todas las versiones del modelo que le sirven.
  if (Number(anio) > 0) params.set('anio', String(Number(anio)));
  // Orden elegido por el comprador. El backend lo aplica dentro de cada grupo: compatible con
  // Top, compatible, universal con Top y universal nunca se mezclan.
  if (sort) params.set('sort', sort);
  if (categoriaId) params.set('categoriaId', String(categoriaId));
  if (subcategoriaId !== undefined && subcategoriaId !== null && subcategoriaId !== '') params.set('subcategoriaId', String(subcategoriaId));
  if (condicion) params.set('condicion', condicion);
  if (origen) params.set('origen', origen);
  if (comunaId) params.set('comunaId', String(comunaId));
  if (soloCotizacion !== undefined) params.set('soloCotizacion', String(soloCotizacion));
  if (marcaId) params.set('marcaId', String(marcaId));
  if (precioMin) params.set('precioMin', String(precioMin));
  if (precioMax) params.set('precioMax', String(precioMax));
  if (texto) params.set('texto', texto);
  // Acota el cruce a una tienda. La ficha publica lo usa para no traerse las ofertas
  // compatibles de todo el marketplace y descartarlas despues en el navegador.
  if (proveedorId) params.set('proveedorId', String(proveedorId));
  return fetchApi(`/vehiculos-catalogo/${catalogoId}/repuestos?${params.toString()}`, { method: 'GET', signal });
}

/**
 * Registra o identifica un vehículo ingresado manualmente por el usuario.
 */
export async function createManualVehicleApi(data) {
  return fetchApi('/vehiculos/manual', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

/**
 * Agrega un producto a la lista de favoritos del usuario.
 */
export async function addFavoriteApi(usuarioId, productoId) {
  return fetchApi(`/usuarios/${usuarioId}/favoritos`, {
    method: 'POST',
    body: JSON.stringify({ proveedorProductoId: Number(productoId) }),
  });
}

/**
 * Elimina un producto de la lista de favoritos del usuario por su ID de favorito.
 */
export async function removeFavoriteApi(usuarioId, favoritoId) {
  return fetchApi(`/usuarios/${usuarioId}/favoritos/${favoritoId}`, {
    method: 'DELETE',
  });
}

/**
 * Consulta si un producto específico está en los favoritos del usuario.
 */
export async function checkIsFavoriteApi(usuarioId, productoId, { signal } = {}) {
  try {
    return await fetchApi(`/usuarios/${usuarioId}/favoritos/productos/${productoId}`, { method: 'GET', signal });
  } catch (err) {
    if (err.status === 404) return { esFavorito: false };
    throw err;
  }
}

// -------------------------------------------------------------
// ACREDITACIÓN DE SERVICIO AUTOMOTRIZ
// -------------------------------------------------------------

/**
 * Consulta el expediente de acreditación de servicio de la cuenta autenticada.
 *
 * Es un expediente INDEPENDIENTE de la verificación de la tienda
 * (`getSellerVerificationStatusApi`): aunque el proveedor ya esté verificado,
 * para publicar servicios debe presentar de nuevo los tres documentos.
 * Devuelve `null` cuando todavía no hay solicitud presentada.
 */
export async function getAutomotiveServiceAccreditationApi({ signal } = {}) {
  try {
    return await fetchApi('/automotive-services/me', { method: 'GET', signal });
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

/**
 * Envía el expediente de acreditación con sus tres documentos (multipart).
 */
export async function submitAutomotiveServiceAccreditationApi(data, files) {
  const formData = new FormData();
  formData.append('data', JSON.stringify({ ...data, canal: 'MARKETPLACE_WEB' }));
  // Solo viajan los documentos nuevos: al corregir, el backend conserva los ya
  // recibidos que no se reemplazan.
  ['identidad', 'inicioActividades', 'patenteMunicipal'].forEach((key) => {
    if (files[key]) formData.append(key, files[key]);
  });
  return fetchApi('/automotive-services/me', {
    method: 'POST',
    body: formData,
    signal: AbortSignal.timeout(30000),
  });
}

/**
 * Cambia la atención 24/7 / urgencias y, si viene `horario`, el "Horario principal" del
 * taller sin reabrir el expediente. Misma vía que la app (`PATCH /me/horario`).
 */
export async function updateAutomotiveServiceHoursApi(payload) {
  return fetchApi('/automotive-services/me/horario', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

// -------------------------------------------------------------
// AGENDAS CON NOMBRE (sincronizadas web + móvil, `/api/v1/agenda-configs`)
// -------------------------------------------------------------

/** Lista las agendas con nombre de la cuenta autenticada. */
export async function fetchAgendaConfigsApi({ signal } = {}) {
  return fetchApi('/agenda-configs', { method: 'GET', signal });
}

/**
 * Certificado de cumplimiento tributario del semestre (Res. SII 168 de 2025: la plataforma lo
 * verifica en enero y julio). Subirlo NO devuelve la tienda a revision.
 */
export async function getSellerCertificadoCumplimientoApi(proveedorId, { signal } = {}) {
  return fetchApi(`/proveedores/${proveedorId}/certificado-cumplimiento`, { signal });
}

export async function uploadSellerCertificadoCumplimientoApi(proveedorId, file) {
  const formData = new FormData();
  formData.append('archivo', file);
  return fetchApi(`/proveedores/${proveedorId}/certificado-cumplimiento`, {
    method: 'POST',
    body: formData,
  });
}

/** Automotoras aprobadas para el inicio, primero las que más publican; se ven sin sesión. */
export async function getAutomotorasPortadaApi({ signal } = {}) {
  return fetchApi('/automotoras/portada', { method: 'GET', signal, anonymous: true });
}

/** Talleres con plan Avanzado para el inicio y el buscador. */
export async function getTalleresPortadaApi({ signal } = {}) {
  return fetchApi('/talleres/portada', { method: 'GET', signal });
}
