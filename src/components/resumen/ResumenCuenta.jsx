import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Banknote, Box, CalendarClock, Car, CheckCircle2, ChevronRight, Circle, CreditCard, Headphones, Heart, KeyRound, MessageCircleQuestion, MessageSquare,
  Package, PackageSearch, PlayCircle, Plus, ReceiptText, ShieldAlert, ShoppingBag, Star, Store, TrendingUp, Truck, UserCog, CarFront, MessagesSquare, Tags, Wallet, Wrench,
} from 'lucide-react';
import AccesosComunidad from '../comunidad/AccesosComunidad';
import { COMUNIDAD_ACTIVA } from '../../config/comunidad';
import EngineIcon from '../EngineIcon';
import CapturerContactCard from '../CapturerContactCard';
import { Cargando, Contadores, ErrorVista, VistaPerfil } from '../vista';
import { orderDisplayCode } from '../../data/orderIdentity';
import { normalizeOrderStatus } from '../../data/orderStatusFlow';
import { notificationTargetPath } from '../../data/notificationTargets';
import { ROUTES, auctionDetailPath, compararPlanesPath } from '../../routes/paths';
import { timeSince } from '../../services/faultApi';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import Candado from '../planes/Candado';
import { useResumenCuenta } from '../../hooks/useResumenCuenta';
import { consejoResumen, pendientesComprador, pendientesTaller, pendientesTienda } from '../../utils/consejosPerfil';
import '../../styles/resumen-cuenta.css';

const TERMINADOS = ['ENTREGADO', 'FINALIZADO', 'CANCELADO', 'REEMBOLSADO', 'RECHAZADO'];
const ICONOS = {
  reclamos: ShieldAlert, confirmar: ShoppingBag, enviar: Truck, cotizaciones: ReceiptText, preguntas: MessageCircleQuestion, unidades: Box,
  retirar: Banknote, pagar: CreditCard, camino: Truck, ofertas: PackageSearch, cita: CalendarClock, citas: CalendarClock, hoy: CalendarClock, respuestas: MessageSquare,
};
const pesos = (valor) => `$${Math.round(Number(valor) || 0).toLocaleString('es-CL')}`;
const numero = (valor) => (valor == null ? '—' : Number(valor).toLocaleString('es-CL'));

const QUE_PASO = {
  seller: { PENDIENTE: 'Venta sin pagar aún', PAGADO: 'Te compraron', EN_PREPARACION: 'Preparas una venta', ENVIADO: 'Enviaste una venta', ENTREGADO: 'El cliente recibió su compra', FINALIZADO: 'Terminaste una venta', CANCELADO: 'Venta cancelada', EN_MEDIACION: 'Venta en mediación' },
  buyer: { PENDIENTE: 'Compra sin pagar', PAGADO: 'Compraste', EN_PREPARACION: 'Preparan tu compra', ENVIADO: 'Tu compra va en camino', ENTREGADO: 'Recibiste tu compra', FINALIZADO: 'Terminaste una compra', CANCELADO: 'Compra cancelada', EN_MEDIACION: 'Compra en mediación' },
};

/** Lo último que pasó, solo con fechas que vienen del servidor. */
function actividad({ pedidos, conversaciones, perfil }) {
  const tienda = perfil === 'seller';
  const textos = QUE_PASO[tienda ? 'seller' : 'buyer'];
  return [
    ...pedidos.map((p) => ({ id: `p-${p.id}`, fecha: p.updatedAt || p.createdAt || p.fecha, icono: ShoppingBag, titulo: textos[normalizeOrderStatus(p)] || 'Cambio en un pedido', detalle: `${p.items?.[0]?.nombre || p.items?.[0]?.productName || 'Repuesto'} · ${orderDisplayCode(p, tienda ? 'seller' : 'buyer')}`, tab: 'pedidos' })),
    ...conversaciones.map((c) => ({ id: `c-${c.id}`, fecha: c.updatedAt || c.createdAt, icono: ReceiptText, titulo: tienda ? (c.cotizacion ? 'Respondiste un precio' : 'Te preguntaron un precio') : (c.cotizacion ? 'Te respondieron un precio' : 'Preguntaste un precio'), detalle: c.productoNombre || c.partName || c.titulo || 'Cotización', tab: 'cotizaciones' })),
  ].filter((item) => item.fecha).sort((a, b) => new Date(b.fecha) - new Date(a.fecha)).slice(0, 5);
}

/** La foto de la cuenta; si el archivo ya no está, sus iniciales. */
function Foto({ src, iniciales }) {
  const [rota, setRota] = useState(null);
  return src && rota !== src ? <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setRota(src)} /> : iniciales;
}

