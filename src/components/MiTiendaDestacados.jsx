import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Package, Plus, Trash2 } from 'lucide-react';
import MiTiendaSelectorDestacado from './MiTiendaSelectorDestacado';
import DesdePlanMedio from './DesdePlanMedio';
import { getSellerProductApi } from '../services/api';
import { adaptProduct } from '../services/adapters';
import { formatCLP } from '../utils/partAssistant';

/**
 * Los destacados como espacios fijos: la tarjeta no crece con el inventario. Elegir se hace en el
 * buscador aparte; aqui se ordena y se quita. Nada se publica hasta «Guardar cambios».
 */
export default function MiTiendaDestacados({ sellerId, elegidos, maximo, onChange }) {
  // id -> producto adaptado, o null si ya no se puede leer.
  const [detalles, setDetalles] = useState({});
  const [abierto, setAbierto] = useState(false);

  const recordar = (dto) => setDetalles((actual) => ({
    ...actual, [dto.id]: { ...adaptProduct(dto), activo: dto.activo !== false },
  }));

  useEffect(() => {
    elegidos.filter((id) => detalles[id] === undefined).forEach((id) => {
      getSellerProductApi(sellerId, id)
        .then(recordar)
        .catch(() => setDetalles((actual) => ({ ...actual, [id]: null })));
    });
    // Solo se piden los que todavia no estan.
  }, [sellerId, elegidos]); // eslint-disable-line react-hooks/exhaustive-deps

  const mover = (posicion, paso) => {
    const copia = [...elegidos];
    [copia[posicion], copia[posicion + paso]] = [copia[posicion + paso], copia[posicion]];
    onChange(copia);
  };

  const agregar = (dto) => {
    if (elegidos.includes(dto.id) || elegidos.length >= maximo) return;
    recordar(dto);
    onChange([...elegidos, dto.id]);
    if (elegidos.length + 1 >= maximo) setAbierto(false);
  };

  if (maximo === 0) {
    return <section className="pt-bloque"><h3>Repuestos destacados</h3><DesdePlanMedio /></section>;
  }

  return (
    <section className="pt-bloque">
      <h3>Repuestos destacados ({elegidos.length} de {maximo})</h3>
      <p>Aparecen primero en tu tienda, en este orden, cuando guardas los cambios. Es distinto del Producto TOP, que te destaca en las búsquedas de RepuesTop.</p>
      <ol className="pt-espacios">
        {elegidos.map((id, posicion) => {
          const producto = detalles[id];
          const nombre = producto?.titulo || (producto === null ? 'Ya no está disponible' : 'Cargando…');
          return (
            <li key={id} className="pt-espacio">
              <div className="pt-foto">
                {producto?.imagen ? <img src={producto.imagen} alt="" loading="lazy" /> : <Package size={24} aria-hidden="true" />}
              </div>
              <span className="pt-nombre">{nombre}</span>
              {producto && <span className="pt-dato">{producto.soloCotizacion ? 'A cotizar' : formatCLP(producto.precio)}</span>}
              {(producto === null || producto?.activo === false) && <span className="pt-alerta">No se muestra en tu tienda</span>}
              <div className="pt-controles">
                <button type="button" onClick={() => mover(posicion, -1)} disabled={posicion === 0} aria-label={`Mover antes: ${nombre}`}>
                  <ArrowLeft size={16} />
                </button>
                <button type="button" onClick={() => mover(posicion, 1)} disabled={posicion === elegidos.length - 1} aria-label={`Mover después: ${nombre}`}>
                  <ArrowRight size={16} />
                </button>
                <button type="button" onClick={() => onChange(elegidos.filter((x) => x !== id))} aria-label={`Quitar: ${nombre}`}>
                  <Trash2 size={16} />
                </button>
              </div>
            </li>
          );
        })}
        {Array.from({ length: Math.max(maximo - elegidos.length, 0) }, (_, i) => (
          <li key={`libre-${i}`}>
            <button type="button" className="pt-espacio libre" onClick={() => setAbierto(true)}>
              <Plus size={22} aria-hidden="true" /> Agregar repuesto
            </button>
          </li>
        ))}
      </ol>
      {abierto && (
        <MiTiendaSelectorDestacado sellerId={sellerId} elegidos={elegidos} maximo={maximo}
          onElegir={agregar} onCerrar={() => setAbierto(false)} />
      )}
    </section>
  );
}
