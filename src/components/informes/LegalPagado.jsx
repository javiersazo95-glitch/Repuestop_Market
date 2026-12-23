import React from 'react';
import { Link } from 'react-router-dom';
import { informePath } from '../../routes/paths';
import { fechaInforme } from '../../utils/informes';
import FilasInforme from './FilasInforme';
import '../../styles/garage.css';

/** Lo legal del auto para quien ya pagó su informe, dentro del Garage que está mirando. */
export default function LegalPagado({ informe }) {
  return (
    <section className="vp-caja inf-detalle">
      <h3>Situación legal</h3>
      <p className="inf-nota">{informe.simulado ? 'Datos de ejemplo: no son de este vehículo.' : `De tu informe · Datos del ${fechaInforme(informe.listoAt)}`}</p>
      <FilasInforme filas={informe.filas} />
      <Link className="inf-ver" to={informePath(informe.id)}>Ver mi informe</Link>
    </section>
  );
}
