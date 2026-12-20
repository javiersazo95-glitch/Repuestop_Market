import React from 'react';
import { useParams } from 'react-router-dom';
import MesaTrabajo from '../components/taller/MesaTrabajo';
import { useDocumentTitle, useNoIndex } from '../routes/useDocumentTitle';
import '../styles/zona-comunidad.css';

/** `/taller/citas/:id`: el auto de una cita, para que el taller registre su trabajo. */
export default function MesaTrabajoPage() {
  const { id } = useParams();
  useDocumentTitle('Mesa de trabajo');
  useNoIndex();
  return <main className="zc"><div className="zc-ancho zc-vista is-panel mt-pagina"><MesaTrabajo key={id} id={id} /></div></main>;
}
