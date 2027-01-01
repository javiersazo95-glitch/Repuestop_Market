import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { garagePath, profilePath, vehicleSalePath } from '../../../routes/paths';
import { AgregarAuto, pendientesDe, sinFotos, useFlotaCerrada, usePanel, usePublicarDeFlota } from '../../automotora/flota';
import FotoAuto from '../../garage/FotoAuto';
import Candado from '../../planes/Candado';
import PublicarVehiculo from '../../ventas/PublicarVehiculo';
import { useAccionesAviso } from '../../ventas/acciones';
import { Boton, Buscador, Ico, Tocable, Txt, Vacio } from '../ui';
import { Pregunta } from '../ventas/piezas';
import '../../../styles/movil-automotora.css';

/** Piezas de la automotora en el celular (`mobile/components/automotora`). Los tonos (`am-celeste`, `am-teal`…) son los de la app: icono y fondo suave. */

export const Carta = ({ className = '', ...resto }) => <section className={`ap-carta am-carta ${className}`} {...resto} />;

/** Cabecera de una tarjeta: cuadro de color con su icono, título y una línea que la explica. */
export const Encabezado = ({ icono, tono = 'azul', titulo, bajada }) => <header className={`am-encabezado am-${tono}`}><i><Ico n={icono} s={20} /></i><div><Txt v="h3" as="h2" className="am-marino">{titulo}</Txt>{bajada && <Txt v="caption" c="muted" as="p">{bajada}</Txt>}</div></header>;

/** Un dato en una fila: icono, qué es, una línea debajo y su valor en una píldora. Con `to` o `onClick` se toca. */
export function Dato({ icono, tono = 'azul', titulo, bajada, valor, gris, to, onClick }) {
  const Caja = to || onClick ? Tocable : 'div';
  return <Caja className={`am-dato am-${tono}`} {...(to ? { to } : onClick ? { onClick } : {})}><Ico n={icono} s={20} /><span><Txt v="strong" l={1}>{titulo}</Txt>{bajada && <Txt v="caption" c="muted">{bajada}</Txt>}</span>{valor != null && <Txt v="label" w={700} className={gris ? 'es-gris' : ''}>{valor}</Txt>}</Caja>;
}

/** La foto del auto, o su silueta, sobre el fondo celeste de la app. */
export const Foto = ({ auto, ancho }) => <span className="am-foto" style={{ width: ancho }}><FotoAuto auto={auto} /></span>;

/** Lista vacía dentro de una pantalla, en la versión chica de la app. */
export const Nada = ({ grande, ...resto }) => <div className={`am-nada ${grande ? '' : 'es-chica'}`}><Vacio {...resto} /></div>;

/**
 * Menú de 240 px junto a su botón: filtro, orden y el «⋮» de cada auto. `opciones`: { id, texto, icono, cuantos, elegida, peligro, apagada, clave, alTocar }; `clave`: el permiso del plan que pide.
 * Se abre hacia arriba si el botón está en la mitad de abajo de la pantalla.
 */
export function Menu({ titulo, etiqueta, opciones, className = '', children }) {
  const [abierto, setAbierto] = useState(null);
  const caja = useRef(null);
  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => { if (!caja.current?.contains(e.target)) setAbierto(null); };
    const tecla = (e) => { if (e.key === 'Escape') { setAbierto(null); caja.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', tecla); };
  }, [abierto]);
  const alternar = () => { const { bottom } = caja.current.getBoundingClientRect(); setAbierto((v) => (v ? null : bottom > window.innerHeight / 2 ? 'arriba' : 'abajo')); };
  return (
    <div className="am-menu" ref={caja}>
      <button type="button" className={className} aria-label={etiqueta} aria-expanded={Boolean(abierto)} onClick={alternar}>{children}</button>
      {abierto && (
        <div className={`es-${abierto}`} role="group" aria-label={titulo}>
          <Txt v="overline" c="muted">{titulo}</Txt>
          {opciones.filter(Boolean).map((o) => <button key={o.id} type="button" aria-pressed={o.elegida} disabled={o.apagada} className={o.peligro ? 'es-peligro' : ''} onClick={() => { setAbierto(null); o.alTocar(); }}>{o.icono && <Ico n={o.icono} s={20} />}<Txt l={1} w={o.elegida ? 600 : undefined}>{o.texto}</Txt>{o.clave && <Candado clave={o.clave} />}{o.cuantos != null && <Txt v="label" c="muted">{o.cuantos}</Txt>}{o.elegida && <Ico n="m:check" s={20} />}</button>)}
        </div>
      )}
    </div>
  );
}

