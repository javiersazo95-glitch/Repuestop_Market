import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Info, ThumbsDown, ThumbsUp } from 'lucide-react';
import { garagePath, profilePath } from '../../routes/paths';
import { enviarFeedbackGarage, listarGarage, obtenerGarageVehiculo } from '../../services/garageApi';
import { formatKm, patenteVisual, vehiculoTitulo } from '../../utils/garage/garage';
import { Aviso, Cargando, ErrorVista, HojaVista, VistaPerfil } from '../vista';
import FotoAuto from './FotoAuto';
import '../../styles/garage.css';
import '../../styles/garage-paridad.css';

export const K = {
  lista: ['garage', 'lista'],
  principal: ['garage', 'principal'],
  auto: (id) => ['garage', 'auto', Number(id)],
  de: (id, que) => ['garage', 'auto', Number(id), que],
  solicitudes: ['garage', 'solicitudes'],
  guardado: (ids) => ['garage', 'guardado', ...ids],
};

export const useGarage = () => useQuery({ queryKey: K.lista, queryFn: listarGarage });
/** `deLista`: solo sus datos, tomados de la lista. Entregarlo o decidir quién lo ve no pide el plan Garage, y su ficha sí. */
export function useAuto(id, deLista = false) {
  const ficha = useQuery({ queryKey: K.auto(id), queryFn: () => obtenerGarageVehiculo(id), enabled: !deLista && Number.isFinite(id) });
  const lista = useQuery({ queryKey: K.lista, queryFn: listarGarage, enabled: deLista });
  if (!deLista) return ficha;
  const vehiculo = lista.data?.find((a) => a.id === id);
  return { data: vehiculo && { vehiculo }, error: lista.data ? new Error('No encontramos este auto en tu Garage.') : lista.error, isPending: lista.isPending, refetch: lista.refetch };
}

/** Tras cambiar un auto: deja su detalle nuevo (si el servidor lo mandó) y vuelve a pedir todo lo que depende de él. */
export function useRefrescar() {
  const cache = useQueryClient();
  return useCallback((id, detalle) => {
    if (detalle?.vehiculo) cache.setQueryData(K.auto(id), detalle);
    cache.invalidateQueries({ queryKey: K.lista });
    return cache.invalidateQueries({ queryKey: K.auto(id) });
  }, [cache]);
}

/** Corre algo que habla con el servidor: si está ocupado y qué falló, en palabras. `correr` devuelve true si resultó. */
export function useAccion() {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const correr = useCallback(async (fn) => {
    setOcupado(true);
    setError('');
    try { await fn(); return true; } catch (e) { setError(e?.message || 'No pudimos hacerlo. Inténtalo otra vez.'); return false; } finally { setOcupado(false); }
  }, []);
  return { ocupado, error, correr, setError };
}

export const mensajeDe = (error) => error?.message || 'Inténtalo otra vez en un momento.';

export function Volver({ a, children }) {
  return <Link className="ga-volver" to={a}><ArrowLeft size={18} aria-hidden="true" /> {children}</Link>;
}

/** La patente como se ve en el auto. */
export function Placa({ patente, grande }) {
  return <span className={`ga-placa ${grande ? 'is-grande' : ''}`} aria-label={`Patente ${patente}`}><b aria-hidden="true">{patenteVisual(patente || '')}</b><small aria-hidden="true">CHILE</small></span>;
}

/** Un auto en una línea: foto, nombre y lo que se sepa de él. */
export function AutoLinea({ auto, children, detalle }) {
  return (
    <div className="ga-auto-linea">
      <FotoAuto auto={auto} alt="" />
      <div>
        <strong>{vehiculoTitulo({ alias: auto.alias ?? null, marca: auto.marca, modelo: auto.modelo })}</strong>
        <span>{detalle ?? [auto.patente, auto.anio, auto.kmActual != null && formatKm(auto.kmActual)].filter(Boolean).join(' · ')}</span>
      </div>
      {children}
    </div>
  );
}

/** Opciones a la vista: se elige una. `opciones`: { valor, label, detalle }. */
export function Opciones({ titulo, opciones, valor, onCambiar, columnas, mal, deshabilitado }) {
  return (
    <div className={`ga-opciones ${columnas ? `es-${columnas}` : ''} ${mal ? 'esta-mal' : ''}`} role="group" aria-label={titulo}>
      {opciones.map((o) => (
        <button key={String(o.valor)} type="button" aria-pressed={valor === o.valor} disabled={deshabilitado} onClick={() => onCambiar(o.valor)}>
          {o.label}{o.detalle && <small>{o.detalle}</small>}
        </button>
      ))}
    </div>
  );
}

