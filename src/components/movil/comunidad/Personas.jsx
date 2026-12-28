import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { personPath, ROUTES } from '../../../routes/paths';
import { listarConductores } from '../../../services/comunidadApi';
import { guardarRecientes, leerRecientes, olvidarBusqueda, recordarBusqueda, sugerir } from '../../../utils/comunidad';
import { EtiquetaPromocionado, usePromocionados } from '../../comunidad/Promocionados';
import { useGente } from '../../comunidad/Social';
import { Boton, Buscador, Cargando, Fallo, Ico, PantallaApp, Pestanas, Txt, Vacio } from '../ui';
import { Cara, Etiqueta } from './piezas';

const TIPOS = { TODOS: ['apps', 'Todos', 'Todos'], TALLER: ['construct', 'Talleres', 'Taller'], TIENDA: ['storefront', 'Tiendas', 'Tienda'], AUTOMOTORA: ['business', 'Automotoras', 'Automotora'], COMPRADOR: ['car-sport', 'Compradores', 'Comprador'] };
const tono = (perfil) => `ac-tono es-${(TIPOS[perfil] ? perfil : 'COMPRADOR').toLowerCase()}`;
const clave = (a) => `${a.usuarioId}-${a.perfil}`;
/** Cuántos perfiles hay de cada tipo, y en total. */
const contar = (lista) => lista.reduce((n, { autor }) => ({ ...n, [autor.perfil]: (n[autor.perfil] || 0) + 1 }), { TODOS: lista.length });

function Seccion({ icono, de = 'TODOS', cuantos, buscando, accion, children }) {
  return <header className={`ac-seccion ${tono(de)}`}><i><Ico n={icono} s={16} /></i><Txt v="strong" as="h2" w={800}>{children}</Txt>{cuantos != null && <span className="ac-cuantos">{cuantos}</span>}{buscando && <span className="ap-giro" role="status" aria-label="Buscando" />}{accion}</header>;
}
const Anillo = ({ autor, s }) => <span className={`ac-anillo ${tono(autor.perfil)}`}><Cara autor={autor} s={s} /></span>;

function Fila({ autor, publicaciones, promocionado, onAbrir }) {
  return (
    <li><Link to={personPath(autor.usuarioId)} className={`ac-perfil ${tono(autor.perfil)} ${promocionado ? 'es-promocionado' : ''}`} onClick={onAbrir}>
      <Anillo autor={autor} s={44} />
      <span><Txt v="strong" w={700} l={2}>{autor.nombre}</Txt><Etiqueta perfil={autor.perfil} />{promocionado && <EtiquetaPromocionado perfil={autor.perfil} />}{publicaciones > 0 && <Txt v="label" c="muted" l={1}><Ico n="chatbubbles-outline" s={12} /> {publicaciones} {publicaciones === 1 ? 'publicación' : 'publicaciones'}</Txt>}</span>
      <i><Ico n="chevron-forward" s={16} /></i>
    </Link></li>
  );
}

