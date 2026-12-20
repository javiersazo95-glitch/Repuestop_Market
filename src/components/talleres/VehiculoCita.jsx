import React from 'react';
import { Car, CheckCircle2, Loader2, Tag } from 'lucide-react';
import FotoAuto from '../garage/FotoAuto';
import { etiquetaAuto } from '../../utils/autoCita';
import { normalizePlate } from '../../utils/quoteFlow';

/**
 * «Tu vehículo» de la reserva. Con un auto ya puesto (`modo` garage o puesto) se muestra como tarjeta, sin preguntar
 * nada. Si no (`modo` patente) se elige uno del Garage o se escribe la patente, que se consulta: el vehículo sale de ahí
 * y solo se escribe a mano si la patente no se encuentra.
 */
export default function VehiculoCita({
  modo, auto, origen, fijo, autos, patente, modelo, consulta, error, onElegir, onCambiar, onPatente, onModelo, onTocar,
}) {
  if (modo !== 'patente') {
    return (
      <div className="bk-auto-card" data-testid="vehiculo-cita">
        <FotoAuto auto={auto} className="bk-auto-foto" />
        <span>
          <strong>{modelo || 'Cargando tu auto…'}</strong>
          <small>{[patente, origen].filter(Boolean).join(' · ')}</small>
        </span>
        {!fijo && <button type="button" className="bk-address-change" onClick={onCambiar}>Cambiar</button>}
      </div>
    );
  }

  const puesta = normalizePlate(patente);
  return (
    <>
      {autos.length > 0 && (
        <div className="bk-autos" role="group" aria-label="Tus autos del Garage">
          <span className="bk-label">Tus autos</span>
          <div>
            {autos.map((a) => (
              <button type="button" key={a.id} className={`bk-auto-chip ${normalizePlate(a.patente) === puesta ? 'is-active' : ''}`}
                aria-pressed={normalizePlate(a.patente) === puesta} onClick={() => onElegir(a)}>
                <Car size={15} aria-hidden="true" /> {a.alias || etiquetaAuto(a) || 'Mi vehículo'} <small>{a.patente}</small>
              </button>
            ))}
          </div>
          <small className="bk-helper">O escribe la patente de otro vehículo.</small>
        </div>
      )}
      <div className="bk-group">
        <span className="bk-label">Patente del vehículo <em aria-hidden="true">*</em></span>
        <label className={`bk-field ${error && consulta !== 'searching' ? 'is-invalid' : ''}`}>
          <Tag size={18} />
          <input type="text" maxLength={8} placeholder="Ej: ABCD12" aria-required="true" autoCapitalize="characters" value={patente}
            onChange={(e) => onPatente(e.target.value.toUpperCase())} onBlur={onTocar} />
          {consulta === 'searching' && <Loader2 size={17} className="spin-icon" />}
          {consulta === 'found' && <CheckCircle2 size={17} className="bk-ok" />}
        </label>
        {consulta === 'searching' && <small className="bk-muted" role="status">Consultando el vehículo de esa patente…</small>}
        {consulta === 'idle' && <small className="bk-helper">Con la patente consultamos tu vehículo y el taller lo ve en tu cita.</small>}
      </div>
      {consulta === 'found' && modelo && <div className="bk-plate-found" role="status"><Car size={16} /> Vehículo detectado: {modelo}</div>}
      {consulta === 'not-found' && (
        <div className="bk-group">
          <span className="bk-label">Marca y modelo del vehículo <em aria-hidden="true">*</em></span>
          <label className={`bk-field ${error ? 'is-invalid' : ''}`}>
            <Car size={18} />
            <input type="text" maxLength={160} placeholder="Ej: Toyota Yaris 2018" aria-required="true" value={modelo} onChange={(e) => onModelo(e.target.value)} onBlur={onTocar} />
          </label>
          <small className="bk-muted">No pudimos consultar esa patente. Revísala o escribe la marca y el modelo.</small>
        </div>
      )}
      {error && consulta !== 'searching' && consulta !== 'idle' && <small className="bk-error" role="alert">{error}</small>}
    </>
  );
}
