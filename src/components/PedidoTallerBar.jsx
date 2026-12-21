import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2, Wrench, X } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMarketplace } from '../context/MarketplaceContext';
import { actualizarPieza, obtenerDiagnostico } from '../services/garageApi';
import { catalogPath, diagnosisPath } from '../routes/paths';
import { iniciarPedido, leerPedido, piezaDeLaRuta, terminarPedido } from '../utils/pedidoTaller';
import '../styles/pedido-taller.css';

const LISTA = ['EN_CARRO', 'COMPRADO', 'LO_TENGO'];

/** La ruta del catálogo para buscar otra pieza del mismo pedido. */
function rutaPieza(d, p, piezas) {
  const base = p.subcategoriaId
    ? catalogPath({ categoryId: p.categoriaId, subcategoryId: p.subcategoriaId, subcategory: p.nombre })
    : catalogPath(null, { q: p.nombre });
  const extra = new URLSearchParams({ diagnostico: String(d.id), pieza: String(p.id), ...(piezas.length > 1 ? { piezas: piezas.join(',') } : {}) });
  return `${base}${base.includes('?') ? '&' : '?'}${extra}`;
}

/**
 * El pedido del taller dentro del catálogo, como en la app: qué pieza se está buscando y para qué diagnóstico. Lo que se
 * agregue al carro mientras tanto queda elegido para esa pieza (lo une `MarketplaceContext`).
 */
export default function PedidoTallerBar() {
  const [params, setParams] = useSearchParams();
  const { cartItems, cartLoaded } = useMarketplace();
  const cache = useQueryClient();
  // Se toma en el primer render: el catálogo puede rehacer la dirección con sus filtros. La foto de lo que ya estaba en el
  // carro espera a que el carro llegue del servidor: con el carro vacío de la carga, todo parecía recién agregado.
  const [pedido, setPedido] = useState(() => {
    const deRuta = piezaDeLaRuta(params);
    if (!deRuta) return leerPedido();
    return cartLoaded ? iniciarPedido(deRuta, cartItems.map((item) => item.id)) : null;
  });
  const [piezas, setPiezas] = useState(() => String(params.get('piezas') || '').split(',').map(Number).filter(Boolean));
  // Cambiar a otra pieza del pedido cambia la dirección: se sigue con esa.
  useEffect(() => {
    const deRuta = piezaDeLaRuta(params);
    if (!deRuta || !cartLoaded || (pedido && deRuta.itemId === pedido.itemId && deRuta.diagnosticoId === pedido.diagnosticoId)) return;
    setPedido(iniciarPedido(deRuta, cartItems.map((item) => item.id)));
    const lista = String(params.get('piezas') || '').split(',').map(Number).filter(Boolean);
    if (lista.length) setPiezas(lista);
    // Solo cuando cambia la dirección o termina de llegar el carro; el carro de ese momento es la foto que vale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, cartLoaded]);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const clave = ['garage', 'diagnostico', pedido?.diagnosticoId];
  const { data: d } = useQuery({ queryKey: clave, queryFn: () => obtenerDiagnostico(pedido.diagnosticoId), enabled: Boolean(pedido), staleTime: 0 });
  if (!pedido || !d) return null;
  const pieza = d.items.find((p) => p.id === pedido.itemId);
  if (!pieza) return null;
  const lista = LISTA.includes(pieza.estado);
  const otras = d.items.filter((p) => piezas.includes(p.id) && p.id !== pieza.id && !LISTA.includes(p.estado));

  const dejar = () => {
    terminarPedido();
    setPedido(null);
    const siguiente = new URLSearchParams(params);
    ['diagnostico', 'pieza', 'piezas'].forEach((k) => siguiente.delete(k));
    setParams(siguiente, { replace: true });
  };
  const marcar = async (accion) => {
    setOcupado(true);
    setError('');
    try {
      cache.setQueryData(clave, await actualizarPieza(d.id, pieza.id, accion));
      cache.invalidateQueries({ queryKey: ['garage', 'diagnosticos'] });
      terminarPedido();
    } catch (e) {
      setError(e?.message || 'No pudimos actualizar el repuesto.');
    }
    setOcupado(false);
  };

  return (
    <section className={`pedido-taller ${lista ? 'is-listo' : ''}`} aria-label="Pedido del taller" data-testid="pedido-taller">
      <i aria-hidden="true">{lista ? <CheckCircle2 size={22} /> : <Wrench size={22} />}</i>
      <div className="pedido-taller__texto">
        <small>Repuesto que pidió {d.tallerNombre || 'tu taller'}{d.patente ? ` para ${d.patente}` : ''}</small>
        <strong>{pieza.cantidad > 1 ? `${pieza.cantidad} × ${pieza.nombre}` : pieza.nombre}</strong>
        <span role="status">
          {lista ? (pieza.estado === 'LO_TENGO' ? 'Marcaste que ya lo tienes.' : 'Listo: ya elegiste uno para esta pieza.')
            // Tras «No lo encuentro» el pedido terminó: ya no se une lo que se agregue al carro.
            : pieza.estado === 'NO_ENCONTRADO' ? `Le avisamos a ${d.tallerNombre || 'tu taller'} que no lo encontraste.`
              : 'Lo que agregues al carro queda elegido para esta pieza.'}
        </span>
        {pieza.nota && <span className="pedido-taller__nota">Nota del taller: {pieza.nota}</span>}
        {otras.length > 0 && (
          <nav aria-label="Otras piezas del pedido" className="pedido-taller__otras">
            {otras.map((p) => <Link key={p.id} to={rutaPieza(d, p, piezas)}>Buscar {p.nombre}</Link>)}
          </nav>
        )}
        {error && <span className="pedido-taller__error" role="alert">{error}</span>}
      </div>
      <div className="pedido-taller__acciones">
        {!lista && (
          <>
            <button type="button" onClick={() => marcar('LO_TENGO')} disabled={ocupado}>Ya lo tengo</button>
            {pieza.estado === 'PENDIENTE' && <button type="button" onClick={() => marcar('NO_ENCONTRADO')} disabled={ocupado}>No lo encuentro</button>}
          </>
        )}
        {ocupado && <Loader2 size={18} className="spin" aria-label="Guardando" />}
        <Link to={diagnosisPath(d.id)} className="pedido-taller__volver">Ver el diagnóstico</Link>
        <button type="button" className="pedido-taller__cerrar" onClick={dejar} aria-label="Dejar de buscar para el taller"><X size={18} /></button>
      </div>
    </section>
  );
}
