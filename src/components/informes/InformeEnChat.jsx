import React from 'react';
import AccesoInforme from './AccesoInforme';

/** En el chat de una venta, a quien quiere comprar se le ofrece revisar el auto, con más razón si ya le aceptaron la oferta. */
export default function InformeEnChat({ chat, oferta }) {
  if (chat.lado !== 'INTERESADO' || chat.estadoAviso !== 'ACTIVO' || oferta?.estado === 'RECHAZADA') return null;
  return <div className="inf-chat"><AccesoInforme auto={{ ventaId: chat.ventaId }} forma="fila" titulo={oferta?.estado === 'ACEPTADA' ? 'Aceptaron tu oferta: revisa el auto antes de cerrar' : 'Antes de cerrar, revisa este auto'} /></div>;
}
