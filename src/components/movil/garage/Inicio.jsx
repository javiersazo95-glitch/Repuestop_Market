import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAutomotora } from '../../../hooks/useAutomotora';
import { garagePath, postPath, profilePath, ROUTES } from '../../../routes/paths';
import { resolveMediaUrl } from '../../../services/api';
import { obtenerTemasMasComentados } from '../../../services/comunidadApi';
import { marcarPrincipal, obtenerPrincipal } from '../../../services/garageApi';
import { recomendacionesDelGarage, soloProxima } from '../../../utils/garage/consejos';
import { estadoVehiculo, faltanteLabel, proximaCorta, vehiculoTitulo } from '../../../utils/garage/garage';
import { useInformeDisponible } from '../../../hooks/useInformeDisponible';
import { useAutosEnPausa } from '../../../hooks/usePlanGarage';
import { MAX_VEHICULOS_GARAGE } from '../../../utils/garage/limites';
import { K, mensajeDe, plural, useAccion, useGarage } from '../../garage/comun';
import { fotoConsejo } from '../../garage/Consejos';
import FotoAuto from '../../garage/FotoAuto';
import { HojaAgregar, HojaKm } from '../../garage/Hojas';
import { useSolicitudes } from '../../garage/Solicitudes';
import AutoEnTaller, { useAutosEnTaller } from '../../garage/AutoEnTaller';
import TrabajoNuevo, { useTrabajosNuevos } from '../../garage/TrabajoNuevo';
import { usePermisos } from '../../garage/useAcciones';
import BannerConcurso from '../comunidad/BannerConcurso';
import { Cargando, Fallo, Ico, MenuPuntos, PantallaApp, Titulo, Tocable, Txt } from '../ui';
import { Patente } from './comunes';
import Solicitudes from './Solicitudes';
import { useEntradaDirecta } from '../../../hooks/useEntradaDirecta';

const COLOR = { red: 'var(--mal-t)', amber: 'var(--ojo-t)', green: 'var(--p)', neutral: 'var(--segundo)', blue: 'var(--p-osc)', purple: 'var(--morado)' };

function Acceso({ icono, texto, etiqueta, destacado, mas, ...resto }) {
  return <Tocable className={`ag-acceso ${destacado ? 'es-destacado' : ''}`} aria-label={etiqueta} {...resto}><span><Ico n={icono} s={24} c="var(--p)" />{mas && <em><Ico n="add" s={12} /></em>}</span><Txt v="overline" w={700}>{texto}</Txt><Ico n="chevron-forward" s={12} c="var(--p)" className="ag-acceso-flecha" /></Tocable>;
}

/** Un auto de «Mi Garage»: foto, patente, cuándo toca la próxima mantención y sus accesos en «…». */
function TarjetaAuto({ auto, principal, enPausa, onPrincipal, onKm }) {
  const estado = estadoVehiculo(auto.proxima);
  const titulo = vehiculoTitulo(auto);
  const alerta = estado.tone === 'red' || estado.tone === 'amber' ? `es-${estado.tone}` : '';
  return (
    <article className="ap-carta ag-auto">
      <Link to={garagePath(auto.id)} aria-label={`${titulo}, patente ${auto.patente}. ${estado.label}`}>
        <svg className="ag-auto-esquina" width="64" height="96" aria-hidden="true"><path d="M0 0 L64 0 C40 24 18 56 0 96 Z" fill="var(--p)" /><path d="M0 0 L44 0 C26 18 10 40 0 62 Z" fill="var(--p-osc)" /></svg>
        <FotoAuto auto={auto} alt="" className="ag-auto-foto" />
        <span className="ag-auto-datos">
          <Txt v="strong" w={800}>{titulo}</Txt>
          <Patente clara>{auto.patente}</Patente>
          <span className="ag-auto-proxima"><Ico n="calendar-outline" s={20} c="var(--p)" /><span><Txt v="overline" c="muted">{enPausa ? 'Por tu plan' : 'Próxima mantención'}</Txt><Txt v="label" w={800} className={`ag-pildora ${enPausa ? 'es-amber' : alerta}`}>{enPausa ? 'En pausa' : proximaCorta(auto.proxima)}</Txt></span></span>
        </span>
      </Link>
      <button type="button" className="ag-auto-estrella" aria-pressed={principal} aria-label={principal ? `${titulo} es tu vehículo principal` : `Marcar ${titulo} como principal`} onClick={onPrincipal}><Ico n={principal ? 'star' : 'star-outline'} s={20} c={principal ? '#FFC53D' : '#fff'} /></button>
      <span className="ag-auto-estado" aria-hidden="true"><Ico n={estado.tone === 'green' ? 'checkmark-circle' : estado.icon} s={24} c={COLOR[estado.tone]} /></span>
      <MenuPuntos etiqueta={`Más opciones de ${titulo}`} className="ag-auto-menu" opciones={[
        { icono: 'car-sport-outline', texto: 'Ver mi vehículo', to: garagePath(auto.id) },
        { icono: 'speedometer-outline', texto: 'Actualizar kilometraje', alTocar: onKm },
        { icono: 'time-outline', texto: 'Historial', to: garagePath(auto.id, 'historial') },
        { icono: 'document-text-outline', texto: 'Documentos', to: garagePath(auto.id, 'documentos') },
        { icono: 'key-outline', texto: 'Llave digital', to: garagePath(auto.id, 'llave') },
      ]} />
    </article>
  );
}

