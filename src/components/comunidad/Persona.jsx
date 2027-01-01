import React, { lazy, Suspense, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, BadgeCheck, Ban, CalendarClock, CarFront, FileText, Info, MapPin, MessageCircle, MessagesSquare, Package, PenLine, Star, Store, UserPlus, Users, Warehouse, Wrench } from 'lucide-react';
import { garagePath, postPath, productPath, profilePath, ROUTES, storePath, tallerPath, vehicleSalePath } from '../../routes/paths';
import { adaptProduct, adaptStore } from '../../services/adapters';
import { getStoreProductsApi, getStoreProfileApi, resolveMediaUrl } from '../../services/api';
import { obtenerPerfilComunidad } from '../../services/comunidadApi';
import { useGarageAbierto } from '../../hooks/usePermisosCuenta';
import Candado from '../planes/Candado';
import { listarGarage } from '../../services/garageApi';
import { fetchTaller } from '../../services/talleresStorage';
import { comentariosDeUsuarioEnComunidad, ventasDeUsuario } from '../../services/ventasApi';
import { haceCuanto, perfilPorDefecto } from '../../utils/comunidad';
import { nombreVehiculo } from '../../utils/garage/garage';
import { lineaDatos, precioAvisoTexto } from '../../utils/ventas';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import FotoAuto from '../garage/FotoAuto';
import PuertaGarage from '../garage/PuertaGarage';
import { Aviso, Cargando, CifraViva, ErrorVista, Estado, FotoVista, Vacio } from '../vista';
import GarageDePersona, { useGarageDe } from './GarageDePersona';
import { ConfirmarBloqueo } from './MenuContenido';
import Muro from './Muro';
import { HojaNormas } from './Normas';
import { Cara, EtiquetaPerfil, useDecir } from './Piezas';
import { Destacadas, HistoriaAbierta, LogoHistoria, useHistorias } from '../reels/Historias';
import { BotonSeguir, Portada, Sugeridos } from './Social';
import { useCuentaId, useMiComunidad, useSeguir } from './usarComunidad';

const VitrinaAutomotora = lazy(() => import('../automotora/VitrinaAutomotora'));
const pesos = (n) => `$${Number(n).toLocaleString('es-CL')}`;

/** Una lista que todavía carga, que falló o que está vacía; si hay datos, los muestra. */
function Lista({ de, vacio, children }) {
  if (de.isPending) return <Cargando filas={2} />;
  if (de.isError) return <ErrorVista onReintentar={de.refetch} />;
  return de.data.length ? children : vacio;
}

function Comentarios({ de, esMio }) {
  return (
    <Lista de={de} vacio={<Vacio icono={MessageCircle} titulo={esMio ? 'Aún no has comentado' : 'Aún no ha comentado'} />}>
      <ul className="vp-lista">{de.data?.map((c) => (
        <li key={`${c.donde}-${c.id}`}><Link className="co-dijo" to={c.donde === 'VENTA' ? vehicleSalePath(c.ventaId) : postPath(c.publicacionId)}>
          <small>{c.donde === 'VENTA' ? <CarFront size={16} aria-hidden="true" /> : <MessagesSquare size={16} aria-hidden="true" />} {c.titulo || (c.donde === 'VENTA' ? 'Auto en venta' : 'Publicación')} · {haceCuanto(c.creadoEn)}</small>
          <p>{c.texto}</p>
        </Link></li>
      ))}</ul>
    </Lista>
  );
}

function Autos({ de, esMio }) {
  return (
    <Lista de={de} vacio={<Vacio icono={CarFront} titulo={esMio ? 'No tienes autos en venta' : 'No tiene autos en venta'} accion={esMio && <Link className="vp-boton" to={ROUTES.vehicles}>Ir a Autos en venta</Link>} />}>
      <div className="cs-autos">{de.data?.map((v) => (
        <Link key={v.id} className="cs-auto" to={vehicleSalePath(v.id)}><FotoAuto auto={v} cubrir />{v.estado === 'VENDIDO' && <Estado tono="gris">Vendido</Estado>}<b>{v.titulo}</b><small>{lineaDatos(v)}</small><strong>{precioAvisoTexto(v.precio)}</strong></Link>
      ))}</div>
    </Lista>
  );
}

