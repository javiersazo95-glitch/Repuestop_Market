import React from 'react';
import { useNavigate } from 'react-router-dom';
import { cupoTexto, fichaCortaFlota, tituloSinAnio } from '../../../utils/automotora';
import { precioAvisoTexto } from '../../../utils/ventas';
import { Boton, Cargando, Estado, Fallo, Ico, PantallaApp, Tocable, Txt } from '../ui';
import { CuposAutomotora } from '../../automotora/flota';
import Candado from '../../planes/Candado';
import { BuscarFlota, Carta, ControlesFlota, Foto, Menu, Nada, SinCoincidencias, opcionesDeAuto, useFlota } from './comunes';

const ESTADO = { ACTIVO: ['green', 'Publicado'], PAUSADO: ['amber', 'Pausado'], VENDIDO: ['neutral', 'Vendido'] };
/** El título de la lista según lo que muestra. */
const TITULO = {
  PUBLICADOS: ['Flota publicada', 'Vehículos en venta'],
  PAUSADOS: ['Avisos pausados', 'No los ven los compradores hasta que los reactives'],
  SIN_PUBLICAR: ['Sin publicar', 'En tu flota, listos para publicar'],
  VENDIDOS: ['Vendidos', 'Tu historial de ventas'],
  CON_PENDIENTES: ['Con pendientes', 'Preguntas, ofertas o mensajes por atender'],
  SIN_FOTOS: ['Sin fotos propias', 'Con fotos reales reciben más visitas'],
};

/** Un auto de la flota: cómo está su aviso, su ficha y su precio; «Gestionar» lo edita y el «⋮» lo pausa, reactiva o marca vendido. */
function TarjetaAuto({ auto, f }) {
  const ir = useNavigate();
  const a = auto.aviso;
  const [tono, estado] = a ? ESTADO[a.estado] : ['blue', 'Sin publicar'];
  const ocupado = a != null && f.ocupado === a.id;
  const opciones = opcionesDeAuto(auto, f, ir);
  const ruta = f.verAuto(auto);
  return (
    <Carta>
      <div className="am-auto">
        <Tocable to={ruta} aria-label={`Ver ${a ? 'aviso' : 'ficha'} de ${auto.titulo}`}><Foto auto={auto} ancho={112} /></Tocable>
        <div>
          <div className="am-auto-nombre"><Txt v="h3" l={1} className="am-marino">{tituloSinAnio(auto.titulo, auto.anio)}</Txt>{opciones.length > 0 && <Menu titulo={auto.titulo} etiqueta={`Más opciones de ${auto.titulo}`} className="am-puntos" opciones={opciones}>{ocupado ? <span className="ap-giro" /> : <Ico n="m:dots-vertical" s={24} />}</Menu>}</div>
          <Estado chico tono={tono} icono="ellipse">{estado}</Estado>
          <Txt v="caption" c="muted" l={1}>{fichaCortaFlota(auto)}</Txt>
          {a && <Txt v="price" c="primary">{precioAvisoTexto(a.precio)}</Txt>}
        </div>
      </div>
      <div className="am-flota-botones">
        <Tocable to={ruta} aria-label={`Ver detalle: ${auto.titulo}`}><Ico n="m:eye-outline" s={20} /><Txt v="label" w={700}>Ver detalle</Txt></Tocable>
        {!a && <button type="button" className="es-relleno" disabled={!f.puede} aria-label={`Publicar: ${auto.titulo}`} onClick={() => f.publicar(auto.garageVehiculoId)}><Ico n="m:bullhorn-outline" s={20} /><Txt v="label" w={700}>Publicar</Txt><Candado clave="autos.max" corto /></button>}
        {a && a.estado !== 'VENDIDO' && <button type="button" className="es-relleno" disabled={ocupado} aria-label={`Gestionar: ${auto.titulo}`} onClick={() => f.editar(a.id)}><Ico n="m:pencil-outline" s={20} /><Txt v="label" w={700}>Gestionar</Txt></button>}
      </div>
    </Carta>
  );
}

/** La pestaña Flota (`FlotaAutomotora`): la portada, publicar, buscar, filtrar y ordenar, y cada auto con su aviso. */
export default function Flota({ onIr }) {
  const f = useFlota();
  if (!f.panel) return <PantallaApp marca titulo="Mi flota" className="am">{f.cargando ? <Cargando filas={3} alto={160} /> : <Fallo titulo="No pudimos cargar tu flota" onReintentar={f.recargar}>{f.error?.message}</Fallo>}</PantallaApp>;
  const { cupos, cuenta } = f.panel;
  const vacia = !f.flota.length;
  const [titulo, bajada] = TITULO[f.filtro.id] || (!vacia && f.flota.every((a) => a.aviso?.estado === 'ACTIVO') ? TITULO.PUBLICADOS : ['Mi flota', 'Todos tus vehículos']);
  return (
    <PantallaApp marca titulo="Mi flota" className="am">
      <section className="am-portada es-flota"><span className="am-logo"><Ico n="m:car-multiple" s={40} /></span><u /><div><Txt v="h1" as="h2" c="inverse" l={1}>Mi Flota</Txt><Txt as="p">Tus vehículos en venta y por publicar</Txt><i /></div></section>
      <div className="am-controles">
        <button type="button" className="am-publicar" aria-label={f.cupo.porAprobar ? 'Publicar vehículo, cuando aprobemos tu cuenta' : f.cupo.cerrada ? 'Publicar vehículo, tu plan no tiene más espacio' : 'Publicar vehículo'} onClick={f.agregar}><i><Ico n="m:plus" s={16} /></i><Txt v="label" w={700} className="am-ancho">Publicar vehículo</Txt><Txt v="label" w={700} className="am-angosto">Publicar</Txt><Candado clave="flota.max" corto /></button>
        {!vacia && <ControlesFlota f={f} titulo="Mostrar" />}
      </div>
      {cuenta.bloqueo && <button type="button" className="am-bloqueo" onClick={() => onIr('mi_automotora')}><Ico n="m:shield-lock-outline" s={20} /><Txt v="caption">{cuenta.bloqueo}<span className="sr-only"> Ver mi acreditación</span></Txt><Ico n="m:chevron-right" s={20} /></button>}
      <CuposAutomotora />
      <BuscarFlota f={f} />
      <header className="am-flota-titulo"><div><Txt v="h1" as="h2" className="am-marino">{titulo}</Txt><Txt c="muted" as="p">{bajada}</Txt></div>{!f.cupo.cupo && <Txt v="caption" c="muted">{cupoTexto(cupos.vehiculos, cupos.vehiculosMax)} vehículos{f.puede && <><br />{cupoTexto(cupos.avisos, cupos.avisosMax)} avisos</>}</Txt>}</header>
      {vacia ? <Nada grande icono="car-outline" titulo="Tu flota está vacía" accion={<Boton onClick={f.agregar}>Agregar vehículo</Boton>}>Agrega cada vehículo por su patente: Repuestín completa la ficha, la imagen y el historial para el aviso.</Nada>
        : !f.visibles.length ? <SinCoincidencias />
          : f.visibles.map((auto) => <TarjetaAuto key={auto.aviso?.id ?? `g${auto.garageVehiculoId}`} auto={auto} f={f} />)}
      {f.ventanas}
    </PantallaApp>
  );
}