const NIVEL = { urgente: ['Urgente', 'red'], pronto: ['Atento', 'amber'], sinDato: ['Completa', 'blue'], ok: ['Al día', 'green'], general: ['Consejo', 'blanco'] };
const enlaceFeed = (filtro) => `${ROUTES.community}${filtro ? `?${filtro}` : ''}`;
const CATEGORIAS = [['Mantenimiento', 'm:wrench-outline', 'tema=MANTENIMIENTO'], ['Repuestos', 'm:cube-outline', 'tema=REPUESTOS'], ['Consejos', 'm:lightbulb-on-outline', 'tipo=CONSEJO'], ['Experiencias', 'm:steering', 'tipo=EXPERIENCIA']];

function Comunidad() {
  const temas = useQuery({ queryKey: ['comunidad', 'temas'], queryFn: obtenerTemasMasComentados });
  const mas = (a, texto) => <Link to={a} className="ap-enlace" aria-label={texto}>Ver más <Ico n="arrow-forward" s={16} /></Link>;
  return (
    <>
      <section className="ag-comunidad">
        <img src="/garage/comunidad-portada.webp" alt="" />
        <i><Ico n="m:account-group" s={30} c="var(--p)" /></i>
        <div><Txt v="strong" as="h3" w={800}>Comunidad Repues<b>Top</b></Txt><Txt v="caption" c="muted" as="p">Un espacio para compartir, aprender y resolver dudas con otros conductores.</Txt><Link to={ROUTES.community} className="ag-pastilla">Ingresar a la Comunidad <Ico n="arrow-forward" s={16} /></Link></div>
      </section>
      <Titulo chico icono="flame" color="var(--ojo)" derecha={mas(enlaceFeed('orden=comentadas'), 'Ver más temas')}>Temas más comentados</Titulo>
      {temas.isPending ? <Cargando filas={2} alto={64} /> : temas.isError ? <Fallo onReintentar={temas.refetch}>No pudimos cargar los temas.</Fallo> : temas.data.length === 0 ? <div className="ap-carta ag-nada"><Ico n="chatbubbles-outline" s={24} /><Txt v="caption" c="muted">Todavía no hay temas comentados.</Txt></div> : (
        <ul className="ap-carta ag-temas">{temas.data.map((t) => (
          <li key={t.id}><Link to={postPath(t.id)}>{t.imagenUrl ? <img src={resolveMediaUrl(t.imagenUrl)} alt="" loading="lazy" /> : <i><Ico n="chatbubbles-outline" s={20} c="var(--p)" /></i>}<span><Txt v="strong" w={700} l={2}>{t.titulo}</Txt><Txt v="caption" c="muted"><Ico n="chatbubble-outline" s={16} c="var(--p)" /> <b>{plural(t.comentarios, 'comentario', 'comentarios')}</b> <Ico n="thumbs-up-outline" s={16} /> {t.meGusta}</Txt></span><Ico n="chevron-forward" s={20} c="var(--segundo)" /></Link></li>
        ))}</ul>
      )}
      <BannerConcurso />
      <Titulo chico icono="chatbubble-outline" derecha={mas(ROUTES.community, 'Ver más discusiones')}>Nuevas discusiones</Titulo>
      <nav className="ag-categorias" aria-label="Temas para conversar">{CATEGORIAS.map(([texto, icono, filtro]) => <Link key={texto} to={enlaceFeed(filtro)}><Ico n={icono} s={20} c="var(--p)" /><Txt v="overline" w={700}>{texto}</Txt></Link>)}</nav>
    </>
  );
}

