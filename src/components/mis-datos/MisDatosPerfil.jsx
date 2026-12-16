import React, { useState } from 'react';
import { CalendarClock, Camera, Check, Lock, Trash2, UserRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useEstudio } from '../../hooks/useEstudio';
import { resolveMediaUrl } from '../../services/api';
import { formatRut, isValidRut } from '../../services/adapters';
import {
  avanceCuenta, consejoCuenta, datosDeCuenta, errorDeCuenta, estadoCuenta, GRUPOS_CUENTA, loQueFaltaCuenta, SECCIONES_CUENTA as secciones,
} from '../../utils/datosCuenta';
import BuyerAddressBook from '../BuyerAddressBook';
import ChangePasswordCard from '../ChangePasswordCard';
import NotificationPreferencesPanel from '../NotificationPreferencesPanel';
import EstudioMarco from '../estudio/EstudioMarco';
import VistaCuenta from './VistaCuenta';

/** Bajo el RUT: si se puede guardar o qué le falta. */
function AyudaRut({ rut }) {
  if (!rut.trim()) return <span className="pt-dato">Opcional. Revisamos el dígito verificador por ti.</span>;
  if (isValidRut(rut)) return <span className="pt-dato ec-bien"><Check size={14} aria-hidden="true" /> RUT válido</span>;
  return <span className="pt-alerta">{rut.replace(/[^0-9kK]/g, '').length < 8 ? 'Sigue: falta completar el RUT.' : 'Revisa el dígito verificador.'}</span>;
}

/**
 * «Mis datos y perfil» del comprador, con el mismo diseño que «Mi tienda: datos y diseño». Nombre, celular y
 * facturación se guardan juntos con «Guardar cambios»; la foto, las direcciones y los avisos, al momento.
 */
