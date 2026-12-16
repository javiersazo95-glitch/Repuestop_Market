import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Clock, Inbox, Lock, MailOpen, ReceiptText, Search } from 'lucide-react';
import QuoteCard from './QuoteCard';
import InquiryCard from './inquiry/InquiryCard';
import ListPager from './ListPager';
import usePagedList from '../hooks/usePagedList';
import { BarraBuscar, Cargando, Contadores, Elegir, ErrorVista, SinResultados, Vacio, VistaPerfil, usePerfil } from './vista';
import { RepuestinAvatar } from './assistant/AssistantBits';
import { ROUTES } from '../routes/paths';
import { consejoCotizaciones } from '../utils/consejosPerfil';
import { isConversationPaused } from '../utils/quoteFlow';
import {
  countInquiryNews, inquiryBuyerState, inquirySellerState, isInquiryConversation, isQuotesMenuConversation,
} from '../utils/inquiry';
import '../styles/vista-conversaciones.css';

/**
 * «Mis cotizaciones» (comprador y taller) y «Cotizaciones de clientes» (tienda): quién espera qué, con su buscador. Las
 * preguntas de disponibilidad de Repuestín van en la misma lista. `quotesAsBuyer` dice de qué lado se mira.
 */
// Vista del comprador (igual que `mobile/app/(buyer)/messages.tsx`): cada conversación es una solicitud, una cotización
// recibida (también si pidió una modificación) o un acuerdo (conversación cerrada).
// Las preguntas de disponibilidad de Repuestín (`consulta_repuesto`) van en esta misma lista, como en la app.
const buyerThreadState = (conversation) => {
  if (isInquiryConversation(conversation)) return inquiryBuyerState(conversation);
  if (conversation.estado === 'CERRADA') return 'agreements';
  return conversation.cotizacion ? 'quotes' : 'requests';
};

// Vista del vendedor (igual que `mobile/app/(seller)/mensajes.tsx`): sin responder (también con modificación pendiente),
// respondidas (cotización enviada vigente) y cerradas.
const sellerThreadState = (conversation) => {
  if (isInquiryConversation(conversation)) return inquirySellerState(conversation);
  if (conversation.estado === 'CERRADA') return 'closed';
  return !conversation.cotizacion || isConversationPaused(conversation) ? 'pending' : 'sent';
};