const FILTROS = [
  ['TODOS', 'Todos', () => true],
  ['PUBLICADOS', 'Publicados', (a) => a.aviso?.estado === 'ACTIVO'],
  ['PAUSADOS', 'Pausados', (a) => a.aviso?.estado === 'PAUSADO'],
  ['SIN_PUBLICAR', 'Sin publicar', (a) => !a.aviso],
  ['VENDIDOS', 'Vendidos', (a) => a.aviso?.estado === 'VENDIDO'],
  ['CON_PENDIENTES', 'Con pendientes', (a) => pendientesDe(a) > 0],
  ['SIN_FOTOS', 'Sin fotos propias', sinFotos],
].map(([id, texto, cumple]) => ({ id, texto, cumple }));
/** Los de atención solo se ofrecen cuando hay algo que atender. */
const DE_ATENCION = ['CON_PENDIENTES', 'SIN_FOTOS'];
/** `corto`: el nombre que cabe en el botón de un teléfono angosto. */
const ORDENES = [
  ['RECIENTES', 'Más recientes', 'Recientes'],
  ['PENDIENTES', 'Con pendientes', 'Pendientes', pendientesDe],
  ['VISTOS', 'Más vistos', 'Más vistos', (a) => a.aviso?.vistas ?? -1],
  ['DIAS', 'Más días publicado', 'Más días', (a) => a.aviso?.diasPublicado ?? -1],
  ['PRECIO', 'Mayor precio', 'Precio', (a) => a.aviso?.precio ?? -1],
].map(([id, texto, corto, valor]) => ({ id, texto, corto, valor }));
const normal = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** La flota con su filtro (`?filtro=`), búsqueda y orden, las acciones de cada aviso y las ventanas para agregar, publicar y editar. */
export function useFlota() {
  const ir = useNavigate();
  const [params, setParams] = useSearchParams();
  const [orden, setOrden] = useState(ORDENES[0]);
  const [busqueda, setBusqueda] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [ventana, setVentana] = useState(null); // 'agregar' | { garageId } | { ventaId }
  const { data: panel, isPending, error, refetch } = usePanel();
  const { hacer, ocupado, dialogo } = useAccionesAviso({ Pregunta });
  const flota = panel?.flota || [];
  const filtro = FILTROS.find((f) => f.id === params.get('filtro')) || FILTROS[0];
  const texto = normal(busqueda.trim());
  const visibles = flota.filter(filtro.cumple).filter((a) => !texto || normal(`${a.titulo} ${a.patente ?? ''}`).includes(texto));
  if (orden.valor) visibles.sort((a, b) => orden.valor(b) - orden.valor(a));
  const cerrar = () => setVentana(null);
  const cupo = useFlotaCerrada(panel?.cupos);
  const publicar = usePublicarDeFlota(setVentana);
  return {
    cupo,
    panel, flota, cargando: isPending, error, recargar: refetch, visibles, filtro, orden, busqueda, setBusqueda, buscando, ocupado, hacer,
    puede: Boolean(panel && !panel.cuenta.bloqueo),
    // Al cerrar la búsqueda se borra lo escrito: si no, la lista quedaría filtrada sin que se vea por qué.
    alternarBusqueda: () => { if (buscando) setBusqueda(''); setBuscando(!buscando); },
    filtros: FILTROS.map((f) => ({ id: f.id, texto: f.texto, cuantos: flota.filter(f.cumple).length, elegida: f === filtro, alTocar: () => setParams((q) => { if (f === FILTROS[0]) q.delete('filtro'); else q.set('filtro', f.id); return q; }, { replace: true, preventScrollReset: true }) })).filter((f) => f.cuantos > 0 || f.elegida || !DE_ATENCION.includes(f.id)),
    ordenes: ORDENES.map((o) => ({ id: o.id, texto: o.texto, elegida: o === orden, alTocar: () => setOrden(o) })),
    agregar: () => setVentana('agregar'),
    publicar,
    editar: (ventaId) => setVentana({ ventaId }),
    irAFlota: (id) => ir(`${profilePath('flota')}${id === 'TODOS' ? '' : `?filtro=${id}`}`),
    bandeja: (ver) => `${profilePath('bandeja')}?ver=${ver}`,
    verAuto: (auto) => (auto.aviso ? vehicleSalePath(auto.aviso.id) : auto.enGarage ? garagePath(auto.garageVehiculoId) : undefined),
    ventanas: (
      <>
        {dialogo}
        {ventana === 'agregar' && <AgregarAuto cupos={panel?.cupos} onCerrar={cerrar} onPublicar={publicar} />}
        {ventana && ventana !== 'agregar' && <PublicarVehiculo {...ventana} onCerrar={cerrar} />}
      </>
    ),
  };
}

