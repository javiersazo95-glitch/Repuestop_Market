import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueries, useQuery } from '@tanstack/react-query';
import { ArrowRight, Compass, History, MessagesSquare, Search, UserPlus, UserRoundCheck, X } from 'lucide-react';
import { personPath } from '../../routes/paths';
import { listarConductores, listarPublicaciones, obtenerPerfilComunidad } from '../../services/comunidadApi';
import { guardarRecientes, leerRecientes, normalizar, olvidarBusqueda, perfilPorDefecto, recordarBusqueda } from '../../utils/comunidad';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import { Cargando, CifraViva, ErrorVista, SinResultados, Vacio } from '../vista';
import { TarjetaPublicacion } from './Muro';
import { Cara, EtiquetaPerfil, useDecir } from './Piezas';
import { EtiquetaPromocionado, portadaDe, usePromocionados } from './Promocionados';
import { Portada, Sugeridos, TarjetaPersona, TIPOS_PERSONA, useGente } from './Social';
import { useMarcar, useMiComunidad, useSeguir } from './usarComunidad';

/** De una persona basta el primer nombre; un negocio se reconoce por el completo. */
const corto = (autor) => (autor.perfil === 'COMPRADOR' ? autor.nombre.trim().split(/\s+/)[0] : autor.nombre);

/** Mi tarjeta: cómo aparezco, cuánto he publicado y quién me sigue. */
function YoAqui({ cuenta, sigo }) {
  const { data: p } = useQuery({ queryKey: ['comunidad', cuenta, 'persona', cuenta], queryFn: () => obtenerPerfilComunidad(cuenta), enabled: cuenta > 0, retry: false });
  const { data: yo } = useMiComunidad();
  const autor = yo && perfilPorDefecto(yo.perfiles);
  if (!autor) return null;
  const perfil = p?.automotora ? 'AUTOMOTORA' : autor.perfil;
  const nombre = p?.automotora?.nombreFantasia || autor.nombre;
  return (
    <section className="cs-yo">
      <Portada perfil={perfil} />
      <Cara autor={p?.automotora ? { ...autor, nombre, vehiculoImagenUrl: null, fotoUrl: p.automotora.logoUrl || autor.fotoUrl } : autor} tamano={84} />
      <b>{nombre}</b>
      <EtiquetaPerfil perfil={perfil} />
      <dl>{[['Publicaciones', p?.publicaciones], ['Seguidores', p?.seguidores], ['Sigues', sigo]].map(([t, n]) => <div key={t}><dt>{t}</dt><dd><CifraViva valor={n ?? 0} /></dd></div>)}</dl>
      <Link className="vp-boton is-suave" to={personPath(cuenta)}>Ver mi perfil</Link>
    </section>
  );
}

/** Lo último que publicaron las cuentas que sigo. El servidor lista por autor, así que se pide a las primeras y se junta. */
function Novedades({ cuenta, seguidos, decir }) {
  const marcar = useMarcar(decir);
  const de = seguidos.filter((s) => s.publicaciones > 0).slice(0, 6);
  const listas = useQueries({ queries: de.map(({ autor }) => ({ queryKey: ['comunidad', cuenta, 'publicaciones', 'de-seguidos', autor.usuarioId], queryFn: async () => ({ pages: [await listarPublicaciones({ autor: autor.usuarioId })] }), staleTime: 30_000 })) });
  if (!de.length) return null;
  const lista = listas.flatMap((l) => l.data?.pages[0].items || []).sort((a, b) => b.creadoEn.localeCompare(a.creadoEn)).slice(0, 8);
  if (!lista.length) return listas.some((l) => l.isPending) ? <Cargando filas={2} /> : null;
  return (
    <section className="cs-tramo">
      <h2><MessagesSquare size={22} aria-hidden="true" /> Lo último que publicaron</h2>
      <ul className="vp-lista">{lista.map((p) => <li key={p.id}><TarjetaPublicacion publicacion={p} marcar={marcar} onListo={decir} /></li>)}</ul>
    </section>
  );
}