/** Buscar gente de la Comunidad y ver a quienes sigo (`app/comunidad/conductores`). */
export default function Personas() {
  const { cuenta, todos, seguidos } = useGente();
  const [params, setParams] = useSearchParams();
  const [tipo, setTipo] = useState('TODOS');
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [recientes, setRecientes] = useState(() => leerRecientes(cuenta));
  useEffect(() => { const t = setTimeout(() => setQ(texto.trim()), 200); return () => clearTimeout(t); }, [texto]);
  const personas = useQuery({ queryKey: ['comunidad', cuenta, 'personas', q], queryFn: () => listarConductores(q), staleTime: 30_000 });

  const enSeguidos = params.get('pestana') === 'seguidos';
  const escrito = texto.trim();
  // Mientras responde el servidor se sugiere entre quienes ya se vieron.
  const alDia = escrito === q && !personas.isPending;
  const lista = sugerir((alDia ? personas.data : todos.data) || [], escrito);
  const conteos = contar(lista);
  const deTipo = tipo === 'TODOS' ? lista : lista.filter((c) => c.autor.perfil === tipo);
  // Los que pagan van primero mientras no se busca un nombre, y no se repiten más abajo.
  const pagan = usePromocionados('PERSONAS');
  const promocionados = escrito ? [] : pagan.filter((p) => tipo === 'TODOS' || p.autor.perfil === tipo);
  const visibles = [
    ...promocionados.map((p) => ({ autor: p.autor, publicaciones: lista.find((c) => c.autor.usuarioId === p.autor.usuarioId)?.publicaciones ?? 0, promocionado: true })),
    ...deTipo.filter((c) => !promocionados.some((p) => p.autor.usuarioId === c.autor.usuarioId)),
  ];
  const sigo = seguidos.data || [];
  const deSeguidos = contar(sigo);
  const total = todos.data?.length;
  const elegir = (id) => setParams(id === 'seguidos' ? { pestana: id } : {}, { replace: true, preventScrollReset: true });
  const recordar = (autor) => setRecientes(recordarBusqueda(cuenta, autor) || leerRecientes(cuenta));

  return (
    <PantallaApp titulo="Búsqueda" volver={ROUTES.community} className="ac ac-amplia ac-busqueda">
      <section className="ac-portada-busqueda">
        <img src="/comunidad/banner-busqueda.webp" width="1200" height="560" alt="Busca en la Comunidad: encuentra talleres, tiendas, usuarios o automotoras de forma rápida y sencilla." />
        {!enSeguidos && <Buscador valor={texto} onCambio={setTexto} placeholder="Buscar por nombre" autoComplete="off" autoCapitalize="none" autoCorrect="off" onBuscar={() => document.activeElement?.blur()} />}
        {total > 0 && <Txt v="caption" c="muted" as="p" centro>{total === 1 ? '1 perfil activo' : `${total} perfiles activos`} en la comunidad.</Txt>}
      </section>
      <Pestanas etiqueta="Qué ver" activa={enSeguidos ? 'seguidos' : 'buscar'} onElegir={elegir} items={[{ id: 'buscar', texto: 'Buscar' }, { id: 'seguidos', texto: 'Seguidos', cuantos: seguidos.data?.length }]} />

      {enSeguidos ? seguidos.isPending ? <Cargando /> : seguidos.isError ? <Fallo onReintentar={seguidos.refetch} /> : !sigo.length ? (
        <Vacio icono="person-add-outline" titulo="Aún no sigues a nadie" accion={<Boton onClick={() => elegir('buscar')}>Buscar perfiles</Boton>}>Entra al perfil de una persona, tienda, taller o automotora y toca «Seguir»: quedará aquí a mano.</Vacio>
      ) : (
        <>
          <ul className="ac-baldosas">{['TALLER', 'TIENDA', 'AUTOMOTORA', 'COMPRADOR'].filter((t) => deSeguidos[t]).map((t) => <li key={t} className={tono(t)}><i><Ico n={TIPOS[t][0]} s={16} /></i><span><Txt v="h3" as="b" w={800}>{deSeguidos[t]}</Txt><Txt v="caption" w={600} l={1}>{TIPOS[t][deSeguidos[t] === 1 ? 2 : 1]}</Txt></span></li>)}</ul>
          <Seccion icono="heart" de="TALLER" cuantos={sigo.length}>A quienes sigues</Seccion>
          <ul className="ap-lista ac-perfiles">{sigo.map((c) => <Fila key={clave(c.autor)} {...c} />)}</ul>
        </>
      ) : (
        <>
          <div className="ac-tipos" role="group" aria-label="Tipo de perfil">
            {Object.entries(TIPOS).map(([id, [icono, plural]]) => <button key={id} type="button" className={tono(id)} aria-pressed={tipo === id} onClick={() => setTipo(id)}><i><Ico n={icono} s={16} /></i><Txt v="label" w={700}>{plural}</Txt>{conteos[id] != null && <span className="ac-cuantos">{conteos[id]}</span>}</button>)}
          </div>
          {!escrito && recientes.length > 0 && (
            <section className="ac-recientes">
              <Seccion icono="time" de="COMPRADOR" accion={<button type="button" className="ap-enlace" aria-label="Borrar todas las búsquedas recientes" onClick={() => setRecientes(guardarRecientes(cuenta, []))}>Borrar todo</button>}>Recientes</Seccion>
              <ul>{recientes.map((a) => <li key={clave(a)}><Link to={personPath(a.usuarioId)} aria-label={`Ver perfil de ${a.nombre}`} onClick={() => recordar(a)}><Anillo autor={a} s={52} /><Txt v="caption" w={600} l={2} centro>{a.nombre}</Txt></Link><button type="button" aria-label={`Quitar ${a.nombre} de recientes`} onClick={() => setRecientes(olvidarBusqueda(cuenta, a))}><Ico n="close" s={12} /></button></li>)}</ul>
            </section>
          )}
          <Seccion icono={escrito ? 'search' : tipo === 'TODOS' ? 'sparkles' : TIPOS[tipo][0]} de={tipo === 'TODOS' ? 'AUTOMOTORA' : tipo} cuantos={alDia && !personas.isError ? visibles.length : null} buscando={!alDia}>{escrito ? 'Resultados' : tipo === 'TODOS' ? 'Descubre la comunidad' : TIPOS[tipo][1]}</Seccion>
          {!escrito && <Txt v="caption" c="muted" as="p">Quienes han publicado. Escribe un nombre para encontrar talleres, tiendas y personas.</Txt>}
          {alDia && personas.isError ? <Fallo onReintentar={personas.refetch}>{personas.error.message}</Fallo>
            : alDia && !visibles.length ? <Vacio icono="people-outline" titulo="No encontramos a nadie" accion={tipo !== 'TODOS' && <Boton onClick={() => setTipo('TODOS')}>Ver todos</Boton>}>{tipo !== 'TODOS' && 'Prueba con «Todos» o busca otro nombre.'}</Vacio>
              : <ul className="ap-lista ac-perfiles">{visibles.map((c) => <Fila key={clave(c.autor)} {...c} onAbrir={escrito ? () => recordar(c.autor) : undefined} />)}</ul>}
        </>
      )}
    </PantallaApp>
  );
}
