import React from 'react';
import { FileSearch } from 'lucide-react';
import { useAutomotora } from '../../hooks/useAutomotora';
import { profilePath, ROUTES } from '../../routes/paths';
import InformesOtros from '../informes/InformesOtros';
import useInformeAbierto from '../informes/useInformeAbierto';
import { VistaPerfil } from '../vista';
import { Volver } from './comun';

/** Los informes de autos ajenos que pedí (`/garage/informes`) y uno de ellos (`?informe=ID`). */
export default function Informes() {
  const id = useInformeAbierto();
  const { esAutomotora } = useAutomotora();
  return (
    <VistaPerfil vista="garage_informes" perfil="buyer" icono={FileSearch} className="ga inf" titulo={id ? 'Informe del auto' : 'Informes de otros autos'} bajada={id ? 'Primero, lo que conviene revisar antes de comprar.' : 'Multas, robo, dueños anteriores y más, antes de comprar.'}
      consejo={{ texto: id ? 'Si algo sale en rojo, pídele a quien lo vende que lo aclare antes de pagar.' : 'Antes de cerrar un trato, revisa que el auto esté limpio.' }}>
      {id ? <Volver a={ROUTES.garageReports}>Informes de otros autos</Volver> : <Volver a={profilePath(esAutomotora ? 'flota' : 'garage')}>{esAutomotora ? 'Mi flota' : 'Mi Garage'}</Volver>}
      <InformesOtros id={id} />
    </VistaPerfil>
  );
}