/**
 * Resumen de la cuenta, para los tres perfiles y en todos los tamaños: lo que pide algo de la persona va primero, después sus
 * cifras, los accesos y lo último que pasó. `onIr(tab, filtro)` cambia de vista; `antes` son los avisos de la cuenta.
 */
export default function ResumenCuenta({
  perfil, nombre, foto, iniciales, etiquetas, userId, sellerId, pedidos, cotizaciones, conversaciones, favoritos, ventasMes, calificacion, vehiculo, pasos, captador,
  cargando, error, onReintentar, onIr, onPublicar, onVideo, onVerTienda, antes, children,
}) {
  const navigate = useNavigate();
  const conGarage = usePermisosCuenta().permitido('garage.acceso');
  const tienda = perfil === 'seller';
  const taller = perfil === 'workshop';
  const datos = useResumenCuenta({ perfil, sellerId, userId, activo: true });
  const { saldo, inventario, agenda } = datos;
  const disponible = Math.max(0, Number(saldo?.disponible || 0));

  const pendientes = tienda
    ? pendientesTienda({ pedidos, cotizaciones: cotizaciones.pending, preguntas: datos.preguntasSinResponder, pocasUnidades: Number(inventario?.bajoStock || 0), disponible })
    : taller
      ? pendientesTaller({ pedidos, cotizaciones: cotizaciones.unread, encargos: datos.encargos, citasPorConfirmar: agenda?.porResponder, citasHoy: agenda?.hoy, respuestas: datos.respuestas })
      : pendientesComprador({ pedidos, cotizaciones: cotizaciones.unread, encargos: datos.encargos, citas: datos.citas });

  // Las citas del taller ya están arriba, cada una con su auto: en la lista no se repiten.
  const enLista = taller ? pendientes.filter((p) => !['citas', 'hoy'].includes(p.id)) : pendientes;

  const ir = (destino) => {
    if (destino.encargo) navigate(auctionDetailPath(destino.encargo));
    else if (destino.aviso) navigate(notificationTargetPath(destino.aviso, { role: 'WORKSHOP' }) || ROUTES.faults);
    else if (destino.accion === 'publicar') onPublicar();
    else if (destino.accion === 'fallas') navigate(ROUTES.faults);
    else if (destino.accion === 'catalogo') navigate(ROUTES.catalog);
    else onIr(destino.tab, destino.filtro);
  };

  const faltan = (pasos || []).filter((paso) => !paso.completed);
  const consejo = cargando || error ? null : consejoResumen(pendientes, faltan[0], perfil);
  const enCurso = pedidos.filter((p) => !TERMINADOS.includes(normalizeOrderStatus(p))).length;
  const enCamino = pedidos.filter((p) => normalizeOrderStatus(p) === 'ENVIADO').length;

  const cifras = tienda ? [
    { id: 'ventas', valor: pesos(ventasMes), texto: 'Vendiste este mes', icono: TrendingUp, tono: 'morado', detalle: 'Lo que recibes tú', alTocar: () => onIr('pedidos') },
    { id: 'saldo', valor: saldo ? pesos(disponible) : '—', texto: 'Puedes retirar', icono: Wallet, tono: 'verde', detalle: saldo ? `${pesos(Number(saldo.enCurso) > 0 ? saldo.enCurso : saldo.retenido)} ${Number(saldo.enCurso) > 0 ? 'en ventas sin terminar' : 'se liberan pronto'}` : null, alTocar: () => onIr('retiros') },
    { id: 'repuestos', valor: numero(inventario?.publicados ?? inventario?.total), texto: 'Repuestos a la venta', icono: Package, tono: 'azul', alTocar: () => onIr('productos') },
    { id: 'nota', valor: calificacion?.nota ? Number(calificacion.nota).toFixed(1) : '—', texto: 'Tu calificación', icono: Star, tono: 'ambar', detalle: calificacion?.opiniones ? `${numero(calificacion.opiniones)} ${calificacion.opiniones === 1 ? 'opinión' : 'opiniones'}` : 'Aún sin opiniones', alTocar: onVerTienda },
  ] : taller ? [
    { id: 'citas', valor: agenda ? numero((agenda.porResponder || 0) + (agenda.aceptadas || 0)) : '—', texto: 'Citas agendadas', icono: CalendarClock, tono: 'azul', detalle: agenda ? `${agenda.porResponder || 0} por confirmar` : null, alTocar: () => onIr('citas_taller') },
    { id: 'diagnosticos', valor: numero(datos.diagnosticos), texto: 'Diagnósticos que diste', icono: MessageSquare, tono: 'morado', alTocar: () => onIr('fallas_taller') },
    { id: 'fallas', valor: numero(datos.fallasAbiertas), texto: 'Fallas por responder', icono: EngineIcon, tono: 'ambar', alTocar: () => navigate(ROUTES.faults) },
    { id: 'compras', valor: numero(enCurso), texto: 'Compras en curso', icono: Package, tono: 'verde', detalle: `${enCamino} en camino`, alTocar: () => onIr('pedidos') },
  ] : [
    { id: 'compras', valor: numero(enCurso), texto: 'Compras en curso', icono: Package, tono: 'azul', detalle: `${enCamino} en camino`, alTocar: () => onIr('pedidos') },
    { id: 'cotizaciones', valor: numero(cotizaciones.sent), texto: 'Precios que te dieron', icono: ReceiptText, tono: 'morado', detalle: `${cotizaciones.pending} sin respuesta aún`, alTocar: () => onIr('cotizaciones') },
    { id: 'encargos', valor: numero(datos.encargos.filter((e) => e.estado === 'ACTIVA').length), texto: 'Encargos activos', icono: PackageSearch, tono: 'ambar', alTocar: () => onIr('subastas') },
    { id: 'favoritos', valor: numero(favoritos), texto: 'Guardados', icono: Heart, tono: 'rojo', alTocar: () => onIr('favoritos') },
  ];

  const accesos = tienda ? [
    [Plus, 'Publicar un repuesto', 'Foto, precio y listo', onPublicar],
    [PackageSearch, 'Atender encargos', 'Gente que busca ahora', () => onIr('buscan'), 'encargos.ofertar'],
    [Wallet, 'Retirar dinero', 'Pide tu depósito', () => onIr('retiros')],
    [Store, 'Mi tienda', 'Datos y diseño', () => onIr('tienda_datos')],
    [PlayCircle, 'Aprende a vender aquí', 'Video corto', onVideo],
    [Headphones, 'Centro de ayuda', 'Dudas frecuentes', () => navigate(ROUTES.support)],
  ] : taller ? [
    [EngineIcon, 'Diagnosticar fallas', 'Consigue clientes', () => navigate(ROUTES.faults), 'diagnosticos.registrar'],
    [CalendarClock, 'Mi plan', 'Buscador y citas', () => onIr('diagnostico')],
    [Wrench, 'Mi taller', 'Datos y diseño', () => onIr('mi_taller')],
    [PackageSearch, 'Encargar repuesto', 'Recibe ofertas', () => onIr('subastas')],
    [ReceiptText, 'Mis cotizaciones', 'Lo que te respondieron', () => onIr('cotizaciones')],
    [Headphones, 'Centro de ayuda', 'Dudas frecuentes', () => navigate(ROUTES.support)],
  ] : [
    [Package, 'Mis compras', 'En qué va cada una', () => onIr('pedidos')],
    [PackageSearch, 'Encargar repuesto', 'Las tiendas lo buscan por ti', () => onIr('subastas')],
    [EngineIcon, 'Fallas de mi auto', 'Pregúntale a un taller', () => onIr('mis_fallas')],
    [CalendarClock, 'Mis citas', 'Tus horas en talleres', () => onIr('mi_taller')],
    [UserCog, 'Mis datos', 'Contacto y direcciones', () => onIr('datos')],
    [Headphones, 'Centro de ayuda', 'Dudas frecuentes', () => navigate(ROUTES.support)],
  ];

  // Comunidad para las tres cuentas, justo antes de la ayuda; el Garage es solo del comprador.
  if (COMUNIDAD_ACTIVA) {
    accesos.splice(-1, 0,
      ...(tienda || taller ? [] : [conGarage ? [CarFront, 'Mi Garage', 'Cómo está tu auto', () => onIr('garage')] : [CarFront, 'Conoce el plan Garage', 'La salud de tu auto, al día', () => navigate(compararPlanesPath()), 'garage.acceso']]),
      [MessagesSquare, 'Comunidad', 'Pregunta y concursa', () => navigate(ROUTES.community)],
      [Tags, 'Autos en venta', tienda || taller ? 'De personas y automotoras' : 'Compra o vende uno', () => navigate(ROUTES.vehicles)]);
  }

  const ultimas = actividad({ pedidos, conversaciones, perfil });
  const primerNombre = tienda || taller ? nombre : String(nombre).trim().split(/\s+/)[0];

  return (
    <VistaPerfil vista="resumen" className="rc" titulo={`Hola, ${primerNombre}`} consejo={consejo && { ...consejo, alTocar: () => (consejo.paso ? consejo.paso.action() : ir(consejo.destino)) }}>
      {/* En el celular no hay portada: aquí va quién eres. */}
      <div className="rc-quien">
        <span className="rc-foto"><Foto src={foto} iniciales={iniciales} /></span>
        <div><strong>{nombre}</strong>{etiquetas}</div>
      </div>
      <AccesosComunidad enFila />

      {antes}

      {(enLista.length > 0 || !pendientes.length) && <section className="rc-hoy" aria-label="Lo que tienes para hoy">
        <div className="vp-subtitulo"><h3>Lo que tienes para hoy</h3>{enLista.length > 0 && <small>Lo más urgente va primero</small>}</div>
        {cargando ? <Cargando filas={2} texto="Viendo qué tienes pendiente…" /> : error ? <ErrorVista onReintentar={onReintentar} /> : enLista.length === 0 ? (
          <div className="rc-al-dia"><CheckCircle2 size={26} aria-hidden="true" /><p><strong>Estás al día.</strong> No hay nada esperando por ti.</p></div>
        ) : (
          <ul className="rc-pendientes">
            {enLista.slice(0, 7).map(({ id, tono, titulo, detalle, boton, destino }) => {
              const Icono = id === 'retirar' && !tienda ? KeyRound : ICONOS[id] || Circle;
              return (
                <li key={id}>
                  <button type="button" className={`is-${tono}`} onClick={() => ir(destino)}>
                    <i><Icono size={22} aria-hidden="true" /></i>
                    <span><strong>{titulo}</strong><small>{detalle}</small></span>
                    <b>{boton}<ChevronRight size={17} aria-hidden="true" /></b>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>}

      <Contadores items={cifras} etiqueta="Tus cifras" />

      {!tienda && !taller && (
        <button type="button" className="rc-auto" onClick={() => navigate(ROUTES.home)}>
          <i><Car size={24} aria-hidden="true" /></i>
          <span>
            <strong>{vehiculo ? [vehiculo.marca, vehiculo.modelo, vehiculo.anio].filter(Boolean).join(' ') || 'Tu auto' : 'Dinos cuál es tu auto'}</strong>
            <small>{vehiculo ? `${vehiculo.patente ? `Patente ${vehiculo.patente} · ` : ''}te mostramos solo lo que le sirve` : 'Con la patente te mostramos solo los repuestos que le sirven'}</small>
          </span>
          <b>{vehiculo ? 'Cambiar' : 'Agregar'}<ChevronRight size={17} aria-hidden="true" /></b>
        </button>
      )}

      {children}

      <div className="rc-columnas">
        <div className="rc-principal">
          <section>
            <div className="vp-subtitulo"><h3>¿Qué quieres hacer?</h3></div>
            <div className="rc-accesos">
              {accesos.map(([Icono, titulo, detalle, alTocar, pide]) => (
                <button key={titulo} type="button" onClick={alTocar}><i><Icono size={22} aria-hidden="true" />{pide && <Candado clave={pide} corto />}</i><span><strong>{titulo}</strong><small>{detalle}</small></span></button>
              ))}
            </div>
          </section>

          {ultimas.length > 0 && (
            <section>
              <div className="vp-subtitulo"><h3>Lo último que pasó</h3></div>
              <ul className="rc-actividad">
                {ultimas.map(({ id, icono: Icono, titulo, detalle, fecha, tab }) => (
                  <li key={id}><button type="button" onClick={() => onIr(tab)}><Icono size={19} aria-hidden="true" /><span><strong>{titulo}</strong><small>{detalle}</small></span><time dateTime={fecha}>{timeSince(fecha)}</time></button></li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="rc-lado">
          {faltan.length > 0 && (
            <section className="vp-caja rc-completar">
              <h3>{tienda ? 'Completa tu tienda' : 'Completa tu perfil'}</h3>
              <div className="rc-barra" role="progressbar" aria-label="Avance" aria-valuemin={0} aria-valuemax={pasos.length} aria-valuenow={pasos.length - faltan.length}><i style={{ width: `${((pasos.length - faltan.length) / pasos.length) * 100}%` }} /></div>
              <small>{pasos.length - faltan.length} de {pasos.length} listos</small>
              <ul>
                {pasos.map((paso) => (
                  <li key={paso.id}><button type="button" className={paso.completed ? 'is-lista' : ''} onClick={paso.action}>{paso.completed ? <CheckCircle2 size={20} aria-hidden="true" /> : <Circle size={20} aria-hidden="true" />}<span>{paso.label}</span>{!paso.completed && <ChevronRight size={17} aria-hidden="true" />}</button></li>
                ))}
              </ul>
            </section>
          )}
          {captador && <CapturerContactCard capturer={captador} context="store" />}
        </aside>
      </div>
    </VistaPerfil>
  );
}
