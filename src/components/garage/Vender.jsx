import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { BadgeDollarSign, Check, Copy, Eye, HandCoins, KeyRound, Minus, Share2 } from 'lucide-react';
import { useAutomotora } from '../../hooks/useAutomotora';
import { garagePath, profilePath, vehicleSalePath } from '../../routes/paths';
import { cancelarTraspaso, crearTraspaso, enlaceTraspaso, estadoTraspaso, listarSolicitudesTraspaso, obtenerTasacion } from '../../services/garageApi';
import { misVentas } from '../../services/ventasApi';
import { formatCLP } from '../../utils/garage/base';
import { formatearCodigoEntrega, vehiculoTitulo, venceEnLabel } from '../../utils/garage/garage';
import { PAPELES_BAJADA, PAPELES_TITULO } from '../../utils/garage/papeles';
import { borrarTraspaso, guardarTraspaso, leerTraspaso } from '../../utils/garage/traspasoGuardado';
import ConfirmDialog from '../ConfirmDialog';
import PublicarVehiculo from '../ventas/PublicarVehiculo';
import { Aviso, Cargando, ErrorVista, Etapas } from '../vista';
import { K, MarcoAuto, mensajeDe, Pestanas, useAccion, useCopiar } from './comun';
import PapelesAuto, { usePapeles } from './PapelesAuto';
import { SolicitudTraspasoTarjeta } from './Solicitudes';

const SE_VA = ['Sus mantenciones', 'Los arreglos que verificó un taller', 'El kilometraje', 'Las fechas de sus papeles'];
const SE_QUEDA = ['Tus notas personales (se borran)', 'Tu PIN y tus accesos (se borran)', 'Quién lo miró', 'Tu nombre y tu contacto'];

/** El aviso de venta que ya tiene un auto del Garage (si tiene) y en cuánto anda en el mercado. */
export function useVentaDelAuto(id) {
  const cache = useQueryClient();
  const ventas = useQuery({ queryKey: K.de(id, 'ventas'), queryFn: misVentas });
  const tasacion = useQuery({ queryKey: K.de(id, 'tasacion'), queryFn: () => obtenerTasacion(id) });
  const aviso = ventas.data?.find((v) => v.garageVehiculoId === id && v.estado !== 'VENDIDO');
  return { ventas, aviso, t: tasacion.data, publicado: () => cache.invalidateQueries({ queryKey: K.de(id, 'ventas') }) };
}

function Publicar({ id, vehiculo }) {
  const ir = useNavigate();
  const [abierto, setAbierto] = useState(false);
  const { ventas, aviso, t, publicado } = useVentaDelAuto(id);
  return (
    <section className="ga-vender">
      <div>
        <h3>{aviso ? 'Tu aviso ya está publicado' : `Publica tu ${vehiculoTitulo(vehiculo)}`}</h3>
        <p>{aviso ? `${aviso.titulo}${aviso.precio ? ` a ${formatCLP(aviso.precio)}` : ''}. Revisa cómo va, cambia el precio o márcalo vendido.` : 'Los datos ya los tenemos: solo faltan las fotos y el precio. Te escriben por RepuesTop y tu teléfono queda guardado.'}</p>
        {t?.precioVenta && <p className="ga-referencia">En el mercado anda por <strong>{formatCLP(t.precioVentaMin ?? t.precioVenta)} a {formatCLP(t.precioVentaMax ?? t.precioVenta)}</strong></p>}
        <div className="ga-botones">
          {aviso ? <button type="button" className="vp-guia-boton" onClick={() => ir(vehicleSalePath(aviso.id))}><Eye size={18} aria-hidden="true" /> Ver mi aviso</button>
            : <button type="button" className="vp-guia-boton" disabled={ventas.isPending} onClick={() => setAbierto(true)}><BadgeDollarSign size={19} aria-hidden="true" /> Publicar a la venta</button>}
        </div>
      </div>
      {abierto && <PublicarVehiculo garageId={id} onCerrar={() => setAbierto(false)} onListo={publicado} />}
    </section>
  );
}

