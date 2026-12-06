import React, { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CalendarClock, EyeOff, Trash2, Wallet } from 'lucide-react';
import { ROUTES } from '../routes/paths';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../routes/useDocumentTitle';
import PlanVista from '../components/PlanVista';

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
    <PlanVista
      titulo="Tu baja quedó registrada"
      estado="Cerramos tu sesión."
      pie={<Link className="at-boton at-boton-principal" to={ROUTES.home}>Ir al inicio</Link>}
    >
      <ul className="at-popup-efectos">
        <li><span><EyeOff size={17} aria-hidden="true" /></span>Tu tienda ya no se muestra en RepuesTop.</li>
        <li><span><Wallet size={17} aria-hidden="true" /></span>No se te cobrará más.</li>
        <li><span><CalendarClock size={17} aria-hidden="true" /></span>Tienes 30 días para volver: inicia sesión, reactiva tu cuenta y pagas solo la mensualidad.</li>
        <li><span><Trash2 size={17} aria-hidden="true" /></span>Después la cuenta se elimina y volver cuesta la implementación otra vez.</li>
      </ul>
    </PlanVista>
  );
}