/** Buscar gente en la Comunidad y ver a quienes sigo, como en una red social. */
export default function Personas() {
  const { cuenta, todos, seguidos, ids } = useGente();
  const { decir, nodo } = useDecir();
  const [lista, setLista] = useState('descubrir');
  const [tipo, setTipo] = useState('TODOS');
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [recientes, setRecientes] = useState(() => leerRecientes(cuenta));
  useEffect(() => { const t = setTimeout(() => setQ(texto.trim()), 200); return () => clearTimeout(t); }, [texto]);

  const personas = useQuery({ queryKey: ['comunidad', cuenta, 'personas', q], queryFn: () => listarConductores(q), placeholderData: (antes) => antes, staleTime: 30_000 });
  const seguir = useSeguir(decir);
  const { data: yo } = useMiComunidad();
  const mio = yo && perfilPorDefecto(yo.perfiles);

  const enSeguidos = lista === 'seguidos';
  const origen = enSeguidos ? seguidos : personas;
  const palabras = normalizar(q).split(/\s+/).filter(Boolean);
  const base = (origen.data || []).filter((c) => !enSeguidos || palabras.every((x) => normalizar(c.autor.nombre).includes(x)));
  // Los que pagan van primero al descubrir, sin repetirse más abajo. Al buscar un nombre manda la búsqueda.
  const pagan = usePromocionados('PERSONAS');
  const promocionados = enSeguidos || palabras.length ? [] : pagan.filter((p) => tipo === 'TODOS' || p.autor.perfil === tipo);
  const deTipo = tipo === 'TODOS' ? base : base.filter((c) => c.autor.perfil === tipo);
  const visibles = [
    ...promocionados.map((p) => ({ autor: p.autor, publicaciones: base.find((c) => c.autor.usuarioId === p.autor.usuarioId)?.publicaciones ?? 0, promocion: p })),
    ...deTipo.filter((c) => !promocionados.some((p) => p.autor.usuarioId === c.autor.usuarioId)),
  ];
  const sigo = seguidos.data || [];
  const caras = (todos.data || []).filter((c) => c.autor.usuarioId !== cuenta).sort((a, b) => Boolean(b.autor.vehiculoImagenUrl || b.autor.fotoUrl) - Boolean(a.autor.vehiculoImagenUrl || a.autor.fotoUrl)).slice(0, 5);
  const limpiar = () => { setTexto(''); setTipo('TODOS'); };
  const abrir = (autor) => setRecientes(recordarBusqueda(cuenta, autor) || leerRecientes(cuenta));
  const LISTAS = [{ id: 'descubrir', texto: 'Descubrir', icono: Compass }, { id: 'seguidos', texto: 'Siguiendo', icono: UserRoundCheck, n: sigo.length }];

  return (
    <div className="vp cs cs-gente">
      <section className="cs-heroe">
        <div className="cs-heroe-texto">
          <h1>Encuentra a <em>quien sabe de tu auto</em></h1>
          <form role="search" onSubmit={(e) => e.preventDefault()}>
            <Search size={22} aria-hidden="true" />
            <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={enSeguidos ? 'Busca entre quienes sigues' : 'Nombre, o marca y modelo de auto'} aria-label={enSeguidos ? 'Buscar entre quienes sigues' : 'Buscar personas, tiendas, talleres y automotoras'} autoComplete="off" />
            {texto && <button type="button" onClick={() => setTexto('')} aria-label="Borrar la búsqueda"><X size={20} aria-hidden="true" /></button>}
          </form>
          <div className="cs-dice"><RepuestinAvatar size={58} /><p>{sigo.length ? `Sigues a ${sigo.length} ${sigo.length === 1 ? 'cuenta' : 'cuentas'}. En «Siguiendo» está lo último que publicaron.` : 'Busca la marca y el modelo de tu auto: así encuentras a quien tiene uno igual.'}</p></div>
        </div>
        <div className="cs-heroe-gente">{caras.map((c, i) => <Link key={`${c.autor.usuarioId}-${c.autor.perfil}`} className={`es-${c.autor.perfil.toLowerCase()}`} style={{ '--i': i }} to={personPath(c.autor.usuarioId)} onClick={() => abrir(c.autor)}><Cara autor={c.autor} tamano={i === 0 ? 132 : 92} /><span>{corto(c.autor)}</span></Link>)}</div>
      </section>

      <nav className="cs-ruedas" aria-label="Tu perfil y las cuentas que sigues">
        <ul>
          {mio && <li><Link className={`es-${mio.perfil.toLowerCase()}`} to={personPath(cuenta)}><Cara autor={mio} tamano={70} /><span>Mi perfil</span></Link></li>}
          {sigo.map(({ autor }) => <li key={autor.usuarioId}><Link className={`es-${autor.perfil.toLowerCase()}`} to={personPath(autor.usuarioId)}><Cara autor={autor} tamano={70} /><span>{corto(autor)}</span></Link></li>)}
          <li><button type="button" onClick={() => { setLista('descubrir'); limpiar(); document.querySelector('.cs-heroe input')?.focus(); }}><i><UserPlus size={26} aria-hidden="true" /></i><span>{sigo.length ? 'Sumar más' : 'Sigue a alguien'}</span></button></li>
        </ul>
      </nav>

      <div className="cs-tres">
        <aside className="cs-izquierda">
          <YoAqui cuenta={cuenta} sigo={sigo.length} />
          <div className="vp-caja cs-caja cs-menu" role="group" aria-label="Qué cuentas ver">
            {LISTAS.map(({ id, texto: nombre, icono: Icono, n }) => <button key={id} type="button" aria-pressed={lista === id} onClick={() => setLista(id)}><Icono size={21} aria-hidden="true" /> {nombre}{n != null && <b>{n}</b>}</button>)}
            <hr />
            {TIPOS_PERSONA.map(({ id, texto: nombre, icono: Icono }) => <button key={id} type="button" className={`es-tipo es-${id.toLowerCase()}`} aria-pressed={tipo === id} onClick={() => setTipo(id)}><i><Icono size={19} aria-hidden="true" /></i> {nombre}<b>{id === 'TODOS' ? base.length : base.filter((c) => c.autor.perfil === id).length}</b></button>)}
          </div>
        </aside>

        <div className="co-columna">
          <section className="cs-tramo" aria-live="polite">
            <h2>{enSeguidos ? <UserRoundCheck size={22} aria-hidden="true" /> : <Compass size={22} aria-hidden="true" />} {q ? `Resultados de «${q}»` : enSeguidos ? 'Cuentas que sigues' : 'Gente de la Comunidad'}</h2>
            {origen.isPending ? <Cargando /> : origen.isError ? <ErrorVista onReintentar={origen.refetch} /> : visibles.length ? (
              <div className={`cs-personas ${personas.isPlaceholderData && !enSeguidos ? 'is-buscando' : ''}`}>
                {visibles.map((c) => <TarjetaPersona key={`${c.autor.usuarioId}-${c.autor.perfil}`} etiqueta={c.promocion && <EtiquetaPromocionado perfil={c.autor.perfil} />} portada={c.promocion && portadaDe(c.promocion)} autor={c.autor} publicaciones={c.publicaciones} siguiendo={ids.has(c.autor.usuarioId)} propio={c.autor.usuarioId === cuenta} onSeguir={() => seguir.mutate({ ...c, seguir: !ids.has(c.autor.usuarioId) })} onAbrir={() => abrir(c.autor)} />)}
              </div>
            ) : enSeguidos && !sigo.length ? (
              <Vacio icono={UserPlus} titulo="Aún no sigues a nadie" accion={<button type="button" className="vp-boton" onClick={() => setLista('descubrir')}>Descubrir gente <ArrowRight size={18} aria-hidden="true" /></button>}>Sigue a quien publique cosas que te sirvan y quedará aquí.</Vacio>
            ) : <SinResultados que="cuentas" onLimpiar={limpiar} />}
          </section>
          {enSeguidos && !q && tipo === 'TODOS' && <Novedades cuenta={cuenta} seguidos={sigo} decir={decir} />}
        </div>

        <aside className="co-lado">
          <Sugeridos seguir={seguir} />
          {recientes.length > 0 && (
            <section className="vp-caja cs-caja">
              <h3><History size={20} aria-hidden="true" /> Viste hace poco</h3>
              <ul className="cs-sugeridos">{recientes.slice(0, 5).map((a) => (
                <li key={`${a.usuarioId}-${a.perfil}`}><Link to={personPath(a.usuarioId)}><Cara autor={a} tamano={44} /><span><b>{a.nombre}</b></span></Link><button type="button" className="es-quitar" onClick={() => setRecientes(olvidarBusqueda(cuenta, a))} aria-label={`Quitar a ${a.nombre}`}><X size={18} aria-hidden="true" /></button></li>
              ))}</ul>
              <button type="button" className="vp-enlace" onClick={() => setRecientes(guardarRecientes(cuenta, []))}>Borrar todos</button>
            </section>
          )}
        </aside>
      </div>
      {nodo}
    </div>
  );
}
