import React, { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, BadgeCheck, Ban, CarFront, FileText, MapPin, MessageCircle, MessagesSquare, PenLine, Store, Warehouse, Wrench } from 'lucide-react';
import { postPath, profilePath, ROUTES, storePath, tallerPath, vehicleSalePath } from '../../routes/paths';
import { obtenerPerfilComunidad } from '../../services/comunidadApi';
import { comentariosDeUsuarioEnComunidad, ventasDeUsuario } from '../../services/ventasApi';
import { haceCuanto, perfilPorDefecto } from '../../utils/comunidad';
import { lineaDatos, precioAvisoTexto } from '../../utils/ventas';
import FotoAuto from '../garage/FotoAuto';
import { Aviso, Cargando, ErrorVista, Estado, Vacio } from '../vista';
import GarageDePersona from './GarageDePersona';
import { ConfirmarBloqueo } from './MenuContenido';
import Muro from './Muro';
import { HojaNormas } from './Normas';
import { BotonSeguir } from './Personas';
import { Cara, EtiquetaPerfil, useDecir } from './Piezas';
import { useCuentaId, useMiComunidad, useSeguir } from './usarComunidad';

const VitrinaAutomotora = lazy(() => import('../automotora/VitrinaAutomotora'));

function Comentarios({ usuarioId, esMio }) {
  const cuenta = useCuentaId();
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['comunidad', cuenta, 'comentarios-de', usuarioId], queryFn: () => comentariosDeUsuarioEnComunidad(usuarioId) });
  if (isPending) return <Cargando filas={2} />;
  if (isError) return <ErrorVista onReintentar={refetch} />;
  if (!data.length) return <Vacio icono={MessageCircle} titulo={esMio ? 'Aún no has comentado' : 'Aún no ha comentado'} />;
  return (
    <ul className="vp-lista">{data.map((c) => (
      <li key={`${c.donde}-${c.id}`}><Link className="co-dijo" to={c.donde === 'VENTA' ? vehicleSalePath(c.ventaId) : postPath(c.publicacionId)}>
        <small>{c.donde === 'VENTA' ? <CarFront size={16} aria-hidden="true" /> : <MessagesSquare size={16} aria-hidden="true" />} {c.titulo || (c.donde === 'VENTA' ? 'Auto en venta' : 'Publicación')} · {haceCuanto(c.creadoEn)}</small>
        <p>{c.texto}</p>
      </Link></li>
    ))}</ul>
  );
}

function Autos({ usuarioId, esMio }) {
  const cuenta = useCuentaId();
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['comunidad', cuenta, 'ventas-de', usuarioId], queryFn: () => ventasDeUsuario(usuarioId) });
  if (isPending) return <Cargando filas={2} />;
  if (isError) return <ErrorVista onReintentar={refetch} />;
  if (!data.length) return <Vacio icono={CarFront} titulo={esMio ? 'No tienes autos en venta' : 'No tiene autos en venta'} accion={esMio && <Link className="vp-boton" to={ROUTES.vehicles}>Ir a Autos en venta</Link>} />;
  return (
    <div className="co-autos">{data.map((v) => (
      <Link key={v.id} to={vehicleSalePath(v.id)}><FotoAuto auto={v} cubrir />{v.estado === 'VENDIDO' && <Estado tono="gris">Vendido</Estado>}<b>{v.titulo}</b><small>{lineaDatos(v)}</small><strong>{precioAvisoTexto(v.precio)}</strong></Link>
    ))}</div>
  );
}

