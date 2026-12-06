import React, { useState } from 'react';
import { CarFront, Loader2, X } from 'lucide-react';
import { consultarPatente, revisarPatente } from '../utils/buscarVehiculo';
import { sanitizePlateInput } from '../utils/vehicleLookup';
import '../styles/tienda-vistas.css';

/**
 * La busqueda por patente de una tienda, en una linea a la derecha de sus pestañas. Con un vehiculo
 * ya buscado muestra cual es, lleva a sus repuestos y permite quitarlo.
 */
export default function TiendaPatente({ vehiculo, onVehiculo, onVerRepuestos }) {
  const [patente, setPatente] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState('');

  const buscar = async (evento) => {
    evento.preventDefault();
    const revision = revisarPatente(patente);
    if (revision.error) {
      setError(revision.error);
      return;
    }
    setError('');
    setBuscando(true);
    const resultado = await consultarPatente(revision.patente);
    setBuscando(false);
    if (resultado.error) {
      setError(resultado.error);
      return;
    }
    setPatente('');
    onVehiculo?.(resultado.vehiculo);
    onVerRepuestos?.();
  };

  if (vehiculo?.marca) {
    const nombre = [vehiculo.marca, vehiculo.modelo, vehiculo.anio].filter(Boolean).join(' ');
    return (
      <div className="tv-patente">
        <CarFront size={17} aria-hidden="true" />
        <button type="button" className="tv-patente-vehiculo" onClick={onVerRepuestos} title="Ver sus repuestos">
          <strong>{nombre}</strong>{vehiculo.patente && vehiculo.patente !== 'MANUAL' ? ` · ${vehiculo.patente}` : ''}
        </button>
        <button type="button" className="tv-patente-quitar" onClick={() => onVehiculo?.(null)} aria-label="Quitar el vehículo">
          <X size={16} />
        </button>
      </div>
    );
  }

  return (
    <form className="tv-patente-caja" onSubmit={buscar} noValidate>
      <div className={`tv-patente ${error ? 'con-error' : ''}`}>
        <CarFront size={17} aria-hidden="true" />
        <input type="text" value={patente} maxLength={8} autoComplete="off" placeholder="Patente (ABCD-12)"
          aria-label="Busca por patente" aria-invalid={Boolean(error)}
          onChange={(e) => { setPatente(sanitizePlateInput(e.target.value)); setError(''); }} />
        <button type="submit" className="tv-patente-buscar" disabled={buscando}>
          {buscando ? <Loader2 size={15} className="spin" aria-label="Buscando" /> : 'Buscar'}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
