import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Loader2, Package, Search, Wrench, X } from 'lucide-react';
import { getElegiblesTienditaApi, resolveMediaUrl } from '../../services/api';
import { isGenericProductImage } from '../../utils/genericImage';
import ChapaPrioridad from '../ChapaPrioridad';
import ProductTopBadge from '../ProductTopBadge';
import { dinero } from './catalogo';
import { ELEGIR, MAXIMO, ORDENES, paraQue } from './usoCompra';
import './elegir-uso.css';

function Foto({ item, tipo }) {
  const [falla, setFalla] = useState(false);
  const url = item.foto && !isGenericProductImage(item.foto) ? resolveMediaUrl(item.foto) : null;
  if (url && !falla) return <img src={url} alt="" loading="lazy" onError={() => setFalla(true)} />;
  return React.createElement(tipo === 'FALLA' ? Wrench : Package, { size: 26, 'aria-hidden': true });
}

/**
 * Elegir el repuesto, el encargo o la falla donde se usa una oferta, viendo cómo quedará: antes de pagar en la caja, o después si
 * lo elegido cerró. Lo que no sirve sale apagado y dice por qué. `valores`: lo elegido; con `cuantos` > 1 se van llenando casilleros.
 * `resumen`: lo que se paga. `children`: el botón para seguir.
 */
export default function ElegirUso({ oferta, tipo, valores = [], cuantos = 1, onElegir, vacio, titulo, resumen, idTitulo, children }) {
  const pide = ELEGIR[tipo];
  const esRepuesto = tipo === 'REPUESTO';
  const varios = cuantos > 1;
  const valor = valores[valores.length - 1];
  const lleno = varios && valores.length >= cuantos;
  const pregunta = titulo || (varios ? `¿Qué ${cuantos} repuestos quieres promocionar?` : pide.pide);
  const marcado = (o) => valores.some((v) => v.id === o.id);
  const tocar = (o) => onElegir(!varios ? [o] : marcado(o) ? valores.filter((v) => v.id !== o.id) : [...valores, o]);
  const [texto, setTexto] = useState('');
  const [busca, setBusca] = useState('');
  const [orden, setOrden] = useState('');
  useEffect(() => { const t = setTimeout(() => setBusca(texto.trim()), 350); return () => clearTimeout(t); }, [texto]);
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['tiendita', 'elegibles', oferta, tipo, busca, orden],
    queryFn: ({ signal }) => getElegiblesTienditaApi({ oferta, tipo, texto: busca, orden, signal }),
    // Siempre fresco: el stock y lo promocionado cambian, y de esto depende que se pueda pagar.
    staleTime: 0,
    placeholderData: (antes) => antes,
  });
  const lista = Array.isArray(data) ? data : [];

  let cuerpo;
  if (isPending) cuerpo = <p className="eu-nota"><Loader2 className="eu-gira" size={16} aria-hidden="true" /> Buscando tus opciones…</p>;
  else if (isError) cuerpo = <p className="eu-nota is-error">No pudimos cargar tus opciones. <button type="button" onClick={() => refetch()}>Reintentar</button></p>;
  else if (!lista.length) cuerpo = <p className="eu-nota">{busca ? 'No encontramos nada con esa búsqueda.' : (vacio || `${pide.vacio} Créalo primero y vuelve.`)}</p>;
  else {
    cuerpo = (
      <div className="eu-lista" role={varios ? 'group' : 'radiogroup'} aria-label={pregunta}>
        {lista.map((o) => {
          const elegido = marcado(o);
          return (
            <button key={o.id} type="button" role={varios ? 'checkbox' : 'radio'} aria-checked={elegido} disabled={Boolean(o.motivo) || (lleno && !elegido)} onClick={() => tocar(o)}
              className={`eu-fila${elegido ? ' is-elegido' : ''}`}>
              <span className="eu-foto"><Foto item={o} tipo={tipo} /></span>
              <span className="eu-texto">
                <b>{o.titulo}</b>
                {o.detalle && <small>{o.detalle}</small>}
                {o.motivo ? <em className={o.motivo.startsWith('Ya ') ? 'is-ya' : ''}>{o.motivo}</em>
                  : <span className="eu-datos">{esRepuesto && <strong>{o.precio ? dinero(o.precio) : 'A cotizar'}</strong>}<small>{o.nota}</small></span>}
                {o.suma && <em className="is-ya">{o.suma}</em>}
              </span>
              {!o.motivo && <i aria-hidden="true">{elegido && <Check size={15} strokeWidth={3.4} />}</i>}
            </button>
          );
        })}
        {lista.length >= MAXIMO && <p className="eu-nota">Mostramos los primeros {MAXIMO}. Busca para ver otros.</p>}
      </div>
    );
  }

  return (
    <div className="eu">
      <div className="eu-elige">
        <h3 id={idTitulo}>{pregunta}</h3>
        <p>{paraQue(oferta, tipo)}</p>
        {esRepuesto && (lista.length > 0 || texto || busca) && (
          <>
            <label className="eu-busca"><Search size={18} aria-hidden="true" />
              <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={pide.busca} aria-label={`Buscar por ${pide.busca.toLowerCase()}`} />
            </label>
            <div className="eu-orden" role="group" aria-label="Ordenar">
              {ORDENES.map(([id, nombre]) => <button key={id} type="button" aria-pressed={orden === id} onClick={() => setOrden(id)}>{nombre}</button>)}
            </div>
          </>
        )}
        {cuerpo}
      </div>
      <aside className="eu-lado">
        <small className="eu-asi">{varios ? `Llevas ${valores.length} de ${cuantos}` : valor ? `Así ${esRepuesto ? 'lo verán los compradores' : tipo === 'FALLA' ? 'la verán los talleres' : 'lo verán las tiendas'}` : 'Elige uno para ver cómo quedará'}</small>
        {varios && (
          <div className="eu-casillas">
            {Array.from({ length: cuantos }, (_, i) => valores[i]).map((v, i) => (v ? (
              <button key={v.id} type="button" onClick={() => tocar(v)} aria-label={`Quitar ${v.titulo}`} title={v.titulo}>
                <span className="eu-foto"><Foto item={v} tipo={tipo} /><img className="eu-sello" src="/sello-promocionado.png" alt="" /></span>
                <X size={13} strokeWidth={3} aria-hidden="true" />
              </button>
            ) : <span key={`vacia-${i}`} className="eu-vacia" aria-hidden="true">{i + 1}</span>))}
          </div>
        )}
        {valor && !varios && (
          <article className={`eu-vista${esRepuesto ? ' es-repuesto' : ''}`}>
            <span className="eu-foto"><Foto key={valor.id} item={valor} tipo={tipo} />{esRepuesto && <ProductTopBadge compact />}</span>
            <div>
              {!esRepuesto && <ChapaPrioridad texto={tipo === 'FALLA' ? 'Prioritaria' : 'Prioritario'} />}
              <b>{valor.titulo}</b>
              {valor.detalle && <small>{valor.detalle}</small>}
              {esRepuesto && <strong>{valor.precio ? dinero(valor.precio) : 'A cotizar'}</strong>}
            </div>
          </article>
        )}
        {resumen}
        {children}
      </aside>
    </div>
  );
}
