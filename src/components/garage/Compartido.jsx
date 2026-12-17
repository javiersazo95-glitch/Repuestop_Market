import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { KeyRound, QrCode } from 'lucide-react';
import { ROUTES } from '../../routes/paths';
import { canjearQrGarage } from '../../services/garageApi';
import { Cargando, Vacio, VistaPerfil } from '../vista';
import { mensajeDe } from './comun';
import FichaInvitado from './FichaInvitado';

/** Alguien me mostró el QR de su auto (`/garage/compartido/:token`). */
export default function Compartido({ token }) {
  const { data, error, isPending } = useQuery({ queryKey: ['garage', 'compartido', token], queryFn: () => canjearQrGarage(token), retry: false, staleTime: Infinity });
  const ir = useNavigate();
  if (data?.ficha) return <FichaInvitado ficha={data.ficha} volver={{ texto: 'Consultar otro', alTocar: () => ir(ROUTES.garageConsult) }} />;
  return (
    <VistaPerfil vista="garage_compartido" perfil="buyer" icono={KeyRound} titulo="Te compartieron un auto" bajada="Estamos abriendo la llave…" className="ga"
      consejo={{ texto: 'Revisa sus piezas y lo que se le ha hecho. El acceso dura lo que eligió su dueño.' }}>
      {isPending ? <Cargando /> : <Vacio icono={QrCode} titulo="Este código ya no abre" accion={<Link className="vp-boton" to={ROUTES.garageConsult}>Consultar por patente</Link>}>{error ? mensajeDe(error) : 'Pídele al dueño que te muestre uno nuevo.'}</Vacio>}
    </VistaPerfil>
  );
}
