import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CarFront, Eye, HandCoins, Heart, MessagesSquare, PauseCircle, Pencil, PlayCircle, Send, Tag } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { usePermisoVender } from '../../hooks/usePermisosCuenta';
import { ROUTES, vehicleSalePath } from '../../routes/paths';
import { autosGuardados, chatsDeVenta, misOfertasEnviadas, misVentas, ofertasDeMisAvisos } from '../../services/ventasApi';
import { Cargando, CifraViva, Contadores, ErrorVista, Vacio, VistaPerfil } from '../vista';
import Candado from '../planes/Candado';
import Contador from '../planes/Contador';
import Chats from './Chats';
import { OfertasEnviadas, OfertasRecibidas } from './Ofertas';
import PublicarVehiculo from './PublicarVehiculo';
import TarjetaVehiculo from './TarjetaVehiculo';
import { useAccionesAviso } from './acciones';
import { plural } from './comun';
import useTieneGarage from '../../hooks/useTieneGarage';

/** Los autos que guardé: una sola llamada al servidor (antes se recorrían 10 páginas del listado). */
export { autosGuardados };

export function Guardados() {
  const navigate = useNavigate();
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['ventas', 'guardados'], queryFn: autosGuardados });
  if (isPending) return <Cargando texto="Cargando tus guardados…" />;
  if (isError) return <ErrorVista onReintentar={refetch} />;
  if (!data.length) return <Vacio icono={Heart} titulo="Aún no guardas autos" accion={<button type="button" className="vp-boton" onClick={() => navigate(ROUTES.vehicles)}>Ver autos en venta</button>}>Toca el corazón de un auto para tenerlo aquí y compararlo después.</Vacio>;
  return <div className="ve-grilla">{data.map((v, i) => <TarjetaVehiculo key={v.id} venta={v} orden={i} />)}</div>;
}

function MisAvisos({ conCupo, onVender, onEditar }) {
  const permiso = usePermisoVender();
  const navigate = useNavigate();
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['ventas', 'mias'], queryFn: misVentas });
  const { hacer, ocupado, dialogo } = useAccionesAviso();
  if (isPending) return <Cargando texto="Cargando tus avisos…" />;
  if (isError) return <ErrorVista onReintentar={refetch} />;
  return (
    <>
      {dialogo}
      {conCupo && <Contador clave={permiso} />}
      {!data.length ? <Vacio icono={CarFront} titulo="Aún no vendes un auto" accion={<button type="button" className="vp-boton" onClick={onVender}><Tag size={18} aria-hidden="true" /> Vender mi auto <Candado clave={permiso} /></button>}>Publícalo en tres pasos con los datos de tu Garage.</Vacio> : (
        <div className="ve-grilla">
          {data.map((v, i) => (
            <TarjetaVehiculo key={v.id} venta={v} conEstado orden={i}>
              {v.estado === 'VENDIDO' ? <button type="button" className="vp-boton is-suave" onClick={() => navigate(vehicleSalePath(v.id))}><Eye size={18} aria-hidden="true" /> Ver aviso</button> : (
                <>
                  <button type="button" className="vp-boton is-suave" onClick={() => onEditar(v.id)}><Pencil size={17} aria-hidden="true" /> Editar</button>
                  {v.estado === 'ACTIVO' ? <button type="button" className="vp-boton is-suave" disabled={ocupado === v.id} onClick={() => hacer(v.id, 'PAUSADO')}><PauseCircle size={17} aria-hidden="true" /> Pausar</button> : <button type="button" className="vp-boton" disabled={ocupado === v.id} onClick={() => hacer(v.id, 'ACTIVO')}><PlayCircle size={17} aria-hidden="true" /> Activar</button>}
                  <button type="button" className="vp-boton is-verde" disabled={ocupado === v.id} onClick={() => hacer(v.id, 'VENDIDO')}>Ya lo vendí</button>
                </>
              )}
            </TarjetaVehiculo>
          ))}
        </div>
      )}
    </>
  );
}

const PARTES = ['avisos', 'ofertas', 'chats', 'mis_ofertas', 'guardados'];

