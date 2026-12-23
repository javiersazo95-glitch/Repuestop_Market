import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Megaphone, Pause, Play } from 'lucide-react';
import { personPath, ROUTES, storePath, tallerPath } from '../../routes/paths';
import { resolveMediaUrl } from '../../services/api';
import { listarReelsInicio } from '../../services/reelsApi';
import VisorReels from './VisorReels';
import '../../styles/reels.css';

const CADA_MS = 4000;
const NEGOCIO = {
  TIENDA: { palabra: 'Promocionada', boton: 'Ver tienda', a: (n) => storePath({ id: n.tiendaId, nombre: n.nombre }) },
  TALLER: { palabra: 'Promocionado', boton: 'Ver taller', a: (n) => tallerPath({ id: n.tallerId, name: n.nombre }) },
  AUTOMOTORA: { palabra: 'Promocionada', boton: 'Ver autos', a: (n) => personPath(n.usuarioId) },
};
const sinMovimiento = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Inicio · «Reels de la comunidad»: primero los que pagan, después los de RepuesTop. Avanza solo y sin reels no aparece. */
export default function FranjaReels() {
  const ir = useNavigate();
  const { data: reels = [] } = useQuery({ queryKey: ['reels', 'inicio'], queryFn: listarReelsInicio, staleTime: 60_000, retry: false });
  const fila = useRef(null);
  const [cual, setCual] = useState(0);
  const [cabenTodos, setCabenTodos] = useState(true);
  const [pausado, setPausado] = useState(sinMovimiento);
  const [encima, setEncima] = useState(false);
  const [aLaVista, setALaVista] = useState(false);
  const [abierto, setAbierto] = useState(null);

  const mover = useCallback((n) => {
    const el = fila.current;
    if (!el) return;
    const alFinal = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    const destino = n < 0 ? reels.length - 1 : n >= reels.length || (alFinal && n > cual) ? 0 : n;
    el.scrollTo({ left: el.children[destino].offsetLeft - el.children[0].offsetLeft, behavior: sinMovimiento() ? 'auto' : 'smooth' });
  }, [cual, reels.length]);

  useEffect(() => {
    const el = fila.current;
    if (!el || !reels.length) return undefined;
    const medir = () => setCabenTodos(el.scrollWidth <= el.clientWidth + 4);
    const tamano = typeof ResizeObserver === 'function' ? new ResizeObserver(medir) : null;
    tamano?.observe(el);
    medir();
    const visto = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([e]) => setALaVista(e.isIntersecting), { threshold: 0.4 }) : null;
    visto?.observe(el);
    return () => { tamano?.disconnect(); visto?.disconnect(); };
  }, [reels.length]);

  const andando = !pausado && !encima && aLaVista && !cabenTodos && abierto == null;
  useEffect(() => {
    if (!andando) return undefined;
    const t = window.setTimeout(() => { if (!document.hidden) mover(cual + 1); }, CADA_MS);
    return () => window.clearTimeout(t);
  }, [andando, cual, mover]);

  if (!reels.length) return null;
  const alDeslizar = (e) => {
    const el = e.currentTarget;
    const base = el.children[0].offsetLeft;
    const cerca = [...el.children].reduce((mejor, c, i) => (Math.abs(c.offsetLeft - base - el.scrollLeft) < Math.abs(el.children[mejor].offsetLeft - base - el.scrollLeft) ? i : mejor), 0);
    setCual(cerca);
  };
  const de = ({ negocio: n }) => (n && NEGOCIO[n.perfil]
    ? { nombre: n.nombre, logo: resolveMediaUrl(n.fotoUrl), boton: NEGOCIO[n.perfil].boton, alTocar: () => ir(NEGOCIO[n.perfil].a(n)) }
    : { nombre: 'RepuesTop', logo: '/icon-192.png', boton: 'Buscar repuestos', alTocar: () => ir(ROUTES.catalog) });

  return (
    <section className="rf" aria-labelledby="rf-titulo" onMouseEnter={() => setEncima(true)} onMouseLeave={() => setEncima(false)}
      onFocus={() => setEncima(true)} onBlur={() => setEncima(false)} onTouchStart={() => setPausado(true)}>
      <header>
        <h2 id="rf-titulo" className="hb-titulo">Reels de la <span>comunidad</span></h2>
        {!cabenTodos && (
          <div>
            <button type="button" onClick={() => setPausado((p) => !p)} aria-label={pausado ? 'Que avance solo' : 'Detener el avance'}>{pausado ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}</button>
            <button type="button" onClick={() => mover(cual - 1)} aria-label="Reel anterior"><ArrowLeft size={20} aria-hidden="true" /></button>
            <button type="button" onClick={() => mover(cual + 1)} aria-label="Reel siguiente"><ArrowRight size={20} aria-hidden="true" /></button>
          </div>
        )}
      </header>
      <ul ref={fila} onScroll={alDeslizar}>
        {reels.map((r, i) => {
          const d = de(r);
          const palabra = r.negocio && NEGOCIO[r.negocio.perfil]?.palabra;
          return (
            <li key={r.id}>
              <button type="button" className={`rf-reel ${palabra ? 'is-pagado' : ''}`} onClick={() => setAbierto(i)} aria-label={`Ver el reel ${r.titulo}, de ${d.nombre}${palabra ? `. ${palabra}` : ''}`}>
                <img src={resolveMediaUrl(r.imagenUrl)} alt="" loading="lazy" />
                {palabra && <em title="Paga por aparecer aquí"><Megaphone size={13} aria-hidden="true" /> {palabra}</em>}
                <i><Play size={22} fill="currentColor" aria-hidden="true" /></i>
                <span>{d.logo ? <img src={d.logo} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <u>{(d.nombre || 'R')[0].toUpperCase()}</u>}<b>{d.nombre}<small>{r.titulo}</small></b></span>
              </button>
            </li>
          );
        })}
      </ul>
      {!cabenTodos && <p className="rf-puntos" aria-hidden="true">{reels.map((r, i) => <i key={r.id} className={i === cual ? 'is-aqui' : ''} />)}</p>}
      {abierto != null && reels[abierto] && <VisorReels reels={reels} desde={abierto} de={de} onCerrar={() => setAbierto(null)} />}
    </section>
  );
}
