import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Loader2 } from 'lucide-react';
import { usePlanTienda } from '../hooks/usePlanTienda';
import { cambiarPlanTiendaApi } from '../services/api';
import { fechaLarga, montoCLP } from '../utils/activacionTienda';
import { diaAntes, explicarCambio, explicarCancelacion, nombreTarjeta } from '../utils/cambioPlan';
import { PLAN_TIENDA_GRATIS } from '../utils/planesTienda';
import { PlanesTienda } from './MiPlanPartes';
import ComisionGrande from './planes/ComisionGrande';
import { Aviso, HojaVista } from './vista';

const ELEGIR = 'elegir';

/**
 * «Cambiar de plan» y «Cancelar mi plan», más el aviso de un cambio ya pedido y el botón para arrepentirse. Subir rige hoy y
 * cobra la diferencia; bajar rige desde el próximo cobro; y cancelar es pasar al Gratis al terminar lo ya pagado. `inicial`: el
 * plan que ya eligió en «Planes y precios» o en un candado.
 */
export default function MiPlanCambio({ datos, sellerId, inicial, onCambio }) {
  const actual = datos.plan.codigo;
  const { perfil, planDe, gratis, incluye, otros } = usePlanTienda(actual);
  // Nulo, `elegir` o el código del plan que está por confirmar.
  const [paso, setPaso] = useState(inicial && inicial !== actual ? inicial : null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const cache = useQueryClient();

  const pendiente = datos.planPendiente;
  const cancelado = pendiente?.codigo === PLAN_TIENDA_GRATIS;
  const alDia = ['PRUEBA', 'ACTIVA'].includes(datos.estadoSuscripcion);
  const puedeCambiar = alDia && !cancelado && otros.length > 0;
  const puedeCancelar = !cancelado && (alDia || datos.estadoSuscripcion === 'IMPAGA');

  const cerrar = () => { setPaso(null); setError(''); };
  const confirmar = async (codigo, cargo, mensualidad) => {
    setOcupado(true);
    setError('');
    try {
      await cambiarPlanTiendaApi(sellerId, codigo, cargo || undefined, mensualidad);
      cerrar();
      await onCambio?.();
    } catch (e) {
      setError(e?.message || 'No pudimos cambiar tu plan. Intenta nuevamente.');
      // Un precio o el plan pudo cambiar: la ventana sigue abierta con lo vigente, para aceptarlo de nuevo.
      await Promise.allSettled([cache.invalidateQueries({ queryKey: ['planes-publicos'] }), onCambio?.()]);
    } finally {
      setOcupado(false);
    }
  };

  const alerta = error && <Aviso tono="rojo" icono={AlertCircle}>{error}</Aviso>;
  const girando = ocupado && <Loader2 size={16} className="spin-icon" aria-hidden="true" />;
  // Quien canceló y se arrepiente conserva su precio; quien pidió bajar paga el de lista.
  const siSigue = (!cancelado && planDe(actual)?.precio) || Number(datos.plan.mensualidadMonto);

  const cancela = paso === PLAN_TIENDA_GRATIS && puedeCancelar;
  const destino = puedeCambiar && !cancela && otros.find((p) => p.codigo === paso);
  const lugar = (codigo) => perfil.planes.findIndex((p) => p.codigo === codigo);
  const sube = Boolean(destino) && lugar(destino.codigo) > lugar(actual);
  const cargo = sube ? Number(datos.cargosPorCambio?.[destino.codigo] || 0) : 0;
  const cambio = destino && explicarCambio({ datos, destino, sube, cargo });
  const cancelacion = cancela && explicarCancelacion(datos, gratis);

  return (
    <div className="vd-cambio">
      {pendiente && (
        <div className="vd-cambio-pendiente" role="status">
          <span>{cancelado ? `Cancelaste tu plan. Lo usas hasta el ${fechaLarga(diaAntes(pendiente.desde))} y después tu tienda sigue en el Gratis.` : `Pasarás al plan ${pendiente.nombre} el ${fechaLarga(pendiente.desde)}.`}</span>
          <button type="button" className="vp-boton is-suave" disabled={ocupado} onClick={() => confirmar(actual, 0, siSigue)}>
            {girando} Seguir con {datos.plan.nombre} · {montoCLP(siSigue)} al mes
          </button>
        </div>
      )}
      {puedeCambiar && <button type="button" className="vp-boton" onClick={() => setPaso(ELEGIR)}>Cambiar de plan</button>}
      {puedeCancelar && <button type="button" className="vp-enlace is-peligro" onClick={() => setPaso(PLAN_TIENDA_GRATIS)}>Cancelar mi plan</button>}
      {/* Sin ventana abierta, o si el plan que confirmaba ya no se puede elegir. */}
      {!cancela && !destino && alerta}

      {paso === ELEGIR && puedeCambiar && (
        <HojaVista titulo="Cambiar de plan" ancha className="vd-hoja-planes" onCerrar={cerrar}>
          <PlanesTienda
            planes={perfil.planes.filter((p) => p.codigo === actual || otros.includes(p)).map((p) => ({ ...p, puntos: incluye(p.codigo), marca: p.codigo === actual ? 'Tu plan' : pendiente?.codigo === p.codigo && 'Programado' }))}
            rotulo={(p) => (p.codigo === PLAN_TIENDA_GRATIS ? 'Pasar al Gratis' : `Cambiar al ${p.nombre}`)}
            onElegir={setPaso}
          />
        </HojaVista>
      )}

      {destino && (
        <HojaVista
          titulo={`${sube ? 'Subir' : 'Bajar'} a ${destino.nombre}`}
          fijo={ocupado}
          onCerrar={cerrar}
          pie={(
            <>
              <button type="button" className="vp-boton is-suave" disabled={ocupado} onClick={() => { setError(''); setPaso(ELEGIR); }}>Volver</button>
              <button type="button" className="vp-boton" disabled={ocupado} onClick={() => confirmar(destino.codigo, cargo, destino.precio)}>{girando} {cargo ? `Pagar ${montoCLP(cargo)}` : 'Confirmar'}</button>
            </>
          )}
        >
          <p className="vp-hoja-para">{cambio.intro}</p>
          <ComisionGrande porcentaje={destino.comision} />
          <dl className="vp-cuentas">{cambio.filas.map(([cuando, cuanto]) => <div key={cuando}><dt>{cuando}</dt><dd>{cuanto}</dd></div>)}</dl>
          {cargo > 0 && <p>{cambio.nota}{datos.tarjetaUltimos4 && ` Se cobra a tu ${nombreTarjeta(datos.tarjetaTipo)} •••• ${datos.tarjetaUltimos4}.`}</p>}
          {alerta}
        </HojaVista>
      )}

      {cancela && (
        <HojaVista
          titulo="Cancelar tu plan"
          fijo={ocupado}
          onCerrar={cerrar}
          pie={(
            <>
              <button type="button" className="vp-boton is-suave" disabled={ocupado} onClick={cerrar}>Volver</button>
              <button type="button" className="vp-boton is-peligro" disabled={ocupado} onClick={() => confirmar(PLAN_TIENDA_GRATIS)}>{girando} Pasar al Gratis</button>
            </>
          )}
        >
          <p className="vp-hoja-para">{cancelacion.intro}</p>
          <ComisionGrande porcentaje={gratis?.comision} />
          {cancelacion.puntos.map((t) => <p key={t}>{t}</p>)}
          {alerta}
        </HojaVista>
      )}
    </div>
  );
}
