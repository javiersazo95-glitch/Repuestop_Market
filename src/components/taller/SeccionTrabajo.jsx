import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check, ChevronRight, Minus, Plus, ShoppingCart, Trash2, Wrench, X } from 'lucide-react';
import { piezaDe, zonasDelVehiculo } from '../../utils/garage/piezas';
import { cambiarPieza, COMPRAR, INSTALADA, listasDeTrabajo, marcarPieza, piezasParaElAuto, puedePedirRepuestos, TOPE } from '../../utils/trabajoTaller';
import { ICONO_ZONA, iconoPieza } from '../garage/iconos';
import { Aviso, Cargando } from '../vista';

const Auto3D = lazy(() => import('../garage/Auto3D'));
const FRASE = { [INSTALADA]: 'Instalada', [COMPRAR]: 'Por comprar' };

function Cantidad({ valor, nombre, onCambiar }) {
  return (
    <span className="mt-cantidad" role="group" aria-label={`Cuántas: ${nombre}`}>
      <button type="button" aria-label="Una menos" disabled={valor <= 1} onClick={() => onCambiar(valor - 1)}><Minus size={16} aria-hidden="true" /></button>
      <b aria-live="polite">{valor}</b>
      <button type="button" aria-label="Una más" disabled={valor >= 99} onClick={() => onCambiar(valor + 1)}><Plus size={16} aria-hidden="true" /></button>
    </span>
  );
}

/** «La instalé» y «Hay que comprarla»: se elige una, y tocarla otra vez la quita. */
function Marcar({ hecho, nombre, conCompra, onMarcar }) {
  return (
    <span className="mt-marcar" role="group" aria-label={nombre}>
      <button type="button" className="es-instalada" aria-pressed={hecho === INSTALADA} onClick={() => onMarcar(INSTALADA)}><Wrench size={17} aria-hidden="true" /> La instalé</button>
      {conCompra && <button type="button" className="es-comprar" aria-pressed={hecho === COMPRAR} onClick={() => onMarcar(COMPRAR)}><ShoppingCart size={17} aria-hidden="true" /> Hay que comprarla</button>}
    </span>
  );
}

function Pieza({ pieza, marca, conCompra, onMarcar, onCambiar }) {
  const Icono = iconoPieza(pieza.codigo);
  return (
    <article className={`mt-pieza ${marca ? `es-${marca.hecho}` : ''}`}>
      <i><Icono size={24} aria-hidden="true" /></i>
      <div><strong>{pieza.nombre}</strong><small>{piezaDe(pieza.codigo).queHace}</small></div>
      <Marcar hecho={marca?.hecho} nombre={pieza.nombre} conCompra={conCompra} onMarcar={onMarcar} />
      {marca?.hecho === COMPRAR && (
        <div className="mt-pieza-mas">
          <Cantidad valor={marca.cantidad} nombre={pieza.nombre} onCambiar={(cantidad) => onCambiar({ cantidad })} />
          <label className="vp-campo"><span className="vp-solo-lector">Detalle para comprar {pieza.nombre}</span><input value={marca.nota} maxLength={TOPE.nota} placeholder="Medida, marca o lado (si importa)" onChange={(e) => onCambiar({ nota: e.target.value })} /></label>
        </div>
      )}
    </article>
  );
}

function OtraPieza({ conCompra, onAgregar }) {
  const [nombre, setNombre] = useState('');
  const agregar = (hecho) => { if (nombre.trim()) { onAgregar(nombre.trim(), hecho); setNombre(''); } };
  return (
    <form className="mt-otra" onSubmit={(e) => { e.preventDefault(); agregar(INSTALADA); }}>
      <label className="vp-campo"><span>¿Fue otra pieza?</span><input value={nombre} maxLength={TOPE.pieza} placeholder="Ej. kit de embrague, alternador" onChange={(e) => setNombre(e.target.value)} /></label>
      <button type="submit" className="vp-boton is-suave" disabled={!nombre.trim()}><Wrench size={17} aria-hidden="true" /> La instalé</button>
      {conCompra && <button type="button" className="vp-boton is-suave" disabled={!nombre.trim()} onClick={() => agregar(COMPRAR)}><ShoppingCart size={17} aria-hidden="true" /> Hay que comprarla</button>}
    </form>
  );
}

