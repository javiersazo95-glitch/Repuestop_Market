import React from 'react';
import { Link } from 'react-router-dom';
import { EyeOff, ShieldCheck } from 'lucide-react';
import { formatRut } from '../../services/adapters';
import { helpContactPath } from '../../routes/paths';
import BuyerAddressBook from '../BuyerAddressBook';
import CapturerContactCard from '../CapturerContactCard';
import ChangePasswordCard from '../ChangePasswordCard';
import NotificationPreferencesPanel from '../NotificationPreferencesPanel';
import { DatoFijo } from '../tienda-datos/EditorIdentidad';

/** «Acreditación»: los datos verificados del taller. El expediente se envía antes de entrar al perfil. */
export function FichaAcreditacion({ expediente, captador }) {
  const datos = [
    ['Taller', expediente.nombreNegocio],
    ['RUT', expediente.rutNegocio && formatRut(expediente.rutNegocio)],
    ['Giro', expediente.giro],
    ['Responsable', expediente.responsable],
    ['Dirección', [expediente.direccion, expediente.comuna, expediente.region].filter(Boolean).join(', ')],
  ];
  return (
    <>
      <p className="tt-visible is-visible"><ShieldCheck size={18} aria-hidden="true" /> <span>Tu taller está acreditado.</span></p>
      <dl className="tt-ficha">
        {datos.map(([nombre, valor]) => <div key={nombre}><dt>{nombre}</dt><dd>{valor || 'Sin registrar'}</dd></div>)}
      </dl>
      <p className="te-nota">Para corregir uno de estos datos, <Link to={helpContactPath()}>escríbenos al Centro de ayuda</Link>.</p>
      <CapturerContactCard capturer={captador} context="ads" />
    </>
  );
}

/** «Cuenta y seguridad»: la contraseña y las notificaciones se guardan aparte, en su propio bloque. */
export function EditorCuenta({ user, valores, onCampos }) {
  return (
    <>
      <label className="pt-campo">
        Responsable de la cuenta
        <input type="text" maxLength={80} autoComplete="name" value={valores.responsable} onChange={(e) => onCampos({ responsable: e.target.value })} />
      </label>
      <DatoFijo etiqueta="Correo de la cuenta" valor={user?.email} />
      <div className="te-grupo"><ChangePasswordCard user={user} isSeller={false} /></div>
      <div className="te-grupo">
        <h4>Notificaciones</h4>
        <NotificationPreferencesPanel />
      </div>
    </>
  );
}

/** «Entrega y factura»: lo que usa el taller cuando compra repuestos. */
export function EditorCompras({ user, valores, onCampos }) {
  return (
    <>
      <p className="tt-visible"><EyeOff size={18} aria-hidden="true" /> <span>Tus clientes no ven nada de esto. La dirección a la que llegan es la de «Dirección».</span></p>
      <BuyerAddressBook usuarioId={user?.userId || user?.id} />
      <div className="te-grupo">
        <h4>Datos para tu factura <small>Opcional</small></h4>
        <p>Si los dejas aquí, no tendrás que escribirlos en cada compra.</p>
        <div className="td-fila">
          <label className="pt-campo">
            RUT
            <input type="text" maxLength={12} placeholder="76.123.456-7" value={valores.facturaRut} onChange={(e) => onCampos({ facturaRut: formatRut(e.target.value) })} />
          </label>
          <label className="pt-campo">
            Razón social
            <input type="text" maxLength={160} autoComplete="organization" value={valores.facturaRazonSocial} onChange={(e) => onCampos({ facturaRazonSocial: e.target.value })} />
          </label>
        </div>
        <label className="pt-campo">
          Giro
          <input type="text" maxLength={160} value={valores.facturaGiro} onChange={(e) => onCampos({ facturaGiro: e.target.value })} />
        </label>
      </div>
    </>
  );
}