/** Las opciones del «⋮» de un auto. `conEditar`: en el Panel, donde editar no tiene su propio botón. */
export function opcionesDeAuto(auto, f, ir, conEditar) {
  const a = auto.aviso;
  const ficha = auto.enGarage && { id: 'ficha', texto: 'Ver ficha del Garage', icono: 'm:car-info', alTocar: () => ir(garagePath(auto.garageVehiculoId)) };
  if (!a) return [conEditar && { id: 'publicar', texto: 'Publicar', icono: 'm:bullhorn-outline', clave: 'autos.max', apagada: !f.puede, alTocar: () => f.publicar(auto.garageVehiculoId) }, ficha].filter(Boolean);
  return [
    conEditar && a.estado !== 'VENDIDO' && { id: 'editar', texto: 'Editar aviso', icono: 'm:pencil-outline', alTocar: () => f.editar(a.id) },
    a.estado === 'ACTIVO' && { id: 'pausar', texto: 'Pausar aviso', icono: 'm:pause-circle-outline', alTocar: () => f.hacer(a.id, 'PAUSADO') },
    a.estado === 'PAUSADO' && { id: 'reactivar', texto: 'Reactivar aviso', icono: 'm:play-circle-outline', apagada: !f.puede, alTocar: () => f.hacer(a.id, 'ACTIVO') },
    ficha,
    a.estado !== 'VENDIDO' && { id: 'vendido', texto: 'Marcar como vendido', icono: 'm:check-circle-outline', peligro: true, alTocar: () => f.hacer(a.id, 'VENDIDO') },
  ].filter(Boolean);
}

/** Buscar, filtrar y ordenar la flota. `titulo`: el del menú de filtros. */
export function ControlesFlota({ f, titulo }) {
  const filtrada = f.filtro.id !== 'TODOS';
  return (
    <>
      <button type="button" className="am-control" aria-label="Buscar en mi flota" aria-pressed={f.buscando} data-activo={f.buscando || undefined} onClick={f.alternarBusqueda}><Ico n="m:magnify" s={24} /></button>
      <Menu titulo={titulo} etiqueta={`Filtrar: ${f.filtro.texto}`} opciones={f.filtros} className={`am-control ${filtrada ? 'con-filtro' : ''}`}><Ico n="m:filter-variant" s={24} /></Menu>
      <Menu titulo="Ordenar por" etiqueta={`Ordenar: ${f.orden.texto}`} opciones={f.ordenes} className="am-control es-orden"><Txt v="label" className="am-ancho">{f.orden.texto}</Txt><Txt v="label" className="am-angosto">{f.orden.corto}</Txt><Ico n="m:chevron-down" s={20} /></Menu>
    </>
  );
}
export const BuscarFlota = ({ f }) => (f.buscando ? <Buscador valor={f.busqueda} onCambio={f.setBusqueda} placeholder="Marca, modelo o patente" autoFocus autoComplete="off" /> : null);
export const SinCoincidencias = () => <Nada icono="search-outline" titulo="Ningún vehículo coincide">Prueba con otro filtro o borra la búsqueda.</Nada>;

const ESTADOS = {
  APROBADO: { tono: 'green', icono: 'm:check-decagram', titulo: 'Automotora verificada', detalle: 'Tus autos se publican en la pestaña Automotoras con tu nombre y el sello de verificada.' },
  PENDIENTE: { tono: 'blue', icono: 'm:clock-outline', titulo: 'Solicitud en revisión', detalle: 'Estamos revisando tus documentos. Te avisaremos por notificación y correo. Mientras tanto ya puedes armar tu inventario.' },
  POR_CORREGIR: { tono: 'amber', icono: 'm:file-document-edit-outline', titulo: 'Corrige tu solicitud', detalle: 'Revisa lo que te pedimos y vuelve a enviarla.', accion: 'Corregir solicitud' },
  RECHAZADO: { tono: 'red', icono: 'm:close-octagon-outline', titulo: 'Solicitud rechazada', detalle: 'Puedes corregir los datos y enviarla otra vez.', accion: 'Revisar y reenviar' },
  SUSPENDIDO: { tono: 'red', icono: 'm:pause-octagon-outline', titulo: 'Automotora suspendida', detalle: 'Tus avisos quedaron pausados. Escríbenos a soporte para revisarlo.' },
  SIN_SOLICITUD: { tono: 'amber', icono: 'm:file-document-outline', titulo: 'Completa tu solicitud', detalle: 'RUT de la empresa, dirección y tres documentos. Al aprobarla, tus autos se publican como automotora verificada.', accion: 'Completar solicitud' },
};
/** Cómo va la solicitud de la automotora. `onAccion`: completarla o corregirla; sin él no hay botón, porque ya se está ahí. */
export function EstadoSolicitud({ estado, notas, onAccion }) {
  const e = ESTADOS[estado] || ESTADOS.SIN_SOLICITUD;
  return (
    <section className={`am-solicitud es-${e.tono}`}>
      <div><Ico n={e.icono} s={24} /><span><Txt v="strong" as="h2">{e.titulo}</Txt><Txt v="caption" c="muted" as="p">{e.detalle}</Txt></span></div>
      {notas && <div className="am-notas"><Txt v="caption" w={700} as="h3">Nuestro comentario</Txt><Txt v="caption" as="p">{notas}</Txt></div>}
      {e.accion && onAccion && <Boton alto="sm" onClick={onAccion}>{e.accion}</Boton>}
    </section>
  );
}
