import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Car, Check, PauseCircle, X } from 'lucide-react';
import { usePlanGarage } from '../../hooks/usePlanGarage';
import { ROUTES } from '../../routes/paths';
import { activarAutoEnPausa } from '../../services/garagePlanApi';
import { vehiculoTitulo } from '../../utils/garage/garage';
import { estaEnPausa, estaVendido } from '../../utils/planGarage';
import ConfirmDialog from '../ConfirmDialog';
import { Aviso, Estado } from '../vista';
import { useAccion, useGarage } from './comun';

const CON_PAUSA = [
  [true, 'Ves su historial y sus papeles'],
  [true, 'Le compras repuestos y pides hora'],
  [true, 'Puedes venderlo o traspasarlo'],
  [false, 'Sin viajes, consultas ni registros nuevos'],
];

/** En la ficha de un auto que no cabe en el plan: dice qué pasa y lleva a elegir. */
export function AvisoAutoEnPausa({ id }) {
  const { plan } = usePlanGarage();
  if (!estaEnPausa(plan ?? null, Number(id))) return null;
  const vendido = estaVendido(plan, Number(id));
  // En el celular la ficha usa los estilos de la app: el aviso trae los suyos.
  return (
    <div className="vp">
      <Aviso tono="ambar" icono={PauseCircle} titulo={vendido ? 'Ya vendiste este auto' : 'Este auto está en pausa'} accion={<Link className="vp-boton is-suave" to={ROUTES.garagePlan}>Cambiar el auto activo</Link>}>
        {vendido ? 'No ocupa cupo de tu plan. Falta traspasarlo a quien lo compró.' : 'No cabe en tu plan. Puedes verlo, comprarle repuestos, venderlo o traspasarlo.'}
      </Aviso>
    </div>
  );
}

/** En «Mi plan»: los autos con cuál sigue activo y qué se puede hacer con el que quedó en pausa. */
export function AutosDelPlan({ plan, onCambio }) {
  const { data: autos = [] } = useGarage();
  const [elegido, setElegido] = useState(null);
  const { ocupado, error, correr } = useAccion();
  if (!plan.enPausa.length) return null;
  const activar = () => {
    const { id } = elegido;
    setElegido(null);
    correr(async () => onCambio(await activarAutoEnPausa(id)));
  };
  return (
    <section className="vp-caja" aria-label="Tus autos">
      <h3><Car size={20} aria-hidden="true" /> Tus autos</h3>
      <ul className="pg-autos">
        {autos.map((a) => {
          const pausado = plan.enPausa.includes(a.id);
          return (
            <li key={a.id}>
              <span><strong>{vehiculoTitulo(a)}</strong><small>{a.patente}</small></span>
              <Estado tono={pausado ? 'ambar' : 'verde'}>{estaVendido(plan, a.id) ? 'Vendido, no ocupa cupo' : pausado ? 'En pausa' : 'Activo'}</Estado>
              {pausado && <button type="button" className="vp-boton is-suave" disabled={ocupado} onClick={() => setElegido(a)} aria-label={`Activar ${vehiculoTitulo(a)}`}>Activar</button>}
            </li>
          );
        })}
      </ul>
      {error && <Aviso tono="rojo">{error}</Aviso>}
      <strong>Con un auto en pausa</strong>
      <ul className="pg-puntos">{CON_PAUSA.map(([puede, texto]) => <li key={texto} className={puede ? '' : 'is-no'}>{puede ? <Check size={18} strokeWidth={3} aria-hidden="true" /> : <X size={18} strokeWidth={3} aria-hidden="true" />}{texto}</li>)}</ul>
      <ConfirmDialog
        isOpen={Boolean(elegido)}
        tone="warning"
        title={elegido ? `¿Activar ${vehiculoTitulo(elegido)}?` : ''}
        message="Otro auto quedará en pausa. Puedes hacer este cambio una vez al mes."
        confirmLabel="Activar"
        onConfirm={activar}
        onCancel={() => setElegido(null)}
      />
    </section>
  );
}
