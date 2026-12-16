import React from 'react';
import VehicleSheet from '../VehicleSheet';
import { Palabra } from '../vista';

/** Lo que pidió el cliente. La tienda ve la ficha completa del auto; el comprador, su patente y su chasis. */
export function LoPedido({ producto, requested, vehiculo, esTienda }) {
  return (
    <section className="vc-caja">
      <h4>{esTienda ? 'Lo que pide el cliente' : 'Lo que pediste'}</h4>
      <dl className="vp-datos">
        {producto && <div className="vc-ancho"><dt>Repuesto</dt><dd>{producto}</dd></div>}
        <div><dt>Cantidad</dt><dd>{requested.requestedQty}</dd></div>
        <div><dt>Entrega</dt><dd>{requested.requestedDeliveryTerms || 'Por confirmar'}</dd></div>
        {!esTienda && <div><dt>Patente</dt><dd>{requested.requestedPlate || 'No informada'}</dd></div>}
        {!esTienda && <div className="vc-ancho"><dt><Palabra id="chasis">Número de chasis</Palabra></dt><dd>{requested.requestedChassis || (requested.requestedPlate ? 'No identificado' : 'No informado')}</dd></div>}
      </dl>
      {esTienda && <div className="vc-auto"><b>Su auto</b><VehicleSheet vehicle={vehiculo} /></div>}
      {requested.requestedNotes && <p className="vc-nota"><b>{esTienda ? 'Nota del cliente:' : 'Tu nota:'}</b> {requested.requestedNotes}</p>}
    </section>
  );
}
