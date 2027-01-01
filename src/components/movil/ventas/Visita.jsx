import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ROUTES, vehicleSalePath } from '../../../routes/paths';
import { fichaDeOferta, obtenerVenta } from '../../../services/ventasApi';
import { useVisitaVenta } from '../../../hooks/useVisitaVenta';
import { AntesDeEntrar } from '../../planes/ConsultasGarage';
import Invitado, { PantallaConsulta } from '../garage/Invitado';
import { Boton, Vacio } from '../ui';

const hayAntes = () => window.history.state?.idx > 0;

/** El Garage de un auto en venta (`/comunidad/vehiculos/:id/garage`): sin lo legal, que va en su informe. */
export default function Visita({ id }) {
  const ir = useNavigate();
  const ventaId = Number(id);
  const aviso = useQuery({ queryKey: ['ventas', 'aviso', ventaId], queryFn: () => obtenerVenta(ventaId), retry: 1 });
  const venta = aviso.data;
  const consulta = useVisitaVenta(ventaId, aviso);
  const alAviso = () => ir(vehicleSalePath(ventaId), { replace: true });
  if (consulta.porAvisar) return <PantallaConsulta nombre="Garage del vehículo" volver={vehicleSalePath(ventaId)}><AntesDeEntrar onAbrir={consulta.abrir} /></PantallaConsulta>;
  return (
    <Invitado consulta={consulta} nombre="Garage del vehículo" sinLegal onVolver={() => (hayAntes() ? ir(-1) : alAviso())} otro={{ texto: 'Volver al aviso', alTocar: alAviso }}
      venta={venta && { id: ventaId, precio: venta.resumen.precio, valor: venta.valor, mecanica: venta.mecanica, tipo: venta.resumen.vendedorTipo }}
      cerrado={<Vacio icono="lock-closed-outline" titulo="Ya no tienes acceso a este Garage" accion={<Boton onClick={alAviso}>Volver al aviso</Boton>}>El acceso pudo vencer o el dueño lo quitó. Puedes pedirlo de nuevo en el aviso.</Vacio>} />
  );
}

/** El Garage del auto que alguien ofreció en parte de pago (`/comunidad/ofertas/:id/garage`). */
export function VisitaOferta({ id }) {
  const ir = useNavigate();
  const consulta = useQuery({ queryKey: ['ventas', 'informe', `oferta-${id}`], queryFn: () => fichaDeOferta(Number(id)), retry: 1 });
  const volver = () => (hayAntes() ? ir(-1) : ir(ROUTES.vehicles, { replace: true }));
  return <Invitado consulta={consulta} nombre="Garage del vehículo" sinLegal onVolver={volver} otro={{ texto: 'Volver', alTocar: volver }} cerrado={<Vacio icono="lock-closed-outline" titulo="Ya no tienes acceso a este Garage" accion={<Boton onClick={volver}>Volver</Boton>}>El acceso pudo vencer o el dueño lo quitó.</Vacio>} />;
}
