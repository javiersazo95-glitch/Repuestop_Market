import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { usePermisoVender } from '../../../hooks/usePermisosCuenta';
import Candado from '../../planes/Candado';
import { useAutomotora } from '../../../hooks/useAutomotora';
import useTieneGarage from '../../../hooks/useTieneGarage';
import { ROUTES } from '../../../routes/paths';
import { preguntasDeAutomotora } from '../../../services/automotoraApi';
import { chatsDeVenta, misOfertasEnviadas, misVentas, ofertasDeMisAvisos } from '../../../services/ventasApi';
import { autosGuardados } from '../../ventas/MisVentas';
import { useDecidir } from '../../ventas/Ofertas';
import { Boton, Cargando, Fallo, Pestanas, Txt, Vacio } from '../ui';
import { FilaChat } from './Chats';
import { TarjetaPregunta } from './Comentarios';
import MisAvisos from './MisAvisos';
import { TarjetaOferta, TarjetaOfertaEnviada } from './Ofertas';
import TarjetaVenta from './TarjetaVenta';
import { Pregunta } from './piezas';

const NOMBRE = { avisos: 'Avisos', preguntas: 'Preguntas', ofertas: 'Ofertas', mensajes: 'Mensajes', mis_chats: 'Mis chats', mis_ofertas: 'Mis ofertas', guardados: 'Guardados' };
const COMPRO = ['mis_chats', 'mis_ofertas', 'guardados'];
const sinLeer = (chats) => (chats || []).reduce((suma, c) => suma + c.noLeidos, 0);
const porFecha = (a, b) => b.ultimoMensajeEn.localeCompare(a.ultimoMensajeEn);

/**
 * La bandeja de la venta de vehículos (`BandejaVentas`), la misma para el comprador («Chats y ofertas») y la automotora (pestaña Bandeja, con
 * `inicial="vendo"`): «Vendo» es lo que llega por mis avisos y «Compro», lo que escribí u ofrecí por los de otros. La pestaña va en `?ver=` y el
 * chat abierto en `?chat=`: quien la usa dibuja `PantallaChat` cuando está. `onPublicar` y `onEditar(ventaId)` abren el formulario.
 */
