import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Camera, Clock, Eye, EyeOff, Home, Lock, MapPin, Store } from 'lucide-react';
import { needsRegularHours } from '../../data/workshopHours';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { helpContactPath, profilePath } from '../../routes/paths';
import { conHorario, nueveDigitos, solo24Horas } from '../../utils/estudioTaller';
import { abrirCandado } from '../../utils/permisosTienda';
import WorkshopHoursSection from '../talleres/WorkshopHoursSection';

const TELEFONO = 'contacto.telefono';
const WHATSAPP = 'contacto.whatsapp';

export function Interruptor({ titulo, detalle, Icono, valor, disabled, onCambio }) {
  return (
    <label className="tt-interruptor">
      <i><Icono size={20} aria-hidden="true" /></i>
      <span><strong>{titulo}</strong><small>{detalle}</small></span>
      <input type="checkbox" role="switch" checked={valor} disabled={disabled} onChange={(e) => onCambio(e.target.checked)} />
    </label>
  );
}

/** «Nombre y logo». El logo se guarda al momento, en su propia ventana. */
export function EditorIdentidad({ taller, onCambiarLogo }) {
  return (
    <>
      <div className="td-identidad-editor">
        <button type="button" className="td-cambiar-logo" onClick={onCambiarLogo}>
          <span className="td-logo">{taller.logo ? <img src={taller.logo} alt="Logo actual de tu taller" /> : <Store size={34} aria-hidden="true" />}<i><Camera size={20} aria-hidden="true" /></i></span>
          {taller.logo ? 'Cambiar logo' : 'Subir logo'}
        </button>
        <div className="pt-campo">
          Nombre del taller
          <p className="td-fijo"><Lock size={15} aria-hidden="true" /> {taller.name}</p>
        </div>
      </div>
      <p className="te-nota">El nombre es el de tu acreditación. Para cambiarlo, <Link to={helpContactPath()}>escríbenos al Centro de ayuda</Link>.</p>
    </>
  );
}

/** «Dirección»: la verificada en la acreditación. Se ve tal como sale publicada y el cambio se pide a soporte. */
export function EditorDireccion({ taller, valores, onCampos }) {
  const lugar = [taller.address, taller.commune, taller.region].filter(Boolean).join(', ');
  return (
    <>
      <div className="tt-direccion">
        <i><MapPin size={24} aria-hidden="true" /></i>
        <p><strong>{taller.address || 'Sin dirección registrada'}</strong>{[taller.commune, taller.region].filter(Boolean).join(', ')}</p>
        {taller.address && (
          <a className="pt-boton" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lugar)}`} target="_blank" rel="noopener noreferrer">Ver en el mapa</a>
        )}
        <Link className="pt-boton" to={helpContactPath()}>Pedir un cambio</Link>
      </div>
      <p className="te-nota">La verificamos con tus documentos, por eso el cambio lo hacemos nosotros. La dirección donde recibes tus compras es otra: está en «Entrega y factura».</p>
      <Interruptor titulo="Voy a domicilio" detalle="Atiendes donde está el cliente, dentro de la comuna de tu taller." Icono={Home}
        valor={valores.domicilio} onCambio={(domicilio) => onCampos({ domicilio })} />
    </>
  );
}

/** `permiso`: con un plan que no lo trae, el número se guarda igual pero nadie lo ve. */
function CampoTelefono({ etiqueta, permiso, valor, disabled, onCambio }) {
  const { permitido } = usePermisosCuenta();
  return (
    <label className="pt-campo">
      {etiqueta}
      <span className="tt-telefono"><b>+56</b><input type="text" inputMode="tel" autoComplete="tel-national" placeholder="9 1234 5678" value={valor} disabled={disabled}
        maxLength={16} onChange={(e) => onCambio(nueveDigitos(e.target.value))} /></span>
      {!permitido(permiso) && <small className="tt-oculto"><Lock size={15} aria-hidden="true" /> No se ve en tu perfil con tu plan <button type="button" className="vp-enlace" onClick={() => abrirCandado(permiso)}>Ver planes</button></small>}
    </label>
  );
}

/** «Teléfono y WhatsApp». `activo`: el taller ya sale en el buscador (sin eso, nadie ve su contacto). */
export function EditorContacto({ valores, activo, conPlan, onCampos }) {
  const { permitido } = usePermisosCuenta();
  const segunPlan = !permitido(TELEFONO) || !permitido(WHATSAPP);
  const [mismo, setMismo] = useState(Boolean(valores.whatsapp) && valores.whatsapp === valores.telefono);
  return (
    <>
      {activo !== null && !segunPlan && (
        <p className={`tt-visible ${activo ? 'is-visible' : ''}`}>
          {activo ? <Eye size={18} aria-hidden="true" /> : <EyeOff size={18} aria-hidden="true" />}
          {activo ? <span>Se muestran en tu perfil.</span>
            : <span>Se mostrarán {conPlan ? 'al activar tu plan' : 'cuando tu taller salga en el buscador'}. <Link to={profilePath('diagnostico')}>Ver mi plan</Link></span>}
        </p>
      )}
      <div className="td-fila">
        <CampoTelefono etiqueta="Teléfono del taller" permiso={TELEFONO} valor={valores.telefono} onCambio={(telefono) => onCampos({ telefono, ...(mismo && { whatsapp: telefono }) })} />
        <CampoTelefono etiqueta="WhatsApp" permiso={WHATSAPP} valor={valores.whatsapp} disabled={mismo} onCambio={(whatsapp) => onCampos({ whatsapp })} />
      </div>
      <label className="tt-casilla">
        <input type="checkbox" checked={mismo} onChange={(e) => { setMismo(e.target.checked); onCampos({ whatsapp: e.target.checked ? valores.telefono : '' }); }} />
        Mi WhatsApp es el mismo número
      </label>
      <p className="te-nota">RepuesTop también usa este teléfono para contactarte. Si dejas el WhatsApp vacío, no aparece.</p>
    </>
  );
}

/** «Horario y citas»: cuándo atiende, urgencias y lo que se puede agendar. */
export function EditorHorario({ valores, onCampos }) {
  const { horario, reservas } = valores;
  const solo24 = solo24Horas(valores);
  const sinHorario = needsRegularHours(horario) && !horario.horario;
  return (
    <>
      <WorkshopHoursSection value={horario} onChange={(nuevo) => onCampos({ horario: nuevo })} idPrefix="taller-horario" />
      {sinHorario && (
        <div className="te-bloqueo">
          <Clock size={26} aria-hidden="true" />
          <p>Aún no tienes días ni horas de atención.</p>
          <button type="button" className="pt-boton principal" onClick={() => onCampos({ horario: conHorario(horario) })}>Definir mi horario</button>
        </div>
      )}
      <Interruptor titulo="Recibir citas en línea" Icono={CalendarCheck} valor={reservas && !solo24 && !sinHorario} disabled={solo24 || sinHorario}
        detalle={solo24 ? 'Un taller que atiende solo 24/7 se contacta directo, sin agenda.' : 'Tus clientes reservan una hora dentro de tu horario.'}
        onCambio={(valor) => onCampos({ reservas: valor })} />
    </>
  );
}
