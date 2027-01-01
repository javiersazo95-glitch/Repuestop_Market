import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { usePermisosCuenta } from '../../../hooks/usePermisosCuenta';
import { postPath, profilePath, ROUTES, storePath, tallerPath, vehicleSalePath } from '../../../routes/paths';
import { obtenerPerfilComunidad } from '../../../services/comunidadApi';
import { comentariosDeUsuarioEnComunidad, ventasDeUsuario } from '../../../services/ventasApi';
import { haceCuanto, perfilPorDefecto } from '../../../utils/comunidad';
import { permisoMirarGarage } from '../../../utils/permisosTienda';
import { useDecir } from '../../comunidad/Piezas';
import { useCuentaId, useMiComunidad, useSeguir } from '../../comunidad/usarComunidad';
import { Boton, Cargando, Fallo, Hoja, Ico, PantallaApp, Txt, Vacio } from '../ui';
import PantallaChat from '../ventas/Chats';
import TarjetaVenta from '../ventas/TarjetaVenta';
import Automotora from './Automotora';
import Muro from './Muro';
import { HojaAlias } from './Normas';
import { Bloquear, Cara, Etiqueta } from './piezas';
import useGarageDePersona from './useGarageDePersona';
import Candado from '../../planes/Candado';

/** Una lista que carga, que falló o que está vacía; con datos, los muestra. */
function Lista({ de, icono, vacio, children }) {
  if (de.isPending) return <Cargando filas={2} />;
  if (de.isError) return <Fallo onReintentar={de.refetch}>{de.error.message}</Fallo>;
  return de.data.length ? <ul className="ap-lista ac-perfiles">{de.data.map((x) => <li key={`${x.donde || ''}${x.id}`}>{children(x)}</li>)}</ul> : <Vacio icono={icono} titulo={vacio} />;
}

const Dijo = ({ c }) => <Link className="ac-dijo" to={c.donde === 'VENTA' ? vehicleSalePath(c.ventaId) : postPath(c.publicacionId)}><Txt v="label" c="muted" l={1}>{c.donde === 'VENTA' ? 'En un vehículo a la venta' : 'En una discusión'}: {c.titulo}</Txt><Txt as="p">{c.texto}</Txt><Txt v="label" c="subtle">{haceCuanto(c.creadoEn)}</Txt></Link>;

