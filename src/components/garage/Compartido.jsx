import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { KeyRound, QrCode } from 'lucide-react';
import { ROUTES } from '../../routes/paths';
import { canjearQrGarage } from '../../services/garageApi';
import { nombreVehiculo } from '../../utils/garage/garage';
import { Cargando, Vacio, VistaPerfil } from '../vista';
import { mensajeDe } from './comun';
import FichaInvitado from './FichaInvitado';

/** Alguien me mostró el QR de su auto (`/garage/compartido/:token`). */
export default function Compartido({ token }) {
  const { data, error, isPending } = useQuery({ queryKey: ['garage', 'compartido', token], queryFn: () => canjearQrGarage(token), retry: false, staleTime: Infinity });
  const ficha = data?.ficha;
  return (
    <VistaPerfil vista="garage_compartido" perfil="buyer" icono={KeyRound} titulo="Te compartieron un auto" bajada={ficha ? `Esto es lo que su dueño te deja ver del ${nombreVehiculo(ficha.marca, ficha.modelo, 'auto')}.` : 'Estamos abriendo la llave…'} className="ga"
      consejo={{ texto: ficha?.compra ? '¿Lo vas a comprar? Entra en «¿Lo compro?»: te digo en qué fijarte antes de pagar.' : 'Revisa sus piezas y lo que se le ha hecho. El acceso dura lo que eligió su dueño.' }}>
      {isPending ? <Cargando /> : ficha ? <FichaInvitado ficha={ficha} /> : <Vacio icono={QrCode} titulo="Este código ya no abre" accion={<Link className="vp-boton" to={ROUTES.garageConsult}>Consultar por patente</Link>}>{error ? mensajeDe(error) : 'Pídele al dueño que te muestre uno nuevo.'}</Vacio>}
    </VistaPerfil>
  );
}