export default function BandejaVentas({ inicial = 'compro', onPublicar, onEditar }) {
  const permiso = usePermisoVender();
  const [params, setParams] = useSearchParams();
  const { esAutomotora } = useAutomotora();
  const puedeVender = useTieneGarage();
  const consultas = {
    avisos: useQuery({ queryKey: ['ventas', 'mias'], queryFn: misVentas, enabled: !esAutomotora }),
    preguntas: useQuery({ queryKey: ['automotora', 'preguntas'], queryFn: () => preguntasDeAutomotora(), enabled: esAutomotora }),
    ofertas: useQuery({ queryKey: ['ventas', 'ofertas', 'recibidas'], queryFn: ofertasDeMisAvisos }),
    mensajes: useQuery({ queryKey: ['ventas', 'chats', 'VENDEDOR'], queryFn: async () => (await chatsDeVenta('VENDEDOR')).sort(porFecha), refetchInterval: 30_000 }),
    mis_chats: useQuery({ queryKey: ['ventas', 'chats', 'INTERESADO'], queryFn: async () => (await chatsDeVenta('INTERESADO')).sort(porFecha), refetchInterval: 30_000 }),
    mis_ofertas: useQuery({ queryKey: ['ventas', 'ofertas', 'enviadas'], queryFn: misOfertasEnviadas }),
    guardados: useQuery({ queryKey: ['ventas', 'guardados'], queryFn: autosGuardados }),
  };
  const { pedir, ocupado, dialogo } = useDecidir(Pregunta);
  const datos = (id) => consultas[id].data || [];

  // Una tienda o un taller no vende: «Vendo» solo aparece si le queda algo de avisos anteriores.
  const vendo = [esAutomotora ? 'preguntas' : 'avisos', 'ofertas', 'mensajes'];
  const verVendo = puedeVender || ['avisos', 'ofertas', 'mensajes'].some((id) => datos(id).length > 0);
  const espera = {
    preguntas: datos('preguntas').filter((x) => !x.pregunta.respuesta).length,
    ofertas: datos('ofertas').filter((x) => (x.oferta.estado ?? 'ACTIVA') === 'ACTIVA').length,
    mensajes: sinLeer(datos('mensajes')), mis_chats: sinLeer(datos('mis_chats')),
  };
  // `?ver=chats` llega desde los avisos y las notificaciones: son los míos, salvo que no tenga ninguno.
  const pedida = params.get('ver') === 'chats' ? (esAutomotora || espera.mensajes || (datos('mensajes').length && !espera.mis_chats) ? 'mensajes' : 'mis_chats') : params.get('ver');
  const partes = verVendo ? [...vendo, ...COMPRO] : COMPRO;
  const ver = partes.includes(pedida) ? pedida : inicial === 'vendo' && verVendo ? vendo.find((id) => espera[id]) || vendo[0] : 'mis_chats';
  const compra = COMPRO.includes(ver);
  const ir = (id) => setParams((p) => { p.set('ver', id); return p; }, { replace: true });
  const abrirChat = (id) => setParams((p) => { p.set('ver', ver); p.set('chat', id); return p; });

  const { data, isPending, isError, error, refetch } = consultas[ver];
  const verAutos = <Boton alto="sm" to={ROUTES.vehicles}>Ver vehículos en venta</Boton>;
  let cuerpo;
  if (ver === 'avisos') cuerpo = <MisAvisos onVender={puedeVender ? onPublicar : undefined} onEditar={onEditar} />;
  else if (isPending) cuerpo = <Cargando filas={2} alto={120} />;
  else if (isError) cuerpo = <Fallo titulo="No pudimos cargar tu bandeja" onReintentar={refetch}>{error.message}</Fallo>;
  else if (ver === 'preguntas') cuerpo = !data.length ? <Vacio icono="help-circle-outline" titulo="Aún no te preguntan">Cuando alguien pregunte en uno de tus avisos, la verás aquí para responderla.</Vacio> : <><Txt v="caption" c="muted" as="p">Tus respuestas quedan públicas bajo cada aviso: les sirven a todos los que lo miran.</Txt>{data.map((x) => <TarjetaPregunta key={x.pregunta.id} {...x} onListo={refetch} />)}</>;
  else if (ver === 'ofertas') cuerpo = !data.length ? <Vacio icono="cash-outline" titulo="Aún no recibes ofertas" accion={puedeVender && onPublicar && <Boton alto="sm" onClick={onPublicar}>Publicar un vehículo <Candado clave={permiso} /></Boton>}>Publica con «Recibo ofertas» o «Solo ofertas» para que los interesados te propongan un precio.</Vacio> : <><Txt v="caption" c="muted" as="p">Aceptar no cobra nada: abre un chat con quien ofertó para coordinar la visita y la entrega.</Txt>{data.map((x) => <TarjetaOferta key={x.oferta.id} {...x} ocupado={ocupado === x.oferta.id} onDecidir={pedir} />)}</>;
  else if (ver === 'mis_ofertas') cuerpo = !data.length ? <Vacio icono="cash-outline" titulo="Aún no haces ofertas" accion={verAutos}>En los avisos que reciben ofertas puedes proponer tu precio{puedeVender ? ' y adjuntar uno de tus vehículos' : ''}. Quien vende la ve en privado.</Vacio> : data.map((o) => <TarjetaOfertaEnviada key={o.ventaId} oferta={o} onChat={abrirChat} />);
  else if (ver === 'guardados') cuerpo = !data.length ? <Vacio icono="heart-outline" titulo="Aún no guardas vehículos" accion={verAutos}>Toca el corazón de un vehículo para tenerlo aquí y compararlo después.</Vacio> : data.map((v) => <TarjetaVenta key={v.id} venta={v} />);
  else if (data.length) cuerpo = data.map((c) => <FilaChat key={c.id} chat={c} onAbrir={abrirChat} />);
  else cuerpo = ver === 'mensajes' ? <Vacio icono="chatbubbles-outline" titulo="Sin conversaciones todavía">Los interesados te escriben desde tus avisos. Sus mensajes llegan aquí.</Vacio> : <Vacio icono="chatbubbles-outline" titulo="Aún no tienes chats" accion={verAutos}>En cualquier aviso puedes escribirle a quien vende directo desde la app.</Vacio>;

  return (
    <>
      {verVendo && <Pestanas delimitado etiqueta="Qué quieres ver" activa={compra ? 'compro' : 'vendo'} onElegir={(id) => ir(id === 'vendo' ? vendo.find((x) => espera[x]) || vendo[0] : 'mis_chats')} items={[{ id: 'vendo', texto: 'Vendo', icono: 'pricetag-outline', aviso: espera.preguntas + espera.ofertas + espera.mensajes }, { id: 'compro', texto: 'Compro', icono: 'car-outline', aviso: espera.mis_chats }]} />}
      <Txt v="caption" c="muted" as="p">{compra ? 'Tus conversaciones y ofertas por vehículos de otros.' : 'Lo que te preguntan, ofrecen y escriben por tus vehículos publicados.'}</Txt>
      <Pestanas compacto etiqueta={compra ? 'Compro' : 'Vendo'} activa={ver} onElegir={ir} items={(compra ? COMPRO : vendo).map((id) => ({ id, texto: NOMBRE[id], aviso: espera[id], cuantos: id === 'mis_ofertas' ? datos(id).length : undefined }))} />
      <div className="av-lista">{cuerpo}</div>
      {dialogo}
    </>
  );
}
