import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { personPath, profilePath, vehicleSalePath } from '../../../routes/paths';
import { Destacadas, HistoriaAbierta, useHistorias } from '../../reels/Historias';
import { resolveMediaUrl } from '../../../services/api';
import { kmTexto, precioAvisoTexto } from '../../../utils/ventas';
import useFlotaPublica, { useFlotaDe } from '../../automotora/useFlotaPublica';
import FotoAuto from '../../garage/FotoAuto';
import { mayuscula, plural, useFavorito } from '../../ventas/comun';
import { Boton, Buscador, Cargando, Chip, Estado, Fallo, Hoja, Ico, Tocable, Txt, Vacio } from '../ui';
import { compartir } from './compartir';
import '../../../styles/movil-ventas.css';

const ESTADO = { PUBLICADO: ['Publicado', 'green', 'checkmark-circle'], SIN_PUBLICAR: ['Sin publicar', 'blue', 'time-outline'], VENDIDO: ['Vendido', 'neutral', 'pricetag'] };
const ORDENES = [['RECIENTES', 'Más recientes'], ['MENOR', 'Menor precio'], ['MAYOR', 'Mayor precio'], ['KM', 'Menos kilómetros'], ['ANIO', 'Año más nuevo']];

function Banner({ a }) {
  return (
    <section className="ac-banner">
      <div>
        <i>{a.logoUrl ? <img src={resolveMediaUrl(a.logoUrl)} alt="" referrerPolicy="no-referrer" /> : <Ico n="m:storefront" s={24} />}</i>
        <span><Txt v="h3" as="h2" w={800} l={2}>{a.nombreFantasia}</Txt>{a.verificada && <Ico n="m:check-decagram" s={20} c="var(--p)" />}</span>
        <Estado chico tono={a.verificada ? 'green' : 'amber'}>{a.verificada ? 'Automotora verificada' : 'Aún sin verificar'}</Estado>
        <Txt v="caption" c="muted" as="p" l={2}>Autos seleccionados y con respaldo.</Txt>
      </div>
      <img src="/automotora/banner-perfil.webp" width="735" height="477" alt="" />
    </section>
  );
}

const Dato = ({ icono, valor, detalle }) => <li><Ico n={icono} s={20} c="var(--p)" /><span><Txt v="label" w={800} l={1}>{valor}</Txt><Txt v="caption" c="muted" l={2}>{detalle}</Txt></span></li>;

function Corazon({ venta }) {
  const [marcado, alternar] = useFavorito(venta);
  return <button type="button" aria-pressed={marcado} aria-label={`${marcado ? 'Quitar' : 'Guardar'} ${venta.titulo} en favoritos`} onClick={alternar}><Ico n={marcado ? 'heart' : 'heart-outline'} s={20} c={marcado ? 'var(--mal)' : 'var(--gris-luz)'} /></button>;
}

