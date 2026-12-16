import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, Clock, Flag, Handshake, Headphones, Inbox, MailOpen, PenLine } from 'lucide-react';
import { getMyMediationsApi, getMyReportsApi, getMySupportTicketsApi } from '../services/api';
import { MEDIATION_STATUS_LABELS } from '../data/mediationStatus';
import { helpContactPath } from '../routes/paths';
import { consejoSoporte } from '../utils/consejosPerfil';
import MediationCaseView from './MediationCaseView';
import SupportTicketDetailModal, { ESTADOS_SOPORTE } from './SupportTicketDetailModal';
import { Aviso, BarraBuscar, Cargando, Contadores, Elegir, ErrorVista, Estado, Ficha, SinResultados, Vacio, VistaPerfil } from './vista';
import { fechaCorta } from './conversacion/Conversacion';

// Un caso deja de estar abierto al llegar a uno de estos estados (mismos valores que usa el sidebar del centro de ayuda).
const CLOSED_STATUSES = ['RESUELTO', 'CERRADO', 'CANCELADO', 'RESUELTA', 'CERRADA'];

const AREAS = [
  { id: 'todos', texto: 'Todo' },
  { id: 'soporte', texto: 'Consultas a soporte' },
  { id: 'reclamos', texto: 'Reclamos' },
  { id: 'reportes', texto: 'Reportes' },
];
const AREA = { reclamos: ['Reclamo', Handshake], reportes: ['Reporte', Flag], soporte: ['Consulta a soporte', Headphones] };

function toList(response) {
  return Array.isArray(response) ? response : response?.content || [];
}
function isClosed(status) {
  return CLOSED_STATUSES.includes(String(status || '').toUpperCase());
}