function MiGarage({ de }) {
  return (
    <Lista de={de} vacio={<Vacio icono={Warehouse} titulo="Tu Garage está vacío" accion={<Link className="vp-boton" to={profilePath('garage')}>Agregar mi auto</Link>} />}>
      <div className="cs-autos">{de.data?.map((v) => <Link key={v.id} className="cs-auto" to={garagePath(v.id)}><FotoAuto auto={v} /><b>{[nombreVehiculo(v.marca, v.modelo, 'Mi auto'), v.anio].filter(Boolean).join(' ')}</b><small>Abrir en Mi Garage</small></Link>)}</div>
    </Lista>
  );
}

function Repuestos({ de, tienda, esMio }) {
  return (
    <Lista de={de} vacio={<Vacio icono={Package} titulo={esMio ? 'Aún no publicas repuestos' : 'Aún no publica repuestos'} />}>
      <div className="cs-autos es-chico">{de.data?.map((x) => (
        <Link key={x.id} className="cs-auto" to={productPath(x)}><span className="cs-foto"><FotoVista src={x.imagen} icono={Package} /></span>{x.descuento > 0 && <Estado tono="rojo">-{Math.round(x.descuento)}%</Estado>}<b>{x.titulo}</b><strong>{x.soloCotizacion ? 'Pide el precio' : pesos(x.precio)}</strong></Link>
      ))}</div>
      <Link className="vp-boton is-suave co-mas" to={storePath(tienda)}>Ver toda la tienda <ArrowRight size={18} aria-hidden="true" /></Link>
    </Lista>
  );
}

function Servicios({ taller }) {
  const puerta = tallerPath(taller);
  if (!taller.services.length) return <Vacio icono={Wrench} titulo="Aún no publica servicios" />;
  return (
    <>
      <ul className="cs-servicios">{taller.services.slice(0, 8).map((x) => <li key={x.id || x.name}><Link to={puerta}><i><Wrench size={22} aria-hidden="true" /></i><span><b>{x.name}</b>{x.durationMinutes > 0 && <small>Cerca de {x.durationMinutes} min</small>}</span><strong>{x.priceFrom == null ? 'A cotizar' : `Desde ${pesos(x.priceFrom)}`}</strong></Link></li>)}</ul>
      <Link className="vp-boton is-suave co-mas" to={puerta}>{taller.hasOnlineBooking ? 'Ver el taller y pedir hora' : 'Ver el taller'} <ArrowRight size={18} aria-hidden="true" /></Link>
    </>
  );
}

/** La puerta a su tienda o su taller, con su nota y lo que ofrece. */
function Negocio({ icono: Icono, clase, portada, nombre, nota, opiniones, datos, a, boton }) {
  return (
    <section className={`cs-negocio ${clase}`}>
      <img src={portada} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { e.target.style.display = 'none'; }} />
      <div>
        <h3><Icono size={20} aria-hidden="true" /> {nombre}</h3>
        {opiniones > 0 && <p><Star size={17} fill="currentColor" aria-hidden="true" /> <b>{Number(nota).toFixed(1)}</b> · {opiniones} {opiniones === 1 ? 'opinión' : 'opiniones'}</p>}
        {datos.filter(Boolean).map((d) => <p key={d}>{d}</p>)}
        <Link to={a}>{boton} <ArrowRight size={18} aria-hidden="true" /></Link>
      </div>
    </section>
  );
}

