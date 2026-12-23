import React from 'react';
import { profilePath, ROUTES } from '../../../routes/paths';
import InformesOtros from '../../informes/InformesOtros';
import useInformeAbierto from '../../informes/useInformeAbierto';
import { PantallaApp } from '../ui';

/** Los informes de autos ajenos en el celular (`app/garage/informes.tsx`). */
export default function Informes() {
  const id = useInformeAbierto();
  return <PantallaApp titulo={id ? 'Informe' : 'Informes'} volver={id ? ROUTES.garageReports : profilePath('garage')}><div className="vp inf"><InformesOtros id={id} /></div></PantallaApp>;
}