/** Un vehículo de su flota. Solo lo publicado se abre: lo vendido muestra en cuánto se publicó y lo que viene, nada. */
function Auto({ auto: a }) {
  const v = a.aviso;
  const publicado = a.estado === 'PUBLICADO' && v;
  const [texto, tono, icono] = ESTADO[a.estado];
  const datos = [['m:calendar-blank-outline', a.anio], ['m:speedometer', kmTexto(a.km)], ['m:gas-station-outline', mayuscula(a.combustible)], ['m:car-shift-pattern', mayuscula(a.transmision)]].filter(([, x]) => x);
  return (
    <article className="ac-auto">
      <div>
        <div className="ac-auto-foto"><FotoAuto auto={a} cubrir={Boolean(a.imagenUrl) && !a.imagenGenerica} />{publicado && v.impulsado && <span><Ico n="star" s={12} /> Destacado</span>}</div>
        <div>
          <div className="ac-auto-titulo"><Txt v="strong" as="h3" l={2}>{publicado ? <Link to={vehicleSalePath(v.id)}>{a.titulo}</Link> : a.titulo}</Txt>{publicado && !v.propio && <Corazon key={v.favorito} venta={v} />}</div>
          <Estado chico tono={tono} icono={icono}>{texto}</Estado>
          <ul>{datos.map(([i, x]) => <li key={i}><Ico n={i} s={16} /><Txt v="caption" c="muted" l={1}>{x}</Txt></li>)}</ul>
        </div>
      </div>
      <footer>
        {v ? <span><Txt v="strong" w={800} l={1} className={a.estado === 'VENDIDO' ? 'es-vendido' : ''}>{precioAvisoTexto(v.precio)}</Txt>{publicado && v.modalidad === 'OFERTAS' && v.precio != null && <Txt v="caption" c="primary" w={700} l={1}><Ico n="pricetag-outline" s={12} /> Recibe ofertas</Txt>}</span> : <Txt v="caption" c="muted">En su flota, aún sin aviso.</Txt>}
        {publicado && <Boton alto="sm" iconoFin="chevron-forward" to={vehicleSalePath(v.id)} aria-label={`Ver detalle de ${a.titulo}`}>Ver detalle</Boton>}
      </footer>
    </article>
  );
}

const Seccion = ({ icono, titulo, puesto, children }) => <section className="av-filtro"><header><i><Ico n={icono} s={15} /></i><Txt v="strong" as="h4" l={1}>{titulo}</Txt>{puesto && <Txt v="label" c="primary" l={1} className="av-filtro-puesto">{puesto}</Txt>}</header><div className="ap-chips">{children}</div></section>;

function Panel({ icono, titulo, bajada, activos, pie, onLimpiar, onCerrar, children }) {
  return (
    <Hoja titulo={titulo} bajada={bajada} icono={<i className="av-filtros-icono"><Ico n={icono} s={20} /></i>} className="av-filtros" onCerrar={onCerrar} pie={<Boton ancho onClick={onCerrar}>{pie}</Boton>}>
      <div className="av-filtros-cuenta"><Txt v="caption" c={activos ? 'primary' : 'muted'} role="status">{activos ? plural(activos, 'filtro activo', 'filtros activos') : 'Sin filtros aplicados'}</Txt>{activos > 0 && <button type="button" className="av-limpiar" onClick={onLimpiar}><Ico n="refresh" s={13} /> Limpiar todo</button>}</div>
      {children}
    </Hoja>
  );
}

const Herramienta = ({ icono, activos, children, onClick }) => <button type="button" className={activos ? 'es-activa' : ''} aria-haspopup="dialog" aria-label={activos ? `${children} (${plural(activos, 'activo', 'activos')})` : undefined} onClick={onClick}><Ico n={icono} s={20} /><Txt v="label" w={700}>{children}</Txt></button>;

