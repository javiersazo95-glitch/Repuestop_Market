import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Heart, Inbox, MessageCircleQuestion, MessagesSquare } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { profilePath, ROUTES, vehicleSalePath } from '../../routes/paths';
import { preguntasDeAutomotora } from '../../services/automotoraApi';
import { haceCuanto } from '../../utils/comunidad';
import FotoAuto from '../garage/FotoAuto';
import { Cargando, ErrorVista, Estado, Vacio, VistaPerfil } from '../vista';
import Chats from '../ventas/Chats';
import { Guardados } from '../ventas/MisVentas';
import { OfertasEnviadas, OfertasRecibidas } from '../ventas/Ofertas';
import { Responder } from '../ventas/Preguntas';
import { Quien, plural } from '../ventas/comun';

/** Lo que preguntaron en mis avisos; primero lo que falta responder. */
function PreguntasRecibidas() {
  const navigate = useNavigate();
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['automotora', 'preguntas'], queryFn: () => preguntasDeAutomotora() });
  if (isPending) return <Cargando texto="Cargando las preguntas…" />;
  if (isError) return <ErrorVista onReintentar={refetch} />;
  if (!data.length) return <Vacio icono={MessageCircleQuestion} titulo="Aún no te preguntan">Cuando alguien pregunte en un aviso, la respondes desde aquí.</Vacio>;
  return (
    <div className="vp-lista is-doble">
      {data.map(({ pregunta: p, aviso }) => (
        <article key={p.id} className={`vp-ficha ve-oferta ${p.respuesta ? '' : 'is-ambar'}`}>
          <button type="button" className="ve-oferta-auto" onClick={() => navigate(vehicleSalePath(aviso.id, { seccion: 'preguntas' }))}><FotoAuto auto={aviso} /><b>{aviso.titulo}</b>{!p.respuesta && <Estado tono="ambar">Sin responder</Estado>}</button>
          <Quien autor={p.autor} detalle={haceCuanto(p.creadoEn)} />
          <blockquote>{p.texto}</blockquote>
          <Responder pregunta={p} onListo={refetch} />
        </article>
      ))}
    </div>
  );
}

const VENDO = ['preguntas', 'ofertas', 'chats'];
const COMPRO = ['mis_chats', 'mis_ofertas', 'guardados'];
const NOMBRE = { preguntas: 'Preguntas', ofertas: 'Ofertas', chats: 'Mensajes', mis_chats: 'Mis chats', mis_ofertas: 'Mis ofertas', guardados: 'Guardados' };

/** La bandeja de la automotora: lo que le llega por sus autos («Vendo») y lo que ella busca en los de otros («Compro»). */
export default function BandejaAutomotora({ pendientes }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [chat, setChat] = useState(null);
  const cuenta = { preguntas: pendientes.preguntas, ofertas: pendientes.ofertas, chats: pendientes.mensajes, mis_chats: pendientes.comoInteresado };
  // Sin elegir, se abre donde hay algo esperando.
  const ver = NOMBRE[params.get('ver')] ? params.get('ver') : [...VENDO, 'mis_chats'].find((id) => cuenta[id]) || 'preguntas';
  const ir = (id, conversacion = null) => { setChat(conversacion); setParams((p) => { p.set('ver', id); return p; }, { replace: true }); };
  const compra = COMPRO.includes(ver);
  const vendoEspera = cuenta.preguntas + cuenta.ofertas + cuenta.chats;

  let consejo;
  if (cuenta.ofertas) consejo = { texto: `Tienes ${plural(cuenta.ofertas, 'oferta')} por responder. Aceptar no cobra nada: abre un chat para coordinar.`, boton: 'Verlas', alTocar: () => ir('ofertas') };
  else if (cuenta.preguntas) consejo = { texto: `Hay ${plural(cuenta.preguntas, 'pregunta')} sin responder. Tu respuesta les sirve a todos los que miran el auto.`, boton: 'Responder', alTocar: () => ir('preguntas') };
  else if (cuenta.chats) consejo = { texto: `Te escribieron ${plural(cuenta.chats, 'mensaje')}. Ofrece un día para ver el auto: así avanza la venta.`, boton: 'Leerlos', alTocar: () => ir('chats') };
  else if (cuenta.mis_chats) consejo = { texto: `Te respondieron por un auto que quieres comprar.`, boton: 'Ver el chat', alTocar: () => ir('mis_chats') };
  else consejo = { texto: 'Todo respondido. Mientras tanto, mira si hay un buen auto para sumar a tu flota.', boton: 'Ver autos en venta', alTocar: () => navigate(ROUTES.vehicles) };

  return (
    <VistaPerfil vista="bandeja" icono={Inbox} consejo={consejo}>
      <div className="au-lados" role="group" aria-label="Qué quieres ver">
        <button type="button" aria-pressed={!compra} onClick={() => compra && ir('preguntas')}><MessagesSquare size={24} aria-hidden="true" /><span><b>Vendo</b><small>Lo que llega por mis autos</small></span>{vendoEspera > 0 && <i aria-label={`${vendoEspera} por atender`}>{vendoEspera}</i>}</button>
        <button type="button" aria-pressed={compra} onClick={() => !compra && ir('mis_chats')}><Heart size={24} aria-hidden="true" /><span><b>Compro</b><small>Lo que busco en los de otros</small></span>{cuenta.mis_chats > 0 && <i aria-label={`${cuenta.mis_chats} por leer`}>{cuenta.mis_chats}</i>}</button>
      </div>
      <div className="vp-pestanas" role="group" aria-label={compra ? 'Compro' : 'Vendo'}>
        {(compra ? COMPRO : VENDO).map((id) => <button key={id} type="button" aria-pressed={ver === id} onClick={() => ir(id)}>{NOMBRE[id]}{cuenta[id] > 0 && <b>{cuenta[id]}</b>}</button>)}
      </div>
      {ver === 'preguntas' && <PreguntasRecibidas />}
      {ver === 'ofertas' && <OfertasRecibidas onChats={() => ir('chats')} onPublicar={() => navigate(profilePath('flota'))} />}
      {ver === 'chats' && <Chats key="vendo" lado="VENDEDOR" />}
      {ver === 'mis_chats' && <Chats key={`compro-${chat}`} lado="INTERESADO" inicial={chat} />}
      {ver === 'mis_ofertas' && <OfertasEnviadas onChats={(conversacion) => ir('mis_chats', conversacion)} />}
      {ver === 'guardados' && <Guardados />}
    </VistaPerfil>
  );
}
