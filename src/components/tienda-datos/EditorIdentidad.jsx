import React from 'react';
import { Link } from 'react-router-dom';
import { Camera, Lock, Store } from 'lucide-react';
import { helpContactPath } from '../../routes/paths';

/** Un dato verificado: se ve, pero se corrige con soporte. */
export function DatoFijo({ etiqueta, valor }) {
  return (
    <>
      <div className="pt-campo">
        {etiqueta}
        <p className="td-fijo"><Lock size={15} aria-hidden="true" /> {valor || 'Sin registrar'}</p>
      </div>
      <p className="te-nota">Este dato está verificado. Para corregirlo, <Link to={helpContactPath()}>escríbenos al Centro de ayuda</Link>.</p>
    </>
  );
}

/** «Nombre y logo». El logo se guarda al momento, en su propia ventana. */
export function EditorIdentidad({ valores, logo, onDatos, onCambiarLogo }) {
  return (
    <>
      <div className="td-identidad-editor">
        <button type="button" className="td-cambiar-logo" onClick={onCambiarLogo}>
          <span className="td-logo">{logo ? <img src={logo} alt="Logo actual de tu tienda" /> : <Store size={34} aria-hidden="true" />}<i><Camera size={20} aria-hidden="true" /></i></span>
          {logo ? 'Cambiar logo' : 'Subir logo'}
        </button>
        <label className="pt-campo">
          Nombre de la tienda
          <input type="text" maxLength={180} autoComplete="organization" value={valores.nombre} onChange={(e) => onDatos({ nombre: e.target.value })} />
        </label>
      </div>
      <DatoFijo etiqueta="RUT de la tienda" valor={valores.rut} />
    </>
  );
}

/** «Representante»: quién responde por la tienda y cómo ubicarlo. */
export function EditorRepresentante({ valores, onDatos }) {
  return (
    <>
      <div className="td-fila">
        <label className="pt-campo">
          Nombre completo
          <input type="text" maxLength={80} autoComplete="name" value={valores.representante} onChange={(e) => onDatos({ representante: e.target.value })} />
        </label>
        <label className="pt-campo">
          Celular
          <input type="text" inputMode="tel" maxLength={16} autoComplete="tel" placeholder="+56 9 1234 5678" value={valores.telefono}
            onChange={(e) => onDatos({ telefono: e.target.value.replace(/[^0-9+]/g, '') })} />
        </label>
      </div>
      <DatoFijo etiqueta="Correo de la cuenta" valor={valores.correo} />
    </>
  );
}