/** El auto en 3D como mesa de trabajo: se toca una zona, se elige la pieza y se marca qué pasó con ella. */
export default function SeccionTrabajo({ cita, auto, catalogo, borrador, cambiar, cargando }) {
  const [parametros, setParametros] = useSearchParams();
  const [aviso, setAviso] = useState(null);
  const lado = useRef(null);
  const conCompra = puedePedirRepuestos(cita);
  const zonas = useMemo(() => zonasDelVehiculo(piezasParaElAuto(borrador, catalogo)), [borrador, catalogo]);
  const zona = zonas.find((z) => z.zona.id === parametros.get('zona')) || null;
  const { instaladas, porComprar } = listasDeTrabajo(borrador, catalogo);

  useEffect(() => {
    if (!aviso) return undefined;
    const fin = setTimeout(() => setAviso(null), 2600);
    return () => clearTimeout(fin);
  }, [aviso]);

  const elegir = (id) => {
    setParametros((p) => { if (id) p.set('zona', id); else p.delete('zona'); return p; }, { replace: true, preventScrollReset: true });
    if (id && window.innerWidth < 900) setTimeout(() => lado.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };
  const marcar = (pieza, hecho) => {
    const nuevo = marcarPieza(borrador, pieza.codigo, hecho);
    cambiar(nuevo);
    setAviso(nuevo.piezas[pieza.codigo] ? { clave: Date.now(), hecho, texto: `${FRASE[hecho]}: ${pieza.nombre}` } : null);
  };
  const agregarOtra = (nombre, hecho) => {
    cambiar({ ...borrador, otras: [...borrador.otras, { id: `otra-${Date.now()}`, nombre, hecho, cantidad: 1, nota: '' }] });
    setAviso({ clave: Date.now(), hecho, texto: `${FRASE[hecho]}: ${nombre}` });
  };
  const quitar = (p) => cambiar(p.codigo ? marcarPieza(borrador, p.codigo, p.hecho) : { ...borrador, otras: borrador.otras.filter((o) => o.id !== p.id) });
  const ordenadas = zona ? catalogo.filter((c) => zona.mantenciones.some((m) => m.codigo === c.codigo)) : [];

  return (
    <>
      <div className="ga-inspeccion mt-trabajo">
        <div className="ga-inspeccion-auto">
          <Suspense fallback={<div className="ga-3d" />}><Auto3D auto={auto} zonas={zonas} zona={zona?.zona.id} onZona={elegir} rotulos={{ OK: 'instalada', TOCA: 'hay que comprarla', SIN_DATO: 'sin marcar' }} /></Suspense>
          {aviso && <span key={aviso.clave} className={`mt-celebra es-${aviso.hecho}`} role="status"><Check size={18} aria-hidden="true" /> {aviso.texto}</span>}
        </div>
        <div className="ga-inspeccion-lado" ref={lado}>
          {cargando ? <Cargando filas={3} texto="Cargando las piezas" /> : zona ? (
            <section className="mt-zona" key={zona.zona.id}>
              <header><button type="button" className="vp-enlace" onClick={() => elegir(null)}><ArrowLeft size={17} aria-hidden="true" /> Todas las zonas</button><h3>{zona.zona.nombre}</h3></header>
              {ordenadas.map((p) => <Pieza key={p.codigo} pieza={p} marca={borrador.piezas[p.codigo]} conCompra={conCompra} onMarcar={(h) => marcar(p, h)} onCambiar={(c) => cambiar(cambiarPieza(borrador, p.codigo, c))} />)}
            </section>
          ) : (
            <section className="mt-zona">
              <header><h3>¿En qué zona trabajaste?</h3></header>
              {zonas.length === 0 && <Aviso tono="ambar">No pudimos cargar las piezas. Escribe abajo lo que hiciste.</Aviso>}
              <div className="mt-zonas">{zonas.map((z) => {
                const Icono = ICONO_ZONA[z.zona.id];
                const marcadas = z.mantenciones.filter((m) => borrador.piezas[m.codigo]).length;
                return <button key={z.zona.id} type="button" className={marcadas ? 'is-con' : ''} onClick={() => elegir(z.zona.id)}><i><Icono size={22} aria-hidden="true" /></i><span><strong>{z.zona.nombre}</strong><small>{z.mantenciones.map((m) => m.nombre).join(', ')}</small></span>{marcadas > 0 ? <b>{marcadas}</b> : <ChevronRight size={18} aria-hidden="true" />}</button>;
              })}</div>
            </section>
          )}
          <OtraPieza conCompra={conCompra} onAgregar={agregarOtra} />
        </div>
      </div>
      <section className="mt-bandeja" aria-label="Lo que llevas marcado">
        {[[INSTALADA, 'Instaladas', instaladas, Wrench, 'Aún no marcas ninguna.'], conCompra && [COMPRAR, 'Por comprar', porComprar, ShoppingCart, 'Nada por comprar.']].filter(Boolean).map(([hecho, titulo, lista, Icono, vacio]) => (
          <div key={hecho} className={`es-${hecho}`}>
            <h3><Icono size={19} aria-hidden="true" /> {titulo} <b>{lista.length}</b></h3>
            {lista.length === 0 ? <p>{vacio}</p> : <ul>{lista.map((p) => <li key={p.codigo || p.id}><span>{p.cantidad > 1 && `${p.cantidad} × `}{p.nombre}</span><button type="button" onClick={() => quitar(p)} aria-label={`Quitar ${p.nombre}`}><X size={16} aria-hidden="true" /></button></li>)}</ul>}
          </div>
        ))}
        {(instaladas.length > 0 || porComprar.length > 0) && <button type="button" className="vp-enlace is-peligro" onClick={() => cambiar({ ...borrador, piezas: {}, otras: [] })}><Trash2 size={16} aria-hidden="true" /> Quitar todas</button>}
      </section>
      {instaladas.length > 0 && porComprar.length > 0 && <Aviso tono="ambar" titulo="Esta visita quedará como diagnóstico">Tu cliente recibe la lista de compras y ve escrito lo que ya instalaste. Esas piezas entran al historial de su auto cuando cierres la cita del arreglo.</Aviso>}
      {!conCompra && cita.stage === 'ARREGLO' && cita.diagnosis?.items?.length > 0 && <Aviso tono="azul" titulo="Es la cita del arreglo">Ya marcamos los repuestos que tu cliente consiguió. Quita los que no hayas usado y suma los que pusiste tú.</Aviso>}
    </>
  );
}
