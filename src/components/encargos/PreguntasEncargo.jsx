import React from 'react';
import { MessageCircle } from 'lucide-react';
import AuctionQuestionsPanel from '../AuctionQuestionsPanel';
import { HojaVista } from '../vista';

/** Lo que las tiendas preguntaron sobre un encargo, para que quien lo publicó responda. */
export default function PreguntasEncargo({ encargo, puedeResponder, onCerrar }) {
  return (
    <HojaVista ancha className="vr-preguntas" titulo="Preguntas de las tiendas" bajada={encargo.repuestoSolicitado} icono={<span className="vr-hoja-icono"><MessageCircle size={22} aria-hidden="true" /></span>} onCerrar={onCerrar}>
      <AuctionQuestionsPanel auctionId={encargo.id} canReply={puedeResponder} />
    </HojaVista>
  );
}