function Flota({ de, esMio }) {
  const f = useFlotaPublica(de.data, true);
  const [hoja, setHoja] = useState(null);
  if (de.isPending) return <Cargando filas={3} alto={150} />;
  if (de.isError) return <Fallo titulo="No pudimos cargar su flota" onReintentar={de.refetch}>{de.error.message}</Fallo>;
  if (!de.data.length) return <Vacio icono="car-sport-outline" titulo={esMio ? 'Aún no tienes vehículos en tu flota' : 'Aún no tiene vehículos en su flota'} />;
  const estados = Object.keys(ESTADO).filter((e) => f.cuantos(e));
  const activos = f.activos + (f.estado ? 1 : 0);
  const grupo = (campo, icono, titulo) => f.opciones(campo).length > 0 && <Seccion icono={icono} titulo={titulo} puesto={f.filtros[campo]}>{f.opciones(campo).map((o) => <Chip key={o.id} activo={f.filtros[campo] === o.id} onClick={() => f.poner(campo)(o.id)}>{o.texto}</Chip>)}</Seccion>;
  return (
    <>
      <div className="ac-herramientas">
        <Buscador valor={f.busqueda} onCambio={f.setBusqueda} placeholder="Buscar en su flota (marca, modelo, año…)" aria-label="Buscar en la flota" autoCorrect="off" />
        <div><Txt v="caption" c="muted" role="status">{plural(f.autos.length, 'vehículo')}</Txt><Herramienta icono="funnel-outline" activos={activos} onClick={() => setHoja('filtros')}>Filtrar</Herramienta><Herramienta icono="swap-vertical" activos={f.orden === 'RECIENTES' ? 0 : 1} onClick={() => setHoja('orden')}>Ordenar</Herramienta></div>
      </div>
      {f.autos.length ? <ul className="ap-lista">{f.autos.map((a, i) => <li key={a.aviso?.id ?? `${a.titulo}-${a.anio}-${a.km}-${i}`}><Auto auto={a} /></li>)}</ul> : <Vacio icono="search-outline" titulo="Ningún vehículo calza" accion={<Boton onClick={f.limpiar}>Quitar filtros</Boton>}>Prueba con otra búsqueda o quita los filtros.</Vacio>}
      {hoja === 'filtros' && (
        <Panel icono="options-outline" titulo="Filtrar su flota" bajada="Por estado, combustible, transmisión y ofertas" activos={activos} pie={`Ver ${plural(f.autos.length, 'vehículo')}`} onLimpiar={() => { f.quitarFiltros(); if (f.estado) f.elegirEstado(f.estado); }} onCerrar={() => setHoja(null)}>
          {estados.length > 1 && <Seccion icono="flag-outline" titulo="Estado" puesto={f.estado && ESTADO[f.estado][0]}>{estados.map((e) => <Chip key={e} activo={f.estado === e} onClick={() => f.elegirEstado(e)}>{ESTADO[e][0]}</Chip>)}</Seccion>}
          {grupo('combustible', 'flame-outline', 'Combustible')}{grupo('transmision', 'cog-outline', 'Transmisión')}
          <Seccion icono="pricetag-outline" titulo="Ofertas"><Chip activo={f.filtros.ofertas} onClick={() => f.poner('ofertas')(true)}>Solo los que reciben ofertas</Chip></Seccion>
        </Panel>
      )}
      {hoja === 'orden' && <Panel icono="swap-vertical" titulo="Ordenar su flota" bajada="Primero lo publicado, con los destacados arriba" activos={f.orden === 'RECIENTES' ? 0 : 1} pie="Listo" onLimpiar={() => f.setOrden('RECIENTES')} onCerrar={() => setHoja(null)}><Seccion icono="swap-vertical" titulo="Ordenar por">{ORDENES.map(([id, texto]) => <Chip key={id} activo={f.orden === id} onClick={() => f.setOrden(id)}>{texto}</Chip>)}</Seccion></Panel>}
    </>
  );
}

