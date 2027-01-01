import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useAutomotora } from '../../hooks/useAutomotora';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { informePath, profilePath } from '../../routes/paths';
import { pedirInforme, saldoInformes, verPreviaInforme } from '../../services/informesApi';
import { guardarAutoPendiente, olvidarAutoPendiente, porUsar, textoNuevo, textoYaTengo } from '../../utils/informes';
import { abrirCandado } from '../../utils/permisosTienda';
import { useAccion } from '../garage/comun';
import CajaTiendita from '../tiendita/CajaTiendita';
import { dinero, ofertasDe } from '../tiendita/catalogo';
import { consultaCatalogo } from '../tiendita/useOfertas';
import { Aviso, Cargando, HojaVista } from '../vista';
import { CLAVE_INFORMES } from './claves';
import ContadorInformes from './ContadorInformes';
import FilasInforme, { AutoInforme } from './FilasInforme';
import '../../styles/plan-garage.css';

/**
 * Pedir el informe de un auto ajeno: muestra gratis qué auto es y qué trae, y ofrece usar uno que ya tiene o pagarlo. El que ya
 * pidió de este auto se abre sin descontar; `nuevo`: viene a pedir otro con datos de hoy. Se paga en la caja de la Tiendita; Flow
 * devuelve al perfil y de ahí se vuelve a este mismo auto. `auto`: { ventaId } o { patente }.
 */
