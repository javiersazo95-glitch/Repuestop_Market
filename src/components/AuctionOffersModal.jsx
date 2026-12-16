import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, AlertTriangle, CheckCircle2, ChevronDown, Clock, Lightbulb, MapPin, MinusCircle, PackageCheck, PackageSearch, ShieldCheck, Star, Tag, Truck, XCircle } from 'lucide-react';
import { acceptAuctionOffer, getAuctionDetail, markAuctionOfferSeen, rejectAuctionOffer } from '../services/auctionApi';
import { resolveMediaUrl } from '../services/api';
import { auctionCheckoutPath } from '../routes/paths';
import { availabilityLabel, availabilitySentence } from '../utils/availability';
import { evaluateOffer, shippingClass, suggestOffer } from '../utils/auctionOfferFit';
import { offerRemainingText } from '../utils/offerValidity';
import { usePaymentDeadline } from '../utils/paymentDeadline';
import { plural } from '../utils/consejosPerfil';
import { dinero } from '../utils/encargos';
import AuctionAvatar from './AuctionAvatar';
import AuctionImageViewer from './AuctionImageViewer';
import ConfirmDialog from './ConfirmDialog';
import RejectOfferDialog from './RejectOfferDialog';
import StoreProfileLink from './StoreProfileLink';
import LineasOferta from './encargos/LineasOferta';
import { Aviso, Cargando, ErrorVista, Estado, Ficha, HojaVista, Vacio } from './vista';
import '../styles/auction-offers.css';
import '../styles/vista-repuestos.css';

