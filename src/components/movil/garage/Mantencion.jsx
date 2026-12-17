import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMarketplace } from '../../../context/MarketplaceContext';
import { useAgregarRepuesto } from '../../../hooks/useAgregarRepuesto';
import { useUserLocation } from '../../../hooks/useUserLocation';
import { garagePath, ROUTES } from '../../../routes/paths';
import { obtenerComprasPiezas, obtenerRecomendaciones } from '../../../services/garageApi';
import { piezasConDesgaste } from '../../../utils/garage/desgaste';
import { estadoLabel, estadoTone, faltanteLabel } from '../../../utils/garage/garage';
import { vidaUtil } from '../../../utils/garage/piezas';
import { consejoPieza } from '../../../utils/garage/repuestin';
import { K, useAuto } from '../../garage/comun';
import { HojaCambie } from '../../garage/Hojas';
import { useAcciones, usePermisos } from '../../garage/useAcciones';
import { Boton, Cargando, Estado, Fallo, Ico, PantallaApp, Pestanas, Txt, Vacio } from '../ui';
import { Ayuda } from './comunes';
import { RepuestinDice } from './FichaPieza';
import { Carrusel, CompraAviso, iconoPieza, SinRepuesto, TallerCarta, TarjetaRepuesto, useCompradoFuera } from './repuestosPieza';
import '../../../styles/movil-garage-funciones.css';

/** Todas las piezas gastadas, de la más crítica a la menos, cada una con sus repuestos a la vista. */
function Desgaste({ id, detalle }) {
  const { vehiculo: auto, mantenciones } = detalle;
  const permisos = usePermisos();
  const { ejecutar, capas } = useAcciones(auto);
  const { cartItems } = useMarketplace();
  const { agregar, dialogo } = useAgregarRepuesto();
  const fuera = useCompradoFuera(id);
  const piezas = piezasConDesgaste(mantenciones);
  const compras = useQuery({ queryKey: K.de(id, 'compras'), queryFn: () => obtenerComprasPiezas(id), enabled: permisos.compras });
  const recos = useQueries({ queries: piezas.map((m) => ({ queryKey: K.de(id, `recomendaciones-${m.codigo}`), queryFn: () => obtenerRecomendaciones(id, m.codigo), enabled: permisos.buscar, staleTime: 5 * 60_000 })) });
  const puestos = new Set((cartItems || []).map((x) => String(x.id)));
  const agregado = recos.some((r) => r.data?.repuestos.some((x) => puestos.has(String(x.proveedorProductoId))));
  if (!piezas.length) return <Vacio icono="checkmark-circle-outline" titulo="Nada con desgaste">Las piezas con datos de tu auto están al día.</Vacio>;
  return (
    <>
      {piezas.map((m, i) => {
        const pronto = m.estado === 'PRONTO';
        const reco = recos[i];
        const nada = reco.data && (reco.data.vehiculoSinCatalogo || !reco.data.repuestos.length);
        const encargar = permisos.encargar && (() => ejecutar({ tipo: 'encargar', repuesto: m.nombre }));
        return (
          <section key={m.codigo} className={`af-desgaste ${pronto ? 'es-pronto' : ''}`}>
            <header>
              <i><Ico n={iconoPieza(m)} s={16} /><b>{i + 1}</b></i>
              <div><Txt v="strong" as="h2">{m.nombre}</Txt><p><Ico n="pulse" s={12} /><Txt v="caption" w={800}>{vidaUtil(m)}%</Txt><Ico n={m.kmRestantes != null ? 'speedometer-outline' : 'calendar-outline'} s={12} c="var(--gris)" /><Txt v="caption" c="muted">{faltanteLabel(m)}</Txt></p></div>
              <Estado tono={estadoTone(m.estado)} icono={pronto ? 'time-outline' : 'warning-outline'} chico>{estadoLabel(m.estado)}</Estado>
            </header>
            <div>
              <CompraAviso compras={(compras.data || []).filter((c) => c.codigo === m.codigo)} />
              {fuera.marcada(m) ? <div className="af-fuera"><Ico n="bag-check" s={20} c="var(--bien-t)" /><Txt v="caption" w={700}>Comprado por fuera</Txt><button type="button" className="af-ver" onClick={() => fuera.alternar(m)}>Deshacer</button></div>
                : nada ? <SinRepuesto onEncargar={encargar} onRepuestin={() => ejecutar({ tipo: 'asistente', repuesto: m.nombre })} onFuera={() => fuera.alternar(m)} />
                  : permisos.buscar && <Carrusel sinCabecera pieza={m} reco={reco} onEncargar={encargar} rapido={permisos.comprador ? { puestos, agregar } : null} />}
            </div>
          </section>
        );
      })}
      {agregado && <div className="af-pie"><Boton ancho to={ROUTES.cart}>Ver carrito</Boton></div>}
      {dialogo}{capas}
    </>
  );
}