export default function MisDatosPerfil({ user, seccionInicial, disponibles, onIr, onCambiarFoto, onCerrarCuenta }) {
  const { updateProfile } = useAuth();
  const [borrador, setBorrador] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [vuelta, setVuelta] = useState(0);

  const foto = resolveMediaUrl(user?.userProfileUrl || '');
  const guardados = datosDeCuenta(user);
  const datos = { ...guardados, ...borrador };
  const situacion = estadoCuenta(datos, foto);
  // Sin una sección pedida, parte por lo primero que falta.
  const estudio = useEstudio(secciones.some(({ id }) => id === seccionInicial) ? seccionInicial : loQueFaltaCuenta(situacion) || 'identidad');
  const { seccion, abrir, celebrar } = estudio;

  const porGuardar = secciones.filter(({ campos }) => campos.some((campo) => datos[campo] !== guardados[campo])).map(({ id }) => id);
  const onDatos = (campos) => { setBorrador((actual) => ({ ...actual, ...campos })); setError(''); };

  const guardar = async () => {
    const porCorregir = porGuardar.find((id) => errorDeCuenta(id, datos));
    if (porCorregir) {
      abrir(porCorregir);
      setError(errorDeCuenta(porCorregir, datos));
      return;
    }
    const cambia = (id) => porGuardar.includes(id);
    setGuardando(true);
    setError('');
    const rut = datos.rut.trim();
    const resultado = await updateProfile({
      ...(cambia('identidad') && { userName: datos.nombre.trim() }),
      ...(cambia('contacto') && { phone: datos.telefono.trim() }),
      ...(cambia('factura') && { facturaRut: rut, taxId: rut, facturaRazonSocial: datos.razonSocial.trim(), facturaGiro: datos.giro.trim() }),
    });
    setGuardando(false);
    if (!resultado.success) { setError(resultado.error || 'No pudimos guardar tus datos.'); return; }
    setBorrador({});
    celebrar('¡Guardado! Tus datos quedaron al día.');
  };

  const atenderConsejo = ({ ir, hace }) => {
    if (hace === 'foto') onCambiarFoto();
    if (hace === 'ir') onIr(ir);
  };

  const otras = [
    disponibles.has('mi_taller') && { texto: 'Mis citas', Icono: CalendarClock, onClick: () => onIr('mi_taller') },
    { texto: 'Cerrar cuenta', Icono: Trash2, peligro: true, onClick: onCerrarCuenta },
  ].filter(Boolean);

  const porId = (campo) => Object.fromEntries(Object.entries(situacion).map(([id, valor]) => [id, valor[campo]]));

  return (
    <EstudioMarco className="ec-cuenta" estudio={estudio} grupos={GRUPOS_CUENTA} secciones={secciones} estados={porId('estado')} textos={porId('dato')} porGuardar={porGuardar}
      avance={avanceCuenta(datos, foto)} medida="Perfil listo" textosAvance={['de tu perfil listo', '¡Perfil listo!']} consejo={consejoCuenta({ datos, estados: situacion, pendientes: porGuardar.length, disponibles })}
      ocupado={guardando} guardando={guardando} error={error} vuelta={vuelta} otras={otras}
      vista={{ titulo: 'Así quedan tus datos', contenido: <VistaCuenta datos={datos} foto={foto} abierta={seccion} onAbrir={abrir} /> }}
      onAccion={atenderConsejo} onGuardar={guardar} descarte="Tus datos quedan como estaban y se pierde lo que editaste."
      onDescartar={() => { setBorrador({}); setVuelta((n) => n + 1); setError(''); }}>

      {seccion === 'identidad' && (
        <div className="td-identidad-editor">
          <button type="button" className="td-cambiar-logo" onClick={onCambiarFoto}>
            <span className="td-logo">{foto ? <img src={foto} alt="Tu foto de perfil" referrerPolicy="no-referrer" /> : <UserRound size={38} aria-hidden="true" />}<i><Camera size={20} aria-hidden="true" /></i></span>
            {foto ? 'Cambiar foto' : 'Subir foto'}
          </button>
          <label className="pt-campo">
            Nombre completo
            <input type="text" maxLength={80} autoComplete="name" value={datos.nombre} onChange={(e) => onDatos({ nombre: e.target.value })} />
          </label>
        </div>
      )}

      {seccion === 'contacto' && (
        <>
          <label className="pt-campo">
            Celular
            <input type="text" inputMode="tel" maxLength={16} autoComplete="tel" placeholder="+56 9 1234 5678" value={datos.telefono}
              onChange={(e) => onDatos({ telefono: e.target.value.replace(/[^0-9+ ]/g, '') })} />
          </label>
          <div className="pt-campo">
            Correo
            <p className="td-fijo"><Lock size={15} aria-hidden="true" /> {datos.correo || 'Sin registrar'}</p>
          </div>
          <p className="te-nota">Tu correo identifica tu cuenta y no se puede cambiar.</p>
        </>
      )}

      {seccion === 'direcciones' && <div className="ec-direcciones"><BuyerAddressBook usuarioId={user?.userId} /></div>}

      {seccion === 'factura' && (
        <>
          <label className="pt-campo ec-corto">
            RUT
            <input type="text" maxLength={12} placeholder="12.345.678-K" value={datos.rut} onChange={(e) => onDatos({ rut: formatRut(e.target.value) })} />
            <AyudaRut rut={datos.rut} />
          </label>
          <div className="td-fila">
            <label className="pt-campo">
              Razón social
              <input type="text" maxLength={180} autoComplete="organization" placeholder="Ej. Comercial Repuestos SpA" value={datos.razonSocial} onChange={(e) => onDatos({ razonSocial: e.target.value })} />
            </label>
            <label className="pt-campo">
              Giro
              <input type="text" maxLength={150} placeholder="Ej. Venta de repuestos automotrices" value={datos.giro} onChange={(e) => onDatos({ giro: e.target.value })} />
            </label>
          </div>
        </>
      )}

      {seccion === 'notificaciones' && <NotificationPreferencesPanel />}
      {seccion === 'clave' && <div className="ec-clave"><ChangePasswordCard user={user} isSeller={false} /></div>}
    </EstudioMarco>
  );
}
