import React, { useDeferredValue, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Bookmark, CarFront, Clock3, Flame, MessageCircle, MessagesSquare, PenLine, Sparkles, UserRound } from 'lucide-react';
import { useAnchoMinimo } from '../../hooks/useAnchoMinimo';
import { contestPath, postPath, ROUTES, vehicleSalePath } from '../../routes/paths';
import { resolveMediaUrl } from '../../services/api';
import { listarConcursos, listarPublicaciones, obtenerTemasMasComentados } from '../../services/comunidadApi';
import { listarVentas } from '../../services/ventasApi';
import { ETIQUETA_TEMA, perfilPorDefecto } from '../../utils/comunidad';
import { precioAvisoTexto } from '../../utils/ventas';
import { BarraBuscar, FiltroOpciones, FotoVista, Vacio, VistaPerfil } from '../vista';
import CuentaRegresiva from './CuentaRegresiva';
import HojaPublicar, { TIPOS } from './HojaPublicar';
import Muro from './Muro';
import { AvisoSuspendido, HojaNormas, useNormas } from './Normas';
import { Cara, FotoPremio, useDecir } from './Piezas';
import { NegocioPromocionado, usePromocionados } from './Promocionados';
import { useCuentaId } from './usarComunidad';

const LISTAS = [
  { id: 'recientes', texto: 'Recientes', icono: Clock3 },
  { id: 'comentadas', texto: 'Más comentadas', icono: Flame },
  { id: 'destacadas', texto: 'Destacadas', icono: Sparkles },
  { id: 'guardadas', texto: 'Guardadas', icono: Bookmark },
  { id: 'mias', texto: 'Mías', icono: UserRound },
];

const VACIOS = {
  recientes: [MessagesSquare, 'Sé la primera persona en escribir', 'Pregunta algo de tu auto o comparte un dato que le sirva a otros.'],
  comentadas: [MessageCircle, 'Todavía no hay conversaciones', 'Cuando alguien comente, lo más conversado aparece aquí.'],
  destacadas: [Sparkles, 'Aún no hay destacadas', 'Aquí quedan las publicaciones que más ayudan.'],
  guardadas: [Bookmark, 'No has guardado nada', 'Toca «Guardar» en una publicación para leerla después.'],
  mias: [PenLine, 'Aún no has publicado', 'Tu primera publicación puede ser una pregunta.'],
};

function BannerConcurso({ concurso, puede }) {
  return (
    <Link className="co-banner" to={contestPath(concurso.id)}>
      <FotoPremio src={concurso.imagenUrl} />
      <span className="co-banner-texto"><small>Concurso abierto</small><b>{concurso.titulo}</b><span>Premio: {concurso.premio}</span></span>
      <CuentaRegresiva iso={concurso.terminaEn} etiqueta="Cierra en" compacta />
      <span className="co-banner-ir">{concurso.miParticipacionId || !puede ? 'Ver concurso' : 'Participar'} <ArrowRight size={18} aria-hidden="true" /></span>
    </Link>
  );
}

/** El mismo concurso, en la columna derecha de escritorio: no empuja las publicaciones hacia abajo. */
function ConcursoAlLado({ concurso, puede }) {
  return (
    <Link className="co-lado-concurso" to={contestPath(concurso.id)}>
      <span className="co-lado-premio"><FotoPremio src={concurso.imagenUrl} /></span>
      <small>Concurso abierto</small>
      <b>{concurso.titulo}</b>
      <span>Premio: {concurso.premio}</span>
      <CuentaRegresiva iso={concurso.terminaEn} etiqueta="Cierra en" compacta />
      <span className="co-banner-ir">{concurso.miParticipacionId || !puede ? 'Ver concurso' : 'Participar gratis'} <ArrowRight size={18} aria-hidden="true" /></span>
    </Link>
  );
}

/** Los últimos autos en venta, para entrar a la vitrina desde las publicaciones. */
function AutosAlLado() {
  const cuenta = useCuentaId();
  const escritorio = useAnchoMinimo(1001);
  const { data } = useQuery({ queryKey: ['comunidad', cuenta, 'autos-al-lado'], queryFn: () => listarVentas({ tipo: 'TODOS' }), staleTime: 60_000, enabled: escritorio });
  const autos = (data?.items || []).slice(0, 3);
  if (!escritorio || !autos.length) return null;
  return (
    <section className="vp-caja co-lado-autos">
      <h3><CarFront size={20} aria-hidden="true" /> Autos en venta</h3>
      <ul>{autos.map((v) => <li key={v.id}><Link to={vehicleSalePath(v.id)}><span><FotoVista src={resolveMediaUrl(v.imagenUrl)} icono={CarFront} /></span><span><b>{v.titulo}</b><small>{precioAvisoTexto(v.precio)}</small></span></Link></li>)}</ul>
      <Link className="vp-enlace" to={ROUTES.vehicles}>Ver todos <ArrowRight size={16} aria-hidden="true" /></Link>
    </section>
  );
}