export default function Persona({ id }) {
  const numero = Number(id);
  const cuenta = useCuentaId();
  const esMio = numero === cuenta;
  const { decir, nodo } = useDecir();
  const { data: yo } = useMiComunidad();
  const seguir = useSeguir(decir);
  const [pestana, setPestana] = useState('');
  const [hoja, setHoja] = useState(null);
  const { data: p, isPending, isError, error, refetch } = useQuery({ queryKey: ['comunidad', cuenta, 'persona', numero], queryFn: () => obtenerPerfilComunidad(numero), enabled: numero > 0, retry: false });

  const volver = <Link className="vp-enlace co-volver" to={ROUTES.people}><ArrowLeft size={18} aria-hidden="true" /> Ver a todas las personas</Link>;
  if (!(numero > 0)) return <div className="vp">{volver}<Vacio titulo="No encontramos a esta persona" /></div>;
  if (isPending) return <div className="vp">{volver}<Cargando filas={2} /></div>;
  if (isError) return <div className="vp">{volver}<ErrorVista titulo="No pudimos abrir este perfil" onReintentar={refetch}>{error.message}</ErrorVista></div>;

  const autor = perfilPorDefecto(p.perfiles);
  if (!autor) return <div className="vp">{volver}<Vacio titulo="No encontramos a esta persona" /></div>;
  const nombre = p.automotora?.nombreFantasia || autor.nombre;
  const tienda = p.perfiles.find((x) => x.tiendaId);
  const taller = p.perfiles.find((x) => x.tallerId);
  const conGarage = !p.automotora && p.perfiles.some((x) => x.perfil === 'COMPRADOR');
  const bloquear = !esMio && <button type="button" className="vp-enlace is-peligro" onClick={() => setHoja('bloquear')}><Ban size={17} aria-hidden="true" /> {p.bloqueado ? 'Desbloquear' : 'Bloquear'}</button>;
  const hojas = (
    <>
      {hoja === 'bloquear' && <ConfirmarBloqueo autor={{ ...autor, nombre }} bloqueado={p.bloqueado} onCerrar={() => setHoja(null)} onListo={() => decir(p.bloqueado ? `Desbloqueaste a ${nombre}` : `Bloqueaste a ${nombre}`)} />}
      {nodo}
    </>
  );

  const PESTANAS = [
    { id: 'publicaciones', texto: 'Publicaciones', icono: MessagesSquare },
    { id: 'comentarios', texto: 'Comentarios', icono: MessageCircle },
    { id: 'autos', texto: 'Autos en venta', icono: CarFront },
  ];
  // De una automotora importan primero sus autos.
  if (p.automotora) PESTANAS.unshift(PESTANAS.pop());
  const vista = pestana || PESTANAS[0].id;
  return (
    <div className="vp co-detalle is-ancho">
      {volver}
      <section className={`co-perfil is-${p.automotora ? 'automotora' : autor.perfil.toLowerCase()}`}>
        <Cara autor={{ ...autor, nombre, ...(p.automotora ? { vehiculoImagenUrl: null, fotoUrl: p.automotora.logoUrl || autor.fotoUrl } : {}) }} tamano={112} />
        <div className="co-perfil-texto">
          <h1>{nombre}</h1>
          <p>{p.automotora ? <><Estado tono="rojo" icono={BadgeCheck}>Automotora{p.automotora.verificada === false ? '' : ' verificada'}</Estado>{p.automotora.comuna && <Estado tono="gris" icono={MapPin}>{p.automotora.comuna}</Estado>}</> : p.perfiles.map((x) => <EtiquetaPerfil key={x.perfil} perfil={x.perfil} />)}</p>
          {!p.bloqueado && <dl><div><dt>{p.publicaciones === 1 ? 'publicación' : 'publicaciones'}</dt><dd>{p.publicaciones}</dd></div><div><dt>{p.seguidores === 1 ? 'seguidor' : 'seguidores'}</dt><dd>{p.seguidores ?? 0}</dd></div></dl>}
        </div>
        <div className="co-perfil-acciones">
          {!esMio && !p.bloqueado && <BotonSeguir siguiendo={Boolean(p.siguiendo)} nombre={nombre} disabled={seguir.isPending} onClick={() => seguir.mutate({ autor, publicaciones: p.publicaciones, seguir: !p.siguiendo })} />}
          {!esMio && !p.bloqueado && conGarage && <button type="button" className="vp-boton is-suave" onClick={() => setHoja('garage')}><Warehouse size={18} aria-hidden="true" /> Ver su Garage</button>}
          {esMio && <Link className="vp-boton is-suave" to={profilePath(p.automotora ? 'flota' : 'garage')}><Warehouse size={18} aria-hidden="true" /> {p.automotora ? 'Mi flota' : 'Mi Garage'}</Link>}
          {!p.bloqueado && tienda && <Link className="vp-boton is-suave" to={storePath({ id: tienda.tiendaId, nombre: tienda.nombre, name: tienda.nombre })}><Store size={18} aria-hidden="true" /> Ver la tienda</Link>}
          {!p.bloqueado && taller && <Link className="vp-boton is-suave" to={tallerPath({ id: taller.tallerId, name: taller.nombre })}><Wrench size={18} aria-hidden="true" /> Ver el taller</Link>}
          {esMio && !p.automotora && yo?.perfiles.length === 1 && yo.perfiles[0].perfil === 'COMPRADOR' && <button type="button" className="vp-boton is-suave" onClick={() => setHoja('alias')}><PenLine size={18} aria-hidden="true" /> {yo.apodo ? 'Cambiar mi alias' : 'Elegir un alias'}</button>}
          {esMio && yo && <button type="button" className="vp-boton is-suave" onClick={() => setHoja('normas')}><FileText size={18} aria-hidden="true" /> Normas</button>}
          {bloquear}
        </div>
      </section>

      {p.bloqueado ? <Aviso tono="ambar" icono={Ban} titulo={`Bloqueaste a ${nombre}`}>No ves lo que publica, ni esa persona lo tuyo. Puedes desbloquearla cuando quieras.</Aviso> : (
        <>
          <div className="vp-pestanas" role="group" aria-label={`Lo de ${nombre}`}>{PESTANAS.map(({ id: cual, texto, icono: Icono }) => <button key={cual} type="button" aria-pressed={vista === cual} onClick={() => setPestana(cual)}><Icono size={17} aria-hidden="true" /> {texto}</button>)}</div>
          {vista === 'publicaciones' && <Muro clave={`persona-${numero}`} filtro={{ autor: numero }} decir={decir} vacio={<Vacio icono={MessagesSquare} titulo={esMio ? 'Aún no has publicado' : 'Aún no ha publicado'} accion={esMio && <Link className="vp-boton" to={ROUTES.community}>Ir a publicar</Link>} />} />}
          {vista === 'comentarios' && <Comentarios usuarioId={numero} esMio={esMio} />}
          {vista === 'autos' && (p.automotora ? <Suspense fallback={<Cargando />}><VitrinaAutomotora perfil={p} usuarioId={numero} esMio={esMio} /></Suspense> : <Autos usuarioId={numero} esMio={esMio} />)}
        </>
      )}
      {hoja === 'garage' && <GarageDePersona autor={autor} onCerrar={() => setHoja(null)} />}
      {(hoja === 'alias' || hoja === 'normas') && <HojaNormas yo={yo} modo={hoja === 'alias' ? 'alias' : 'ver'} onCerrar={() => setHoja(null)} onListo={() => { setHoja(null); decir('Alias guardado'); }} />}
      {hojas}
    </div>
  );
}
