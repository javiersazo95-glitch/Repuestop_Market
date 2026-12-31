import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useMarketplace } from '../context/MarketplaceContext';
import { useDocumentTitle, useNoIndex } from '../routes/useDocumentTitle';
import { restablecerClavePorEnlaceApi } from '../services/api';
import { CLAVE_MAX, errorClaveNueva, tokenDelFragmento } from '../utils/enlaceClave';
import '../components/acceso-asistido/AccesoAsistido.css';

/**
 * Página del enlace que manda soporte para crear una contraseña nueva. Es pública y sirve para cualquier cuenta: el token del
 * enlace es la autorización. Se borra de la barra apenas se lee, para que no quede en el historial ni se comparta sin querer.
 */
export default function RestablecerClavePage() {
  useDocumentTitle('Crea tu contraseña nueva');
  useNoIndex();
  const { isLoggedIn, logout } = useAuth();
  const { openAuthModal } = useMarketplace();
  const [token, setToken] = useState(() => tokenDelFragmento(window.location.hash));
  const [clave, setClave] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [lista, setLista] = useState(false);
  const [enlaceInvalido, setEnlaceInvalido] = useState(false);

  useEffect(() => {
    const limpiar = () => window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    // Un segundo enlace abierto en la misma pestaña solo cambia el fragmento: la página no se vuelve a cargar.
    const alCambiar = () => {
      const nuevo = tokenDelFragmento(window.location.hash);
      if (!nuevo) return;
      setToken(nuevo);
      setError('');
      setLista(false);
      setEnlaceInvalido(false);
      limpiar();
    };
    if (window.location.hash) limpiar();
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, []);

  const guardar = async (e) => {
    e.preventDefault();
    if (guardando) return;
    const falta = errorClaveNueva(clave, confirmacion);
    setError(falta);
    if (falta) return;
    setGuardando(true);
    try {
      await restablecerClavePorEnlaceApi(token, clave);
      setClave('');
      setConfirmacion('');
      setToken('');
      setLista(true);
    } catch (err) {
      if (err?.data?.error === 'ENLACE_CLAVE_INVALIDO') setEnlaceInvalido(true);
      else setError(err?.message || 'No pudimos guardar tu contraseña. Intenta de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  // El cambio cerró todas las sesiones: si aquí quedaba una abierta, ya no sirve.
  const entrar = async (opciones) => {
    if (isLoggedIn) await logout();
    openAuthModal(opciones);
  };

  if (lista) {
    return (
      <main className="acceso-soporte-pagina">
        <section className="acceso-soporte-tarjeta" role="status">
          <CheckCircle2 size={28} aria-hidden="true" />
          <h1>Tu contraseña está lista</h1>
          <p>Cerramos las sesiones que tenías abiertas. Entra con tu contraseña nueva aquí, en la app o en tu panel.</p>
          <div className="acceso-asistido-acciones acceso-soporte-botones">
            <button type="button" className="aa-btn aa-btn-primary" onClick={() => entrar()}>Iniciar sesión</button>
          </div>
        </section>
      </main>
    );
  }

  if (!token || enlaceInvalido) {
    return (
      <main className="acceso-soporte-pagina">
        <section className="acceso-soporte-tarjeta" role="alert">
          <AlertCircle size={28} aria-hidden="true" />
          {/* Sin token: recargó la página o llegó sin el enlace completo; el del correo puede seguir vigente. */}
          <h1>{enlaceInvalido ? 'Este enlace ya no sirve' : 'Abre el enlace desde tu correo'}</h1>
          <p>
            {enlaceInvalido
              ? 'Dura una hora y se usa una sola vez. Pide otro a soporte o crea tu contraseña con un código a tu correo.'
              : 'Vuelve a tocar el enlace que te envió soporte. Si ya venció, crea tu contraseña con un código a tu correo.'}
          </p>
          <div className="acceso-asistido-acciones acceso-soporte-botones">
            <button type="button" className="aa-btn aa-btn-primary" onClick={() => entrar({ initialStep: 'recover_email' })}>Olvidé mi contraseña</button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="acceso-soporte-pagina">
      <section className="acceso-soporte-tarjeta">
        <div className="acceso-soporte-titulo">
          <span className="acceso-asistido-resumen-icono"><KeyRound size={18} aria-hidden="true" /></span>
          <h1>Crea tu contraseña nueva</h1>
        </div>
        <p>Al guardarla se cerrarán todas las sesiones de tu cuenta.</p>
        <form onSubmit={guardar} className="acceso-soporte-campo" noValidate>
          <div className="form-group">
            <label htmlFor="clave-nueva">Contraseña nueva</label>
            <div className="input-with-icon">
              <Lock size={18} className="field-icon" aria-hidden="true" />
              <input id="clave-nueva" type={visible ? 'text' : 'password'} autoComplete="new-password" autoFocus maxLength={CLAVE_MAX}
                aria-describedby="clave-reglas" value={clave} disabled={guardando} onChange={(e) => setClave(e.target.value)} />
              <button type="button" className="btn-toggle-eye" aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setVisible((v) => !v)}>
                {visible ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <small id="clave-reglas">Mínimo 8 caracteres, o 12 si eres del equipo de RepuesTop. Distinta de la anterior.</small>
          </div>
          <div className="form-group">
            <label htmlFor="clave-confirmacion">Repite la contraseña</label>
            <div className="input-with-icon">
              <Lock size={18} className="field-icon" aria-hidden="true" />
              <input id="clave-confirmacion" type={visible ? 'text' : 'password'} autoComplete="new-password" maxLength={CLAVE_MAX}
                value={confirmacion} disabled={guardando} onChange={(e) => setConfirmacion(e.target.value)} />
            </div>
          </div>
          {error && <div className="auth-alert alert-error" role="alert"><AlertCircle size={18} aria-hidden="true" /><span>{error}</span></div>}
          <div className="acceso-asistido-acciones acceso-soporte-botones">
            <button type="submit" className="aa-btn aa-btn-primary" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar contraseña'}</button>
          </div>
        </form>
      </section>
    </main>
  );
}