/** Qué comprar y a dónde ir por una pieza: cómo está, sus repuestos y los talleres que la instalan. */
function PorPieza({ id, detalle, pieza }) {
  const { vehiculo: auto } = detalle;
  const [parametros, setParametros] = useSearchParams();
  const pestana = parametros.get('pestana') === 'talleres' ? 'talleres' : 'repuestos';
  const [cambiando, setCambiando] = useState(false);
  const permisos = usePermisos();
  const { ejecutar, capas } = useAcciones(auto);
  const cache = useQueryClient();
  const ubicacion = useUserLocation();
  const clave = K.de(id, `recomendaciones-${pieza.codigo}`);
  const reco = useQuery({ queryKey: clave, queryFn: () => obtenerRecomendaciones(id, pieza.codigo), enabled: permisos.buscar, staleTime: 5 * 60_000 });
  const sinDato = pieza.estado === 'SIN_DATO';
  const tono = estadoTone(pieza.estado);
  const { data } = reco;
  const talleres = data?.talleres || [];
  const repuestos = data && !data.vehiculoSinCatalogo ? data.repuestos : [];
  const porCercania = async () => { const aqui = await ubicacion.requestLocation(); if (aqui) cache.setQueryData(clave, await obtenerRecomendaciones(id, pieza.codigo, aqui).catch(() => data)); };
  return (
    <>
      <section className="ap-carta af-encabezado">
        <div><i><Ico n={iconoPieza(pieza)} s={20} /></i><span><Txt v="h3" as="h2" l={1}>{pieza.nombre}</Txt><Txt v="caption" c="muted" l={1}>Para tu {auto.marca || 'vehículo'}</Txt></span><Estado tono={tono} chico>{estadoLabel(pieza.estado)}</Estado>
          <Ayuda seccion="repuestos_talleres" titulo="Repuestos y talleres" parrafos={['Te mostramos repuestos que calzan con tu vehículo, en el mismo orden que la búsqueda por patente.', 'En Talleres ves los acreditados que hacen este servicio o son especialistas en tu marca. Activa la ubicación y los ordenamos por cercanía.', 'Cuando la cambies, toca "Lo cambié" y la barra vuelve a llenarse.']} /></div>
        {!sinDato && <span className={`af-barra es-${tono}`} role="progressbar" aria-label={`${pieza.nombre}, ${pieza.porcentaje} %`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, pieza.porcentaje)}><i style={{ width: `${Math.min(100, pieza.porcentaje)}%` }} /></span>}
        <div><Txt v="caption" c="muted">{faltanteLabel(pieza)}</Txt><Boton tipo="borde" alto="sm" onClick={() => setCambiando(true)}>{sinDato ? 'Registrar último cambio' : 'Lo cambié'}</Boton></div>
        <RepuestinDice><Txt v="caption">{consejoPieza(pieza)}</Txt>{permisos.buscar && <button type="button" className="af-ver" onClick={() => ejecutar({ tipo: 'asistente', repuesto: pieza.nombre })}>Repuestín, búscamelo en las tiendas</button>}</RepuestinDice>
      </section>
      {permisos.buscar && (reco.isPending ? <Cargando /> : reco.error ? <Fallo onReintentar={reco.refetch}>{reco.error.message}</Fallo> : (
        <>
          <Pestanas etiqueta="Repuestos y talleres" activa={pestana} onElegir={(p) => setParametros({ pieza: pieza.codigo, ...(p === 'talleres' ? { pestana: p } : {}) }, { replace: true, preventScrollReset: true })} items={[{ id: 'repuestos', texto: 'Repuestos', cuantos: repuestos.length }, { id: 'talleres', texto: 'Talleres', cuantos: talleres.length }]} />
          {pestana === 'talleres' && talleres.length > 0 && talleres.every((t) => t.distanciaKm == null) && <Boton tipo="borde" alto="sm" icono="location-outline" cargando={ubicacion.status === 'loading'} onClick={porCercania}>Ordenar por cercanía</Boton>}
          {pestana === 'talleres' && ['denied', 'unavailable'].includes(ubicacion.status) && <Txt v="caption" c="error" as="p" role="alert">No pudimos leer tu ubicación. Revisa el permiso en tu navegador.</Txt>}
          {pestana === 'repuestos' ? (
            data.vehiculoSinCatalogo ? <Vacio icono="alert-circle-outline" titulo="No pudimos asegurar compatibilidad">No encontramos tu modelo exacto en el catálogo, así que no mostramos repuestos que podrían no servir.</Vacio>
              : repuestos.length === 0 ? <Vacio icono="cube-outline" titulo="Aún no hay repuestos publicados">No hay ofertas compatibles con tu vehículo para esta mantención. Puedes pedir una cotización.</Vacio>
                : <div className="af-mosaicos">{repuestos.map((r) => <TarjetaRepuesto key={r.proveedorProductoId} repuesto={r} fichas={data.fichas} />)}</div>
          ) : talleres.length === 0 ? <Vacio icono="construct-outline" titulo="Aún no hay talleres para este servicio">Cuando un taller acreditado lo ofrezca, aparecerá aquí.</Vacio>
            : talleres.map((t) => <TallerCarta key={t.id} taller={t} onAgendar={permisos.agendar && (() => ejecutar({ tipo: 'agendar', tallerId: t.id, notas: `Revisar o cambiar: ${pieza.nombre.toLowerCase()}` }))} />)}
        </>
      ))}
      {cambiando && <HojaCambie id={id} pieza={pieza} onCerrar={() => setCambiando(false)} />}
      {capas}
    </>
  );
}

export default function Mantencion({ id }) {
  const [parametros] = useSearchParams();
  const { data, error, isPending, refetch } = useAuto(id);
  const pieza = data?.mantenciones.find((m) => m.codigo === parametros.get('pieza'));
  return (
    <PantallaApp titulo={parametros.get('pieza') ? 'Repuestos y talleres' : 'Piezas con desgaste'} volver={garagePath(id, 'inspeccion')} className="af-doce">
      {!data ? isPending ? <Cargando /> : <Fallo titulo="No pudimos abrir este auto" onReintentar={refetch}>{error?.message}</Fallo> : pieza ? <PorPieza key={pieza.codigo} id={id} detalle={data} pieza={pieza} /> : <Desgaste id={id} detalle={data} />}
    </PantallaApp>
  );
}
