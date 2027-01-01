import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, KeyRound, Lock, MessagesSquare } from 'lucide-react';
import { vehicleSalePath } from '../../routes/paths';
import { fichaDeOferta, obtenerVenta } from '../../services/ventasApi';
import { precioAvisoTexto } from '../../utils/ventas';
import { useVisitaVenta } from '../../hooks/useVisitaVenta';
import FichaInvitado from '../garage/FichaInvitado';
import { AntesDeEntrar } from '../planes/ConsultasGarage';
import { Cargando, ErrorVista, Vacio, VistaPerfil } from '../vista';

function Espera({ consulta, volver }) {
  const { data, isPending, isError, error, refetch } = consulta;
  const boton = <button type="button" className="vp-boton is-suave" onClick={volver.alTocar}><ArrowLeft size={18} aria-hidden="true" /> {volver.texto}</button>;
  return (
    <VistaPerfil vista="garage_visita" perfil="buyer" icono={KeyRound} titulo="Garage del auto" bajada="Su estado y su historia, para que decidas con calma." accion={boton}>
      {consulta.porAvisar ? <AntesDeEntrar onAbrir={consulta.abrir} /> : isPending ? <Cargando texto="Abriendo el Garage…" /> : isError ? <ErrorVista onReintentar={refetch}>{error.message}</ErrorVista> : !data.ficha && <Vacio icono={Lock} titulo="Su Garage está cerrado" accion={boton}>Puedes pedirle acceso a quien lo vende.</Vacio>}
    </VistaPerfil>
  );
}

/** El Garage de un auto en venta (`/comunidad/vehiculos/:id/garage`). */
export default function VisitaVenta({ id }) {
  const navigate = useNavigate();
  const ventaId = Number(id);
  const aviso = useQuery({ queryKey: ['ventas', 'aviso', ventaId], queryFn: () => obtenerVenta(ventaId), retry: 1 });
  const venta = aviso.data;
  const consulta = useVisitaVenta(ventaId, aviso);
  const volver = { texto: 'Volver al aviso', alTocar: () => navigate(vehicleSalePath(ventaId)) };
  if (!consulta.data?.ficha) return <Espera consulta={consulta} volver={volver} />;
  const r = venta?.resumen;
  return (
    <FichaInvitado ficha={{ ...consulta.data.ficha, ventaId }} volver={volver} informe={r?.vendedorTipo === 'AUTOMOTORA'} sinLegal>
      {r && <section className="ga-visita-venta"><p><small>{r.estado === 'ACTIVO' ? 'Está a la venta' : 'Aviso no disponible'}</small><strong>{precioAvisoTexto(r.precio)}</strong></p><button type="button" className="vp-boton" onClick={volver.alTocar}><MessagesSquare size={18} aria-hidden="true" /> Ir al aviso para conversar</button></section>}
    </FichaInvitado>
  );
}

/** El Garage del auto que alguien ofreció en parte de pago (`/comunidad/ofertas/:id/garage`). */
export function VisitaOferta({ id }) {
  const navigate = useNavigate();
  const consulta = useQuery({ queryKey: ['ventas', 'informe', `oferta-${id}`], queryFn: () => fichaDeOferta(Number(id)), retry: 1 });
  const volver = { texto: 'Volver', alTocar: () => navigate(-1) };
  if (!consulta.data?.ficha) return <Espera consulta={consulta} volver={volver} />;
  return <FichaInvitado ficha={consulta.data.ficha} volver={volver} sinLegal />;
}