function MasComentados({ temas }) {
  if (!temas?.length) return null;
  return (
    <section className="vp-caja co-temas">
      <h3><Flame size={20} aria-hidden="true" /> De lo que más se habla</h3>
      <ol>{temas.map((t) => (
        <li key={t.id}><Link to={postPath(t.id)}>
          {t.imagenUrl && <img src={resolveMediaUrl(t.imagenUrl)} alt="" loading="lazy" referrerPolicy="no-referrer" />}
          <span><b>{t.titulo}</b><small>{t.comentarios} {t.comentarios === 1 ? 'comentario' : 'comentarios'}</small></span>
        </Link></li>
      ))}</ol>
    </section>
  );
}

export default function Publicaciones() {
  const cuenta = useCuentaId();
  const navegar = useNavigate();
  const { yo, exigir, hojaNormas } = useNormas();
  const { decir, nodo } = useDecir();
  const [lista, setLista] = useState('recientes');
  const [texto, setTexto] = useState('');
  const buscar = useDeferredValue(texto);
  const [tipo, setTipo] = useState('');
  const [tema, setTema] = useState('');
  const [escribir, setEscribir] = useState(null);
  const [verNormas, setVerNormas] = useState(false);

  const concursos = useQuery({ queryKey: ['comunidad', cuenta, 'concursos'], queryFn: listarConcursos, staleTime: 60_000 });
  const temas = useQuery({ queryKey: ['comunidad', cuenta, 'temas'], queryFn: obtenerTemasMasComentados, staleTime: 60_000 });
  const preguntas = useQuery({ queryKey: ['comunidad', cuenta, 'sin-responder'], queryFn: () => listarPublicaciones({ tipo: 'CONSULTA' }), staleTime: 60_000 });

  // Los que pagan: uno a cada lado en escritorio, los dos a la derecha si no hay índice, y entre las publicaciones en el celular.
  const promocionados = usePromocionados('PUBLICACIONES').map((n) => <NegocioPromocionado key={n.autor.usuarioId} negocio={n} />);
  const conLado = useAnchoMinimo(1001);
  const conIndice = useAnchoMinimo(1180);

  const concurso = concursos.data?.filter((c) => c.estado === 'VIGENTE').sort((a, b) => a.terminaEn.localeCompare(b.terminaEn))[0];
  const sinRespuesta = preguntas.data?.items.find((p) => !p.propia && p.comentarios === 0);
  const perfil = yo && perfilPorDefecto(yo.perfiles);
  const puedeParticipar = Boolean(yo && !yo.suspendido && !(concurso?.soloCompradores && perfil?.perfil !== 'COMPRADOR'));
  const publicar = (id) => exigir(() => setEscribir(id));

  const consejo = !yo || concursos.isPending || preguntas.isPending ? null
    : yo.suspendido ? null
      : sinRespuesta ? { texto: `${sinRespuesta.autor.nombre} pregunta: «${sinRespuesta.titulo}». Todavía nadie le responde. ¿Le das una mano?`, boton: 'Responder', alTocar: () => navegar(postPath(sinRespuesta.id)) }
        : concurso && !concurso.miParticipacionId && !(concurso.soloCompradores && perfil?.perfil !== 'COMPRADOR') ? { texto: `Hay un concurso abierto: ${concurso.titulo}. Participar es gratis.`, boton: 'Ver el premio', alTocar: () => navegar(contestPath(concurso.id)) }
          : { texto: '¿Algo le suena raro a tu auto? Pregunta aquí: responden conductores, tiendas y talleres.', boton: 'Hacer una pregunta', alTocar: () => publicar('CONSULTA') };

  const filtro = {
    ...(lista === 'guardadas' ? { guardadas: true } : lista === 'mias' ? { autor: cuenta } : { orden: lista }),
    ...(tipo ? { tipo } : {}), ...(tema ? { tema } : {}),
  };
  const activos = (tipo ? 1 : 0) + (tema ? 1 : 0);
  const limpiar = () => { setTexto(''); setTipo(''); setTema(''); };
  const [IconoVacio, tituloVacio, textoVacio] = VACIOS[lista];

  return (
    <VistaPerfil
      vista="publicaciones" perfil="comunidad" icono={MessagesSquare} consejo={consejo}
      accion={<button type="button" className="vp-boton" disabled={!yo || yo.suspendido} onClick={() => publicar('CONSULTA')}><PenLine size={18} aria-hidden="true" /> Publicar</button>}
    >
      <AvisoSuspendido yo={yo} />
      {concurso && <BannerConcurso concurso={concurso} puede={puedeParticipar} />}
      <div className="co-muro">
        {/* En escritorio, las listas y los temas quedan a la izquierda y reemplazan a las pestañas. */}
        <nav className="co-indice" aria-label="Qué publicaciones ver">
          <ul>{LISTAS.map(({ id, texto: nombre, icono: Icono }) => <li key={id}><button type="button" aria-pressed={lista === id} onClick={() => setLista(id)}><Icono size={20} aria-hidden="true" /> {nombre}</button></li>)}</ul>
          <h3>Temas</h3>
          <ul>{[['', 'Todos'], ...Object.entries(ETIQUETA_TEMA)].map(([id, nombre]) => <li key={id}><button type="button" className="es-tema" aria-pressed={tema === id} onClick={() => setTema(id)}>{nombre}</button></li>)}</ul>
          {conIndice && promocionados[1]}
        </nav>
        <div className="co-columna">
          {yo && !yo.suspendido && (
            <section className="co-invita" aria-label="Escribir en la Comunidad">
              {perfil && <Cara autor={perfil} tamano={48} />}
              <button type="button" className="co-invita-campo" onClick={() => publicar('CONSULTA')}>¿Qué le pasa a tu auto?</button>
              <div>{TIPOS.map(({ id, icono: Icono, texto: nombre }) => <button key={id} type="button" className={`is-${id.toLowerCase()}`} onClick={() => publicar(id)}><Icono size={19} aria-hidden="true" /> {nombre}</button>)}</div>
            </section>
          )}
          <div className="vp-pestanas co-pestanas" role="group" aria-label="Qué publicaciones ver">
            {LISTAS.map(({ id, texto: nombre, icono: Icono }) => <button key={id} type="button" aria-pressed={lista === id} onClick={() => setLista(id)}><Icono size={17} aria-hidden="true" /> {nombre}</button>)}
          </div>
          <BarraBuscar
            valor={texto} onCambio={setTexto} placeholder="Buscar por palabra, auto o persona" activos={activos} onLimpiar={limpiar}
            filtros={(
              <>
                <FiltroOpciones titulo="Tipo" opciones={TIPOS.map((t) => ({ id: t.id, texto: t.texto }))} elegidas={tipo} onElegir={(v) => setTipo(v === tipo ? '' : v)} />
                <FiltroOpciones titulo="Tema" opciones={Object.entries(ETIQUETA_TEMA).map(([id, nombre]) => ({ id, texto: nombre }))} elegidas={tema} onElegir={(v) => setTema(v === tema ? '' : v)} />
              </>
            )}
          />
          <Muro
            key={lista} clave={lista} intercalar={conLado || lista === 'mias' || lista === 'guardadas' ? [] : promocionados} filtro={filtro} buscar={buscar} decir={decir} onLimpiar={activos || texto ? limpiar : undefined}
            vacio={<Vacio icono={IconoVacio} titulo={tituloVacio} accion={['recientes', 'mias'].includes(lista) && yo && !yo.suspendido && <button type="button" className="vp-boton" onClick={() => publicar('CONSULTA')}>Publicar</button>}>{textoVacio}</Vacio>}
          />
        </div>
        <aside className="co-lado">
          {conLado && (conIndice ? promocionados[0] : promocionados)}
          {concurso && <ConcursoAlLado concurso={concurso} puede={puedeParticipar} />}
          <MasComentados temas={temas.data} />
          <AutosAlLado />
          <section className="vp-caja co-trato">
            <h3>Un lugar para ayudarse</h3>
            <p>Con respeto y sin compartir teléfonos ni patentes.</p>
            <button type="button" className="vp-enlace" onClick={() => setVerNormas(true)} disabled={!yo}>Leer las normas</button>
            <Link className="vp-enlace" to={ROUTES.people}>Buscar personas <ArrowRight size={16} aria-hidden="true" /></Link>
          </section>
        </aside>
      </div>
      {hojaNormas}
      {verNormas && <HojaNormas yo={yo} onCerrar={() => setVerNormas(false)} />}
      {escribir && <HojaPublicar yo={yo} tipo={escribir} onCerrar={() => setEscribir(null)} onPublicada={() => { setEscribir(null); limpiar(); setLista('recientes'); decir('Publicado. Te avisamos cuando respondan.'); }} />}
      {nodo}
    </VistaPerfil>
  );
}
