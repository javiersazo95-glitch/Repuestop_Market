import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { AlertTriangle, BadgeCheck, ClipboardList, NotebookPen, Package, PenLine, Plus, ShoppingBag, Wrench } from 'lucide-react';
import { productPath, workshopPath } from '../../routes/paths';
import { resolveMediaUrl } from '../../services/api';
import { crearRegistro, listarRegistros, obtenerDeclaracion, REGISTROS_POR_PAGINA } from '../../services/garageApi';
import { ARREGLOS_COMUNES, hayDeclaracion, OPCIONES_HACE, PREGUNTAS_DECLARACION, respondidas, validarArreglo } from '../../utils/garage/declaracion';
import { formatCLP } from '../../utils/garage/base';
import { formatKm, mesAnioLabel } from '../../utils/garage/garage';
import { Aviso, Cargando, ErrorVista, FotoVista, HojaVista, SinResultados, Vacio } from '../vista';
import { AYUDA_HISTORIAL } from '../../utils/garage/ayudas';
import { Ayuda, conPuntos, K, MarcoAuto, mensajeDe, Opciones, Pestanas, plural, soloDigitos, useAccion, useRefrescar } from './comun';
import { HojaDeclaracion, LoDeclarado } from './Declaracion';
import { fechaHaceMeses } from './Hojas';

const TIPOS = {
  MANTENCION: ['Mantención', Wrench, 'verde'], REPARACION: ['Arreglo', Wrench, 'azul'], COMPRA_REPUESTO: ['Compra', ShoppingBag, 'morado'], FALLA: ['Falla', AlertTriangle, 'rojo'], NOTA: ['Nota', NotebookPen, 'gris'],
};
const FILTROS = [{ id: 'todo', texto: 'Todo' }, { id: 'taller', texto: 'De talleres' }, { id: 'mio', texto: 'Anotado por ti' }, { id: 'fallas', texto: 'Fallas' }];
const pasa = { todo: () => true, taller: (r) => r.verificado, mio: (r) => !r.verificado && r.tipo !== 'FALLA', fallas: (r) => r.tipo === 'FALLA' };

/** Una línea de la historia del auto. */
export function Registro({ registro: r, nombres, invitado }) {
  const [tipo, Icono, tono] = TIPOS[r.tipo] || TIPOS.NOTA;
  const piezas = r.piezasCompradas?.length ? r.piezasCompradas : r.repuestos || [];
  const cambios = (r.itemsMantencion || []).map((c) => nombres?.get(c)).filter(Boolean);
  return (
    <li className={`ga-registro is-${tono}`}>
      <i><Icono size={20} aria-hidden="true" /></i>
      <article>
        <header><div><small>{[tipo, mesAnioLabel(r.fecha), r.km != null && formatKm(r.km)].filter(Boolean).join(' · ')}</small><h4>{r.titulo}</h4></div>
          {r.costo != null && !invitado && <b>{formatCLP(r.costo)}</b>}</header>
        {r.tallerNombre && <p className="ga-registro-taller"><BadgeCheck size={18} aria-hidden="true" /> {r.tallerId ? <Link to={workshopPath(r.tallerId)}>{r.tallerNombre}</Link> : r.tallerNombre}{r.verificado && <em>Verificado por el taller</em>}</p>}
        {r.diagnostico && <p><strong>Lo que encontró:</strong> {r.diagnostico}</p>}
        {r.detalle && <p>{r.detalle}</p>}
        {r.observaciones && <p><strong>Recomendó:</strong> {r.observaciones}</p>}
        {cambios.length > 0 && <div className="vp-etiquetas">{cambios.map((c) => <span key={c}>{c}</span>)}</div>}
        {piezas.length > 0 && (
          <ul className="ga-registro-piezas">{piezas.map((p, i) => {
            const cuerpo = <><span><FotoVista src={resolveMediaUrl(p.imagenUrl)} icono={Package} /></span><div><strong>{p.nombre}</strong><small>{[p.cantidad > 1 && `${p.cantidad} unidades`, p.tienda].filter(Boolean).join(' · ')}</small></div></>;
            return <li key={i}>{p.productoId ? <Link to={productPath({ id: p.productoId, titulo: p.nombre })}>{cuerpo}</Link> : cuerpo}</li>;
          })}</ul>
        )}
      </article>
    </li>
  );
}