/** Pestañas (todas a la vista, con cuántos hay pendientes). `items`: { id, texto, cuantos }. */
export function Pestanas({ items, activa, onElegir, etiqueta }) {
  return (
    <div className="vp-pestanas" role="tablist" aria-label={etiqueta}>
      {items.filter(Boolean).map((p) => (
        <button key={p.id} type="button" role="tab" aria-selected={activa === p.id} onClick={() => onElegir(p.id)}>{p.texto}{p.cuantos > 0 && <b>{p.cuantos}</b>}</button>
      ))}
    </div>
  );
}

/** El marco de cada función de un auto: volver a su ficha, Repuestín, título y lo propio de la función con el auto ya cargado. */
export function MarcoAuto({ id, vista, deLista, children, ...marco }) {
  const { data, error, isPending, refetch } = useAuto(id, deLista);
  const ir = useNavigate();
  const de = (valor) => (typeof valor === 'function' ? (data ? valor(data) : undefined) : valor);
  // Un consejo puede llevar a otra vista con `a` (la ruta) en vez de `alTocar`.
  const conRuta = (c) => (c?.a ? { ...c, alTocar: () => ir(c.a) } : c);
  return (
    <VistaPerfil vista={`garage_${vista}`} perfil="buyer" {...marco} consejo={conRuta(de(marco.consejo))} accion={de(marco.accion)} bajada={de(marco.bajada) || 'Cargando tu auto…'} className={`ga ${marco.className || ''}`}>
      <Volver a={garagePath(id)}>{data ? vehiculoTitulo(data.vehiculo) : 'Mi auto'}</Volver>
      {isPending ? <Cargando /> : !data ? <AutoNoEsta error={error} onReintentar={refetch} /> : children(data)}
    </VistaPerfil>
  );
}

export function AutoNoEsta({ error, onReintentar }) {
  const ir = useNavigate();
  return (
    <>
      <ErrorVista titulo="No pudimos abrir este auto" onReintentar={onReintentar}>{mensajeDe(error)}</ErrorVista>
      <button type="button" className="vp-enlace" onClick={() => ir(profilePath('garage'))}>Ir a mi Garage</button>
    </>
  );
}

/** Copia un texto y lo avisa por un momento. */
export function useCopiar() {
  const [copiado, setCopiado] = useState('');
  useEffect(() => {
    if (!copiado) return undefined;
    const fin = setTimeout(() => setCopiado(''), 2400);
    return () => clearTimeout(fin);
  }, [copiado]);
  return [copiado, async (texto, que = 'texto') => { try { await navigator.clipboard.writeText(texto); setCopiado(que); } catch { setCopiado(''); } }];
}

export const soloDigitos = (texto) => String(texto ?? '').replace(/\D/g, '');
export const conPuntos = (texto) => { const d = soloDigitos(texto).slice(0, 9); return d ? Number(d).toLocaleString('es-CL') : ''; };
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** Botón «i»: explica una función en simple y pregunta si sirvió; la opinión llega al equipo (igual que en el celular). */
export function Ayuda({ seccion, titulo, parrafos }) {
  const [abierta, setAbierta] = useState(false);
  const [util, setUtil] = useState(null);
  const [comentario, setComentario] = useState('');
  const [enviado, setEnviado] = useState(false);
  const { ocupado, error, correr } = useAccion();
  const enviar = async () => { if (await correr(() => enviarFeedbackGarage(seccion, util, comentario))) setEnviado(true); };
  return (
    <>
      <button type="button" className="ga-ayuda" aria-label={`Qué es: ${titulo}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setAbierta(true); }}><Info size={18} aria-hidden="true" /></button>
      {abierta && (
        <HojaVista titulo={titulo} fijo={ocupado} onCerrar={() => setAbierta(false)}>
          <div className="ga-formulario">
            {parrafos.map((p) => <p key={p} className="ga-apoyo">{p}</p>)}
            <section className="ga-opinion" aria-label="Tu opinión">
              {enviado ? <p role="status"><strong>¡Gracias! Leemos cada opinión para mejorar el Garage.</strong></p> : (
                <>
                  <p className="ga-rotulo">¿Te sirve esta función?</p>
                  <div className="ga-botones">{[[true, ThumbsUp, 'Sí'], [false, ThumbsDown, 'No mucho']].map(([v, Icono, texto]) => <button key={texto} type="button" className="vp-chip" aria-pressed={util === v} onClick={() => setUtil(v)}><Icono size={17} aria-hidden="true" /> {texto}</button>)}</div>
                  <label className="vp-campo"><span>Cuéntanos qué mejorarías (opcional)</span><textarea value={comentario} onChange={(e) => setComentario(e.target.value)} maxLength={1000} /></label>
                  {error && <Aviso tono="rojo">{error}</Aviso>}
                  <button type="button" className="vp-boton" disabled={ocupado || (util == null && !comentario.trim())} onClick={enviar}>{ocupado ? 'Enviando…' : 'Enviar opinión'}</button>
                </>
              )}
            </section>
          </div>
        </HojaVista>
      )}
    </>
  );
}
