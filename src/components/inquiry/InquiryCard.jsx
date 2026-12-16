import React from 'react';
import { ArrowRight, MessageSquare, Search } from 'lucide-react';
import { resolveMediaUrl } from '../../services/api';
import { INQUIRY_STAGE_TONE, formatInquiryPrice, inquiryEventLabel, inquiryStage, inquiryStageLabel } from '../../utils/inquiry';
import { Estado, Ficha } from '../vista';
import { SinLeer, fechaHora } from '../conversacion/Conversacion';

const TONOS = { blue: 'azul', red: 'rojo', amber: 'ambar', green: 'verde' };

export function EstadoPregunta({ etapa, perfil }) {
  return <Estado tono={perfil === 'seller' && etapa === 'waiting' ? 'ambar' : perfil === 'buyer' && etapa === 'offered' ? 'verde' : TONOS[INQUIRY_STAGE_TONE[etapa]]}>{inquiryStageLabel(etapa, perfil)}</Estado>;
}

/** Una pregunta de disponibilidad hecha con Repuestín, en la lista de cotizaciones. */
export default function InquiryCard({ conversation, mode = 'seller', onOpen }) {
  const perfil = mode === 'buyer' ? 'buyer' : 'seller';
  const etapa = inquiryStage(conversation);
  const parte = conversation.consultaRepuesto || 'Repuesto consultado';
  const ofrecido = Boolean(conversation.productoId);
  const ultimo = conversation.ultimoMensaje || '';
  const mensaje = inquiryEventLabel(ultimo, perfil) || ultimo;
  const sinLeer = Number(conversation.mensajesNoLeidos || 0);
  const nombre = conversation.otroParticipanteNombre || (perfil === 'buyer' ? 'Tienda' : 'Cliente');
  const tocaHacer = perfil === 'seller' ? etapa === 'waiting' : etapa === 'offered';
  const abrir = () => onOpen?.(conversation);
  return (
    <Ficha
      className="vc-ficha" icono={Search} foto={(ofrecido && resolveMediaUrl(conversation.productoImagenUrl || '')) || undefined} tono={tocaHacer ? (perfil === 'seller' ? 'ambar' : 'verde') : undefined} onAbrir={abrir}
      arriba={`${nombre} · ${fechaHora(conversation.ultimoMensajeFecha || conversation.createdAt)}`} titulo={ofrecido ? conversation.productoNombre || parte : parte}
      estado={<>{sinLeer > 0 && <SinLeer cuantos={sinLeer} />}<EstadoPregunta etapa={etapa} perfil={perfil} /></>}
      precio={ofrecido ? formatInquiryPrice(conversation.productoPrecio) : null}
      datos={['Pregunta hecha con Repuestín', conversation.consultaVehiculo && `Para ${conversation.consultaVehiculo}`]}
      acciones={<button type="button" className={`vp-boton ${tocaHacer ? '' : 'is-suave'}`} onClick={abrir}>{tocaHacer ? (perfil === 'seller' ? 'Responder' : 'Ver el repuesto') : 'Ver conversación'} <ArrowRight size={17} aria-hidden="true" /></button>}
    >
      <p className="vc-siguiente">{SIGUE[perfil][etapa]}</p>
      {mensaje && <p className="vc-ultimo"><MessageSquare size={16} aria-hidden="true" /><span>{mensaje}</span></p>}
    </Ficha>
  );
}

/** Qué sigue en cada etapa de la pregunta. Lo usan la lista y la conversación. */
export const SIGUE = {
  buyer: {
    waiting: 'La tienda revisará si lo tiene. Te avisamos apenas responda.',
    noStock: 'Prueba con otras casas de repuestos o encárgalo para que todas lo vean.',
    offered: 'La tienda te ofrece este repuesto. Revísalo y cómpralo desde su página.',
    purchased: 'Ya lo compraste. Sigue la entrega en tu compra.',
  },
  seller: {
    waiting: '¿Lo tienes? Ofrécele uno de tus repuestos o dile que no lo tienes.',
    noStock: 'Respondiste que no lo tienes. Si lo consigues, ofrécelo igual.',
    offered: 'El cliente lo compra desde la página del repuesto. Te avisamos cuando pague.',
    purchased: 'Te lo compraron. Prepara la entrega.',
  },
};