function HojaRegistro({ id, mantenciones, onCerrar }) {
  const refrescar = useRefrescar();
  const [que, setQue] = useState('REPARACION');
  const [datos, setDatos] = useState({ titulo: '', meses: '', costo: '', km: '', detalle: '', items: [] });
  const { ocupado, error, correr, setError } = useAccion();
  const poner = (cambio) => { setDatos({ ...datos, ...cambio }); setError(''); };
  const nota = que === 'NOTA';
  const enviar = (e) => {
    e.preventDefault();
    const items = datos.items;
    const titulo = datos.titulo.trim() || (que === 'MANTENCION' && items.length ? mantenciones.filter((m) => items.includes(m.codigo)).map((m) => m.nombre).join(', ').slice(0, 120) : '');
    if (que === 'MANTENCION' && !items.length) { setError('Elige al menos una pieza.'); return; }
    const falta = nota ? (titulo.length < 3 && 'Escribe de qué es la nota.') : validarArreglo({ ...datos, titulo });
    if (falta) { setError(falta); return; }
    correr(async () => {
      await crearRegistro(id, {
        tipo: que, titulo, detalle: datos.detalle.trim() || null, fecha: fechaHaceMeses(nota ? 0 : Number(datos.meses)),
        km: datos.km ? Number(soloDigitos(datos.km)) : null, costo: datos.costo ? Number(soloDigitos(datos.costo)) : null, itemsMantencion: que === 'MANTENCION' ? items : null,
      });
      await refrescar(id);
      onCerrar();
    });
  };
  return (
    <HojaVista titulo="Anotar en el historial" bajada="Lo que le hiciste a tu auto, aunque haya sido hace años." fijo={ocupado} onCerrar={onCerrar}
      pie={<><button type="button" className="vp-boton is-suave" onClick={onCerrar} disabled={ocupado}>Cancelar</button><button type="submit" form="ga-registro" className="vp-boton" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar'}</button></>}>
      <form id="ga-registro" className="ga-formulario" onSubmit={enviar}>
        <Opciones titulo="Qué quieres anotar" columnas="tres" valor={que} onCambiar={(v) => { setQue(v); setError(''); }} opciones={[{ valor: 'REPARACION', label: 'Un arreglo' }, { valor: 'MANTENCION', label: 'Una mantención' }, { valor: 'NOTA', label: 'Una nota' }]} />
        {que === 'REPARACION' && <div className="ga-chips" role="group" aria-label="Arreglos frecuentes">{ARREGLOS_COMUNES.map((a) => <button key={a.titulo} type="button" className="vp-chip" aria-pressed={datos.titulo === a.titulo} onClick={() => poner({ titulo: a.titulo })}>{a.titulo}</button>)}</div>}
        {que === 'MANTENCION' && <div className="ga-chips" role="group" aria-label="Qué le cambiaron">{mantenciones.map((m) => <button key={m.codigo} type="button" className="vp-chip" aria-pressed={datos.items.includes(m.codigo)} onClick={() => poner({ items: datos.items.includes(m.codigo) ? datos.items.filter((c) => c !== m.codigo) : [...datos.items, m.codigo] })}>{m.nombre}</button>)}</div>}
        <label className="vp-campo"><span>{nota ? 'De qué es la nota' : que === 'MANTENCION' ? 'Ponle un nombre (si quieres)' : 'Qué arreglo se hizo'}</span><input value={datos.titulo} maxLength={120} onChange={(e) => poner({ titulo: e.target.value })} placeholder={nota ? 'Ruido al frenar' : 'Cambio de embrague'} /></label>
        {!nota && <div><p className="ga-rotulo">¿Hace cuánto?</p><Opciones titulo="Hace cuánto" columnas="tres" opciones={OPCIONES_HACE.map((o) => ({ label: o.label, valor: o.value }))} valor={datos.meses} onCambiar={(v) => poner({ meses: v })} /></div>}
        {!nota && <div className="vp-campos"><label className="vp-campo"><span>Cuánto costó (si quieres)</span><input inputMode="numeric" value={datos.costo} onChange={(e) => poner({ costo: conPuntos(e.target.value) })} placeholder="$" /></label><label className="vp-campo"><span>Kilometraje (si lo sabes)</span><input inputMode="numeric" value={datos.km} onChange={(e) => poner({ km: conPuntos(e.target.value) })} /></label></div>}
        <label className="vp-campo"><span>Detalles</span><textarea value={datos.detalle} maxLength={1000} onChange={(e) => poner({ detalle: e.target.value })} /></label>
        {error && <Aviso tono="rojo">{error}</Aviso>}
      </form>
    </HojaVista>
  );
}

function Linea({ id, mantenciones, anotando, setAnotando }) {
  const [filtro, setFiltro] = useState('todo');
  const [contando, setContando] = useState(false);
  const nombres = useMemo(() => new Map(mantenciones.map((m) => [m.codigo, m.nombre])), [mantenciones]);
  const declaracion = useQuery({ queryKey: K.de(id, 'declaracion'), queryFn: () => obtenerDeclaracion(id) });
  const { data, error, isPending, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: K.de(id, 'registros'), queryFn: ({ pageParam }) => listarRegistros(id, pageParam), initialPageParam: 0,
    getNextPageParam: (ultima, paginas) => (ultima.length === REGISTROS_POR_PAGINA ? paginas.length : undefined),
  });
  const registros = data?.pages.flat() || [];
  const lista = registros.filter(pasa[filtro]);
  const anios = [...new Set(lista.map((r) => r.fecha.slice(0, 4)))];
  const contadas = respondidas(declaracion.data);
  return (
    <div className="ga-con-lado">
      <section className="vp-caja">
        <header><h3>Lo que tú cuentas de él</h3><button type="button" className="vp-enlace" disabled={!declaracion.data} onClick={() => setContando(true)}><PenLine size={17} aria-hidden="true" /> {contadas ? 'Cambiar' : 'Contar'}</button></header>
        {hayDeclaracion(declaracion.data) ? <LoDeclarado declaracion={declaracion.data} /> : <p className="ga-apoyo">Dueños, choques, dónde duerme… {plural(PREGUNTAS_DECLARACION.length, 'pregunta corta', 'preguntas cortas')} que le dan confianza a quien lo mire.</p>}
      </section>
      <section className="ga-historia">
        <Pestanas etiqueta="Ver del historial" activa={filtro} onElegir={setFiltro} items={FILTROS} />
        {isPending ? <Cargando /> : error && !data ? <ErrorVista onReintentar={refetch}>{mensajeDe(error)}</ErrorVista> : registros.length === 0 ? (
          <Vacio icono={ClipboardList} titulo="Aquí empieza su historia" accion={<button type="button" className="vp-boton" onClick={() => setAnotando(true)}><Plus size={18} aria-hidden="true" /> Anotar lo primero</button>}>Anota un arreglo o una mantención. Lo que haga un taller de RepuesTop se agrega solo.</Vacio>
        ) : lista.length === 0 ? <SinResultados que="registros así" onLimpiar={() => setFiltro('todo')} /> : anios.map((a) => (
          <section key={a} className="ga-anio"><h3>{a}</h3><ol>{lista.filter((r) => r.fecha.startsWith(a)).map((r) => <Registro key={r.id} registro={r} nombres={nombres} />)}</ol></section>
        ))}
        {hasNextPage && <button type="button" className="vp-boton is-suave" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>{isFetchingNextPage ? 'Cargando…' : 'Ver más antiguos'}</button>}
      </section>
      {anotando && <HojaRegistro id={id} mantenciones={mantenciones} onCerrar={() => setAnotando(false)} />}
      {contando && <HojaDeclaracion id={id} declaracion={declaracion.data} onCerrar={() => setContando(false)} />}
    </div>
  );
}

export default function Historial({ id }) {
  const [anotando, setAnotando] = useState(false);
  return (
    <MarcoAuto id={id} vista="historial" icono={ClipboardList} titulo="Historial del auto" bajada="Todo lo que se le ha hecho, del más nuevo al más antiguo."
      accion={() => <span className="ga-accion-ayuda"><Ayuda seccion="historial" titulo="El historial de tu auto" parrafos={AYUDA_HISTORIAL} /><button type="button" className="vp-boton" onClick={() => setAnotando(true)}><Plus size={18} aria-hidden="true" /> Anotar algo</button></span>}
      consejo={{ texto: 'Lo que registra un taller queda verificado. Lo tuyo también suma: un auto con historia se vende mejor.' }}>
      {({ mantenciones }) => <Linea {...{ id, mantenciones, anotando, setAnotando }} />}
    </MarcoAuto>
  );
}
