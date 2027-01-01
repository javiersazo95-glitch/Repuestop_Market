import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarClock, CheckCircle2, ChevronRight, CircleHelp, Clock, CreditCard, Download, FileText, Flag, Info, Lock, Package, PackageCheck,
  PauseCircle, Pencil, Share2, Trash2,
} from 'lucide-react';
import ConfirmDialog from './ConfirmDialog';
import EncargoTimeNotice from './EncargoTimeNotice';
import Candado from './planes/Candado';
import { FotoVista, Aviso, Etapas, HojaVista, Palabra } from './vista';
import { Cara, Cerrada, Escribir, FotoGrande, Globo, Hilo, QueSigue, Respuesta, fechaHora, pesos } from './conversacion/Conversacion';
import EditorPrecio from './cotizacion/EditorPrecio';
import { LoPedido } from './cotizacion/LoPedido';
import { MantenerPrecio, PedirCambio, ReportarConversacion } from './cotizacion/FormulariosCotizacion';
import useConversacionCotizacion, { MAX_CHAT_IMAGES, MAX_CHAT_MESSAGE } from '../hooks/useConversacionCotizacion';
import { useIsMobile } from '../hooks/useIsMobile';
import { resolveMediaUrl } from '../services/api';
import { conditionLabel } from '../data/productConditions';
import { profileOrderPath, profilePurchasePath } from '../routes/paths';
import { encargoLabel, isQuoteRequestMessage, stockRequestText } from '../utils/inquiry';
import { quantityFromLabel } from '../utils/quoteFlow';
import { ETAPAS_COTIZACION, conTildes, entregaCotizacion, entregaSola, estadoCotizacion, totalCotizacion, vigenciaCotizacion } from '../utils/estadoCotizacion';

const ICONOS = { comprada: PackageCheck, cerrada: Lock, pausada: PauseCircle, vencida: CalendarClock, respondida: CheckCircle2, pendiente: Clock };

/** El precio de la tienda: total, de qué se compone, entrega, garantía y hasta cuándo vale. */
function PrecioCotizado({ c, esTienda }) {
  const q = c.activeQuote;
  const unidades = quantityFromLabel(q.cantidad);
  return (
    <section className="vc-caja">
      <h4>{esTienda ? 'Tu precio' : 'El precio de la tienda'}</h4>
      <dl className="vp-cuentas">
        {Number(q.precioUnitario) > 0 && <div><dt>{pesos(q.precioUnitario)} por {unidades} {unidades === 1 ? 'unidad' : 'unidades'}</dt><dd>{pesos(q.precioUnitario * unidades)}</dd></div>}
        {Number(q.descuento) > 0 && <div><dt>Descuento</dt><dd>−{pesos(q.descuento)}</dd></div>}
        {c.quoteShippingCost > 0 && <div><dt>Envío dentro de la comuna</dt><dd>{pesos(c.quoteShippingCost)}</dd></div>}
        <div className="is-total"><dt>{esTienda ? 'El cliente paga' : 'Pagas en total'}</dt><dd>{pesos(totalCotizacion(q))}</dd></div>
      </dl>
      {q.tiempoEncargoDias ? <EncargoTimeNotice dias={q.tiempoEncargoDias} margen={q.encargoMargenDias} mode={esTienda ? 'seller' : 'buyer'} stage="quote" /> : null}
      <dl className="vp-datos">
        <div><dt>Entrega</dt><dd>{entregaSola(q) || 'Por confirmar'}</dd></div>
        <div><dt>Disponibilidad</dt><dd>{q.disponibilidad || 'No informada'}</dd></div>
        <div><dt>Garantía</dt><dd>{conTildes(q.garantia) || 'No informada'}</dd></div>
        <div><dt>Hasta cuándo vale</dt><dd>{vigenciaCotizacion(q, c.now)}</dd></div>
      </dl>
      {q.notas && <p className="vc-nota"><b>Nota de la tienda:</b> {q.notas}</p>}
      <div className="vp-ficha-acciones">
        <button type="button" className="vp-boton is-suave" onClick={c.viewDocument}><FileText size={17} aria-hidden="true" /> Ver documento</button>
        <button type="button" className="vp-boton is-suave" onClick={c.downloadDocument}><Download size={17} aria-hidden="true" /> Descargar</button>
        {!esTienda && <button type="button" className="vp-boton is-suave" onClick={c.shareQuoteLink} disabled={c.isSharingQuote}><Share2 size={17} aria-hidden="true" /> Compartir</button>}
      </div>
    </section>
  );
}

