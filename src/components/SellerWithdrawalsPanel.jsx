import React, { useState } from 'react';
import {
  AlertCircle, AlertTriangle, ArrowRight, CalendarDays, CheckCircle2, Clock, Eye, EyeOff, HelpCircle, History, Info, Landmark, Loader2, Package,
  RotateCcw, ShieldCheck, Wallet, X,
} from 'lucide-react';
import { sellerCodeShort } from '../data/orderIdentity';
import { usePermisosTienda } from '../hooks/usePermisosTienda';
import { useRetiros } from '../hooks/useRetiros';
import { fechaLarga } from '../utils/activacionTienda';
import { consejoRetiros, plural } from '../utils/consejosPerfil';
import { abrirCandado } from '../utils/permisosTienda';
import { Aviso, BarraBuscar, Cargando, Contadores, ErrorVista, Estado, Ficha, HojaVista, SinResultados, Vacio, VistaPerfil } from './vista';
import { BankAccountModal } from './retiros/CuentaBancaria';
import VentaDetalle from './retiros/VentaDetalle';
import {
  formatAccountNumber, formatAccountType, formatCLP, formatDate, getNextThursdayFormatted, getRemainingDaysInfo, isCompleteBankAccount, maskAccountNumber,
} from './retiros/formato';
import '../styles/vista-dinero.css';

// «Configuración» y el Resumen usan esta misma regla.
export { isCompleteBankAccount };

const A_LA_VISTA = 3;

const AYUDA = {
  ahora: {
    titulo: 'Cómo funciona tu dinero',
    textos: [
      'Aquí ves la plata de tus ventas: lo que puedes retirar ahora y lo que se libera más adelante.',
      'Puedes retirar: ventas finalizadas que ya pasaron el plazo de arrepentimiento del comprador. Puedes pedir su depósito hoy.',
      'Se libera pronto: ventas finalizadas que siguen en el plazo de arrepentimiento del comprador (10 días desde la entrega, derecho de retracto de la Ley 19.496, art. 3 bis). Se liberan solas en la fecha indicada y pasan a «Puedes retirar».',
      'Los depósitos se hacen todos los jueves en la cuenta bancaria registrada de tu tienda.',
    ],
  },
  liberar: {
    titulo: 'Por qué hay que esperar',
    textos: [
      'Retenemos el monto mientras el comprador puede arrepentirse de la compra: 10 días desde la entrega. No es una regla de RepuesTop: es un derecho que la ley le da a todo comprador en Chile.',
      'La Ley N° 19.496 de Protección de los Derechos de los Consumidores (artículo 3 bis, letra b, reforzado por la Ley Pro Consumidor N° 21.398 de 2021) establece que en toda compra por internet el comprador puede arrepentirse, sin dar explicaciones, dentro de 10 días contados desde que recibe el producto. En productos como los repuestos, la tienda no puede excluir este derecho.',
      'Si el comprador se arrepiente y devuelve el producto en buen estado, la ley obliga a devolverle todo lo que pagó, sin descontar gastos. Como el pago lo recibe RepuesTop, guardar tu venta durante ese plazo nos permite devolverle directamente, sin pedirte plata de vuelta ni dejarte un saldo en contra en tus próximos retiros.',
      'Sumamos 1 día de margen para recibir y procesar un aviso de arrepentimiento que llegue el último día del plazo. Por eso cada venta muestra su fecha exacta de liberación.',
      'Este respaldo también juega a tu favor: el comprador compra con más confianza sabiendo que la ley lo protege, y si no se arrepiente (o el producto vuelve dañado por su culpa) la venta es tuya completa.',
      'No tienes que hacer nada: cada venta se libera sola en la fecha indicada y pasa a «Puedes retirar».',
    ],
  },
  cargos: {
    titulo: 'De dónde salen los descuentos',
    textos: [
      'Un mediador de RepuesTop revisó estos casos de forma imparcial y resolvió a favor del comprador, porque la venta no cumplió lo ofrecido por la tienda (por ejemplo, el producto llegó con falla o no correspondía a lo publicado).',
      'Se le devolvió todo al comprador y la comisión de Flow, que no se recupera, la asume la tienda. El monto se descuenta de tu próximo retiro.',
      'Si un reclamo por garantía termina en reembolso cuando esa venta ya se te había pagado, lo que se te pagó de más (lo devuelto, menos la comisión que se te reintegra, más el cargo de Flow por el reembolso) aparece aquí como «Venta ya pagada» y se descuenta de tu próximo retiro. Si no tienes ventas con que cubrirlo, RepuesTop te contactará para que lo transfieras.',
    ],
  },
};