/** La entrega de un auto al comprador: el código vigente, la solicitud que llega al usarlo y cómo crearlo o anularlo. */
export function useEntrega(id) {
  const { esAutomotora } = useAutomotora();
  const ir = useNavigate();
  const cache = useQueryClient();
  const [creado, setCreado] = useState(null);
  const { ocupado, error, correr } = useAccion();
  const papeles = usePapeles(id, esAutomotora);
  const estado = useQuery({ queryKey: K.de(id, 'traspaso'), queryFn: () => estadoTraspaso(id) });
  const vigente = Boolean(estado.data?.pendiente);
  // Con un código en la mano, la solicitud del comprador aparece sola. Al usarlo el código se gasta, pero la solicitud sigue viva.
  const solicitudes = useQuery({ queryKey: [...K.solicitudes, 'traspasos'], queryFn: listarSolicitudesTraspaso, refetchInterval: vigente ? 5000 : false });
  const pedido = solicitudes.data?.find((s) => s.vehiculoId === id && s.estado === 'PENDIENTE');
  const expira = estado.data?.expiraAt;
  useEffect(() => {
    if (!vigente) return undefined;
    let sigue = true;
    leerTraspaso(id, expira).then((g) => { if (sigue && g) setCreado(g); });
    return () => { sigue = false; };
  }, [id, vigente, expira]);

  const generar = () => correr(async () => {
    const nuevo = await crearTraspaso(id);
    await guardarTraspaso(id, nuevo);
    setCreado(nuevo);
    cache.setQueryData(K.de(id, 'traspaso'), { pendiente: true, expiraAt: nuevo.expiraAt });
  });
  const anular = () => correr(async () => { await cancelarTraspaso(id); await borrarTraspaso(id); setCreado(null); await estado.refetch(); });
  const alResponder = (aceptada) => { if (aceptada) { borrarTraspaso(id); ir(profilePath(esAutomotora ? 'flota' : 'garage')); } else { setCreado(null); estado.refetch(); } };
  return { papeles, estado, creado, vigente, expira, pedido, generar, anular, alResponder, ocupado, error };
}

