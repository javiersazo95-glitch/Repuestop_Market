import React from 'react';
import { Link } from 'react-router-dom';
import { profilePath } from '../../routes/paths';

/** Con el espacio de trabajo cerrado, las citas ya aceptadas se siguen viendo y terminando en «Citas del taller». */
export default function IrACitas({ citaId }) {
  return (
    <>
      <p>Tus citas ya aceptadas las sigues viendo y terminando en «Citas del taller».</p>
      <Link className="vp-boton is-suave" to={`${profilePath('citas_taller')}${citaId ? `?cita=${encodeURIComponent(citaId)}` : ''}`}>Ver mis citas</Link>
    </>
  );
}