export default function ProfileQuotesPanel({
  quotesAsBuyer,
  activeQuoteSource,
  onSelectQuote,
  initialFilter,
  cargando,
  error,
  onReintentar,
}) {
  const navigate = useNavigate();
  const perfil = usePerfil();
  const esTienda = !quotesAsBuyer;
  // `initialFilter`: "pending" cuando se llega desde "Cotizaciones por responder" (U6).
  const [quoteFilter, setQuoteFilter] = useState(initialFilter || 'all');
  const [quoteSearch, setQuoteSearch] = useState('');
  const [quoteSort, setQuoteSort] = useState('newest');

  const quoteConversations = useMemo(() => {
    const query = quoteSearch.trim().toLowerCase();
    return (activeQuoteSource || [])
      .filter(isQuotesMenuConversation)
      .filter((conversation) => {
        // Una modificación pendiente vuelve a dejar la conversación "sin responder".
        if (quotesAsBuyer && ['requests', 'quotes', 'agreements'].includes(quoteFilter)) return buyerThreadState(conversation) === quoteFilter;
        if (['pending', 'sent', 'closed'].includes(quoteFilter)) return sellerThreadState(conversation) === quoteFilter;
        if (quoteFilter === 'unread') return Number(conversation.mensajesNoLeidos || 0) > 0;
        return true;
      })
      .filter((conversation) => {
        if (!query) return true;
        return [conversation.id, conversation.otroParticipanteNombre, conversation.productoNombre, conversation.productoSku, conversation.sku, conversation.ultimoMensaje, conversation.consultaRepuesto, conversation.consultaVehiculo]
          .some((value) => String(value || '').toLowerCase().includes(query));
      })
      .sort((left, right) => {
        // La tienda ve primero las preguntas de Repuestín con novedades: son las que piden más atención.
        if (!quotesAsBuyer) {
          const leftNews = isInquiryConversation(left) && Number(left.mensajesNoLeidos || 0) > 0 ? 1 : 0;
          const rightNews = isInquiryConversation(right) && Number(right.mensajesNoLeidos || 0) > 0 ? 1 : 0;
          if (leftNews !== rightNews) return rightNews - leftNews;
        }
        const leftTime = new Date(left.ultimoMensajeFecha || left.updatedAt || 0).getTime() || 0;
        const rightTime = new Date(right.ultimoMensajeFecha || right.updatedAt || 0).getTime() || 0;
        return quoteSort === 'newest' ? rightTime - leftTime : leftTime - rightTime;
      });
  }, [activeQuoteSource, quoteFilter, quoteSearch, quoteSort, quotesAsBuyer]);
  const cuentas = useMemo(() => {
    const lista = (activeQuoteSource || []).filter(isQuotesMenuConversation);
    const estado = quotesAsBuyer ? buyerThreadState : sellerThreadState;
    const contar = (valor) => lista.filter((conversation) => estado(conversation) === valor).length;
    return { total: lista.length, unread: lista.filter((c) => Number(c.mensajesNoLeidos || 0) > 0).length, requests: contar('requests'), quotes: contar('quotes'), agreements: contar('agreements'), pending: contar('pending'), sent: contar('sent'), closed: contar('closed') };
  }, [activeQuoteSource, quotesAsBuyer]);
  const inquiryNews = useMemo(() => (quotesAsBuyer ? 0 : countInquiryNews(activeQuoteSource)), [activeQuoteSource, quotesAsBuyer]);
  const { pageItems, pagerProps } = usePagedList(quoteConversations, JSON.stringify([quoteFilter, quoteSearch, quoteSort, quotesAsBuyer]));

  const limpiar = () => { setQuoteFilter('all'); setQuoteSearch(''); };
  const consejo = cargando || error ? null : consejoCotizaciones({ total: cuentas.total, sinResponder: cuentas.pending, respondidas: quotesAsBuyer ? cuentas.quotes : cuentas.sent, sinLeer: cuentas.unread }, esTienda);
  const cifras = [
    ...(esTienda
      ? [{ id: 'pending', valor: cuentas.pending, texto: 'Por responder', icono: Clock, tono: 'ambar' }, { id: 'sent', valor: cuentas.sent, texto: 'Respondidas', icono: CheckCircle2, tono: 'azul' }, { id: 'closed', valor: cuentas.closed, texto: 'Cerradas', icono: Lock, tono: 'gris' }]
      : [{ id: 'quotes', valor: cuentas.quotes, texto: 'Con precio', icono: CheckCircle2, tono: 'verde' }, { id: 'requests', valor: cuentas.requests, texto: 'Esperando respuesta', icono: Clock, tono: 'azul' }, { id: 'agreements', valor: cuentas.agreements, texto: 'Cerradas', icono: Lock, tono: 'gris' }]),
    cuentas.unread > 0 && { id: 'unread', valor: cuentas.unread, texto: 'Sin leer', icono: MailOpen, tono: 'rojo' },
    { id: 'all', valor: cuentas.total, texto: 'Todas', icono: ReceiptText, tono: 'morado' },
  ];

  return (
    <VistaPerfil
      vista="cotizaciones" className="vc-cotizaciones" perfil={quotesAsBuyer && perfil === 'seller' ? 'buyer' : undefined} icono={ReceiptText}
      consejo={consejo && { ...consejo, ...(consejo.boton ? {} : !esTienda && cuentas.unread > 0 ? { boton: 'Leer', filtro: 'unread' } : {}), alTocar: () => (consejo.destino === 'catalogo' ? navigate(ROUTES.catalog) : setQuoteFilter(consejo.filtro || 'unread')) }}
    >
      {cargando ? <Cargando texto="Cargando tus cotizaciones…" /> : error ? <ErrorVista onReintentar={onReintentar} /> : cuentas.total === 0 ? (
        <Vacio
          icono={Inbox} titulo={esTienda ? 'Aún no te preguntan precios' : 'Aún no has pedido un precio'}
          accion={!esTienda && <button type="button" className="vp-boton" onClick={() => navigate(ROUTES.catalog)}><Search size={18} aria-hidden="true" /> Buscar repuestos</button>}
        >
          {esTienda ? 'Cuando un cliente te pregunte por un repuesto, lo verás aquí y podrás responderle con tu precio.' : 'Entra a un repuesto y pide su precio. La respuesta de la tienda queda aquí.'}
        </Vacio>
      ) : (
        <>
          <Contadores items={cifras} activo={quoteFilter} onElegir={setQuoteFilter} etiqueta="Filtrar cotizaciones" />
          {inquiryNews > 0 && (
            <div className="vp-aviso is-azul" role="status">
              <RepuestinAvatar size={38} />
              <div><strong>{inquiryNews === 1 ? '1 persona te pregunta si tienes un repuesto' : `${inquiryNews} personas te preguntan si tienes un repuesto`}</strong><p>Repuestín les recomendó tu tienda. Van arriba de la lista: respóndelas primero.</p></div>
            </div>
          )}
          <BarraBuscar valor={quoteSearch} onCambio={setQuoteSearch} placeholder={esTienda ? 'Busca por cliente o repuesto' : 'Busca por tienda o repuesto'}>
            <Elegir etiqueta="Ver primero" valor={quoteSort} onCambio={setQuoteSort} opciones={[{ id: 'newest', texto: 'Las más nuevas' }, { id: 'oldest', texto: 'Las más antiguas' }]} />
          </BarraBuscar>
          {quoteConversations.length === 0 ? <SinResultados que="cotizaciones" onLimpiar={limpiar} /> : (
            <>
              <div className="vp-lista is-doble">
                {pageItems.map((c) => (isInquiryConversation(c)
                  ? <InquiryCard key={c.id} conversation={c} mode={quotesAsBuyer ? 'buyer' : 'seller'} onOpen={onSelectQuote} />
                  : <QuoteCard key={c.id} quote={c} mode={quotesAsBuyer ? 'buyer' : 'seller'} onSelectQuote={onSelectQuote} onOpenReport={(conversation) => onSelectQuote(conversation, { openReport: true })} />
                ))}
              </div>
              <ListPager pagerProps={pagerProps} itemLabel="cotizaciones" />
            </>
          )}
        </>
      )}
    </VistaPerfil>
  );
}