const ESTADOS_RETIRO = {
  SOLICITADO: { texto: 'Solicitado', tono: 'azul', icono: Clock },
  PAGADO: { texto: 'Depositado', tono: 'verde', icono: CheckCircle2 },
  RECHAZADO: { texto: 'Rechazado', tono: 'rojo', icono: AlertTriangle },
};

const pedidos = (n) => plural(Number(n || 0), 'pedido', 'pedidos');

function EstadoRetiro({ estado }) {
  const { texto, tono, icono } = ESTADOS_RETIRO[String(estado || '').toUpperCase()] || { texto: estado || 'Sin estado', tono: 'gris' };
  return <Estado tono={tono} icono={icono}>{texto}</Estado>;
}

/** Por qué el banco no pudo depositar, y qué hacer. */
function RetiroRechazado({ retiro }) {
  if (String(retiro?.estado || '').toUpperCase() !== 'RECHAZADO') return null;
  return (
    <Aviso tono="rojo" icono={AlertTriangle} titulo={`El depósito no se pudo realizar${retiro.motivoRechazo ? `: ${retiro.motivoRechazo}` : '.'}`}>
      {retiro.rechazadoAt && `Rechazado por el banco el ${formatDate(retiro.rechazadoAt)}. `}
      {retiro.reintentoCodigo
        ? `Ya lo volviste a solicitar con ${retiro.reintentoCodigo}.`
        : 'Tus pedidos volvieron a quedar disponibles. Revisa tus datos bancarios y solicita el retiro nuevamente.'}
    </Aviso>
  );
}

/** Una venta de la lista. `tipo`: ahora, retenido (tienda suspendida), liberar, cargos o detalle (dentro de un retiro ya pedido). */
function Venta({ venta, tipo, onVer }) {
  const esCargo = tipo === 'cargos';
  // Reembolso de una venta que ya se le había pagado (saldo en contra).
  const posterior = esCargo && venta.tipoCargo === 'REEMBOLSO_POSTERIOR';
  const plazo = tipo === 'liberar' ? getRemainingDaysInfo(venta.disponibleDesde) : null;
  const reembolso = Number(venta.montoReembolsoMediacion || 0);
  // El monto ya viene con el reembolso descontado: sin este aviso parece mal calculado.
  const nota = reembolso > 0 && (posterior
    ? `Devuelto al comprador: ${formatCLP(reembolso)}. Esta venta ya se te había pagado.`
    : esCargo
      ? `Devuelto al comprador: ${formatCLP(reembolso)}. Comisión de Flow no recuperable.`
      : `Incluye descuento por reembolso de mediación: -${formatCLP(reembolso)}`);

  return (
    <Ficha
      className="vd-venta"
      titulo={venta.nombrePedido || venta.nombre || 'Producto sin nombre'}
      datos={[
        `Pedido ${venta.numeroPedido || sellerCodeShort(venta.codigoExterno) || '—'} · ${formatDate(venta.fecha, true)}${posterior ? '' : ` · ${plural(Number(venta.cantidadVendida || 0), 'unidad', 'unidades')}`}`,
        nota,
      ]}
      precio={formatCLP(venta.valor)}
      precioNota={esCargo ? 'Se descuenta' : 'Lo que recibes'}
      onAbrir={onVer && (() => onVer(venta))}
      acciones={onVer && (
        <>
          {esCargo && <Estado tono="rojo" icono={RotateCcw}>{posterior ? 'Venta ya pagada' : 'Reembolso total al comprador'}</Estado>}
          {plazo && <Estado tono={plazo.tono} icono={Clock}>{plazo.label}</Estado>}
          {tipo === 'ahora' && <Estado tono="verde" icono={CheckCircle2}>Listo para retirar</Estado>}
          <button type="button" className="vp-enlace" onClick={() => onVer(venta)}><Eye size={16} aria-hidden="true" /> Ver detalle</button>
        </>
      )}
    />
  );
}