function Novedades({ autos }) {
  const [ver, setVer] = useState('recomendaciones');
  const pendientes = autos.filter((a) => a.proxima && !['OK', 'SIN_DATO'].includes(a.proxima.estado));
  return (
    <section className="ap-seccion">
      <Titulo icono="m:account-group">Novedades del Garage</Titulo>
      <div className="ag-filtros" role="tablist" aria-label="Novedades del Garage">{[['recomendaciones', 'Recomendaciones'], ['mios', 'Mis vehículos'], ['comunidad', 'Comunidad']].map(([id, texto]) => <button key={id} type="button" role="tab" aria-selected={ver === id} onClick={() => setVer(id)}>{texto}</button>)}</div>
      {ver === 'recomendaciones' && (
        <>
          {recomendacionesDelGarage(soloProxima(autos)).map((r) => {
            const [etiqueta, tono] = NIVEL[r.nivel];
            return <Link key={r.clave} to={`${ROUTES.garageTips}?consejo=${r.consejo.id}`} className={`ag-consejo es-${tono}`}><img src={fotoConsejo(r.consejo.foto)} alt="" loading="lazy" /><span><Txt v="overline" w={800}>{etiqueta}</Txt><Txt v="label" w={800} c="default">{r.titulo}</Txt><Txt v="caption" c="muted">{r.texto}</Txt></span><Ico n="chevron-forward" s={20} c="var(--p)" /></Link>;
          })}
          <Link to={ROUTES.garageTips} className="ap-enlace ag-al-final">Ver todos los consejos <Ico n="arrow-forward" s={16} /></Link>
        </>
      )}
      {ver === 'mios' && (pendientes.length ? pendientes.map((a) => {
        const estado = estadoVehiculo(a.proxima);
        return <Link key={a.id} to={garagePath(a.id)} className="ap-carta ag-pendiente"><i className={`ap-redondo es-${estado.tone}`}><Ico n={estado.icon} s={20} /></i><span><Txt v="strong">{vehiculoTitulo(a)}</Txt><Txt v="caption" c="muted">{a.proxima.nombre}: {faltanteLabel(a.proxima)}</Txt></span><Ico n="chevron-forward" s={20} c="var(--p)" /></Link>;
      }) : <div className="ap-carta ag-nada"><Ico n="checkmark-circle-outline" s={24} /><Txt v="caption" c="muted">{autos.length ? 'Tus vehículos no tienen mantenciones pendientes.' : 'Agrega tu vehículo para ver aquí sus novedades.'}</Txt></div>)}
      {ver === 'comunidad' && <Comunidad />}
    </section>
  );
}