export default function HojaInforme({ auto, nuevo = false, onCerrar }) {
  const ir = useNavigate();
  const cache = useQueryClient();
  const { user } = useAuth();
  const { esAutomotora } = useAutomotora();
  const { plan, permiso, permitido, porAprobar } = usePermisosCuenta();
  // A quien no tiene Garage se le dice que con él cuesta menos; a quien gastó los de su plan, cuáles traen más.
  const sinGarage = !permitido('garage.acceso');
  const delPlan = permiso('informes.mes');
  const verPlanes = porAprobar ? '' : sinGarage ? 'Con el plan Garage cuesta menos'
    : !plan || plan.sinRestricciones || !delPlan?.abreEn?.length ? ''
      : delPlan.maximo > 0 ? 'Ver planes con más informes' : 'Ver planes con informes incluidos';
  // La vista previa tiene un tope diario por persona: no se vuelve a pedir la del mismo auto.
  const previa = useQuery({ queryKey: [...CLAVE_INFORMES.previa, auto], queryFn: () => verPreviaInforme(auto), staleTime: Infinity, retry: false });
  const saldoQ = useQuery({ queryKey: CLAVE_INFORMES.saldo, queryFn: saldoInformes, enabled: Boolean(previa.data), staleTime: 0 });
  const [bolsa, setBolsa] = useState(null);
  const [otro, setOtro] = useState(nuevo);
  const { ocupado, error, correr } = useAccion();
  const datos = previa.data;
  const saldo = saldoQ.data || datos?.saldo;
  /** El que ya tiene, mientras no pida uno nuevo a propósito. */
  const yaTengo = datos?.yaTengo && !(otro && datos.puedeNuevo) ? datos.yaTengo : null;
  const pideOtro = Boolean(datos?.yaTengo && !yaTengo);

  // Si vuelve de Flow con el botón «Atrás», el navegador muestra esta misma página como quedó: se cierra la caja y se mira el saldo.
  useEffect(() => {
    const volver = (e) => { if (e.persisted) { setBolsa(null); cache.invalidateQueries({ queryKey: CLAVE_INFORMES.saldo }); } };
    window.addEventListener('pageshow', volver);
    return () => window.removeEventListener('pageshow', volver);
  }, [cache]);

  const abrir = (id) => { onCerrar(); ir(informePath(id)); };
  const usar = (deNuevo) => correr(async () => {
    try {
      const { id } = await pedirInforme(auto, deNuevo);
      olvidarAutoPendiente();
      cache.invalidateQueries({ queryKey: CLAVE_INFORMES.previa, refetchType: 'none' });
      cache.invalidateQueries({ queryKey: CLAVE_INFORMES.lista });
      abrir(id);
    } finally { cache.invalidateQueries({ queryKey: CLAVE_INFORMES.saldo }); }
  });
  const pagar = (id) => correr(async () => {
    const oferta = ofertasDe(await cache.fetchQuery({ ...consultaCatalogo(user), staleTime: 0 })).find((o) => o.id === id);
    if (!oferta) throw new Error('El informe no está disponible en este momento.');
    setBolsa([oferta]);
  });

  if (bolsa) {
    const cerrarCaja = () => { setBolsa(null); saldoQ.refetch(); };
    return (
      <HojaVista key="caja" titulo="Tu compra" className="inf-hoja" onCerrar={cerrarCaja}>
        <CajaTiendita enHoja bolsa={bolsa} perfil={esAutomotora ? 'dealer' : 'buyer'} onPagando={() => guardarAutoPendiente(auto)} onRepetidas={cerrarCaja} />
        <button type="button" className="vp-enlace" onClick={cerrarCaja}>Volver</button>
      </HojaVista>
    );
  }

  let acciones = null;
  if (yaTengo) {
    acciones = (
      <>
        <p className="inf-tengo">{textoYaTengo(datos.yaTengoAt)}</p>
        <button type="button" className="pg-boton" onClick={() => abrir(yaTengo)}>Ver mi informe</button>
        {datos.puedeNuevo && <button type="button" className="vp-boton is-suave" disabled={ocupado} onClick={() => (porUsar(saldo) ? usar(true) : setOtro(true))}>{textoNuevo(saldo)}</button>}
      </>
    );
  } else if (datos && porUsar(saldo) > 0) {
    acciones = <><button type="button" className="pg-boton" disabled={ocupado} onClick={() => usar(pideOtro)}>{ocupado ? 'Un momento…' : pideOtro ? textoNuevo(saldo) : `Ver informe (usas 1 de ${porUsar(saldo)})`}</button><p className="inf-nota">{pideOtro && 'Este sí descuenta: trae los datos de hoy. '}Si no podemos armarlo, no se descuenta.</p></>;
  } else if (datos) {
    acciones = (
      <>
        <button type="button" className="pg-boton" disabled={ocupado} onClick={() => pagar(esAutomotora ? 'informe-dealer' : 'informe')}>Pagar informe · {dinero(saldo.precio)}</button>
        {saldo.precioPack > 0 && <button type="button" className="vp-boton is-suave" disabled={ocupado} onClick={() => pagar(esAutomotora ? 'pack-informes-dealer' : 'pack-informes')}>Pack de {esAutomotora ? 10 : 3} · {dinero(saldo.precioPack)}</button>}
        {verPlanes && <button type="button" className="vp-enlace" onClick={() => { onCerrar(); if (sinGarage) ir(profilePath('planes')); else abrirCandado('informes.mes'); }}>{verPlanes}</button>}
      </>
    );
  }

  return (
    <HojaVista key="informe" titulo="Informe del auto" className="inf-hoja" fijo={ocupado} onCerrar={onCerrar}>
      {previa.isPending && <Cargando filas={1} texto="Revisando el auto…" />}
      {datos && <div className="inf-cabeza"><AutoInforme imagenUrl={datos.imagenUrl} /><div><strong>{datos.titulo}</strong>{datos.patente && <small>{datos.patente}</small>}</div></div>}
      {datos && <ContadorInformes saldo={saldo} />}
      {datos?.recall && <FilasInforme filas={[datos.recall]} />}
      {datos && !yaTengo && <p className="inf-nota">{datos.estadoCompartido ? 'Gratis: mantenciones, estado de las piezas y valor. El dueño los comparte.' : 'No incluye mantenciones ni valor: el dueño no los comparte.'}</p>}
      {datos && !yaTengo && <section className="inf-incluye"><h4>Este informe trae</h4><ul>{datos.incluye.map((t) => <li key={t}><Check size={16} strokeWidth={3} aria-hidden="true" />{t}</li>)}</ul></section>}
      {(previa.error || error) && <Aviso tono="rojo">{error || previa.error.message}</Aviso>}
      {acciones}
      <button type="button" className="vp-enlace" disabled={ocupado} onClick={onCerrar}>{previa.error ? 'Cerrar' : 'Ahora no'}</button>
    </HojaVista>
  );
}