/** «Mis autos en venta»: mis avisos, lo que me ofrecen, mis conversaciones y lo que yo ofrecí o guardé. */
export default function MisVentas() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [ventana, setVentana] = useState(null); // { ventaId } para editar, {} para publicar
  const [chat, setChat] = useState(null);
  const ver = (id, conversacion = null) => { setChat(conversacion); setParams((p) => { p.set('ver', id); return p; }, { replace: true }); };
  const { data: avisos } = useQuery({ queryKey: ['ventas', 'mias'], queryFn: misVentas });
  // Una tienda o un taller no publica vehículos; si ya tenía avisos, los sigue viendo para pausarlos o cerrarlos.
  const puedeVender = useTieneGarage();
  const permiso = usePermisoVender();
  const vende = puedeVender || avisos?.length > 0;
  const partes = vende ? PARTES : PARTES.slice(2);
  const parte = partes.includes(params.get('ver')) ? params.get('ver') : partes[vende ? 0 : 1];
  const { data: recibidas } = useQuery({ queryKey: ['ventas', 'ofertas', 'recibidas'], queryFn: ofertasDeMisAvisos });
  const { data: enviadas } = useQuery({ queryKey: ['ventas', 'ofertas', 'enviadas'], queryFn: misOfertasEnviadas });
  const { data: guardados } = useQuery({ queryKey: ['ventas', 'guardados'], queryFn: autosGuardados });
  const { data: chats } = useQuery({
    queryKey: ['ventas', 'chats', 'todos'], refetchInterval: 30_000,
    queryFn: async () => (await Promise.all([chatsDeVenta('VENDEDOR'), chatsDeVenta('INTERESADO')])).flat().sort((a, b) => b.ultimoMensajeEn.localeCompare(a.ultimoMensajeEn)),
  });
  const espera = (recibidas || []).filter(({ oferta }) => (oferta.estado ?? 'ACTIVA') === 'ACTIVA').length;
  const sinLeer = (chats || []).reduce((suma, c) => suma + c.noLeidos, 0);
  const enVenta = (avisos || []).filter((v) => v.estado === 'ACTIVO').length;
  const pausado = (avisos || []).find((v) => v.estado === 'PAUSADO');
  const aceptada = (enviadas || []).find((o) => o.estado === 'ACEPTADA' && o.estadoAviso !== 'VENDIDO');

  let consejo;
  if (espera) consejo = { texto: `Te hicieron ${plural(espera, 'oferta')}. Responde pronto: quien ofrece suele estar mirando más autos.`, boton: 'Ver ofertas', alTocar: () => ver('ofertas') };
  else if (sinLeer) consejo = { texto: `Tienes ${plural(sinLeer, 'mensaje')} sin leer.`, boton: 'Leerlos', alTocar: () => ver('chats') };
  else if (aceptada) consejo = { texto: `Aceptaron tu oferta por ${aceptada.titulo}. Coordinen por el chat y revisa el auto antes de pagar.`, boton: 'Ir al chat', alTocar: () => ver('chats', aceptada.conversacionId) };
  else if (pausado) consejo = { texto: `${pausado.titulo} está pausado: nadie lo ve. ¿Sigues queriendo venderlo?`, boton: 'Ver mis avisos', alTocar: () => ver('avisos') };
  else if (!puedeVender) consejo = { texto: 'Aquí sigues los autos que te interesan: tus ofertas, tus chats y los que guardaste.', boton: 'Ver autos en venta', alTocar: () => navigate(ROUTES.vehicles) };
  else if (avisos && !avisos.length) consejo = { texto: '¿Vendes tu auto? Con los datos de tu Garage lo publicas en un minuto y te sugiero un precio.', boton: 'Vender mi auto', alTocar: () => setVentana({}) };
  else if (avisos) consejo = { texto: enVenta ? 'Tus avisos están a la vista. Te aviso cuando alguien escriba u ofrezca.' : 'No tienes autos a la venta ahora. Cuando quieras, publica otro.' };

  return (
    <VistaPerfil vista="mis_ventas" icono={Tag} consejo={consejo} accion={puedeVender && <button type="button" className="vp-boton" onClick={() => setVentana({})}><Tag size={18} aria-hidden="true" /> Vender mi auto <Candado clave={permiso} /></button>}>
      <Contadores activo={parte} onElegir={(id) => ver(id)} etiqueta="Qué quieres ver" items={[
        { id: 'avisos', valor: <CifraViva valor={enVenta} />, texto: 'en venta', icono: CarFront, tono: 'azul' },
        { id: 'ofertas', valor: <CifraViva valor={espera} />, texto: 'ofertas por responder', icono: HandCoins, tono: 'ambar' },
        { id: 'chats', valor: <CifraViva valor={sinLeer} />, texto: 'mensajes sin leer', icono: MessagesSquare, tono: 'rojo' },
        { id: 'mis_ofertas', valor: <CifraViva valor={enviadas?.length ?? 0} />, texto: 'ofertas que hice', icono: Send, tono: 'morado' },
        { id: 'guardados', valor: <CifraViva valor={guardados?.length ?? 0} />, texto: 'guardados', icono: Heart, tono: 'verde' },
      ].filter(({ id }) => partes.includes(id))} />
      {parte === 'avisos' && <MisAvisos conCupo={puedeVender} onVender={() => setVentana({})} onEditar={(ventaId) => setVentana({ ventaId })} />}
      {parte === 'ofertas' && <OfertasRecibidas onChats={() => ver('chats')} onPublicar={() => setVentana({})} />}
      {parte === 'chats' && <Chats key={chat} inicial={chat} />}
      {parte === 'mis_ofertas' && <OfertasEnviadas onChats={(conversacion) => ver('chats', conversacion)} />}
      {parte === 'guardados' && <Guardados />}
      {ventana && <PublicarVehiculo {...ventana} onCerrar={() => setVentana(null)} />}
    </VistaPerfil>
  );
}
