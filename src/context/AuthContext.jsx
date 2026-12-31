import React, { createContext, useContext, useState, useEffect } from 'react';
import { registerWorkshopApi } from '../services/workshopApi';
import { loginApi, loginByTaxIdApi, loginGoogleApi, logoutApi, getProfileApi, updateProfileApi, deleteAccountApi, registerBuyerApi, registerSellerApi, verifyRegisterEmailApi, resendRegisterCodeApi, resolveMediaUrl, acceptTermsApi } from '../services/api';
import { clearSessionData } from '../utils/sessionCleanup';
import { usarTasaDeLaTienda } from '../utils/pricing';

const AuthContext = createContext(null);

function normalizeUserMedia(profile) {
  if (!profile) return profile;
  const rawRole = String(profile.role || profile.rol || '').toUpperCase();
  // userId identifica la cuenta; sellerId/proveedorId identifica la tienda; buyerId/compradorId identifica al comprador.
  const sellerId = profile.sellerId ?? profile.proveedorId ?? profile.tiendaId ?? null;
  const buyerId = profile.buyerId ?? profile.compradorId ?? null;
  return {
    ...profile,
    // WORKSHOP es el perfil Taller (cuenta propia): compra como un comprador y suma lo de su taller.
    role: profile.role || (rawRole === 'SELLER' ? 'SELLER' : rawRole === 'TALLER' ? 'WORKSHOP' : 'BUYER'),
    sellerId: sellerId != null ? (isNaN(Number(sellerId)) ? sellerId : Number(sellerId)) : null,
    buyerId: buyerId != null ? (isNaN(Number(buyerId)) ? buyerId : Number(buyerId)) : null,
    userProfileUrl: resolveMediaUrl(profile.userProfileUrl),
    logoUrl: resolveMediaUrl(profile.logoUrl),
    coverUrl: resolveMediaUrl(profile.coverUrl),
    captadorCasaRepuestos: profile.captadorCasaRepuestos
      ? {
        ...profile.captadorCasaRepuestos,
        fotoPerfil: resolveMediaUrl(profile.captadorCasaRepuestos.fotoPerfil),
      }
      : null,
    captadorPublicidad: profile.captadorPublicidad
      ? {
        ...profile.captadorPublicidad,
        fotoPerfil: resolveMediaUrl(profile.captadorPublicidad.fotoPerfil),
      }
      : null,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem('repuestop_user');
    return savedUser ? normalizeUserMedia(JSON.parse(savedUser)) : null;
  });

  const [token, setToken] = useState(() => {
    return localStorage.getItem('repuestop_token') || null;
  });

  // Salió por su cuenta: la próxima persona no debe heredar la página en que estaba (ver RequireAuth).
  const [loggedOutByUser, setLoggedOutByUser] = useState(false);
  const [role, setRole] = useState(() => {
    return localStorage.getItem('repuestop_role') || (user?.role || 'BUYER');
  });

  const [isLoading, setIsLoading] = useState(false);

  // La comisión de la tienda con sesión manda en los textos y calculadoras de precios (18-dic).
  useEffect(() => {
    usarTasaDeLaTienda(user?.serviceRate ?? null);
  }, [user?.serviceRate]);

  // Validar siempre la sesión en segundo plano al montar si hay token
  useEffect(() => {
    if (token) {
      getProfileApi()
        .then((profile) => {
          // Se FUSIONA con lo guardado: el perfil no trae los datos del login (plazo de la
          // suspension, si puede apelar...). Reemplazarlo los borraba al recargar la pagina
          // y el aviso perdia la fecha de fin (pruebas en dev, 2026-10-09).
          setUser((previous) => {
            const merged = { ...(previous || {}), ...normalizeUserMedia(profile) };
            localStorage.setItem('repuestop_user', JSON.stringify(merged));
            return merged;
          });
          if (profile.role) setRole(profile.role);
        })
        .catch((err) => {
          // Solo el 401 significa "tu sesion ya no sirve". Un 403 es "estas autenticado
          // pero no puedes entrar aqui", y con una tienda BLOQUEADA el backend responde
          // 403 a todo lo que no este en la whitelist de `JwtAuthenticationFilter`,
          // `/users/perfil` incluido. Tratarlo como 401 cerraba la sesion, mostraba el
          // login, aceptaba las credenciales y volvia a cerrarla: un bucle sin salida
          // justo para el usuario que necesita entrar a apelar.
          if (err?.status === 401) {
            logoutLocal();
          }
        });
    }
  }, [token]);

  // Escuchar eventos 401, sesión expirada, token renovado y cambios de localStorage entre pestañas
  useEffect(() => {
    const handleUnauthorized = () => logoutLocal();
    const handleExpired = () => logoutLocal();
    const handleTokenRefreshed = (e) => {
      if (!e.detail?.token) return;
      // El refresh trae el mismo payload que login/registro (comuna, region, direccion,
      // shippingMethods...), pero antes solo se actualizaba el token. Si esos datos
      // faltaban al iniciar sesion -o cambiaron despues, como una comuna agregada mas
      // tarde- el usuario cacheado quedaba desactualizado en localStorage hasta el
      // proximo login manual: nada volvia a escribir `repuestop_user`. `saveSession` ya
      // hace el merge correcto para login/registro; se reusa aca en vez de duplicarlo.
      //
      // Sin `preferredRole`: el refresh siempre trae `role` (raiz y dentro de `usuario`),
      // asi que agregar `role` al closure solo agregaria una dependencia stale a este
      // efecto -que corre una sola vez, al montar- sin cambiar el resultado.
      saveSession(e.detail);
    };
    const handleStorage = (e) => {
      if (e.key === 'repuestop_token') {
        if (!e.newValue) {
          logoutLocal();
        } else {
          setToken(e.newValue);
        }
      }
    };

    window.addEventListener('repuestop:unauthorized', handleUnauthorized);
    window.addEventListener('repuestop:session_expired', handleExpired);
    window.addEventListener('repuestop:token_refreshed', handleTokenRefreshed);
    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener('repuestop:unauthorized', handleUnauthorized);
      window.removeEventListener('repuestop:session_expired', handleExpired);
      window.removeEventListener('repuestop:token_refreshed', handleTokenRefreshed);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const saveSession = (authResponse, preferredRole) => {
    setLoggedOutByUser(false);
    const accessToken = authResponse.token || authResponse.accessToken;
    const baseUser = authResponse.usuario || authResponse.user || {
      userId: authResponse.userId,
      email: authResponse.email,
      userName: authResponse.userName,
      role: authResponse.role,
    };

    // El backend es la fuente de verdad del rol y de los datos de tienda (buyerId/sellerId/storeName),
    // igual que en mobile (auth-registration.ts buildSession). El rol preseleccionado en el modal
    // es solo un valor de respaldo si el backend no informa uno (ej. respuestas legadas).
    const userData = normalizeUserMedia({
      ...baseUser,
      buyerId: authResponse.buyerId ?? baseUser.buyerId,
      sellerId: authResponse.sellerId ?? baseUser.sellerId,
      storeName: authResponse.storeName ?? baseUser.storeName,
      // Cuenta Taller: id del expediente (ficha publica) y nombre del taller.
      workshopId: authResponse.workshopId ?? baseUser.workshopId,
      workshopName: authResponse.workshopName ?? baseUser.workshopName,
      // Cuenta de automotora: es de comprador, con su expediente (`utils/automotora.ts`).
      dealerId: authResponse.dealerId ?? baseUser.dealerId ?? null,
      dealerName: authResponse.dealerName ?? baseUser.dealerName ?? null,
      dealerStatus: authResponse.dealerStatus ?? baseUser.dealerStatus ?? null,
      region: authResponse.region ?? baseUser.region,
      comuna: authResponse.comuna ?? baseUser.comuna,
      address: authResponse.address ?? baseUser.address,
      shippingMethods: authResponse.shippingMethods ?? baseUser.shippingMethods,
      // Comisión de la tienda (la de su plan, o la estándar): los textos y calculadoras del vendedor la usan.
      serviceRate: authResponse.serviceRate ?? baseUser.serviceRate ?? null,
      // `sellerBlocked` / `sellerBlockReason` / `sellerCanAppeal` viajan en la RAIZ de
      // LoginResponseDTO, no dentro de `usuario`, asi que sin copiarlos aqui se perdian
      // enteros. Son el respaldo del banner cuando `GET /proveedores/{id}/estado-cuenta`
      // no esta disponible.
      sellerBlocked: authResponse.sellerBlocked ?? baseUser.sellerBlocked,
      sellerBlockReason: authResponse.sellerBlockReason ?? baseUser.sellerBlockReason,
      sellerCanAppeal: authResponse.sellerCanAppeal ?? baseUser.sellerCanAppeal,
      // H59 fase 3: suspendida sin fraude, puede completar sus ventas ya pagadas.
      sellerComplianceMode: authResponse.sellerComplianceMode ?? baseUser.sellerComplianceMode,
      // Mismo caso que arriba pero para el comprador: tambien viajan en la RAIZ de
      // LoginResponseDTO.
      buyerBlocked: authResponse.buyerBlocked ?? baseUser.buyerBlocked,
      buyerBlockReason: authResponse.buyerBlockReason ?? baseUser.buyerBlockReason,
      buyerCanAppeal: authResponse.buyerCanAppeal ?? baseUser.buyerCanAppeal,
      // Plazo de la suspension temporal (null = indefinida). La app ya los mostraba; sin
      // copiarlos aqui la web no podia decir hasta cuando dura la sancion.
      suspendedUntil: authResponse.suspendedUntil ?? baseUser.suspendedUntil,
      suspensionDuration: authResponse.suspensionDuration ?? baseUser.suspensionDuration,
      // SuspensionCuentaDTO del perfil con que entra (ver utils/accountSuspension).
      suspension: authResponse.suspension ?? baseUser.suspension,
    });

    const assignedRole = baseUser.role || authResponse.role || preferredRole || 'BUYER';

    setUser(userData);
    setToken(accessToken);
    setRole(assignedRole);

    if (accessToken) localStorage.setItem('repuestop_token', accessToken);
    localStorage.setItem('repuestop_user', JSON.stringify(userData));
    localStorage.setItem('repuestop_role', assignedRole);

    return userData;
  };

  const logoutLocal = () => {
    setUser(null);
    setToken(null);
    setRole('BUYER');
    // Barre TODO lo que guardó la sesión, no solo el token. Antes quedaban en el
    // navegador las direcciones, las patentes consultadas, el carrito y el último pedido
    // con su dirección de entrega, así que en un equipo compartido los veía el siguiente.
    clearSessionData();
  };

  const login = async ({ email, taxId, password, preferredRole = 'BUYER', reactivateAccount = false, acceptsTerms = false }) => {
    setIsLoading(true);
    try {
      // Con `taxId` entra la tienda por su RUT (siempre como vendedor).
      const response = taxId
        ? await loginByTaxIdApi({ taxId, password })
        : await loginApi({ email, password, reactivateAccount, acceptsTerms });
      if (response?.deletionScheduled) {
        return {
          success: false,
          deletionScheduled: true,
          daysRemaining: response.daysRemaining,
          scheduledDeletionAt: response.scheduledDeletionAt,
          user: response.usuario,
        };
      }
      // El usuario existe pero su perfil de comprador/vendedor fue eliminado: el backend lo
      // marca con `requiresRegistration`. Antes se guardaba la sesion igual y el modal decia
      // "¡Bienvenido!" a una cuenta sin perfil. Como la app (useLoginScreen), se le pide crearlo.
      if (response?.requiresRegistration) {
        return { success: false, requiresRegistration: true };
      }
      const savedUserData = saveSession(response, taxId ? 'SELLER' : preferredRole);
      return { success: true, user: savedUserData };
    } catch (error) {
      // Conservamos el código HTTP para que la interfaz pueda distinguir entre
      // una cuenta inexistente y credenciales inválidas de una cuenta creada.
      return { success: false, error: error.message, status: error.status, code: error.data?.error };
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithGoogle = async (idToken, options = {}) => {
    setIsLoading(true);
    try {
      const response = await loginGoogleApi({
        idToken,
        reactivateAccount: Boolean(options.reactivateAccount),
        acceptsTerms: Boolean(options.acceptsTerms),
      });
      if (response?.deletionScheduled) {
        return {
          success: false,
          deletionScheduled: true,
          daysRemaining: response.daysRemaining,
          scheduledDeletionAt: response.scheduledDeletionAt,
          user: response.usuario,
        };
      }
      if (response?.requiresRegistration) {
        return { success: false, requiresRegistration: true };
      }
      const savedUserData = saveSession(response);
      return { success: true, user: savedUserData };
    } catch (error) {
      // El status viaja junto al mensaje: `/auth/google` responde 404 cuando no
      // existe cuenta con ese correo, y esa es la unica situacion en la que tiene
      // sentido ofrecer crearla. Distinguirla por el texto del error seria
      // adivinar.
      return { success: false, error: error.message, status: error.status ?? null };
    } finally {
      setIsLoading(false);
    }
  };

  const registerBuyer = async (buyerData) => {
    setIsLoading(true);
    try {
      const response = await registerBuyerApi(buyerData);
      if (response.token || response.accessToken) {
        saveSession(response, 'BUYER');
      }
      return { success: true, data: response };
    } catch (error) {
      return { success: false, error: error.message };
    } finally {
      setIsLoading(false);
    }
  };

  const registerSeller = async (sellerData) => {
    setIsLoading(true);
    try {
      const response = await registerSellerApi(sellerData);
      if (response.token || response.accessToken) {
        saveSession(response, 'SELLER');
      }
      return { success: true, data: response };
    } catch (error) {
      return { success: false, error: error.message };
    } finally {
      setIsLoading(false);
    }
  };

  const registerWorkshop = async (workshopData) => {
    setIsLoading(true);
    try {
      const response = await registerWorkshopApi(workshopData);
      if (response.token || response.accessToken) {
        saveSession(response, 'WORKSHOP');
      }
      return { success: true, data: response };
    } catch (error) {
      return { success: false, error: error.message };
    } finally {
      setIsLoading(false);
    }
  };

  const verifyRegisterEmail = async (email, code) => {
    setIsLoading(true);
    try {
      const response = await verifyRegisterEmailApi(email, code);
      if (response.token || response.accessToken) {
        saveSession(response, 'BUYER');
      }
      return { success: true, data: response };
    } catch (error) {
      return { success: false, error: error.message };
    } finally {
      setIsLoading(false);
    }
  };

  const resendRegisterCode = async (email) => {
    try {
      const response = await resendRegisterCodeApi(email);
      return { success: true, data: response };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const logout = async () => {
    const anterior = token;
    // Primero se borra la sesión de este equipo: si el servidor está lento, nadie queda dentro mientras responde.
    setLoggedOutByUser(true);
    logoutLocal();
    if (anterior) await logoutApi(anterior);
  };

  const updateProfile = async (payload) => {
    setIsLoading(true);
    try {
      const profile = await updateProfileApi(payload);
      // PerfilUsuarioDTO no devuelve todos los campos editables (ej. phone), así que
      // aplicamos el payload enviado como valor optimista y dejamos que la respuesta
      // del backend (autoritativa) sobreescriba solo los campos que sí trae.
      const mergedUser = normalizeUserMedia({ ...user, ...payload, ...profile });
      setUser(mergedUser);
      localStorage.setItem('repuestop_user', JSON.stringify(mergedUser));
      return { success: true, user: mergedUser };
    } catch (error) {
      return { success: false, error: error.message };
    } finally {
      setIsLoading(false);
    }
  };

  const refreshProfile = async (overrides = {}) => {
    const profile = normalizeUserMedia(await getProfileApi());
    const mergedUser = normalizeUserMedia({ ...user, ...profile, ...overrides });
    setUser(mergedUser);
    if (profile?.role) setRole(profile.role);
    localStorage.setItem('repuestop_user', JSON.stringify(mergedUser));
    return mergedUser;
  };

  /**
   * Respuesta de PUT /preferencias-notificaciones ({ vendedor, comprador }): se refleja en el usuario
   * de la sesion con los mismos nombres que traen el login y /users/perfil.
   */
  const setNotificationPreferences = (saved) => {
    setUser((current) => {
      if (!current) return current;
      const next = {
        ...current,
        notificacionesVendedor: saved?.vendedor ?? current.notificacionesVendedor ?? null,
        notificacionesComprador: saved?.comprador ?? current.notificacionesComprador ?? null,
      };
      localStorage.setItem('repuestop_user', JSON.stringify(next));
      return next;
    });
  };

  const deleteAccount = async () => {
    const userId = user?.userId ?? user?.id;
    if (!userId) {
      return { success: false, error: 'No fue posible identificar la cuenta a eliminar.' };
    }

    setIsLoading(true);
    try {
      await deleteAccountApi(userId);
      logoutLocal();
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message || 'No se pudo eliminar la cuenta.' };
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Acepta la version vigente de los terminos para un usuario que ya tiene cuenta. Al
   * volver, baja la bandera en memoria para que el aviso no reaparezca sin tener que
   * recargar el perfil completo.
   */
  const acceptTerms = async () => {
    try {
      await acceptTermsApi();
      setUser((current) => (current ? { ...current, requiereAceptarTerminos: false } : current));
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const value = {
    user,
    token,
    role,
    isLoggedIn: !!token && !!user,
    // Hay token guardado pero el perfil aún viaja desde el backend: las rutas
    // privadas deben esperar en vez de redirigir al home.
    isRestoringSession: !!token && !user,
    isLoading,
    login,
    loginWithGoogle,
    loggedOutByUser,
    // Para quien autentica fuera de este contexto (la postulacion de tienda en `/vender`
    // usa su propio cliente): sin pasar por aqui, `/perfil` no veia la sesion y mandaba
    // a iniciar sesion hasta recargar la pagina.
    adoptSession: saveSession,
    logout,
    acceptTerms,
    registerBuyer,
    registerSeller,
    registerWorkshop,
    verifyRegisterEmail,
    resendRegisterCode,
    updateProfile,
    refreshProfile,
    setNotificationPreferences,
    deleteAccount,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe ser usado dentro de un AuthProvider');
  }
  return context;
}
