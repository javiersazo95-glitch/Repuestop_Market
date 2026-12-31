import React from 'react';
import { Inbox } from 'lucide-react';
import { useAnchoMinimo } from '../../hooks/useAnchoMinimo';
import { profilePath } from '../../routes/paths';
import SolicitudesMovil from '../movil/garage/Solicitudes';
import { PantallaApp } from '../movil/ui';
import { VistaPerfil } from '../vista';
import { Volver } from './comun';
import Solicitudes from './Solicitudes';

/** Quién me pidió ver o recibir un auto, con el Garage cerrado: solo eso, sin lo demás de «Mi Garage». */
export default function SolicitudesSinPlan() {
  const celular = !useAnchoMinimo(769);
  if (celular) return <PantallaApp titulo="Solicitudes" volver={profilePath('garage')}><SolicitudesMovil /></PantallaApp>;
  return (
    <VistaPerfil vista="garage" perfil="buyer" titulo="Solicitudes" bajada="Quién quiere ver o recibir uno de tus autos." icono={Inbox} className="ga">
      <Volver a={profilePath('garage')}>Mi Garage</Volver>
      <Solicitudes />
    </VistaPerfil>
  );
}
