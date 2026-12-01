import React, { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { ROUTES } from '../routes/paths';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../routes/useDocumentTitle';
import '../styles/activar-tienda.css';

/**
 * Confirmacion de la baja del plan. Es publica porque al programar el borrado la sesion se cierra:
 * dentro del perfil el mensaje desaparecia antes de poder leerlo.
 */
export default function BajaProgramadaPage() {
  useDocumentTitle('Baja registrada');
  // La sesion se cierra recien aqui: si se cerrara antes de mostrar esta pagina, la ruta protegida de
  // «Mi plan» mandaria al inicio sin explicar nada. Entrar por la direccion no cierra ninguna sesion.
  const cerrarSesion = Boolean(useLocation().state?.cerrarSesion);
  const { isLoggedIn, logout } = useAuth();
  const cerrada = useRef(false);
  useEffect(() => {
    if (!cerrarSesion || !isLoggedIn || cerrada.current) return;
    cerrada.current = true;
    logout();
  }, [cerrarSesion, isLoggedIn, logout]);
  return (
    <main className="at-pagina">
      <section className="at-tarjeta">
        <div className="at-titulo">
          <span className="at-icono"><CheckCircle2 size={22} aria-hidden="true" /></span>
          <h1>Tu baja quedó registrada</h1>
        </div>
        <p role="status">No se te cobrará más y tu tienda ya no se muestra en RepuesTop. Cerramos tu sesión.</p>
        <p>Tienes 30 días para volver: inicia sesión, reactiva tu cuenta y pagas solo la mensualidad. Después la cuenta se elimina y volver cuesta la implementación otra vez.</p>
        <Link className="at-boton at-boton-principal" to={ROUTES.home}>Ir al inicio</Link>
      </section>
    </main>
  );
}