const fecha = (iso) => (iso ? new Date(iso).toLocaleString('es-CL', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
const NIVEL = { ok: ['verde', 'Cumple lo que pediste'], warn: ['ambar', 'Revisa las condiciones'], bad: ['rojo', 'No cumple todo'] };
const PUNTO = { ok: ['verde', CheckCircle2], warn: ['ambar', AlertTriangle], bad: ['rojo', XCircle], neutral: ['gris', MinusCircle] };

/** Cómo y desde dónde llega: dirección si es retiro, y qué pasa con el costo del envío. */
function Entrega({ oferta }) {
  const tipo = shippingClass(oferta.tipoEntrega);
  const lugar = [oferta.tiendaComuna, oferta.tiendaRegion].filter(Boolean).join(', ');
  if (!tipo || tipo === 'any') return null;
  if (tipo === 'pickup') {
    return (
      <Aviso tono="ambar" icono={MapPin} titulo={`Lo retiras en la tienda${lugar ? ` · ${lugar}` : ''}`}>
        {oferta.direccionRetiro ? `Dirección: ${oferta.direccionRetiro}.` : 'La tienda te dirá la dirección.'} Te conviene solo si puedes ir a buscarlo.
      </Aviso>
    );
  }
  if (tipo === 'home') {
    return (
      <Aviso tono="verde" icono={Truck} titulo={`Te lo llevan a tu casa${lugar ? ` · tienda en ${lugar}` : ''}`}>
        {oferta.costoEnvio > 0 ? `El envío cuesta ${dinero(oferta.costoEnvio)} y se suma al pagar.` : 'El envío es gratis.'}
      </Aviso>
    );
  }
  return (
    <Aviso tono="ambar" icono={Truck} titulo={`Te lo mandan y pagas el envío aparte${lugar ? ` · tienda en ${lugar}` : ''}`}>
      La tienda está en otra comuna. El envío no está en este precio: lo pagas al recibirlo.
    </Aviso>
  );
}

function FichaOferta({ oferta, numero, calce, encargo, sugerida, masBarata, abierto, onAceptar, onRechazar, abierta: abiertaAlEntrar }) {
  const [abierta, setAbierta] = useState(abiertaAlEntrar);
  const [verFoto, setVerFoto] = useState(false);
  const avisada = useRef(false);
  // La tienda ve que el comprador revisó su oferta apenas se abre el detalle.
  useEffect(() => {
    if (!abierta || avisada.current || !encargo?.id || !oferta?.id) return;
    avisada.current = true;
    markAuctionOfferSeen(encargo.id, oferta.id).catch(() => { avisada.current = false; });
  }, [abierta, encargo?.id, oferta?.id]);

  const cubre = calce.coverage;
  const vigentes = (oferta.lineas || []).filter((linea) => linea.vigente);
  const aceptada = oferta.aceptada;
  const descartada = !aceptada && oferta.estado === 'DESCARTADA';
  const rechazada = !aceptada && oferta.estado === 'RECHAZADA';
  const vencida = !aceptada && !descartada && !rechazada && Boolean(oferta.vencida);
  const enCarrera = !aceptada && !descartada && !rechazada;
  const sePuedeAceptar = abierto && enCarrera && !vencida && (!oferta.lineas?.length || vigentes.length > 0);
  const faltan = oferta.itemsFaltantes || [];
  const total = cubre ? cubre.total : (oferta.precioFinal ?? oferta.precio);
  const foto = <AuctionAvatar src={oferta.tiendaLogoUrl} name={oferta.nombreTienda} isStore storeId={oferta.proveedorId} />;
  const [tono, nivel] = NIVEL[calce.level];
  const condiciones = [
    ['Cómo llega', oferta.tipoEntrega],
    oferta.costoEnvio > 0 && ['Envío', `${dinero(oferta.costoEnvio)}, se suma al pagar`],
    oferta.envioPorPagar && ['Envío', 'Lo pagas aparte'],
    ['¿Lo tiene?', availabilitySentence(oferta.disponibilidadDias) || availabilityLabel(oferta.disponibilidadDias)],
    ['Cuánto demora', oferta.tiempoEntrega],
    ['Garantía', oferta.garantia || 'Garantía legal'],
    ['La oferta vale por', [oferta.vigencia, offerRemainingText(oferta)].filter(Boolean).join(' · ')],
  ].filter(Boolean);

  return (
    <Ficha
      className="vr-oferta"
      tono={aceptada ? 'verde' : undefined}
      foto={oferta.tiendaLogoUrl ? <button type="button" onClick={() => setVerFoto(true)} aria-label={`Ver foto de ${oferta.nombreTienda || 'la tienda'}`}>{foto}</button> : foto}
      arriba={`Oferta ${numero} · ${fecha(oferta.fechaEnvio)}`}
      titulo={<StoreProfileLink storeId={oferta.proveedorId} name={oferta.nombreTienda} showLabel>{oferta.nombreTienda}</StoreProfileLink>}
      datos={[
        <span className="vr-nota-tienda" key="nota"><Star size={15} aria-hidden="true" /> {oferta.tiendaRating ? `${Number(oferta.tiendaRating).toFixed(1).replace('.', ',')} de 5` : 'Sin opiniones aún'}</span>,
        cubre && cubre.totalItems > 1 ? `Tiene ${cubre.coveredItems} de los ${cubre.totalItems} repuestos` : oferta.productoTitulo,
      ]}
      precio={dinero(total)}
      precioNota={cubre && cubre.coveredItems < cubre.totalItems ? 'Por lo que incluye' : 'Precio total'}
      acciones={(
        <>
          {sePuedeAceptar && <button type="button" className="vp-boton" onClick={onAceptar}><CheckCircle2 size={17} aria-hidden="true" /> {faltan.length ? 'Aceptar lo que tiene' : 'Aceptar oferta'}</button>}
          <button type="button" className="vp-enlace vr-mas" aria-expanded={abierta} onClick={() => setAbierta((v) => !v)}>{abierta ? 'Ver menos' : 'Ver detalle'} <ChevronDown size={16} aria-hidden="true" /></button>
          {sePuedeAceptar && <button type="button" className="vp-enlace is-peligro" onClick={onRechazar}><XCircle size={16} aria-hidden="true" /> Rechazar</button>}
        </>
      )}
    >
      <div className="vr-estados">
        {aceptada && <Estado tono="verde" icono={CheckCircle2}>La aceptaste</Estado>}
        {sugerida && !aceptada && <Estado tono="morado" icono={Lightbulb}>La que más te conviene</Estado>}
        {enCarrera && <Estado tono={tono}>{nivel}</Estado>}
        {masBarata && enCarrera && <Estado tono="azul" icono={Tag}>La más barata</Estado>}
        {descartada && <Estado>Ya compraste estos repuestos</Estado>}
        {rechazada && <Estado>La rechazaste</Estado>}
        {vencida && <Estado icono={Clock}>Venció</Estado>}
      </div>
      <Entrega oferta={oferta} />
      {abierta && (
        <div className="vr-detalle">
          <LineasOferta lineas={oferta.lineas} caida={(linea) => !linea.vigente} nota={(linea) => (linea.vigente ? '' : 'Ya se lo compras a otra tienda')} />
          {faltan.length > 0 && (
            <Aviso tono="ambar" icono={AlertTriangle} titulo={`No incluye: ${faltan.join(', ')}`}>
              Si la aceptas, {faltan.length === 1 ? 'ese repuesto queda disponible' : 'esos repuestos quedan disponibles'} para que otra tienda te {faltan.length === 1 ? 'lo' : 'los'} ofrezca.
            </Aviso>
          )}
          <dl className="vp-datos">{condiciones.map(([nombre, valor], i) => <div key={`${nombre}-${i}`}><dt>{nombre}</dt><dd>{valor || '—'}</dd></div>)}</dl>
          {oferta.notas && <div className="vr-mensaje"><strong>Mensaje de la tienda</strong><p>{oferta.notas}</p></div>}
          <div>
            <h4>Comparado con lo que pediste</h4>
            <ul className="vr-puntos">
              {calce.checks.map((punto) => {
                const [color, Icono] = PUNTO[punto.status];
                return <li key={punto.key} className={`is-${color}`}><Icono size={18} aria-hidden="true" /><span><strong>{punto.label}</strong>{punto.detail}</span></li>;
              })}
            </ul>
          </div>
        </div>
      )}
      {rechazada && <Aviso tono="gris" icono={XCircle}>Rechazaste esta oferta{oferta.motivoRechazo ? `: «${oferta.motivoRechazo}»` : ''}. La tienda ya lo sabe y puede mejorarla.</Aviso>}
      {verFoto && <AuctionImageViewer photos={[resolveMediaUrl(oferta.tiendaLogoUrl)]} title={oferta.nombreTienda} onClose={() => setVerFoto(false)} className="is-top" />}
    </Ficha>
  );
}

/**
 * Las ofertas que recibió un encargo, para quien lo publicó: las compara con lo que pidió y acepta las que le sirven, completas
 * o en parte; lo que falte sigue disponible para otras tiendas. Lo aceptado se paga junto desde el pie.
 */
export default function AuctionOffersModal({ isOpen, ...props }) {
  return isOpen ? <OfertasRecibidas {...props} /> : null;
}

function OfertasRecibidas({ onClose, auctionId, onChanged, onOpenPurchase, onViewOrder, focusOfferId = null }) {
  const navigate = useNavigate();
  const [encargo, setEncargo] = useState(null);
  const [error, setError] = useState('');
  const [porAceptar, setPorAceptar] = useState(null);
  const [porRechazar, setPorRechazar] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const plazo = usePaymentDeadline(encargo?.pagoPendienteVenceEn);

  const cargar = useCallback(async () => {
    setError('');
    try {
      setEncargo(await getAuctionDetail(auctionId));
    } catch (err) {
      setError(err?.message || 'No pudimos cargar las ofertas.');
    }
  }, [auctionId]);
  useEffect(() => { cargar(); }, [cargar]);

  const ofertas = useMemo(() => {
    const vigentes = (oferta) => (oferta.lineas || []).filter((linea) => linea.vigente).length;
    return [...(encargo?.cotizaciones || [])].sort((a, b) => Number(b.aceptada) - Number(a.aceptada)
      || vigentes(b) - vigentes(a)
      || (a.precioFinal ?? a.precio ?? 0) - (b.precioFinal ?? b.precio ?? 0));
  }, [encargo]);

  const abierto = encargo?.estado === 'ACTIVA' && new Date(encargo.fechaLimite).getTime() > Date.now();
  const aceptadas = ofertas.filter((oferta) => oferta.aceptada).length;
  const enCarrera = ofertas.filter((oferta) => !oferta.aceptada && !oferta.vencida && oferta.estado !== 'DESCARTADA' && oferta.estado !== 'RECHAZADA');
  const sugerencia = abierto && enCarrera.length > 0 ? suggestOffer(encargo, enCarrera) : null;
  const precios = enCarrera.map((oferta) => evaluateOffer(encargo, oferta).total).filter((valor) => valor > 0);
  const masBajo = enCarrera.length > 1 && precios.length > 0 ? Math.min(...precios) : null;
  const items = encargo?.items || [];
  const pendientes = items.filter((item) => item.pendiente);
  const pagadas = encargo?.ofertasPagadas ?? 0;
  const porPagar = Math.max(0, aceptadas - pagadas);

  const aceptar = async () => {
    setGuardando(true);
    setError('');
    try {
      await acceptAuctionOffer(auctionId, porAceptar.id, porAceptar.precioFinal ?? porAceptar.precio);
      setPorAceptar(null);
      await cargar();
      onChanged?.();
      // Lo que sigue a aceptar es pagar.
      onClose();
      navigate(auctionCheckoutPath(auctionId));
    } catch (err) {
      setError(err?.message || 'No pudimos registrar tu aceptación.');
    } finally {
      setGuardando(false);
    }
  };

  const rechazar = async (motivo) => {
    setGuardando(true);
    setError('');
    try {
      await rejectAuctionOffer(auctionId, porRechazar.id, motivo);
      setPorRechazar(null);
      await cargar();
      onChanged?.();
    } catch (err) {
      setError(err?.message || 'No pudimos rechazar la oferta.');
    } finally {
      setGuardando(false);
    }
  };

  const cerrarDialogo = () => { if (!guardando) { setPorAceptar(null); setPorRechazar(null); setError(''); } };
  const puedePagar = porPagar > 0 && onOpenPurchase;
  const puedeVerPedido = pagadas > 0 && onViewOrder;

  return (
    <>
      <HojaVista
        ancha
        className="vr-ofertas"
        titulo={ofertas.length ? plural(ofertas.length, 'oferta recibida', 'ofertas recibidas') : 'Ofertas recibidas'}
        bajada={encargo && [encargo.repuestoSolicitado, [encargo.marca, encargo.modelo, encargo.anio].filter(Boolean).join(' ')].filter(Boolean).join(' · ')}
        icono={<span className="vr-hoja-icono"><PackageSearch size={22} aria-hidden="true" /></span>}
        fijo={guardando}
        onCerrar={onClose}
        pie={(puedePagar || puedeVerPedido) && (
          <>
            <p className="vr-pie-texto" role="status">
              <strong>{porPagar > 0 ? `${plural(porPagar, 'tienda aceptada', 'tiendas aceptadas')} por pagar${encargo.pagoPendienteTotal ? ` · ${dinero(encargo.pagoPendienteTotal)}` : ''}` : 'Ya está pagado'}</strong>
              {porPagar > 0 && plazo && <span className={plazo.expired ? 'is-mal' : ''}>{plazo.text}</span>}
            </p>
            {puedeVerPedido && <button type="button" className={`vp-boton ${porPagar > 0 ? 'is-suave' : ''}`} onClick={() => { onClose(); onViewOrder(); }}><PackageCheck size={17} aria-hidden="true" /> Ver pedido</button>}
            {puedePagar && <button type="button" className="vp-boton is-verde" onClick={() => { onClose(); onOpenPurchase(); }}>Continuar con el pago</button>}
          </>
        )}
      >
        {!encargo ? (error ? <ErrorVista onReintentar={cargar}>{error}</ErrorVista> : <Cargando texto="Cargando ofertas" filas={2} />) : (
          <>
            <dl className="vp-datos vr-pediste" aria-label="Lo que pediste">
              <div><dt>Quieres pagar hasta</dt><dd>{encargo.presupuestoMaximo ? dinero(encargo.presupuestoMaximo) : 'Sin tope'}</dd></div>
              <div><dt>Lo necesitas en</dt><dd>{encargo.tiempoMaximoEnvio || 'A convenir'}</dd></div>
              <div><dt>Entrega</dt><dd>{encargo.tipoEnvio || 'Cualquiera'}</dd></div>
              {items.length > 0 && <div><dt>Repuestos elegidos</dt><dd>{items.length - pendientes.length} de {items.length}</dd></div>}
              {abierto && <div><dt>Cierra</dt><dd>{fecha(encargo.fechaLimite)}</dd></div>}
            </dl>
            {error && !porAceptar && !porRechazar && <Aviso tono="rojo" icono={AlertCircle}>{error}</Aviso>}
            {abierto && pendientes.length > 0 && pendientes.length < items.length && (
              <Aviso icono={PackageSearch} titulo={`Te ${pendientes.length === 1 ? 'falta 1 repuesto' : `faltan ${pendientes.length} repuestos`} por elegir`}>{pendientes.map((item) => item.repuesto).join(' · ')}</Aviso>
            )}
            {sugerencia && <Aviso tono="morado" icono={Lightbulb} titulo="Nuestra sugerencia">{sugerencia.reason}</Aviso>}
            {ofertas.length === 0 ? (
              <Vacio icono={PackageSearch} titulo="Aún no recibes ofertas">Las tiendas ya fueron avisadas. Te contaremos cuando llegue la primera.</Vacio>
            ) : ofertas.map((oferta, i) => {
              const calce = evaluateOffer(encargo, oferta);
              return (
                <FichaOferta
                  key={oferta.id}
                  oferta={oferta}
                  numero={i + 1}
                  calce={calce}
                  encargo={encargo}
                  sugerida={sugerencia?.quoteId === oferta.id}
                  masBarata={masBajo != null && calce.total === masBajo}
                  abierto={abierto}
                  abierta={focusOfferId === oferta.id}
                  onAceptar={() => { setError(''); setPorAceptar(oferta); }}
                  onRechazar={() => { setError(''); setPorRechazar(oferta); }}
                />
              );
            })}
            {porPagar > 0 && <p className="vr-nota"><ShieldCheck size={16} aria-hidden="true" /> Todo lo que aceptas se paga junto, aunque sea de varias tiendas.</p>}
          </>
        )}
      </HojaVista>

      <RejectOfferDialog isOpen={Boolean(porRechazar)} storeName={porRechazar?.nombreTienda} isBusy={guardando} error={error} onConfirm={rechazar} onCancel={cerrarDialogo} />
      <ConfirmDialog
        isOpen={Boolean(porAceptar)}
        tone="go"
        title="Aceptar oferta"
        message={porAceptar ? `¿Aceptar la oferta de ${porAceptar.nombreTienda} por ${dinero(evaluateOffer(encargo, porAceptar).total || porAceptar.precioFinal || porAceptar.precio)}? Las otras ofertas por los mismos repuestos ya no podrán elegirse. Después completas el pago.` : ''}
        confirmLabel="Sí, aceptar oferta"
        cancelLabel="No, volver"
        isBusy={guardando}
        error={error}
        onConfirm={aceptar}
        onCancel={cerrarDialogo}
      />
    </>
  );
}