/** El Garage en el celular (`app/garage/index.tsx`): Repuestín, los cuatro accesos, los autos y sus novedades. */
export default function Inicio() {
  const { esAutomotora } = useAutomotora();
  const ir = useNavigate();
  const cache = useQueryClient();
  const [parametros] = useSearchParams();
  const [hoja, setHoja] = useState(null);
  const [todos, setTodos] = useState(false);
  const garage = useGarage();
  const principal = useQuery({ queryKey: K.principal, queryFn: obtenerPrincipal });
  const pausados = useAutosEnPausa();
  const conInformes = useInformeDisponible();
  useEntradaDirecta(garage.data, principal.data?.vehiculoId, principal.isFetched || principal.isError);
  const { pendientes } = useSolicitudes();
  const { comprador } = usePermisos();
  const { trabajos, ver: verTrabajo } = useTrabajosNuevos(garage.data, comprador);
  const enTaller = useAutosEnTaller(garage.data, comprador && !esAutomotora);
  const marcar = useAccion();
  const solicitudes = `${profilePath('garage')}?ver=solicitudes`;

  if (esAutomotora) return <Navigate to={profilePath('flota')} replace />;
  if (parametros.get('ver') === 'solicitudes') return <PantallaApp titulo="Solicitudes" volver={profilePath('garage')}><Solicitudes /></PantallaApp>;

  const autos = garage.data || [];
  const lleno = autos.length >= MAX_VEHICULOS_GARAGE;
  const elegido = autos.some((a) => a.id === principal.data?.vehiculoId) ? principal.data.vehiculoId : autos[0]?.id;
  const agregar = () => setHoja('agregar');
  return (
    <PantallaApp marca titulo="Mi Garage" accion={!lleno && garage.data ? { icono: 'add', texto: 'Agregar vehículo', alTocar: agregar } : undefined}>
      <div className="ag-hero" role="img" aria-label="Repuestín, tu asistente del Garage"><img src="/garage/repuestin-saluda.webp" alt="" /></div>
      <nav className="ag-accesos-fila" aria-label="Accesos del Garage">
        <Acceso destacado icono="m:car-key" texto="Recibir auto" etiqueta="Recibir un auto que compré" to={ROUTES.garageReceive} />
        <Acceso icono="search" texto="Consultar Garage" etiqueta="Consultar el Garage de otro vehículo" to={ROUTES.garageConsult} />
        <Acceso destacado mas icono="m:car" texto={lleno ? 'Tu Garage está lleno' : 'Agregar vehículo'} disabled={lleno} onClick={agregar} />
        <Acceso destacado={pendientes > 0} icono="key-outline" texto={`Solicitudes (${pendientes})`} etiqueta={`Solicitudes de acceso: ${pendientes} por responder`} to={solicitudes} />
      </nav>
      {marcar.error && <Txt v="caption" c="error" as="p" role="alert">{marcar.error}</Txt>}
      {garage.isPending ? <Cargando /> : garage.isError ? <Fallo titulo="No pudimos cargar tu Garage" onReintentar={garage.refetch}>{mensajeDe(garage.error)}</Fallo> : (
        <>
          <AutoEnTaller items={enTaller} />
          <TrabajoNuevo trabajos={trabajos} onVer={verTrabajo} />
          <section className="ap-seccion">
            <header className="ap-titulo"><Ico n="m:garage-variant" s={24} /><Txt v="h2" as="h2">Mi Garage</Txt><Txt v="label" c="primary" className="ag-cuenta">{plural(autos.length, 'vehículo', 'vehículos')}</Txt>{autos.length > 1 && <div><button type="button" className="ap-enlace" aria-expanded={todos} onClick={() => setTodos((v) => !v)}>{todos ? 'Ver menos' : 'Ver todo'} <Ico n={todos ? 'arrow-up' : 'arrow-forward'} s={16} /></button></div>}</header>
            {autos.length === 0 ? (
              <button type="button" className="ag-primero" onClick={agregar}><Ico n="m:car-outline" s={32} c="var(--p)" /><Txt v="strong">Estaciona tu primer auto</Txt><Txt v="caption" c="muted">Solo con la patente: el resto lo completamos nosotros.</Txt><span className="ag-pastilla"><Ico n="add" s={20} /> Agregar mi auto</span></button>
            ) : (
              <div className={autos.length === 1 || todos ? 'ap-lista' : 'ap-fila ag-carrusel'}>{autos.map((a) => <TarjetaAuto key={a.id} auto={a} enPausa={pausados.includes(a.id)} principal={a.id === elegido} onKm={() => setHoja(a)} onPrincipal={() => a.id !== elegido && marcar.correr(async () => { cache.setQueryData(K.principal, await marcarPrincipal(a.id)); })} />)}</div>
            )}
          </section>
          {conInformes && <Link to={ROUTES.garageReports} className="ap-carta ag-pendiente"><i className="ap-redondo es-blue"><Ico n="document-text-outline" s={20} /></i><span><Txt v="strong">Informes de otros autos</Txt><Txt v="caption" c="muted">Revisa un auto antes de comprarlo.</Txt></span><Ico n="chevron-forward" s={20} c="var(--p)" /></Link>}
          <Novedades autos={autos} />
        </>
      )}
      {hoja === 'agregar' && <HojaAgregar cuantos={autos.length} onCerrar={() => setHoja(null)} />}
      {hoja?.id && <HojaKm vehiculo={hoja} onCerrar={() => setHoja(null)} onListo={() => ir(garagePath(hoja.id))} />}
    </PantallaApp>
  );
}
