import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { garagePath, profilePath } from '../../../routes/paths';
import { marcarPrincipal, obtenerPrincipal } from '../../../services/garageApi';
import { formatKm, proximaCorta, vehiculoTitulo } from '../../../utils/garage/garage';
import { useAutosEnPausa } from '../../../hooks/usePlanGarage';
import { K, useGarage } from '../../garage/comun';
import FotoAuto from '../../garage/FotoAuto';
import { Ico, Txt } from '../ui';
import { Patente } from './comunes';

/** El selector a pantalla completa: el auto elegido al centro bajo un foco y los otros a los lados. Se pasa deslizando o con las flechas. */
function Elegir({ autos, actual, principal, onUsar, onPrincipal, onCerrar }) {
  const inicial = Math.max(0, autos.findIndex((a) => a.id === actual));
  const [i, setI] = useState(inicial);
  const pista = useRef(null);
  const caja = useRef(null);
  const cerrar = useRef(onCerrar);
  cerrar.current = onCerrar;
  const ancho = () => pista.current.firstElementChild.offsetWidth;
  const ir = (n) => pista.current.scrollTo({ left: n * ancho(), behavior: 'smooth' });
  useEffect(() => {
    const antes = document.activeElement;
    pista.current.scrollLeft = inicial * ancho();
    caja.current.focus();
    const tecla = (e) => { if (e.key === 'Escape') cerrar.current(); };
    document.addEventListener('keydown', tecla);
    document.body.classList.add('vp-hoja-abierta');
    return () => { document.removeEventListener('keydown', tecla); document.body.classList.remove('vp-hoja-abierta'); antes?.focus?.(); };
  }, [inicial]);
  const auto = autos[i] || autos[0];
  const oro = auto.id === principal;
  const enPausa = useAutosEnPausa().includes(auto.id);
  const cifras = [auto.kmActual != null && [formatKm(auto.kmActual).replace(/ km$/, ''), 'km'], auto.saludPuntaje != null && [auto.saludPuntaje, 'salud'], [proximaCorta(auto.proxima), 'mantención']].filter(Boolean);
  return createPortal(
    <section className={`ap ag-elegir ${oro ? 'es-oro' : ''}`} role="dialog" aria-modal="true" aria-label="Elige tu auto" tabIndex={-1} ref={caja}>
      <header><button type="button" onClick={onCerrar} aria-label="Cerrar"><Ico n="close" s={32} /></button><div><Txt v="h2" c="inverse">Elige tu auto</Txt><Txt v="label">{i + 1} de {autos.length} · desliza</Txt></div></header>
      <div className="ag-elegir-pista">
        <div ref={pista} onScroll={(e) => { const n = Math.round(e.currentTarget.scrollLeft / ancho()); if (n !== i && autos[n]) setI(n); }}>
          {autos.map((a, n) => <button key={a.id} type="button" aria-current={n === i || undefined} aria-label={`${vehiculoTitulo(a)}, patente ${a.patente}`} onClick={() => ir(n)}><FotoAuto auto={a} alt="" /></button>)}
        </div>
        {i > 0 && <button type="button" className="es-antes" aria-label="Auto anterior" onClick={() => ir(i - 1)}><Ico n="chevron-back" s={24} /></button>}
        {i < autos.length - 1 && <button type="button" className="es-despues" aria-label="Auto siguiente" onClick={() => ir(i + 1)}><Ico n="chevron-forward" s={24} /></button>}
      </div>
      <div className="ag-elegir-datos" aria-live="polite">
        <Txt v="h1" as="h2" l={1} centro className="ag-elegir-nombre">{vehiculoTitulo(auto)}</Txt>
        <Txt v="caption">{[auto.alias && [auto.marca, auto.modelo].filter(Boolean).join(' '), auto.anio, enPausa && 'En pausa'].filter(Boolean).join(' · ')}</Txt>
        <Patente>{auto.patente}</Patente>
        <button type="button" className="ag-elegir-principal" disabled={oro} onClick={() => onPrincipal(auto.id)}><Ico n={oro ? 'star' : 'star-outline'} s={16} /> {oro ? 'Principal' : 'Hacer principal'}</button>
        <dl>{cifras.map(([valor, nombre]) => <div key={nombre}><dt>{nombre}</dt><dd>{valor}</dd></div>)}</dl>
        <p aria-hidden="true">{autos.map((a, n) => <i key={a.id} data-activo={n === i || undefined} />)}</p>
      </div>
      <footer><button type="button" onClick={() => onUsar(auto.id)}>Usar este auto</button><Link to={profilePath('garage')}>Ver todo mi Garage</Link></footer>
    </section>,
    document.body,
  );
}

/** «Cambiar» en la ficha: solo con dos o más autos. Las miniaturas dicen, sin texto, que hay más para elegir. */
export default function SelectorAuto({ id }) {
  const ir = useNavigate();
  const cache = useQueryClient();
  const { data: autos = [] } = useGarage();
  const elegido = useQuery({ queryKey: K.principal, queryFn: obtenerPrincipal });
  const [abierto, setAbierto] = useState(false);
  if (autos.length < 2) return null;
  const principal = autos.some((a) => a.id === elegido.data?.vehiculoId) ? elegido.data.vehiculoId : autos[0].id;
  return (
    <>
      <button type="button" className="ag-cambiar" aria-label="Cambiar de auto" onClick={() => setAbierto(true)}><span>{autos.filter((a) => a.id !== id).slice(0, 2).map((a) => <FotoAuto key={a.id} auto={a} alt="" />)}</span><Txt v="caption" w={700}>Cambiar</Txt><Ico n="chevron-forward" s={16} /></button>
      {abierto && <Elegir autos={autos} actual={id} principal={principal} onCerrar={() => setAbierto(false)} onUsar={(otro) => { setAbierto(false); if (otro !== id) ir(garagePath(otro), { replace: true }); }}
        onPrincipal={async (otro) => { const antes = elegido.data; cache.setQueryData(K.principal, { vehiculoId: otro }); try { await marcarPrincipal(otro); } catch { cache.setQueryData(K.principal, antes); } }} />}
    </>
  );
}
