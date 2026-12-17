import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { PantallaApp } from '../ui';
import BandejaVentas from '../ventas/BandejaVentas';
import PantallaChat from '../ventas/Chats';
import '../../../styles/movil-automotora.css';

/** La pestaña Bandeja (`bandeja/BandejaAutomotora`): preguntas, ofertas y mensajes de mis avisos, y lo que hago por autos de otros. El chat va en `?chat=`. */
export default function Bandeja({ onIr }) {
  const [params, setParams] = useSearchParams();
  const chat = Number(params.get('chat'));
  if (chat) return <PantallaChat key={chat} id={chat} onVolver={() => setParams((p) => { p.delete('chat'); return p; }, { replace: true })} />;
  return <PantallaApp marca titulo="Bandeja" className="am"><BandejaVentas inicial="vendo" onPublicar={() => onIr('flota')} /></PantallaApp>;
}