/**
 * La conversación de una cotización, para el comprador y para la tienda: qué sigue con el precio arriba, los mensajes, y al
 * costado (en el celular, con «Ver detalle») el precio, lo pedido y las opciones. La lógica está en `useConversacionCotizacion`.
 */
export default function QuoteDetailModal({ quote, mode = 'seller', isFounder = false, user, storeInfo, onClose, onSendQuoteResponse, onMarkedRead, initialReport = false }) {
  const navigate = useNavigate();
  const celular = useIsMobile();
  const esTienda = mode === 'seller';
  const c = useConversacionCotizacion({ quote, mode, user, storeInfo, onSendQuoteResponse, onMarkedRead, initialReport });
  const [detalle, setDetalle] = useState(false);
  const q = c.activeQuote;
  const sigue = estadoCotizacion({ cotizacion: q, cerrada: c.closed, pausada: c.paused, vencida: c.expired, pedidoId: c.purchasedOrderId, stock: c.stockQuery }, esTienda, c.now);
  const puedePagar = sigue.clave === 'respondida' && !esTienda;
  const puedePedirCambio = !esTienda && c.canWriteText && Boolean(q) && !c.paused;
  const codigo = String(quote.id || '').slice(-6).toUpperCase();

  // En el celular el detalle es otra ventana: se cierra antes de abrir lo que sigue.
  const abrir = (accion) => () => { setDetalle(false); accion(); };
  const hacer = {
    comprada: () => { onClose(); navigate(esTienda ? profileOrderPath(c.purchasedOrderId) : profilePurchasePath(c.purchasedOrderId)); },
    cerrada: c.openProduct,
    pausada: () => (esTienda ? c.editor.abrir(true) : c.setConfirmar('cancelarCambio')),
    vencida: () => (esTienda ? c.editor.abrir(true) : c.openProduct()),
    respondida: () => (esTienda ? c.editor.abrir(true) : c.goToQuoteCheckout()),
    pendiente: () => c.editor.abrir(true),
  }[sigue.clave];
  const sinProducto = !quote.productoId && sigue.boton === 'Ver el repuesto';
  const boton = sigue.boton && !sinProducto && (
    <button type="button" className={`vp-boton ${puedePagar ? 'is-verde' : sigue.clave === 'pausada' && !esTienda ? 'is-peligro' : sigue.clave === 'respondida' || sigue.boton === 'Ver el repuesto' ? 'is-suave' : ''}`} disabled={c.isCancellingModification} onClick={abrir(hacer)}>
      {puedePagar && <CreditCard size={18} aria-hidden="true" />}{sigue.boton}{esTienda && ['pausada', 'vencida', 'respondida', 'pendiente'].includes(sigue.clave) && <Candado clave="cotizaciones.usar" />}
    </button>
  );

  const costado = (
    <>
      <Etapas pasos={ETAPAS_COTIZACION[esTienda ? 'tienda' : 'comprador']} actual={sigue.etapa} listo={sigue.listo} tono={sigue.tono === 'gris' ? 'azul' : sigue.tono} chica />
      <section className="vc-caja">
        <button type="button" className="vc-producto" onClick={c.openProduct} disabled={!quote.productoId}>
          <span className="vp-ficha-foto"><FotoVista src={c.productImage} icono={Package} /></span>
          <span><strong>{c.productName}</strong>{quote.productoCondicion && <small>{conditionLabel(quote.productoCondicion)}</small>}<b>Ver el repuesto <ChevronRight size={16} aria-hidden="true" /></b></span>
        </button>
        {!esTienda && c.storeId && <button type="button" className="vp-enlace" onClick={c.openStore}>Ver la tienda {c.storeName} <ChevronRight size={16} aria-hidden="true" /></button>}
      </section>
      {q && <PrecioCotizado c={c} esTienda={esTienda} />}
      <LoPedido requested={c.requested} vehiculo={c.requestedVehicleSheet} esTienda={esTienda} />
      <nav className="vc-opciones" aria-label="Más opciones">
        <h4>Más opciones</h4>
        {puedePedirCambio && <button type="button" onClick={abrir(c.cambio.abrir)}><Pencil size={18} aria-hidden="true" /><span>Pedir un cambio<small>Otra cantidad, entrega o vehículo</small></span></button>}
        {esTienda && !c.closed && !c.paused && q && sigue.clave !== 'respondida' && sigue.clave !== 'vencida' && <button type="button" onClick={abrir(() => c.editor.abrir(true))}><Pencil size={18} aria-hidden="true" /><span>Cambiar el precio</span><Candado clave="cotizaciones.usar" /></button>}
        <button type="button" onClick={c.openHelp}><CircleHelp size={18} aria-hidden="true" /><span>Ayuda con cotizaciones</span></button>
        {esTienda && q && !c.closed && <button type="button" className="is-peligro" disabled={c.isDeletingQuote} onClick={abrir(() => c.setConfirmar('eliminar'))}><Trash2 size={18} aria-hidden="true" /><span>Eliminar este precio<small>El cliente dejará de verlo y no podrá pagarlo</small></span></button>}
        <button type="button" className="is-peligro" onClick={abrir(() => c.reporte.abrir(true))}><Flag size={18} aria-hidden="true" /><span>Reportar {esTienda ? 'al cliente' : 'a la tienda'}<small>Si no respeta las normas</small></span></button>
      </nav>
      <small className="vc-codigo">Cotización #{codigo}</small>
    </>
  );

  // El precio va en su lugar según la hora en que se envió, no siempre al final.
  const horaPrecio = q ? new Date(q.vigenteDesde || q.createdAt).getTime() : NaN;
  const despues = q ? c.messages.findIndex((m) => new Date(m.createdAt).getTime() > horaPrecio) : -1;
  const lugarPrecio = despues === -1 ? c.messages.length : despues;
  const caraOtro = <Cara foto={c.participantPhoto} tienda={!esTienda} chica />;
  const globoPrecio = q && (
    <Globo key="precio" mio={esTienda} autor={c.storeName} cara={caraOtro} hora={fechaHora(q.vigenteDesde || q.createdAt)} etiqueta={esTienda ? 'Enviaste tu precio' : 'Precio de la tienda'} tono="precio">
      <strong className="vc-total">{pesos(totalCotizacion(q))}</strong>
      <p>{[q.cantidad, encargoLabel(q) || q.disponibilidad, entregaCotizacion(q)].filter(Boolean).join(' · ')}</p>
      <button type="button" className="vp-enlace" onClick={c.viewDocument}><FileText size={17} aria-hidden="true" /> Ver el documento</button>
    </Globo>
  );

  const mensajes = c.messages.flatMap((m, i) => {
    const mio = (Number(m.emisorId) === Number(quote.usuarioId)) !== esTienda;
    const consulta = isQuoteRequestMessage(m.texto);
    const imagen = m.imagenUrl ? resolveMediaUrl(m.imagenUrl) : null;
    const globo = (
      <Globo key={m.id} mio={mio} autor={c.participantName} cara={caraOtro} hora={fechaHora(m.createdAt)} etiqueta={consulta ? (c.stockQuery ? 'Pregunta por un encargo' : 'Pregunta de precio') : null} tono={consulta && c.stockQuery ? 'ambar' : null} imagen={imagen} onImagen={() => c.setViewerImage(imagen)}>
        {m.texto ? (consulta && c.stockQuery ? stockRequestText(m.texto) : m.texto) : null}
      </Globo>
    );
    return i === lugarPrecio ? [globoPrecio, globo] : [globo];
  });

  return (
    <>
      <HojaVista className="vc-ventana" titulo={c.participantName} bajada={c.productName} icono={<Cara foto={c.participantPhoto} tienda={!esTienda} />} onCerrar={onClose}>
        <div className="vc-chat">
          <div className="vc-arriba">
            <QueSigue
              tono={sigue.tono} icono={ICONOS[sigue.clave]} titulo={sigue.titulo} total={q && pesos(totalCotizacion(q))} totalNota={q && entregaCotizacion(q)}
              onDetalle={celular ? () => setDetalle(true) : undefined} textoDetalle={q ? 'Ver detalle y opciones' : 'Ver lo pedido y opciones'}
              acciones={(boton || (esTienda && c.paused)) && <>{boton}{esTienda && c.paused && <button type="button" className="vp-boton is-suave" onClick={() => c.mantener.abrir(true)}>Mantener mi precio</button>}</>}
            >
              <p>{conTildes(sigue.texto)}</p>
              {c.requestChanges.length > 0 && <ul>{c.requestChanges.map((cambio) => <li key={cambio.label}>{cambio.label}: {cambio.before} → <b>{cambio.after}</b></li>)}</ul>}
              {!c.paused && c.modification?.resolucion === 'MANTENIDA' && q && !c.closed && <p>{esTienda ? 'Mantuviste tu precio.' : 'La tienda mantuvo su precio.'}{c.modification.motivo ? ` Motivo: ${c.modification.motivo}` : ''}</p>}
            </QueSigue>
            <Respuesta estado={c.statusMessage} onCerrar={() => c.setStatusMessage(null)} />
          </div>

          <Hilo cantidad={c.messages.length} cargando={c.isLoadingMessages} arriba={(
            <p className="vc-privado"><Info size={17} aria-hidden="true" /><span>Esta conversación es privada. Paga siempre dentro de RepuesTop: el soporte, los reclamos y la <Palabra id="mediacion">mediación</Palabra> solo cubren esas compras.</span></p>
          )}>
            {mensajes}
            {lugarPrecio === c.messages.length && globoPrecio}
          </Hilo>

          {c.chatLocked ? (
            <Cerrada>{c.closed ? 'Esta conversación está cerrada.' : esTienda ? 'El precio venció y el chat quedó cerrado. Al enviar un precio nuevo se vuelve a abrir.' : 'El precio venció y el chat quedó cerrado. Puedes pedir uno nuevo desde la página del repuesto.'}</Cerrada>
          ) : (
            <Escribir
              valor={c.chatMessage} onCambio={c.setChatMessage} onEnviar={c.submitChatMessage} enviando={c.isSending} subiendo={c.isUploadingImage} maximo={MAX_CHAT_MESSAGE} bloqueado={!c.canWriteText}
              ayuda={c.canWriteText ? 'Escribe tu mensaje' : 'Podrás escribir cuando la tienda responda'}
              nota={c.canWriteText ? `Fotos: ${c.imageCount} de ${MAX_CHAT_IMAGES}` : `Mientras tanto puedes mandar fotos de la pieza (${c.imageCount} de ${MAX_CHAT_IMAGES}, hasta 3 MB).`}
              foto={{ vista: c.selectedImagePreview, nombre: c.selectedImageFile?.name, peso: c.selectedImageFile?.size, quitar: c.removeSelectedImage, elegir: c.handleImageSelected, puede: c.canAttach, ayuda: c.imageCount >= MAX_CHAT_IMAGES ? `Llegaste a las ${MAX_CHAT_IMAGES} fotos` : 'Agregar una foto', inputRef: c.fileInputRef }}
            />
          )}
        </div>
        {!celular && <aside className="vc-lado" aria-label="Detalle de la cotización">{costado}</aside>}
      </HojaVista>

      {celular && detalle && <HojaVista titulo="Detalle de la cotización" bajada={sigue.estado} onCerrar={() => setDetalle(false)} pie={boton || undefined}>{costado}</HojaVista>}

      {c.editor.abierto && !c.closed && <EditorPrecio c={c} isFounder={Boolean(isFounder ?? user?.founder ?? user?.fundador)} />}
      {c.cambio.abierto && c.cambio.datos && <PedirCambio cambio={c.cambio} conPrecio={Boolean(q)} />}
      {c.mantener.abierto && <MantenerPrecio mantener={c.mantener} />}
      {c.reporte.abierto && <ReportarConversacion reporte={c.reporte} error={c.statusMessage?.type === 'error' ? c.statusMessage.text : ''} />}
      {c.reporte.enviado && (
        <HojaVista titulo="Recibimos tu reporte" onCerrar={c.reporte.cerrarEnviado} pie={<button type="button" className="vp-boton" onClick={c.reporte.cerrarEnviado}>Entendido</button>}>
          <Aviso tono="verde" icono={CheckCircle2}>Es confidencial. Lo revisaremos a la brevedad.</Aviso>
        </HojaVista>
      )}
      {c.enlace && (
        <HojaVista titulo="Enlace para compartir" bajada="Quien lo abra podrá ver y descargar el PDF." onCerrar={() => c.setEnlace('')}>
          <label className="vp-campo">Copia este enlace<input readOnly value={c.enlace} onFocus={(event) => event.target.select()} /></label>
        </HojaVista>
      )}
      {c.viewerImage && <FotoGrande src={c.viewerImage} onCerrar={() => c.setViewerImage(null)} />}

      <ConfirmDialog
        isOpen={c.confirmar === 'cancelarCambio'} title="¿Cancelar el cambio que pediste?" message="Vuelves al precio original de la tienda y podrás pagarlo mientras siga vigente."
        confirmLabel="Sí, cancelar el cambio" isBusy={c.isCancellingModification} tone="warning" onCancel={() => c.setConfirmar('')} onConfirm={c.cancelModification}
      />
      <ConfirmDialog
        isOpen={c.confirmar === 'eliminar'} title="¿Eliminar este precio?" message="El cliente dejará de verlo y no podrá pagarlo. Esto no se puede deshacer."
        confirmLabel="Sí, eliminarlo" isBusy={c.isDeletingQuote} onCancel={() => c.setConfirmar('')} onConfirm={c.deleteQuote}
      />
    </>
  );
}