/** Las ventas de un monto: primero unas pocas; al pedir todas, con buscador y su total. */
function ListaVentas({ ventas, tipo, onVer }) {
  const [todas, setTodas] = useState(false);
  const [busca, setBusca] = useState('');
  const q = todas ? busca.trim().toLowerCase() : '';
  // El número se busca con o sin espacios («4827 1936 05» o «4827193605»).
  const numero = q.replace(/[\s-]/g, '');
  const halladas = q ? ventas.filter((venta) => (venta.nombrePedido || venta.nombre || '').toLowerCase().includes(q)
    || String(venta.codigoExterno || '').toLowerCase().includes(q)
    || (numero && String(venta.numeroPedido || '').replace(/[\s-]/g, '').includes(numero))) : ventas;
  const visibles = todas ? halladas : halladas.slice(0, A_LA_VISTA);

  return (
    <>
      {todas && (
        <>
          <BarraBuscar valor={busca} onCambio={setBusca} placeholder="Buscar por repuesto o número de pedido" />
          <p className="vd-cuenta-lista" role="status">
            <span>Mostrando {halladas.length} de {pedidos(ventas.length)}</span>
            <span>Total: <strong>{formatCLP(halladas.reduce((suma, venta) => suma + Number(venta.valor || 0), 0))}</strong></span>
          </p>
        </>
      )}
      {visibles.length ? (
        <div className="vp-lista">{visibles.map((venta) => <Venta key={`${venta.tipoCargo || tipo}-${venta.pedidoId}`} venta={venta} tipo={tipo} onVer={onVer} />)}</div>
      ) : <SinResultados que="ventas con esa búsqueda" onLimpiar={() => setBusca('')} />}
      {ventas.length > A_LA_VISTA && (
        <button type="button" className="vp-boton is-suave vd-ver-todas" onClick={() => { setTodas(!todas); setBusca(''); }} aria-expanded={todas}>
          {todas ? 'Ver menos' : `Ver los ${ventas.length} pedidos`}
        </button>
      )}
    </>
  );
}

