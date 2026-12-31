import React, { useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { garagePath, vehicleSalePath } from '../../../routes/paths';
import { enlaceTraspaso } from '../../../services/garageApi';
import { formatCLP } from '../../../utils/garage/base';
import { formatearCodigoEntrega, nombreVehiculo, patenteVisual, vehiculoTitulo, venceEnLabel } from '../../../utils/garage/garage';
import { PAPELES_BAJADA, PAPELES_TITULO } from '../../../utils/garage/papeles';
import { mensajeDe, useCopiar } from '../../garage/comun';
import PapelesAuto from '../../garage/PapelesAuto';
import { useEntrega, useVentaDelAuto } from '../../garage/Vender';
import PublicarVehiculo from '../../ventas/PublicarVehiculo';
import { Boton, Cargando, Confirmar, Fallo, Ico, Txt } from '../ui';
import { Ayuda, Opcion } from './comunes';
import { Banner, FotoLibre, PantallaAuto } from './piezasLlave';
import { useResponder, TarjetaEntrega } from './SolicitudesTarjetas';

const PASA = ['Mantenciones y sus barras', 'Arreglos verificados por talleres', 'Kilometraje registrado', 'Fechas de sus papeles (los PDF se borran)'];
const NO_PASA = ['Tus notas personales (se borran)', 'Tu PIN y los accesos que diste (se borran)', 'Quién miró tu Garage', 'Tu nombre y tu contacto'];
const PASOS = [['key', 'Genera el código', 'Vale 72 horas y se usa una sola vez.'], ['qr-code', 'Compártelo', 'El comprador escanea el QR o lo escribe.'], ['checkmark-done', 'Tú lo apruebas', 'Te llega una solicitud para aceptar o rechazar.']];
const AYUDA = [
  'Cuando vendas tu auto, entrégale la llave digital al comprador: el vehículo pasa a su Garage con todo su historial.',
  'Genera el código y compártelo: el comprador escanea el QR o escribe la patente y el código en "Recibir un auto". Vale 72 horas y sirve una sola vez. Si te arrepientes, anúlalo.',
  'Cuando lo usa te llega una solicitud (con un aviso y un contador). Solo si la aceptas el auto sale de tu Garage; si la rechazas, se queda contigo.',
];

/**
 * «¿Vendiste tu …?». La imagen trae un nombre de ejemplo en la pastilla azul: encima va otra igual con el del auto, en dos líneas si es largo
 * y con la letra calculada para que quepa entero (medidas en px de la imagen, de 1836 de ancho).
 */
function Portada({ nombre }) {
  const texto = `${nombre}?`;
  const dos = texto.length > 15;
  const letra = Math.min(156 * (dos ? 0.36 : 0.6), 601 / ((dos ? Math.ceil(texto.length / 2) + 3 : texto.length) * 0.64));
  return <Banner imagen="traspaso-banner" alt=""><h2 className="al-pastilla" aria-label={`¿Vendiste tu ${nombre}?`}><span style={{ '--letra': `${letra / 18.36}cqw`, '--alto': dos ? 1.15 : 1.25 }}>{texto}</span></h2></Banner>;
}

/** Publicar el auto, o ver el aviso que ya tiene, y entregarle la llave a quien lo compró (`VenderOTransferirSheet`). */
function Inicio({ id, vehiculo }) {
  const ir = useNavigate();
  const [abierto, setAbierto] = useState(false);
  const { ventas, aviso, t, publicado } = useVentaDelAuto(id);
  return (
    <>
      <div className="al-vehiculo es-suelto"><FotoLibre auto={vehiculo} ancho="34cqw" /><hr /><DatosAuto vehiculo={vehiculo} /></div>
      <Opcion icono="pricetag" color="var(--bien)" titulo={aviso ? 'Ver mi aviso' : 'Publicar a la venta'} disabled={ventas.isPending} onClick={() => (aviso ? ir(vehicleSalePath(aviso.id)) : setAbierto(true))}>{aviso ? 'Tu auto ya está publicado. Revisa cómo va, edita el precio o márcalo vendido.' : `Ya tenemos los datos de tu ${vehiculoTitulo(vehiculo)}. Solo pones precio, descripción y comuna.`}</Opcion>
      <Opcion icono="key" color="var(--oro)" titulo="Entregar la llave" onClick={() => ir(`${garagePath(id, 'vender')}?ver=entregar`)}>¿Ya lo vendiste? Traspasa el Garage al comprador con todo su historial.</Opcion>
      {t?.precioVenta && <div className="al-nota"><Ico n="trending-up-outline" s={20} /><Txt v="caption" as="p">En el mercado anda entre <b>{formatCLP(t.precioVentaMin ?? t.precioVenta)}</b> y <b>{formatCLP(t.precioVentaMax ?? t.precioVenta)}</b>. Es un valor de referencia.</Txt></div>}
      {abierto && <PublicarVehiculo garageId={id} onCerrar={() => setAbierto(false)} onListo={publicado} />}
    </>
  );
}

const DatosAuto = ({ vehiculo: v }) => <div><Txt v="h3" as="h3">{nombreVehiculo(v.marca, v.modelo, 'Tu vehículo')}</Txt><p className="al-datos">{v.anio && <Txt v="caption" c="muted"><Ico n="calendar-outline" s={16} c="var(--p)" /> Año {v.anio}</Txt>}<Txt v="strong" c="primary" className="al-placa">{v.patente}</Txt></p></div>;

const Lista = ({ titulo, icono, marca, items, className }) => <section className={className}><Txt v="label" as="h3"><Ico n={icono} s={20} /> {titulo}</Txt><ul>{items.map((t) => <li key={t}><Ico n={marca} s={16} /><Txt v="caption">{t}</Txt></li>)}</ul></section>;

/** El código de un solo uso con que el comprador recibe el auto en su Garage (`app/garage/traspaso.tsx`). */
function Entregar({ id, vehiculo }) {
  const { papeles, estado, creado, vigente, expira, pedido, generar, anular, alResponder, ocupado, error } = useEntrega(id);
  const respuesta = useResponder(alResponder);
  const [anulando, setAnulando] = useState(false);
  const [copiado, copiar] = useCopiar();
  // Recién generado, el código aparece bajo la pantalla: se baja hasta él.
  const caja = useRef(null);
  const generarYBajar = async () => { if (await generar()) requestAnimationFrame(() => caja.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })); };
  if (!estado.data) return estado.isPending ? <Cargando /> : <Fallo titulo="No pudimos cargar el vehículo" onReintentar={estado.refetch}>{mensajeDe(estado.error)}</Fallo>;
  const codigo = creado && formatearCodigoEntrega(creado.codigo);
  const enlace = creado && enlaceTraspaso(vehiculo.patente, creado.codigo);
  const compartir = () => {
    const hasta = new Date(creado.expiraAt).toLocaleString('es-CL', { dateStyle: 'medium', timeStyle: 'short' });
    const text = ['Entrega de vehículo · RepuesTop', '', `Te entrego mi ${vehiculoTitulo(vehiculo)}.`, `Patente: ${vehiculo.patente}`, `Código: ${codigo}`, `Vale hasta: ${hasta}`, '', 'Para recibirlo abre este enlace en tu teléfono:', enlace, '', 'O entra a RepuesTop → Garage → Recibir un auto, e ingresa la patente y el código. Yo recibiré tu solicitud y la apruebo.'].join('\n');
    if (navigator.share) navigator.share({ title: 'Entrega de vehículo en RepuesTop', text }).catch(() => {}); else copiar(text);
  };
  return (
    <>
      <Portada nombre={vehiculo.alias || nombreVehiculo(vehiculo.marca, vehiculo.modelo, 'auto')} />
      <div className="al-vehiculo"><FotoLibre auto={vehiculo} ancho="34cqw" /><hr /><DatosAuto vehiculo={vehiculo} /></div>
      {/* El comprador ya usó el código: se responde aquí mismo. */}
      {pedido && <><TarjetaEntrega solicitud={pedido} enviando={respuesta.ocupada === `t${pedido.id}`} ocupado={Boolean(respuesta.ocupada)} onAceptar={() => respuesta.entregar(pedido)} onRechazar={() => respuesta.responderEntrega(pedido, false)} />{respuesta.error && <Txt v="caption" c="error" as="p" role="alert">{respuesta.error}</Txt>}{respuesta.confirmacion}</>}
      <header className="al-como"><Txt v="h3" as="h3">¿Cómo funciona?</Txt><Ayuda seccion="traspaso" titulo="Entregar la llave al vender" parrafos={AYUDA} /></header>
      <ol className="al-pasos">{PASOS.map(([icono, titulo, detalle], i) => <li key={titulo}><em aria-hidden="true">{i + 1}</em><i><Ico n={icono} s={24} /></i><Txt v="label">{titulo}</Txt><Txt v="overline" w={400} c="muted">{detalle}</Txt></li>)}</ol>
      <div className="al-listas"><Lista className="es-pasa" titulo="SE TRASPASA AL COMPRADOR" icono="car-sport" marca="checkmark-circle" items={PASA} /><Lista titulo="NO SE TRASPASA" icono="person-outline" marca="lock-closed" items={NO_PASA} /></div>
      {!pedido && (
        <>
          {creado ? (
            <section className="al-codigo" ref={caja}>
              <Txt v="label" c="muted" as="h3">CÓDIGO PARA EL COMPRADOR</Txt>
              <div className="al-qr"><QRCodeSVG value={enlace} size={176} fgColor="#0F172A" level="M" title="Código de entrega" /></div>
              <Txt v="caption" c="muted" as="p" centro>Que lo escanee con la cámara del teléfono, o dale el código:</Txt>
              <Txt v="display" as="p" w={800}>{codigo}</Txt>
              <Txt v="caption" c="muted" as="p" centro>{`Patente ${patenteVisual(vehiculo.patente)} · ${venceEnLabel(creado.expiraAt)}. Queda guardado en este teléfono mientras esté vigente.`}</Txt>
              <Boton ancho icono="share-social" onClick={compartir}>{copiado ? 'Enlace y código copiados' : 'Compartir enlace y código'}</Boton>
            </section>
          ) : vigente && <div className="al-pendiente"><Ico n="hourglass" s={20} c="var(--ojo-t)" /><Txt v="caption" as="p"><b>Ya hay un código esperando al comprador</b> ({expira ? venceEnLabel(expira).toLowerCase() : 'vigente'}). Si lo perdiste, genera otro: el anterior deja de servir.</Txt></div>}
          {error && !anulando && <Txt v="caption" c="error" as="p" role="alert">{error}</Txt>}
          {papeles.faltan || papeles.enRevision
            ? <section className="ap-carta al-papeles"><Txt v="h3" as="h3">{PAPELES_TITULO}</Txt><Txt v="caption" c="muted" as="p">{PAPELES_BAJADA}</Txt><PapelesAuto id={id} papeles={papeles.papeles} enRevision={papeles.enRevision} onGuardado={papeles.guardar} /></section>
            : <Boton ancho tipo={creado ? 'borde' : 'primario'} icono="key" cargando={ocupado && !anulando} onClick={generarYBajar}>{vigente ? 'Generar un código nuevo' : 'Generar código de entrega'}</Boton>}
          {vigente && <Boton ancho tipo="borde" disabled={ocupado} onClick={() => setAnulando(true)}>Anular el código</Boton>}
        </>
      )}
      <Txt v="caption" c="muted" as="p" centro>Esto mueve el auto entre cuentas de RepuesTop. La transferencia legal se hace en una notaría o en el Registro Civil.</Txt>
      {anulando && <Confirmar peligro icono="key-outline" titulo="Anular el código" texto="El comprador ya no podrá usarlo. Puedes generar otro cuando quieras." confirmar="Anular" ocupado={ocupado} error={error} onCerrar={() => setAnulando(false)} onConfirmar={async () => { if (await anular()) setAnulando(false); }} />}
    </>
  );
}

export default function Vender({ id }) {
  const [parametros] = useSearchParams();
  const entregar = parametros.get('ver') === 'entregar';
  return <PantallaAuto key={entregar ? 'entregar' : 'vender'} id={id} deLista={entregar} titulo={entregar ? 'Entregar la llave' : 'Vender o entregar'} volver={garagePath(id)}>{({ vehiculo }) => (entregar ? <Entregar id={id} vehiculo={vehiculo} /> : <Inicio id={id} vehiculo={vehiculo} />)}</PantallaAuto>;
}