/** «Hablar con soporte»: las consultas, los reclamos y los reportes de la cuenta, en una sola lista. */
export default function ProfileSupportPanel({ user, deepLinkTicketId, onClearDeepLink }) {
  const userId = user?.userId ?? user?.id;
  const isSeller = Boolean(user?.sellerId);
  const [tickets, setTickets] = useState([]);
  const [reports, setReports] = useState([]);
  const [mediations, setMediations] = useState([]);
  const [activeArea, setActiveArea] = useState('todos');
  const [buscar, setBuscar] = useState('');
  const [stateFilter, setStateFilter] = useState('abiertos');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedTicketId, setSelectedTicketId] = useState(null);

  // Notificacion de soporte: abre la consulta directo. Se marca para no reabrirla si el
  // usuario la cierra y la URL sigue con `?ticket=`.
  const openedTicketRef = useRef(null);
  useEffect(() => {
    if (!deepLinkTicketId) {
      openedTicketRef.current = null;
      return;
    }
    if (openedTicketRef.current === deepLinkTicketId) return;
    openedTicketRef.current = deepLinkTicketId;
    setSelectedTicketId(deepLinkTicketId);
  }, [deepLinkTicketId]);

  // El caso abierto vive en la URL (`/perfil/consultas?caso=<pedidoId>`) para que
  // el botón atrás del navegador cierre el expediente y el enlace sea compartible.
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const openCaseId = searchParams.get('caso');
  const closeCase = () => {
    // Abierto desde otra vista: "volver" regresa alli (ver currentPathForBack).
    const from = location.state?.from;
    if (from && from !== `${location.pathname}${location.search}`) { navigate(from); return; }
    const next = new URLSearchParams(searchParams);
    next.delete('caso');
    next.delete('pestana');
    setSearchParams(next);
  };

  const loadCases = useCallback(async () => {
    if (!userId) { setLoading(false); return; }
    setLoading(true);
    setError('');
    try {
      // Los reclamos (mediaciones) fallan sin tumbar el resto: son una sección más, como en la app.
      const [ticketsRes, reportsRes, mediationsRes] = await Promise.all([
        getMySupportTicketsApi(userId),
        getMyReportsApi(userId),
        getMyMediationsApi(userId).catch(() => []),
      ]);
      setTickets(toList(ticketsRes));
      setReports(toList(reportsRes));
      setMediations(toList(mediationsRes));
    } catch (requestError) {
      setError(requestError.message || 'No se pudieron cargar tus reportes y consultas.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => { loadCases(); }, [loadCases]);

  // Los reportes de chat ya no se crean como ticket de soporte con un texto
  // mágico (ver QuoteDetailModal): se guardan directo en la tabla real de
  // reportes, que es lo que se lee arriba en `reports`. Este filtro solo
  // protege datos históricos creados con el flujo viejo, para que no
  // aparezcan duplicados también en "Soporte técnico".
  const supportTickets = useMemo(
    () => tickets.filter((ticket) => !String(ticket.reason || '').startsWith('Reporte de chat:')),
    [tickets]
  );

  // Los tres orígenes se llevan a la misma forma para listarlos juntos, por fecha y con un solo filtro de estado.
  const cases = useMemo(() => {
    const rows = [
      ...mediations.map((mediation) => {
        // `orderId` es el número que se muestra («9900 0000 14»); el expediente se abre con el id real del pedido.
        const pedido = mediation.pedidoIdReal ?? mediation.orderId;
        const cerrado = isClosed(mediation.status);
        return {
          key: `m-${mediation.id}`,
          area: 'reclamos',
          status: mediation.status || 'EN_MEDIACION',
          estado: MEDIATION_STATUS_LABELS[mediation.status] || 'En mediación',
          tono: cerrado ? 'verde' : 'morado',
          titulo: mediation.title || `Reclamo del pedido ${mediation.orderId ? `#${mediation.orderId}` : ''}`.trim(),
          detalle: (cerrado ? mediation.resolutionReason : mediation.nextAction) || mediation.reason || mediation.stage,
          numero: mediation.externalId || (mediation.orderId ? `#${mediation.orderId}` : null),
          fecha: mediation.updatedAt || mediation.createdAt,
          onOpen: pedido ? () => { const next = new URLSearchParams(searchParams); next.set('caso', pedido); setSearchParams(next); } : undefined,
          accion: 'Ver el reclamo',
        };
      }),
      ...reports.map((report) => ({
        key: `r-${report.id}`,
        area: 'reportes',
        status: report.status || 'EN_PROCESO',
        estado: 'Reportado',
        tono: 'gris',
        titulo: `Reporte a ${report.reportadoName || 'un usuario'}`,
        detalle: report.descripcion || report.motivo,
        numero: report.idExterno || report.id,
        fecha: report.fechaCreacion,
      })),
      ...supportTickets.map((ticket) => ({
        key: `t-${ticket.id}`,
        area: 'soporte',
        status: ticket.status || 'ABIERTO',
        ...(([estado, tono]) => ({ estado, tono }))(ESTADOS_SOPORTE[ticket.status] || ESTADOS_SOPORTE.ABIERTO),
        titulo: ticket.reason || ticket.subject || 'Consulta a soporte',
        detalle: ticket.lastMessage || ticket.message || ticket.supportResponse,
        numero: `#${ticket.externalId || ticket.id}`,
        fecha: ticket.createdAt,
        porLeer: ticket.responseRead === false,
        onOpen: () => setSelectedTicketId(ticket.id),
        accion: ticket.responseRead === false ? 'Leer la respuesta' : 'Ver la consulta',
      })),
    ];
    return rows.sort((a, b) => new Date(b.fecha || 0) - new Date(a.fecha || 0));
  }, [reports, supportTickets, mediations, searchParams, setSearchParams]);

  const texto = buscar.trim().toLowerCase();
  const pasaEstado = {
    abiertos: (item) => !isClosed(item.status), porLeer: (item) => item.porLeer, cerrados: (item) => isClosed(item.status), todos: () => true,
  };
  const contar = (id) => cases.filter(pasaEstado[id]).length;
  const visibles = cases.filter((item) => (
    (activeArea === 'todos' || item.area === activeArea) && pasaEstado[stateFilter](item)
    && (!texto || [item.titulo, item.detalle, item.numero].some((valor) => String(valor || '').toLowerCase().includes(texto)))
  ));

  const primeraVez = loading && cases.length === 0;
  const porLeer = contar('porLeer');
  const consejo = primeraVez || error ? null : consejoSoporte({ abiertos: contar('abiertos'), porLeer });
  const escribir = () => navigate(helpContactPath());

  return (
    <VistaPerfil
      vista="consultas" icono={Headphones}
      consejo={consejo && { ...consejo, ...(porLeer ? { boton: 'Leer', alTocar: () => setStateFilter('porLeer') } : {}) }}
      accion={<button type="button" className="vp-boton" onClick={escribir}><PenLine size={18} aria-hidden="true" /> Escribir a soporte</button>}
    >
      {primeraVez ? <Cargando texto="Cargando tus casos…" /> : error && cases.length === 0 ? <ErrorVista onReintentar={loadCases}>{error}</ErrorVista> : cases.length === 0 ? (
        <Vacio icono={Headphones} titulo="No tienes casos" accion={<button type="button" className="vp-boton" onClick={escribir}>Escribir a soporte</button>}>
          Cuando nos escribas, abras un reclamo o reportes a alguien, lo sigues desde aquí.
        </Vacio>
      ) : (
        <>
          <Contadores
            activo={stateFilter} onElegir={setStateFilter} etiqueta="Filtrar casos"
            items={[
              porLeer > 0 && { id: 'porLeer', valor: porLeer, texto: porLeer === 1 ? 'Respuesta por leer' : 'Respuestas por leer', icono: MailOpen, tono: 'rojo' },
              { id: 'abiertos', valor: contar('abiertos'), texto: 'Abiertos', icono: Clock, tono: 'azul' },
              { id: 'cerrados', valor: contar('cerrados'), texto: 'Resueltos', icono: CheckCircle2, tono: 'verde' },
              { id: 'todos', valor: cases.length, texto: 'Todos', icono: Inbox, tono: 'gris' },
            ]}
          />
          <BarraBuscar valor={buscar} onCambio={setBuscar} placeholder="Busca por tema o número">
            <Elegir etiqueta="Ver" valor={activeArea} onCambio={setActiveArea} opciones={AREAS} />
          </BarraBuscar>
          {error && <Aviso tono="rojo" icono={AlertTriangle}>{error}</Aviso>}
          {visibles.length === 0 ? (
            stateFilter === 'abiertos' && activeArea === 'todos' && !texto
              ? <Vacio icono={CheckCircle2} titulo="No tienes casos abiertos" accion={<button type="button" className="vp-boton is-suave" onClick={() => setStateFilter('todos')}>Ver los anteriores</button>}>Si necesitas ayuda, escríbenos.</Vacio>
              : <SinResultados que="casos" onLimpiar={() => { setStateFilter('todos'); setActiveArea('todos'); setBuscar(''); }} />
          ) : (
            <div className="vp-lista">
              {visibles.map((item) => {
                const [area, Icono] = AREA[item.area];
                return (
                  <Ficha
                    key={item.key} className="vc-ficha" icono={Icono} onAbrir={item.onOpen} tono={item.porLeer ? 'rojo' : undefined}
                    arriba={[area, item.numero, item.fecha && fechaCorta(item.fecha)].filter(Boolean).join(' · ')} titulo={item.titulo}
                    estado={<>{item.porLeer && <span className="vc-sin-leer">Te respondimos</span>}<Estado tono={item.tono}>{item.estado}</Estado></>}
                    acciones={item.onOpen && <button type="button" className={`vp-boton ${item.porLeer ? '' : 'is-suave'}`} onClick={item.onOpen}>{item.accion} <ArrowRight size={17} aria-hidden="true" /></button>}
                  >
                    {item.detalle && <p className="vc-siguiente vc-corto">{item.detalle}</p>}
                  </Ficha>
                );
              })}
            </div>
          )}
        </>
      )}

      {selectedTicketId && (
        <SupportTicketDetailModal
          key={selectedTicketId}
          ticketId={selectedTicketId}
          userId={userId}
          user={user}
          onClose={() => {
            setSelectedTicketId(null);
            openedTicketRef.current = null;
            onClearDeepLink?.('ticket');
          }}
          onUpdated={loadCases}
        />
      )}
      {/* Las notificaciones de mediación apuntan a esta vista con `?caso=`. */}
      {openCaseId && (
        <MediationCaseView
          key={openCaseId}
          pedidoId={openCaseId}
          user={user}
          mode={isSeller ? 'seller' : 'buyer'}
          initialTab={searchParams.get('pestana') === 'mediador' ? 'mediator' : 'chat'}
          onClose={closeCase}
          onChanged={loadCases}
        />
      )}
    </VistaPerfil>
  );
}