/** La última revisión antes de pedir el depósito. */
function ConfirmarRetiro({ monto, cuenta, enviando, error, onConfirmar, onCerrar }) {
  const [visible, setVisible] = useState(false);
  return (
    <HojaVista
      titulo="Confirmar retiro"
      bajada="Revisa la cuenta antes de enviar la solicitud."
      icono={<span className="vd-icono"><Wallet size={22} aria-hidden="true" /></span>}
      fijo={enviando}
      onCerrar={onCerrar}
      pie={(
        <>
          <button type="button" className="vp-boton is-suave" onClick={onCerrar} disabled={enviando}>Cancelar</button>
          <button type="button" className="vp-boton is-verde" onClick={onConfirmar} disabled={enviando}>
            {enviando ? <Loader2 size={17} className="spin-icon" aria-hidden="true" /> : <CheckCircle2 size={17} aria-hidden="true" />} {enviando ? 'Solicitando...' : 'Confirmar solicitud'}
          </button>
        </>
      )}
    >
      <div className="vd-monto is-verde"><span>Monto a solicitar</span><strong>{formatCLP(monto)}</strong></div>
      <dl className="vp-cuentas">
        <div><dt>Nombre</dt><dd>{cuenta.bankAccountHolderName}</dd></div>
        <div><dt>RUT</dt><dd>{cuenta.bankAccountRut}</dd></div>
        <div><dt>Banco</dt><dd>{cuenta.bankName}</dd></div>
        <div><dt>Tipo de cuenta</dt><dd>{formatAccountType(cuenta.bankAccountType)}</dd></div>
        <div>
          <dt>Número de cuenta</dt>
          <dd className="vd-numero">
            {visible ? formatAccountNumber(cuenta.bankAccountNumber) : maskAccountNumber(cuenta.bankAccountNumber)}
            <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Ocultar número de cuenta' : 'Mostrar número de cuenta'}>
              {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          </dd>
        </div>
      </dl>
      <Aviso tono="ambar" icono={Info}>Confirma que estos datos son correctos. La solicitud no podrá modificarse después de enviarla.</Aviso>
      {error && <Aviso tono="rojo" icono={AlertCircle}>{error}</Aviso>}
    </HojaVista>
  );
}

function Historial({ retiros, cargando, error, onVer, onCerrar }) {
  return (
    <HojaVista titulo="Historial de retiros" bajada="Los depósitos que has pedido." icono={<span className="vd-icono"><History size={22} aria-hidden="true" /></span>} ancha onCerrar={onCerrar}>
      {error && <Aviso tono="rojo" icono={AlertCircle}>{error}</Aviso>}
      {retiros.length ? (
        <div className="vp-lista">
          {retiros.map((retiro) => (
            <Ficha
              key={retiro.retiroId}
              arriba={retiro.codigoExterno || 'Retiro'}
              titulo={formatCLP(retiro.montoTotal)}
              estado={<EstadoRetiro estado={retiro.estado} />}
              datos={[
                `${pedidos(retiro.cantidadPedidos)} · solicitado el ${formatDate(retiro.fechaSolicitud, true)}`,
                `Pago estimado: ${formatDate(retiro.fechaEfectiva)}`,
                Number(retiro.montoReembolsoMediacion || 0) > 0 && `Este monto incluye un descuento por reembolso de mediación: -${formatCLP(retiro.montoReembolsoMediacion)}`,
              ]}
              acciones={<button type="button" className="vp-boton is-suave" onClick={() => onVer(retiro.retiroId)} disabled={cargando}><Eye size={17} aria-hidden="true" /> Ver detalle del retiro</button>}
            >
              <RetiroRechazado retiro={retiro} />
            </Ficha>
          ))}
        </div>
      ) : <Vacio icono={History} titulo="Aún no tienes retiros solicitados">Cuando solicites un retiro, aparecerá aquí.</Vacio>}
    </HojaVista>
  );
}

function DetalleRetiro({ retiro, cargando, onCerrar }) {
  return (
    <HojaVista titulo="Detalle del retiro" bajada={retiro?.codigoExterno || (retiro ? 'Retiro' : 'Cargando información...')} icono={<span className="vd-icono"><History size={22} aria-hidden="true" /></span>} ancha fijo={cargando} onCerrar={onCerrar}>
      {cargando ? <Cargando filas={2} texto="Cargando detalle..." /> : (
        <>
          <div><EstadoRetiro estado={retiro.estado} /></div>
          <p className="vp-etiquetas">
            <span><CalendarDays size={15} aria-hidden="true" /> Solicitado el {formatDate(retiro.fechaSolicitud, true)}</span>
            <span><CalendarDays size={15} aria-hidden="true" /> Pago estimado: {formatDate(retiro.fechaEfectiva)}</span>
          </p>
          <RetiroRechazado retiro={retiro} />
          <div className="vp-lista">{(retiro.pedidos || []).map((venta) => <Venta key={venta.pedidoId} venta={venta} tipo="detalle" />)}</div>
          {Number(retiro.montoReembolsoMediacion || 0) > 0 && (
            <Aviso tono="ambar" icono={RotateCcw}>Este retiro incluye un descuento por reembolso de mediación de {formatCLP(retiro.montoReembolsoMediacion)}.</Aviso>
          )}
          <dl className="vp-cuentas"><div className="is-total"><dt>Total</dt><dd>{formatCLP(retiro.montoTotal)}</dd></div></dl>
        </>
      )}
    </HojaVista>
  );
}

const diaYMes = (iso) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('es-CL', { day: 'numeric', month: 'long' });

/** «Retirar dinero» de la tienda: cuánto puede retirar hoy, cuánto se libera pronto y qué se descuenta. */
export default function SellerWithdrawalsPanel({ sellerId, sellerEmail }) {
  const r = useRetiros(sellerId);
  const { pending, heldByRelease, withdrawalInProgress: enCurso, cuenta } = r;
  const [monto, setMonto] = useState('ahora');
  const [venta, setVenta] = useState(null);
  const [ayuda, setAyuda] = useState(null);
  const { plan, permiso } = usePermisosTienda();
  const espera = plan?.sinRestricciones ? undefined : permiso('retiros.dias_minimos');
  const diasDeEspera = Number(espera?.valor) || 0;
  const desde = fechaLarga(pending.proximoRetiroDesde);

  const disponible = Math.max(0, pending.totalARetirar);
  const puedePedir = Boolean(pending.pedidos.length) && !r.submitting && !enCurso && !pending.fondosRetenidos && !desde;
  const cuentaLista = isCompleteBankAccount(cuenta);
  const primera = heldByRelease.find((pedido) => new Date(pedido.disponibleDesde).getTime() > Date.now());
  const consejo = !r.loading && !r.loadError && (pending.fondosRetenidos
    ? { texto: 'Tu dinero está retenido por ahora. Abajo te decimos por qué.', tono: 'ambar' }
    : consejoRetiros({
      disponible: puedePedir ? disponible : 0,
      porLiberar: enCurso ? 0 : pending.totalRetenido,
      cuentaLista: !r.cuentaLeida || cuentaLista,
      solicitado: Boolean(enCurso),
      proximaFecha: primera ? new Date(primera.disponibleDesde).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', timeZone: 'America/Santiago' }) : '',
    }));
  const verAyuda = (cual, texto) => <button type="button" className="vp-enlace" onClick={() => setAyuda(AYUDA[cual])}><HelpCircle size={16} aria-hidden="true" /> {texto}</button>;

  return (
    <VistaPerfil
      vista="retiros"
      perfil="seller"
      icono={Wallet}
      className="vd-retiros"
      consejo={consejo && { ...consejo, alTocar: consejo.accion === 'banco' ? r.openBank : undefined }}
      accion={(
        <>
          <button type="button" className="vp-boton is-suave" onClick={() => r.setShowHistory(true)}><History size={17} aria-hidden="true" /> Historial</button>
          <button type="button" className="vp-boton is-suave" onClick={r.openBank}><Landmark size={17} aria-hidden="true" /> Datos bancarios</button>
        </>
      )}
    >
      {r.error && !r.showConfirmation && !r.showHistory && (
        <Aviso tono="rojo" icono={AlertCircle} accion={<button type="button" className="vd-cerrar" onClick={() => r.setError('')} aria-label="Cerrar"><X size={18} /></button>}>{r.error}</Aviso>
      )}
      {r.notice && (
        <div role="status">
          <Aviso tono={r.notice.type === 'success' ? 'verde' : 'ambar'} icono={r.notice.type === 'success' ? CheckCircle2 : AlertTriangle} accion={<button type="button" className="vd-cerrar" onClick={() => r.setNotice(null)} aria-label="Cerrar"><X size={18} /></button>}>{r.notice.message}</Aviso>
        </div>
      )}

      {r.loading ? <Cargando texto="Cargando retiros..." /> : r.loadError ? <ErrorVista onReintentar={r.reload}>{r.loadError}</ErrorVista> : (
        <>
          {pending.fondosRetenidos && <Aviso tono="ambar" icono={AlertTriangle} titulo="Fondos retenidos">{pending.motivoRetencion}</Aviso>}
          {enCurso && (
            <Aviso tono="azul" icono={Clock} titulo={`Retiro en proceso: ${formatCLP(enCurso.montoTotal)}`}>
              El depósito de {pedidos(enCurso.cantidadPedidos)} está programado para el {formatDate(enCurso.fechaEfectiva)}. Esos pedidos ya no figuran en tus montos. Podrás
              solicitar un nuevo retiro una vez que se efectúe ese pago.
            </Aviso>
          )}

          <Contadores
            etiqueta="Tu dinero"
            activo={monto}
            onElegir={setMonto}
            items={[
              { id: 'ahora', valor: formatCLP(disponible), texto: 'Puedes retirar', icono: Wallet, tono: 'verde', detalle: `${pedidos(pending.pedidos.length)}${puedePedir ? '. Pide el depósito cuando quieras.' : ''}` },
              { id: 'liberar', valor: formatCLP(pending.totalRetenido), texto: 'Se libera pronto', icono: Clock, tono: 'azul', detalle: `${pedidos(pending.retenidos.length)}. Pasa solo a «Puedes retirar».` },
              { id: 'cargos', valor: formatCLP(pending.totalCargos), texto: 'Descuentos', icono: RotateCcw, tono: pending.cargos.length ? 'rojo' : 'gris', detalle: pending.cargos.length ? `${pedidos(pending.cargos.length)} con reembolso. Ya restados de lo que puedes retirar.` : 'No tienes reembolsos por descontar.' },
            ]}
          />

          {monto === 'ahora' && (
            <div className="vd-retirar">
              {/* Lo primero en el celular y a la derecha en el computador (orden en el CSS). */}
              <aside className="vp-caja vd-pedir" aria-label="Pedir el depósito">
                <div>
                  <span>Total a retirar</span>
                  <strong>{formatCLP(disponible)}</strong>
                  <small>{pedidos(pending.pedidos.length)}</small>
                </div>
                {pending.cargos.length > 0 && (
                  <dl className="vp-cuentas">
                    <div><dt>Tus ventas</dt><dd>{formatCLP(pending.totalARetirar - pending.totalCargos)}</dd></div>
                    <div><dt>Descuentos</dt><dd>{formatCLP(pending.totalCargos)}</dd></div>
                  </dl>
                )}
                <p><CalendarDays size={18} aria-hidden="true" /><span>Próximo día de depósito <b>{getNextThursdayFormatted()}</b></span></p>
                {cuentaLista && <p><Landmark size={18} aria-hidden="true" /><span>Se deposita en <b>{cuenta.bankName} {maskAccountNumber(cuenta.bankAccountNumber).slice(-9)}</b></span></p>}
                <button type="button" className="vp-boton is-verde" onClick={r.startWithdrawal} disabled={!puedePedir}>
                  <Wallet size={18} aria-hidden="true" /> {enCurso ? 'Retiro en curso' : desde ? `Disponible el ${desde}` : 'Solicitar retiro'}
                </button>
                {diasDeEspera > 0 && <p><Clock size={18} aria-hidden="true" /><span>Tu plan permite un retiro cada {diasDeEspera} días.{pending.proximoRetiroDesde && ` El próximo, desde el ${diaYMes(pending.proximoRetiroDesde)}.`}</span></p>}
                {espera?.abreEn?.length > 0 && <button type="button" className="vp-enlace" onClick={() => abrirCandado('retiros.dias_minimos')}>Retirar más seguido <ArrowRight size={16} aria-hidden="true" /></button>}
              </aside>
              <section className="vd-ventas">
                <div className="vp-subtitulo"><h3>Pedidos para retirar ahora</h3>{verAyuda('ahora', 'Cómo funciona')}</div>
                {pending.pedidos.length ? <ListaVentas key="ahora" ventas={pending.pedidos} tipo={pending.fondosRetenidos ? 'retenido' : 'ahora'} onVer={setVenta} /> : (
                  <Vacio icono={Wallet} titulo="Nada para retirar por ahora" accion={pending.retenidos.length > 0 && <button type="button" className="vp-boton is-suave" onClick={() => setMonto('liberar')}>Ver lo que se libera pronto</button>}>
                    {pending.retenidos.length > 0
                      ? `Tienes ${plural(pending.retenidos.length, 'venta', 'ventas')} esperando el plazo del comprador.`
                      : 'Cuando termines una venta, su dinero aparecerá aquí.'}
                  </Vacio>
                )}
              </section>
            </div>
          )}

          {monto === 'liberar' && (
            <section className="vd-ventas">
              <div className="vp-subtitulo"><h3>Se liberan solas</h3>{verAyuda('liberar', 'Por qué hay que esperar')}</div>
              {heldByRelease.length ? <ListaVentas key="liberar" ventas={heldByRelease} tipo="liberar" onVer={setVenta} />
                : <Vacio icono={ShieldCheck} titulo="No tienes ventas esperando el plazo del comprador" />}
            </section>
          )}

          {monto === 'cargos' && (
            <section className="vd-ventas">
              <div className="vp-subtitulo"><h3>Se descuentan de tu próximo retiro</h3>{verAyuda('cargos', 'De dónde salen')}</div>
              {pending.cargos.length ? <ListaVentas key="cargos" ventas={pending.cargos} tipo="cargos" onVer={setVenta} />
                : <Vacio icono={Package} titulo="No tienes descuentos">Aquí aparecen los reembolsos que se resuelven a favor de un comprador.</Vacio>}
            </section>
          )}
        </>
      )}

      {ayuda && (
        <HojaVista titulo={ayuda.titulo} icono={<span className="vd-icono"><HelpCircle size={22} aria-hidden="true" /></span>} onCerrar={() => setAyuda(null)} pie={<button type="button" className="vp-boton" onClick={() => setAyuda(null)}>Entendido</button>}>
          {ayuda.textos.map((texto) => <p key={texto}>{texto}</p>)}
        </HojaVista>
      )}
      {r.showHistory && <Historial retiros={r.history} cargando={r.detailLoading} error={r.error} onVer={r.openDetail} onCerrar={r.closeHistory} />}
      {venta && <VentaDetalle sellerId={sellerId} row={venta} onClose={() => setVenta(null)} />}
      {r.showBankModal && <BankAccountModal sellerId={sellerId} fallbackEmail={sellerEmail} initialAccount={r.bankAccount} onClose={() => r.setShowBankModal(false)} onSaved={r.bankSaved} />}
      {r.showConfirmation && r.bankAccount && (
        <ConfirmarRetiro monto={pending.totalARetirar} cuenta={r.bankAccount} enviando={r.submitting} error={r.error} onConfirmar={r.submitWithdrawal} onCerrar={() => !r.submitting && r.setShowConfirmation(false)} />
      )}
      {(r.detail || r.detailLoading) && <DetalleRetiro retiro={r.detail} cargando={r.detailLoading} onCerrar={() => r.setDetail(null)} />}
    </VistaPerfil>
  );
}
