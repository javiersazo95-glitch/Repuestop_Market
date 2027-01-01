import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, GripVertical, Package, Plus, Trash2 } from 'lucide-react';
import MiTiendaSelectorDestacado from './MiTiendaSelectorDestacado';
import { formatCLP } from '../utils/partAssistant';

/**
 * Los destacados en tarjetas: se ordenan arrastrando o con las flechas, y se agregan en el buscador aparte.
 * Nada se publica hasta «Publicar».
 */
export default function MiTiendaDestacados({ sellerId, elegidos, maximo, detalles, recordar, onChange }) {
  const [abierto, setAbierto] = useState(false);
  const [arrastrado, setArrastrado] = useState(null);

  const llevar = (id, posicion) => {
    const copia = elegidos.filter((x) => x !== id);
    copia.splice(posicion, 0, id);
    onChange(copia);
  };

  const agregar = (dto) => {
    if (elegidos.includes(dto.id) || elegidos.length >= maximo) return;
    recordar(dto);
    onChange([...elegidos, dto.id]);
    if (elegidos.length + 1 >= maximo) setAbierto(false);
  };

  return (
    <>
      <p className="te-nota">
        <strong>{elegidos.length} de {maximo}</strong>
        {elegidos.length > maximo ? ` · Tu tienda muestra los primeros ${maximo}. Para agregar otro, quita los que sobran.` : elegidos.length > 1 ? ' · Arrástralos o usa las flechas para ordenarlos.' : ' · Es distinto de promocionar un repuesto, que lo pone primero en las búsquedas de RepuesTop.'}
      </p>
      <ol className="te-destacados">
        {elegidos.map((id, posicion) => {
          const producto = detalles[id];
          const nombre = producto?.titulo || (producto === null ? 'Ya no está disponible' : 'Cargando…');
          return (
            <li key={id} draggable className={arrastrado === id ? 'is-arrastrado' : ''} style={{ '--i': Math.min(posicion, 10) }}
              onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(id)); setArrastrado(id); }}
              onDragEnter={() => { if (arrastrado !== null && arrastrado !== id) llevar(arrastrado, posicion); }}
              onDragOver={(e) => { if (arrastrado !== null) e.preventDefault(); }}
              onDrop={(e) => e.preventDefault()}
              onDragEnd={() => setArrastrado(null)}>
              <div className="pt-foto">
                <b className="te-lugar">{posicion + 1}</b>
                <GripVertical className="te-asa" size={18} aria-hidden="true" />
                {producto?.imagen ? <img src={producto.imagen} alt="" loading="lazy" draggable={false} /> : <Package size={24} aria-hidden="true" />}
              </div>
              <span className="pt-nombre">{nombre}</span>
              {producto && <strong>{producto.soloCotizacion ? 'A cotizar' : formatCLP(producto.precio)}</strong>}
              {(producto === null || producto?.activo === false) && <span className="pt-alerta">No se muestra en tu tienda</span>}
              <div className="pt-controles">
                <button type="button" onClick={() => llevar(id, posicion - 1)} disabled={posicion === 0} aria-label={`Mover antes: ${nombre}`}>
                  <ArrowLeft size={16} />
                </button>
                <button type="button" onClick={() => llevar(id, posicion + 1)} disabled={posicion === elegidos.length - 1} aria-label={`Mover después: ${nombre}`}>
                  <ArrowRight size={16} />
                </button>
                <button type="button" onClick={() => onChange(elegidos.filter((x) => x !== id))} aria-label={`Quitar: ${nombre}`}>
                  <Trash2 size={16} />
                </button>
              </div>
            </li>
          );
        })}
        {elegidos.length < maximo && (
          <li className="is-libre">
            <button type="button" onClick={() => setAbierto(true)}><i><Plus size={20} aria-hidden="true" /></i> Agregar repuesto</button>
          </li>
        )}
      </ol>
      {abierto && (
        <MiTiendaSelectorDestacado sellerId={sellerId} elegidos={elegidos} maximo={maximo}
          onElegir={agregar} onCerrar={() => setAbierto(false)} />
      )}
    </>
  );
}