/** El perfil de alguien en la Comunidad (`app/comunidad/perfil/[id]`): quién es, seguirlo, su Garage y lo que ha publicado. */
export default function Persona({ id }) {
  const numero = Number(id);
  const cuenta = useCuentaId();
  const esMio = numero === cuenta;
  const { decir, nodo } = useDecir();
  const { data: yo } = useMiComunidad();
  const seguir = useSeguir(decir);
  const [params, setParams] = useSearchParams();
  const [hoja, setHoja] = useState(null);
  const poner = (cambio) => setParams(cambio, { replace: true, preventScrollReset: true });
  const { data: p, isPending, isError, error, refetch } = useQuery({ queryKey: ['comunidad', cuenta, 'persona', numero], queryFn: () => obtenerPerfilComunidad(numero), enabled: numero > 0, retry: false });

  const autor = p && perfilPorDefecto(p.perfiles);
  const visible = Boolean(autor && !p.bloqueado);
  const deTienda = p?.perfiles.find((x) => x.tiendaId);
  const deTaller = p?.perfiles.find((x) => x.tallerId);
  // Una tienda o un taller no tiene Garage ni vende vehículos, aunque su dueño también compre.
  const esNegocio = Boolean(deTienda || deTaller);
  const conGarage = visible && !p.automotora && !esNegocio && p.perfiles.some((x) => x.perfil === 'COMPRADOR');
  const clave = (que) => ['comunidad', cuenta, que, numero];
  const comentarios = useQuery({ queryKey: clave('comentarios-de'), queryFn: () => comentariosDeUsuarioEnComunidad(numero), enabled: visible });
  const autos = useQuery({ queryKey: clave('ventas-de'), queryFn: () => ventasDeUsuario(numero), enabled: visible && !p.automotora });
  const garage = useGarageDePersona({ autor, activo: conGarage && !esMio, viendo: params.get('ver') === 'garage', onVer: (si) => poner(si ? { ver: 'garage' } : {}), decir });
  // Un taller mira el Garage de otro según su plan; una automotora, con las consultas del mes.
  const { clave: miPerfil, conCandado } = usePermisosCuenta();
  const suPermiso = permisoMirarGarage(miPerfil);
  const { onClick: verSuGarage } = conCandado(suPermiso, garage.entrar);

  const chat = Number(params.get('chat'));
  if (chat > 0 && p?.automotora && !esMio) return <PantallaChat key={chat} ventaId={chat} onVolver={() => poner({})} />;

  const pantalla = { titulo: p?.automotora ? 'Perfil de automotora' : 'Perfil', volver: ROUTES.people, className: 'ac' };
  if (numero > 0 && isPending) return <PantallaApp {...pantalla}><Cargando filas={2} alto={160} /></PantallaApp>;
  if (isError || !autor) return <PantallaApp {...pantalla}><Vacio icono="person-outline" titulo="No pudimos abrir el perfil" accion={isError && <Boton tipo="borde" icono="refresh" onClick={() => refetch()}>Reintentar</Boton>}>{error?.message}</Vacio></PantallaApp>;

  const nombre = p.automotora?.nombreFantasia || autor.nombre;
  const alternar = () => seguir.mutate({ autor, publicaciones: p.publicaciones, seguir: !p.siguiendo });
  const bloqueo = p.bloqueado ? 'Desbloquear' : 'Bloquear';
  const PESTANAS = [['publicaciones', 'Publicaciones'], ['comentarios', 'Comentarios'], (!esNegocio || autos.data?.some((v) => v.estado !== 'VENDIDO')) && ['autos', 'Vehículos']].filter(Boolean);
  const pedida = params.get('ver');
  const vista = p.automotora ? (['publicaciones', 'comentarios'].includes(pedida) ? pedida : 'autos') : PESTANAS.some(([x]) => x === pedida) ? pedida : 'publicaciones';
  const ver = (cual) => poner({ ver: cual });
  const contenido = p.bloqueado ? <Vacio icono="chatbubbles-outline" titulo="Tienes bloqueada a esta persona" />
    : vista === 'comentarios' ? <Lista de={comentarios} icono="chatbubble-outline" vacio={esMio ? 'Aún no has comentado' : 'Todavía no ha comentado'}>{(c) => <Dijo c={c} />}</Lista>
      : vista === 'autos' ? <Lista de={autos} icono="car-sport-outline" vacio={esMio ? 'No tienes vehículos a la venta' : 'No tiene vehículos a la venta'}>{(v) => <TarjetaVenta venta={v} />}</Lista>
        : <Muro clave={`persona-${numero}`} filtro={{ autor: numero }} decir={decir} vacio={esMio ? 'Todavía no has publicado' : 'Todavía no ha publicado'} />;

  return (
    <PantallaApp {...pantalla} accion={p.automotora && !esMio ? { icono: 'ellipsis-vertical', texto: 'Más opciones', alTocar: () => setHoja('menu') } : undefined}>
      {p.automotora ? (
        <Automotora perfil={p} id={numero} esMio={esMio} vista={vista} onVer={ver} comentarios={comentarios.data?.length} siguiendo={p.siguiendo} siguiendoOcupado={seguir.isPending} onSeguir={alternar} onChat={(ventaId) => setParams({ chat: ventaId }, { preventScrollReset: true })} decir={decir}>{contenido}</Automotora>
      ) : (
        <>
          <section className="ac-ficha">
            {conGarage && !esMio ? <button type="button" className="ac-ficha-cara" aria-label={`Ver el Garage de ${nombre}`} onClick={verSuGarage}><Cara autor={autor} s={104} /></button>
              : conGarage ? <Link to={profilePath('garage')} className="ac-ficha-cara" aria-label="Ir a mi Garage"><Cara autor={autor} s={104} /></Link> : <Cara autor={autor} s={72} />}
            <Txt v="h2" centro>{nombre}</Txt>
            <p className="ac-etiquetas">{p.perfiles.filter((x) => x.perfil !== 'COMPRADOR' || p.perfiles.length === 1).map((x) => <Etiqueta key={x.perfil} perfil={x.perfil} />)}</p>
            <Txt v="caption" c="muted" as="p">{p.publicaciones} {p.publicaciones === 1 ? 'publicación' : 'publicaciones'} · {p.seguidores ?? 0} {p.seguidores === 1 ? 'seguidor' : 'seguidores'}</Txt>
            {!esMio && !p.bloqueado && <Boton alto="sm" tipo={p.siguiendo ? 'tonal' : 'primario'} aria-pressed={Boolean(p.siguiendo)} cargando={seguir.isPending} onClick={alternar}>{p.siguiendo ? 'Siguiendo' : 'Seguir'}</Boton>}
            {conGarage && (esMio ? <Boton alto="sm" to={profilePath('garage')}>Ir a mi Garage <Candado clave="garage.acceso" corto /></Boton> : <Boton alto="sm" cargando={garage.cargando} onClick={verSuGarage}>Ver su Garage <Candado clave={suPermiso} /></Boton>)}
            {visible && deTienda && <Boton alto="sm" to={storePath({ id: deTienda.tiendaId, nombre: deTienda.nombre })}>Ver la tienda</Boton>}
            {visible && deTaller && <Boton alto="sm" to={tallerPath({ id: deTaller.tallerId, name: deTaller.nombre })}>Ver el taller y agendar</Boton>}
            {esMio && yo?.perfiles.length === 1 && yo.perfiles[0].perfil === 'COMPRADOR' && <Boton tipo="plano" alto="sm" onClick={() => setHoja('alias')}>Cambiar mi alias</Boton>}
            {!esMio && <Boton tipo="plano" alto="sm" onClick={() => setHoja('bloquear')}>{bloqueo}</Boton>}
          </section>
          {!p.bloqueado && <div className="ac-pestanas" role="tablist" aria-label={`Lo de ${nombre}`}>{PESTANAS.map(([cual, texto]) => <button key={cual} type="button" role="tab" aria-selected={vista === cual} onClick={() => ver(cual)}><Txt v="label" w={700}>{texto}</Txt></button>)}</div>}
          {contenido}
        </>
      )}
      {garage.ventanas}
      {hoja === 'menu' && <Hoja titulo={nombre} className="ac-menu" onCerrar={() => setHoja(null)}><button type="button" onClick={() => setHoja('bloquear')}><Ico n={p.bloqueado ? 'people-outline' : 'ban-outline'} s={20} /><Txt v="strong" l={1}>{bloqueo} a {nombre}</Txt></button><button type="button" onClick={() => setHoja(null)}><Ico n="close" s={20} /><Txt v="strong">Cancelar</Txt></button></Hoja>}
      {hoja === 'alias' && <HojaAlias yo={yo} onCerrar={() => setHoja(null)} onListo={() => { setHoja(null); decir('Alias guardado'); }} />}
      {hoja === 'bloquear' && <Bloquear autor={{ ...autor, nombre }} bloqueado={p.bloqueado} onCerrar={() => setHoja(null)} onListo={() => decir(p.bloqueado ? `Desbloqueaste a ${nombre}` : `Bloqueaste a ${nombre}`)} />}
      {nodo}
    </PantallaApp>
  );
}