export default function Persona({ id }) {
  const numero = Number(id);
  const cuenta = useCuentaId();
  const esMio = numero === cuenta;
  const { decir, nodo } = useDecir();
  const { data: yo } = useMiComunidad();
  const seguir = useSeguir(decir);
  const [parametros, setParametros] = useSearchParams();
  const [hoja, setHoja] = useState(null);
  const { data: p, isPending, isError, error, refetch } = useQuery({ queryKey: ['comunidad', cuenta, 'persona', numero], queryFn: () => obtenerPerfilComunidad(numero), enabled: numero > 0, retry: false });

  // La tienda y el taller muestran sus reels en su propio perfil; el de la automotora es este.
  const historias = useHistorias('automotora', p?.automotora && !p.bloqueado ? numero : null);

  const autor = p && perfilPorDefecto(p.perfiles);
  const visible = Boolean(autor && !p.bloqueado);
  const deTienda = visible && p.perfiles.find((x) => x.tiendaId);
  const deTaller = visible && p.perfiles.find((x) => x.tallerId);
  // Una tienda o un taller no tiene Garage ni vende vehículos, aunque su dueño también compre.
  const esNegocio = Boolean(deTienda || deTaller);
  const conGarage = visible && !p.automotora && !esNegocio && p.perfiles.some((x) => x.perfil === 'COMPRADOR');
  const clave = (que) => ['comunidad', cuenta, que, numero];
  const comentarios = useQuery({ queryKey: clave('comentarios-de'), queryFn: () => comentariosDeUsuarioEnComunidad(numero), enabled: visible });
  const autos = useQuery({ queryKey: clave('ventas-de'), queryFn: () => ventasDeUsuario(numero), enabled: visible });
  const suGarage = useGarageDe(numero, conGarage && !esMio);
  const garageAbierto = useGarageAbierto();
  const miGarage = useQuery({ queryKey: ['garage', 'lista'], queryFn: listarGarage, enabled: conGarage && esMio && garageAbierto });
  const garage = esMio ? miGarage : suGarage;
  const tienda = useQuery({ queryKey: ['comunidad', 'tienda', deTienda?.tiendaId], queryFn: async () => adaptStore(await getStoreProfileApi(deTienda.tiendaId)), enabled: Boolean(deTienda), retry: false });
  const repuestos = useQuery({ queryKey: ['comunidad', 'tienda', deTienda?.tiendaId, 'repuestos'], queryFn: async () => { const d = await getStoreProductsApi(deTienda.tiendaId, { size: 8 }); return (Array.isArray(d) ? d : d?.content || []).map(adaptProduct); }, enabled: Boolean(deTienda), retry: false });
  const taller = useQuery({ queryKey: ['comunidad', 'taller', deTaller?.tallerId], queryFn: () => fetchTaller(deTaller.tallerId), enabled: Boolean(deTaller), retry: false });

  const volver = <Link className="vp-enlace co-volver" to={ROUTES.people}><ArrowLeft size={18} aria-hidden="true" /> Ver a todas las personas</Link>;
  if (!(numero > 0)) return <div className="vp">{volver}<Vacio titulo="No encontramos a esta persona" /></div>;
  if (isPending) return <div className="vp">{volver}<Cargando filas={2} /></div>;
  if (isError) return <div className="vp">{volver}<ErrorVista titulo="No pudimos abrir este perfil" onReintentar={refetch}>{error.message}</ErrorVista></div>;

  if (!autor) return <div className="vp">{volver}<Vacio titulo="No encontramos a esta persona" /></div>;
  const nombre = p.automotora?.nombreFantasia || autor.nombre;
  const bloquear = !esMio && <button type="button" className="vp-enlace is-peligro" onClick={() => setHoja('bloquear')}><Ban size={17} aria-hidden="true" /> {p.bloqueado ? 'Desbloquear' : 'Bloquear'}</button>;
  const hojas = (
    <>
      {hoja === 'bloquear' && <ConfirmarBloqueo autor={{ ...autor, nombre }} bloqueado={p.bloqueado} onCerrar={() => setHoja(null)} onListo={() => decir(p.bloqueado ? `Desbloqueaste a ${nombre}` : `Bloqueaste a ${nombre}`)} />}
      {nodo}
    </>
  );

  const tipo = p.automotora ? 'AUTOMOTORA' : autor.perfil;
  const enVenta = (autos.data || []).filter((v) => v.estado !== 'VENDIDO');
  const PESTANAS = p.bloqueado ? [] : [
    p.automotora && { id: 'autos', texto: 'Autos en venta', icono: CarFront, n: p.automotora.avisosActivos },
    deTaller && taller.data && { id: 'servicios', texto: 'Servicios', icono: Wrench, n: taller.data.services.length },
    deTienda && !repuestos.isError && { id: 'repuestos', texto: 'Repuestos', icono: Package, n: tienda.data?.totalPublicaciones || repuestos.data?.length },
    { id: 'publicaciones', texto: 'Publicaciones', icono: MessagesSquare, n: p.publicaciones },
    conGarage && { id: 'garage', texto: esMio ? 'Mi Garage' : 'Su Garage', icono: Warehouse, n: garage.data?.length },
    !p.automotora && (!esNegocio || enVenta.length > 0) && { id: 'autos', texto: 'Autos en venta', icono: CarFront, n: enVenta.length },
    { id: 'comentarios', texto: 'Comentarios', icono: MessageCircle, n: comentarios.data?.length },
  ].filter(Boolean);
  // Quien todavía no publica se conoce por sus autos.
  const primera = PESTANAS[0]?.id === 'publicaciones' && !p.publicaciones && garage.data?.length ? 'garage' : PESTANAS[0]?.id;
  const vista = PESTANAS.find((x) => x.id === parametros.get('ver'))?.id || primera;
  const ver = (cual) => setParametros({ ver: cual }, { replace: true, preventScrollReset: true });
  const lugar = p.automotora ? [p.automotora.comuna, p.automotora.region].filter(Boolean).join(', ') : taller.data ? [taller.data.commune, taller.data.region].filter(Boolean).join(', ') : tienda.data?.ciudad;
  const abiertos = esMio ? 0 : (suGarage.data || []).filter((v) => v.patente).length;
  const dice = p.bloqueado ? null
    : esMio ? 'Así te ven los demás en la Comunidad.'
      : p.automotora ? (p.automotora.avisosActivos > 0 ? `Tiene ${p.automotora.avisosActivos} ${p.automotora.avisosActivos === 1 ? 'auto' : 'autos'} a la venta. Mira el informe antes de ir.` : 'Síguela y te enterarás cuando publique autos.')
        : deTaller ? (taller.data?.hasOnlineBooking ? 'Puedes pedirle hora en línea desde su taller.' : 'Pregúntale por tu auto en sus publicaciones.')
          : deTienda ? 'Mira sus repuestos y confirma que sean para tu modelo.'
            : abiertos ? `Te deja ver ${abiertos === 1 ? 'un auto' : `${abiertos} autos`} de su Garage. ¡Date una vuelta!`
              : enVenta.length ? `Tiene ${enVenta.length === 1 ? 'un auto' : `${enVenta.length} autos`} en venta. Pregúntale lo que quieras.` : 'Síguelo para encontrar rápido lo que publica.';
  const alta = p.automotora?.desde || taller.data?.memberSince;
  // Una fecha sin hora se lee como UTC y en Chile caería el día anterior.
  const desde = /^\d{4}-\d{2}-\d{2}$/.test(alta || '') ? `${alta}T12:00` : alta;
  return (
    <div className={`vp co-detalle is-ancho cs es-${tipo.toLowerCase()}`}>
      {volver}
      <section className="cs-perfil">
        <Portada perfil={tipo} src={p.automotora ? null : taller.data?.banner || taller.data?.cover || tienda.data?.coverUrl}>
          {dice && <div className="cs-dice"><RepuestinAvatar size={58} /><p>{dice}</p></div>}
        </Portada>
        <div className={`cs-perfil-fila ${historias.reels.length ? 'con-reels' : ''}`}>
          <LogoHistoria historias={historias} nombre={nombre}><Cara autor={{ ...autor, nombre, ...(p.automotora ? { vehiculoImagenUrl: null, fotoUrl: p.automotora.logoUrl || autor.fotoUrl } : {}) }} tamano={148} /></LogoHistoria>
          <div className="cs-perfil-texto">
            <h1>{nombre}</h1>
            <p>{p.automotora ? <Estado tono="rojo" icono={BadgeCheck}>Automotora{p.automotora.verificada === false ? '' : ' verificada'}</Estado> : p.perfiles.map((x) => <EtiquetaPerfil key={x.perfil} perfil={x.perfil} />)}
              {lugar && <span><MapPin size={17} aria-hidden="true" /> {lugar}</span>}
              {!p.bloqueado && <span><Users size={17} aria-hidden="true" /> <b><CifraViva valor={p.seguidores ?? 0} /></b> {p.seguidores === 1 ? 'seguidor' : 'seguidores'}</span>}</p>
          </div>
          <Destacadas historias={historias} nombre={nombre} />
          <div className="cs-perfil-acciones">
            {!esMio && !p.bloqueado && <BotonSeguir siguiendo={Boolean(p.siguiendo)} nombre={nombre} disabled={seguir.isPending} onClick={() => seguir.mutate({ autor, publicaciones: p.publicaciones, seguir: !p.siguiendo })} />}
            {esMio && <Link className="vp-boton" to={ROUTES.community}><PenLine size={18} aria-hidden="true" /> Publicar</Link>}
            {esMio && p.automotora && <Link className="vp-boton is-suave" to={profilePath('flota')}><Warehouse size={18} aria-hidden="true" /> Mi flota</Link>}
            {esMio && !p.automotora && yo?.perfiles.length === 1 && yo.perfiles[0].perfil === 'COMPRADOR' && <button type="button" className="vp-boton is-suave" onClick={() => setHoja('alias')}><UserPlus size={18} aria-hidden="true" /> {yo.apodo ? 'Cambiar mi alias' : 'Elegir un alias'}</button>}
            {esMio && yo && <button type="button" className="vp-boton is-suave" onClick={() => setHoja('normas')}><FileText size={18} aria-hidden="true" /> Normas</button>}
            {bloquear}
          </div>
        </div>
        <HistoriaAbierta historias={historias} nombre={nombre} logo={resolveMediaUrl(p.automotora?.logoUrl || autor.fotoUrl)} boton="Ver sus autos" alTocar={() => ver('autos')} />
        {PESTANAS.length > 0 && <div className="cs-pestanas" role="group" aria-label={`Lo de ${nombre}`}>{PESTANAS.map(({ id: cual, texto, icono: Icono, n }) => <button key={cual} type="button" className={`va-${cual}`} aria-pressed={vista === cual} onClick={() => ver(cual)}><i><Icono size={21} aria-hidden="true" /></i><span><b>{n == null ? '·' : <CifraViva valor={n} />}</b>{texto}</span>{cual === 'garage' && esMio && <Candado clave="garage.acceso" corto />}</button>)}</div>}
      </section>

      {p.bloqueado ? <Aviso tono="ambar" icono={Ban} titulo={`Bloqueaste a ${nombre}`}>No ves lo que publica, ni esa persona lo tuyo. Puedes desbloquearla cuando quieras.</Aviso> : (
        <div className="cs-dos">
          <div className="co-columna">
            {vista === 'publicaciones' && <Muro clave={`persona-${numero}`} filtro={{ autor: numero }} decir={decir} vacio={<Vacio icono={MessagesSquare} titulo={esMio ? 'Aún no has publicado' : 'Aún no ha publicado'} accion={esMio && <Link className="vp-boton" to={ROUTES.community}>Ir a publicar</Link>} />} />}
            {vista === 'comentarios' && <Comentarios de={comentarios} esMio={esMio} />}
            {vista === 'autos' && (p.automotora ? <Suspense fallback={<Cargando />}><VitrinaAutomotora perfil={p} usuarioId={numero} esMio={esMio} /></Suspense> : <Autos de={autos} esMio={esMio} />)}
            {vista === 'garage' && (esMio ? <PuertaGarage><MiGarage de={miGarage} /></PuertaGarage> : <GarageDePersona autor={autor} />)}
            {vista === 'repuestos' && <Repuestos de={repuestos} tienda={tienda.data || { id: deTienda.tiendaId, nombre: deTienda.nombre }} esMio={esMio} />}
            {vista === 'servicios' && <Servicios taller={taller.data} />}
          </div>
          <aside className="co-lado">
            {deTaller && taller.data && <Negocio icono={Wrench} clase="es-taller" portada={taller.data.cover} nombre={taller.data.name} nota={taller.data.rating} opiniones={taller.data.reviewsCount} datos={[taller.data.priceFrom != null && `Servicios desde ${pesos(taller.data.priceFrom)}`, taller.data.homeService && 'Atiende a domicilio']} a={tallerPath(taller.data)} boton="Ver el taller" />}
            {deTienda && tienda.data && <Negocio icono={Store} clase="es-tienda" portada={tienda.data.coverUrl} nombre={tienda.data.nombre} nota={tienda.data.rating} opiniones={tienda.data.reviewCount} datos={[tienda.data.totalPublicaciones > 0 && `${tienda.data.totalPublicaciones} repuestos publicados`, tienda.data.horario]} a={storePath(tienda.data)} boton="Ver la tienda" />}
            {vista !== 'garage' && garage.data?.length > 0 && (
              <section className="vp-caja cs-caja">
                <h3><Warehouse size={20} aria-hidden="true" /> {esMio ? 'Mi Garage' : 'Su Garage'}</h3>
                <div className="cs-mini">{garage.data.slice(0, 4).map((v) => <button key={v.vehiculoId ?? v.id} type="button" onClick={() => ver('garage')}><FotoAuto auto={v} /><small>{nombreVehiculo(v.marca, v.modelo, 'Auto')}</small></button>)}</div>
              </section>
            )}
            {vista !== 'autos' && enVenta.length > 0 && (
              <section className="vp-caja cs-caja co-lado-autos">
                <h3><CarFront size={20} aria-hidden="true" /> En venta</h3>
                <ul>{enVenta.slice(0, 3).map((v) => <li key={v.id}><Link to={vehicleSalePath(v.id)}><span><FotoVista src={resolveMediaUrl(v.imagenUrl)} icono={CarFront} /></span><span><b>{v.titulo}</b><small>{precioAvisoTexto(v.precio)}</small></span></Link></li>)}</ul>
              </section>
            )}
            {(lugar || desde) && (
              <section className="vp-caja cs-caja">
                <h3><Info size={20} aria-hidden="true" /> Sobre {nombre}</h3>
                <ul className="cs-datos">
                  {lugar && <li><MapPin size={19} aria-hidden="true" /> {lugar}</li>}
                  {desde && !Number.isNaN(Date.parse(desde)) && <li><CalendarClock size={19} aria-hidden="true" /> En RepuesTop desde {new Date(desde).toLocaleDateString('es-CL', { month: 'long', year: 'numeric' })}</li>}
                </ul>
              </section>
            )}
            <Sugeridos seguir={seguir} sin={numero} tipo={tipo} titulo={esMio ? 'A quién seguir' : 'También te puede gustar'} />
          </aside>
        </div>
      )}
      {(hoja === 'alias' || hoja === 'normas') && <HojaNormas yo={yo} modo={hoja === 'alias' ? 'alias' : 'ver'} onCerrar={() => setHoja(null)} onListo={() => { setHoja(null); decir('Alias guardado'); }} />}
      {hojas}
    </div>
  );
}