/** El perfil público de una automotora: su banner, sus datos, los botones y su flota. `children`: sus publicaciones o comentarios. */
export default function Automotora({ perfil, id, esMio, vista, onVer, comentarios, siguiendo, siguiendoOcupado, onSeguir, onChat, decir, children }) {
  const a = perfil.automotora;
  const flota = useFlotaDe(id, !perfil.bloqueado);
  const historias = useHistorias('automotora', perfil.bloqueado ? null : id);
  const [eligiendo, setEligiendo] = useState(false);
  const publicados = (flota.data || []).filter((x) => x.estado === 'PUBLICADO' && x.aviso).map((x) => x.aviso);
  const cuantos = flota.data?.length ?? a.avisosActivos;
  const anio = a.desde && Number(String(a.desde).slice(0, 4));
  const chatear = () => {
    if (!publicados.length) decir(`${a.nombreFantasia} no tiene vehículos publicados por los que conversar.`);
    else if (publicados.length === 1) onChat(publicados[0].id);
    else setEligiendo(true);
  };
  const enviar = () => compartir({ titulo: a.nombreFantasia, texto: `${a.nombreFantasia} en RepuesTop: ${plural(flota.data ? publicados.length : a.avisosActivos, 'vehículo')} en venta${a.comuna ? ` en ${a.comuna}` : ''}.`, url: `${window.location.origin}${personPath(id)}` }, decir);
  const BOTONES = [
    esMio ? ['create-outline', 'Mis datos', { to: profilePath('mi_automotora'), className: 'es-principal' }] : !perfil.bloqueado && ['chatbubble-ellipses-outline', 'Chatear', { onClick: chatear, disabled: flota.isPending, className: 'es-principal' }],
    !esMio && !perfil.bloqueado && [siguiendo ? 'checkmark-circle-outline' : 'person-add-outline', siguiendo ? 'Siguiendo' : 'Seguir', { onClick: onSeguir, disabled: siguiendoOcupado, 'aria-pressed': Boolean(siguiendo), className: siguiendo ? 'es-activo' : '' }],
    ['share-social-outline', 'Compartir', { onClick: enviar }],
  ].filter(Boolean);
  const PESTANAS = [['autos', `Flota (${cuantos})`], ['publicaciones', 'Publicaciones'], ['comentarios', comentarios == null ? 'Comentarios' : `Comentarios (${comentarios})`]];
  return (
    <>
      <div className="ac-automotora">
        <Banner a={a} />
        <Destacadas historias={historias} nombre={a.nombreFantasia} />
        <HistoriaAbierta historias={historias} nombre={a.nombreFantasia} logo={resolveMediaUrl(a.logoUrl)} boton="Ver sus autos" alTocar={() => onVer('autos')} />
        <ul className="ac-hechos">
          <Dato icono="m:car-multiple" valor={cuantos} detalle={cuantos === 1 ? 'Vehículo en su flota' : 'Vehículos en su flota'} />
          {a.comuna && <Dato icono="m:map-marker-outline" valor={a.comuna} detalle={a.region} />}
          {anio > 0 && <Dato icono="m:calendar-check-outline" valor={`Desde ${anio}`} detalle="en RepuesTop" />}
        </ul>
        <div className="ac-botones">{BOTONES.map(([icono, texto, resto]) => <Tocable key={texto} {...resto}><Ico n={icono} s={20} /><Txt v="label" w={700} l={1}>{texto}</Txt></Tocable>)}</div>
      </div>
      {!perfil.bloqueado && <div className="ac-subrayadas" role="tablist" aria-label={`Lo de ${a.nombreFantasia}`}>{PESTANAS.map(([cual, texto]) => <button key={cual} type="button" role="tab" aria-selected={vista === cual} onClick={() => onVer(cual)}><Txt v="label" l={1}>{texto}</Txt></button>)}</div>}
      {vista === 'autos' && !perfil.bloqueado ? <Flota de={flota} esMio={esMio} /> : children}
      {eligiendo && (
        <Hoja titulo="¿De qué vehículo quieres hablar?" bajada={`Tu mensaje le llega a ${a.nombreFantasia} con el vehículo que elijas.`} onCerrar={() => setEligiendo(false)} pie={<Boton tipo="plano" ancho onClick={() => setEligiendo(false)}>Cancelar</Boton>}>
          <ul className="ap-lista ac-perfiles">{publicados.map((v) => <li key={v.id}><button type="button" className="ac-elegir" aria-label={`Chatear por ${v.titulo}`} onClick={() => onChat(v.id)}><FotoAuto auto={v} /><span><Txt v="strong" l={1}>{v.titulo}</Txt><Txt v="caption" c="muted" l={1}>{[precioAvisoTexto(v.precio), kmTexto(v.km)].filter(Boolean).join(' · ')}</Txt></span><Ico n="chatbubbles-outline" s={20} c="var(--p)" /></button></li>)}</ul>
        </Hoja>
      )}
    </>
  );
}