function Entregar({ id, vehiculo }) {
  const { papeles, estado, creado, vigente, expira, pedido, generar, anular, alResponder, ocupado, error } = useEntrega(id);
  const [anulando, setAnulando] = useState(false);
  const [copiado, copiar] = useCopiar();
  if (estado.isPending) return <Cargando filas={2} />;
  if (!estado.data) return <ErrorVista onReintentar={estado.refetch}>{mensajeDe(estado.error)}</ErrorVista>;
  const enlace = creado && enlaceTraspaso(vehiculo.patente, creado.codigo);
  const codigo = creado && formatearCodigoEntrega(creado.codigo);
  return (
    <>
      <Etapas actual={pedido ? 2 : vigente ? 1 : 0} pasos={['Crea el código', 'Pásaselo al comprador', 'Tú lo apruebas']} />
      {pedido && <SolicitudTraspasoTarjeta solicitud={pedido} onListo={alResponder} />}
      {pedido ? null : vigente ? (
        <section className="vp-caja ga-entrega">
          {creado ? (
            <>
              <QRCodeSVG value={enlace} size={196} marginSize={2} title="Código de entrega" />
              <div><h3>Este es el código de entrega</h3><p className="ga-codigo" aria-label={`Código ${codigo}`}>{codigo}</p><p className="ga-apoyo">Que lo escanee con su teléfono o escriba el código con la patente {vehiculo.patente}. {expira && `${venceEnLabel(expira)}.`}</p>
                <div className="ga-botones">
                  <button type="button" className="vp-boton" onClick={() => copiar(enlace)}>{copiado ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />} {copiado ? 'Enlace copiado' : 'Copiar enlace'}</button>
                  {navigator.share && <button type="button" className="vp-boton is-suave" onClick={() => navigator.share({ title: `Te entrego mi ${vehiculoTitulo(vehiculo)}`, url: enlace }).catch(() => {})}><Share2 size={18} aria-hidden="true" /> Compartir</button>}
                  <button type="button" className="vp-enlace is-peligro" onClick={() => setAnulando(true)}>Anular el código</button>
                </div></div>
            </>
          ) : <div><h3>Ya creaste un código de entrega</h3><p>Por seguridad solo se muestra en el equipo donde lo creaste. Si lo perdiste, anúlalo y crea otro.</p><button type="button" className="vp-enlace is-peligro" onClick={() => setAnulando(true)}>Anular el código</button></div>}
        </section>
      ) : papeles.faltan || papeles.enRevision ? (
        <section className="vp-caja"><h3>{PAPELES_TITULO}</h3><p className="ga-apoyo">{PAPELES_BAJADA}</p><PapelesAuto id={id} papeles={papeles.papeles} enRevision={papeles.enRevision} onGuardado={papeles.guardar} /></section>
      ) : (
        <section className="vp-caja ga-entrega">
          <img src="/garage/funciones/llave.png" alt="" />
          <div><h3>¿Ya lo vendiste? Entrégalo con su historia</h3><p>El comprador recibe tu {vehiculoTitulo(vehiculo)} en su Garage. El código dura 72 horas y se usa una sola vez. Nada cambia hasta que tú apruebes.</p>
            <button type="button" className="vp-boton" disabled={ocupado} onClick={generar}><KeyRound size={18} aria-hidden="true" /> {ocupado ? 'Creando…' : 'Crear código de entrega'}</button></div>
        </section>
      )}
      {error && !anulando && <Aviso tono="rojo">{error}</Aviso>}
      <div className="ga-se-va">
        <section className="vp-caja"><h3>Se va con el auto</h3><ul>{SE_VA.map((t) => <li key={t}><Check size={18} aria-hidden="true" /> {t}</li>)}</ul></section>
        <section className="vp-caja"><h3>No se traspasa</h3><ul className="es-queda">{SE_QUEDA.map((t) => <li key={t}><Minus size={18} aria-hidden="true" /> {t}</li>)}</ul></section>
      </div>
      <p className="ga-apoyo">Esto mueve el auto entre cuentas de RepuesTop. La transferencia legal se hace en una notaría o en el Registro Civil.</p>
      <ConfirmDialog isOpen={anulando} title="¿Anular el código?" message="Quien lo tenga ya no podrá pedir tu auto. Puedes crear otro cuando quieras." confirmLabel="Sí, anularlo" cancelLabel="Dejarlo" isBusy={ocupado} error={anulando ? error : ''} onConfirm={async () => { if (await anular()) setAnulando(false); }} onCancel={() => setAnulando(false)} />
    </>
  );
}

export default function Vender({ id }) {
  const [parametros, setParametros] = useSearchParams();
  const ver = parametros.get('ver') === 'entregar' ? 'entregar' : 'publicar';
  return (
    <MarcoAuto id={id} deLista={ver === 'entregar'} vista="vender" icono={HandCoins} titulo="Vender o entregar" bajada="Publícalo, o entrégaselo a quien ya lo compró."
      consejo={{ texto: ver === 'publicar' ? 'Antes de publicar, deja tu historial y tus papeles al día: es lo que más pregunta quien compra.' : 'Aprueba la entrega solo cuando ya tengas el pago y el papeleo listo. Después no se puede deshacer.', ...(ver === 'publicar' ? { boton: 'Revisar papeles', a: garagePath(id, 'documentos') } : {}) }}>
      {({ vehiculo }) => (
        <>
          <Pestanas etiqueta="Qué quieres hacer" activa={ver} onElegir={(v) => setParametros(v === 'entregar' ? { ver: v } : {}, { replace: true })} items={[{ id: 'publicar', texto: 'Publicar' }, { id: 'entregar', texto: 'Entregar' }]} />
          {ver === 'publicar' ? <Publicar id={id} vehiculo={vehiculo} /> : <Entregar id={id} vehiculo={vehiculo} />}
        </>
      )}
    </MarcoAuto>
  );
}
