import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../../routes/paths';
import { Boton, Ico, Txt, Vacio } from '../ui';
import useCompartido from '../../garage/useCompartido';
import { AntesDeEntrar } from '../../planes/ConsultasGarage';
import Invitado, { PantallaConsulta } from './Invitado';

/** Alguien me mostró el QR de su auto (`/garage/compartido/:token`). */
export default function Compartido({ token }) {
  const ir = useNavigate();
  const consulta = useCompartido(token);
  const porPatente = () => ir(ROUTES.garageConsult, { replace: true });
  if (consulta.porAvisar) return <PantallaConsulta nombre="Garage compartido" volver={ROUTES.garageConsult}><AntesDeEntrar onAbrir={consulta.abrir} /></PantallaConsulta>;
  return (
    <Invitado consulta={consulta} nombre="Garage compartido" icono="qr-code-outline" titulo="No pudimos abrir este código" otro={{ texto: 'Consultar por patente', alTocar: porPatente }}
      onVolver={() => (window.history.state?.idx > 0 ? ir(-1) : porPatente())}
      cerrado={<Vacio icono="qr-code-outline" titulo="No pudimos abrir este código" accion={<Boton onClick={porPatente}>Consultar por patente</Boton>}>Este código no es válido o ya venció.</Vacio>}
      nota={<p className="ai-aviso es-azul"><Ico n="time-outline" s={20} c="var(--p)" /><Txt v="caption">Este acceso lo dio el dueño por tiempo limitado y queda registrado a tu nombre.</Txt></p>} />
  );
}
