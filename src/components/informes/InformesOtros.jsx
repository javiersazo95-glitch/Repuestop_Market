import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, Clock, FileDown, FileSearch, FileX2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useInformeDisponible } from '../../hooks/useInformeDisponible';
import { useAbrirVisita } from '../../hooks/useVisitaVenta';
import { informePath, ROUTES, vehicleGaragePath } from '../../routes/paths';
import { resolveMediaUrl } from '../../services/api';
import { consultarGarage } from '../../services/garageApi';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { listarInformes, saldoInformes, verInforme } from '../../services/informesApi';
import { DIAS_VIGENTE, fechaInforme, leerAutoPendiente, olvidarAutoPendiente, porUsar, resultadoInforme } from '../../utils/informes';
import { construirInformeHtml, construirInformeSinFichaHtml } from '../../utils/garage/informe';
import { isValidPlate, normalizePlate } from '../../utils/vehicleLookup';
import { AVISO_PATENTE, CampoPatente } from '../garage/Hojas';
import { mensajeDe } from '../garage/comun';
import { Impreso } from '../garage/InformePdf.jsx';
import { Aviso, Cargando, ErrorVista, Estado, Ficha, Vacio } from '../vista';
import Candado from '../planes/Candado';
import { CLAVE_INFORMES } from './claves';
import ContadorInformes from './ContadorInformes';
import FilasInforme, { AutoInforme } from './FilasInforme';
import HojaInforme from './HojaInforme';
import '../../styles/garage.css';

/** Mientras se prepara, se vuelve a preguntar cada tanto. */
const CADA_MS = 4000;
/** Al volver de pagar, Flow puede tardar en confirmar: se mira el saldo por un par de minutos. */
const ESPERA = { cada: 5000, veces: 24 };

/** Un informe: primero lo que hay que mirar. Pasada una semana invita a pedir uno nuevo. */
function Detalle({ id }) {
  const ir = useNavigate();
  const { conCupo } = usePermisosCuenta();
  const abrirVisita = useAbrirVisita();
  const [pdf, setPdf] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [aviso, setAviso] = useState('');
  const disponible = useInformeDisponible();
  const [nuevo, setNuevo] = useState(false);
  const { data: informe, error, isPending, refetch } = useQuery({
    queryKey: CLAVE_INFORMES.uno(id), queryFn: () => verInforme(id), staleTime: 0, retry: false,
    refetchInterval: (q) => (q.state.data?.estado === 'GENERANDO' ? CADA_MS : false),
  });
  if (isPending) return <Cargando filas={3} />;
  if (!informe) return <ErrorVista titulo="No pudimos abrir el informe" onReintentar={refetch}>{mensajeDe(error)}</ErrorVista>;
  // El estado se pide recién al descargar: mirarlo queda como visita y avisa al dueño. Descargar nunca descuenta: si verlo usaría
  // una consulta a Garage, el PDF sale sin él.
  const descargar = async () => {
    setAviso('');
    setBuscando(true);
    let ficha = null;
    if (informe.estadoCompartido && !informe.estadoDescuenta) {
      try {
        const c = await (informe.ventaId ? abrirVisita(informe.ventaId) : consultarGarage(informe.patente));
        ficha = c.acceso ? c.ficha : null;
      } catch { setAviso('El PDF salió sin el estado ni el valor. Descárgalo de nuevo en un rato.'); }
    }
    const imagen = resolveMediaUrl(informe.imagenUrl) || null;
    setPdf(ficha ? construirInformeHtml(ficha, { imagen, sinLegal: Boolean(informe.ventaId), legal: informe }) : construirInformeSinFichaHtml(informe, { imagen }));
    setBuscando(false);
  };
  const irAlEstado = () => (informe.ventaId ? ir(vehicleGaragePath(informe.ventaId), { state: { avisado: true } })
    : ir(ROUTES.garageConsult, { state: { patente: informe.patente, directo: true, desde: informePath(informe.id), volver: 'Volver al informe' } }));
  const verEstado = () => (informe.estadoDescuenta ? conCupo('garage.consultas_mes', { titulo: 'Ver el estado y el valor', boton: 'Verlos', nota: 'Volver a verlos este mes no descuenta.', seguir: irAlEstado }) : irAlEstado());
  const alertas = informe.filas.filter((f) => f.tono === 'ALERTA');
  const resto = informe.filas.filter((f) => f.tono !== 'ALERTA');
  const auto = informe.ventaId ? { ventaId: informe.ventaId } : informe.patente ? { patente: informe.patente } : null;
  const fecha = informe.listoAt ? `Datos del ${fechaInforme(informe.listoAt)}` : `Pedido el ${fechaInforme(informe.pedidoAt)}`;
  return (
    <div className="inf-detalle">
      <section className="vp-caja inf-portada"><AutoInforme imagenUrl={informe.imagenUrl} grande /><div><h3>{informe.titulo}</h3><p>{[informe.patente, fecha].filter(Boolean).join(' · ')}</p></div></section>
      {informe.estado === 'GENERANDO' && <div role="status"><Aviso tono="ambar" icono={Clock} titulo="Estamos preparando tu informe">Puede tardar unos minutos. Si sales, te avisamos cuando esté listo.</Aviso></div>}
      {informe.estado === 'FALLIDO' && <Aviso tono="ambar" icono={FileX2} titulo="No pudimos armar este informe">No se te descontó. Vuelve a pedirlo más tarde.</Aviso>}
      {informe.simulado && <p className="inf-ejemplo">Datos de ejemplo: no son de este vehículo.</p>}
      {alertas.length > 0 && <section className="vp-caja inf-alertas"><h3><AlertCircle size={21} aria-hidden="true" /> {alertas.length === 1 ? '1 cosa por revisar' : `${alertas.length} cosas por revisar`}</h3><FilasInforme filas={alertas} /></section>}
      {resto.length > 0 && <section className="vp-caja"><h3>Situación legal</h3><FilasInforme filas={resto} /></section>}
      {informe.estado === 'LISTO' && (
        <section className="vp-caja">
          <h3>Estado y valor</h3>
          <p className="inf-nota">{informe.estadoCompartido ? 'El dueño te comparte las mantenciones, el estado de las piezas y el valor.' : 'Este informe no trae esta parte. Pídele al dueño que abra su Garage o llévalo a un mecánico.'}</p>
          {informe.estadoCompartido && <button type="button" className="vp-boton is-suave" onClick={verEstado}>Ver estado y valor {informe.estadoDescuenta && <Candado clave="garage.consultas_mes" />}</button>}
        </section>
      )}
      {informe.estado === 'LISTO' && <button type="button" className="vp-boton" disabled={buscando || Boolean(pdf)} onClick={descargar}><FileDown size={18} aria-hidden="true" /> {buscando || pdf ? 'Preparando…' : 'Descargar PDF'}</button>}
      {informe.estado === 'LISTO' && <p className="inf-nota">{informe.estadoCompartido && informe.estadoDescuenta ? 'Descargarlo no descuenta. Para que traiga el estado y el valor, míralos antes.' : 'Verlo o descargarlo de nuevo no descuenta.'}</p>}
      {aviso && <p className="inf-nota" role="alert">{aviso}</p>}
      {pdf && <Impreso html={pdf} patente={String(informe.id)} onListo={() => setPdf('')} />}
      {informe.estado === 'LISTO' && informe.dias > DIAS_VIGENTE && auto && disponible && (
        <Aviso tono="ambar" icono={Clock} titulo={`Este informe tiene ${informe.dias} días`} accion={<button type="button" className="vp-boton is-suave" onClick={() => setNuevo(true)}>Pedir un informe nuevo</button>}>Puede haber cambios. Si vas a cerrar el trato, pide uno nuevo: ese sí descuenta.</Aviso>
      )}
      {nuevo && <HojaInforme auto={auto} nuevo onCerrar={() => setNuevo(false)} />}
    </div>
  );
}

/** Pedir por patente y ver los anteriores, cada uno con la imagen de su auto. */
function Lista() {
  const ir = useNavigate();
  const disponible = useInformeDisponible();
  const [pendiente, setPendiente] = useState(leerAutoPendiente);
  const lista = useQuery({ queryKey: CLAVE_INFORMES.lista, queryFn: listarInformes, staleTime: 0 });
  const { data: saldo } = useQuery({
    queryKey: CLAVE_INFORMES.saldo, queryFn: saldoInformes, enabled: disponible, staleTime: 0,
    refetchInterval: (q) => (pendiente && q.state.data && !porUsar(q.state.data) && q.state.dataUpdateCount < ESPERA.veces ? ESPERA.cada : false),
  });
  const [patente, setPatente] = useState('');
  const [error, setError] = useState('');
  const [auto, setAuto] = useState(null);
  const alcanza = Boolean(saldo && porUsar(saldo));

  // Vuelve de pagar: se retoma el auto que estaba mirando.
  useEffect(() => {
    if (!disponible || !pendiente || !alcanza) return;
    olvidarAutoPendiente();
    setPendiente(null);
    setAuto(pendiente);
  }, [disponible, pendiente, alcanza]);

  const pedir = (e) => {
    e.preventDefault();
    const limpia = normalizePlate(patente);
    if (isValidPlate(limpia)) setAuto({ patente: limpia }); else setError(AVISO_PATENTE);
  };
  const informes = lista.data;
  return (
    <>
      {disponible && (
        <section className="vp-caja">
          <h3>Revisa un auto antes de comprarlo</h3>
          <ContadorInformes saldo={saldo} />
          <form className="ga-buscar-persona" onSubmit={pedir}>
            <CampoPatente etiqueta="Patente del auto" valor={patente} error={error} onCambiar={(v) => { setPatente(v); setError(''); }} />
            <button type="submit" className="vp-boton"><FileSearch size={18} aria-hidden="true" /> Pedir</button>
          </form>
        </section>
      )}
      {lista.isPending ? <Cargando filas={2} />
        : !informes ? <ErrorVista titulo="No pudimos cargar tus informes" onReintentar={lista.refetch}>{mensajeDe(lista.error)}</ErrorVista>
          : !informes.length ? <Vacio icono={FileSearch} titulo="Aún no pides informes">{disponible ? 'Escribe la patente del auto que quieres comprar.' : 'Muy pronto podrás revisar un auto antes de comprarlo.'}</Vacio>
            : <><p className="inf-nota">Volver a ver o descargar estos informes no descuenta.</p><div className="inf-lista">{informes.map((i) => { const r = resultadoInforme(i); return <Ficha key={i.id} foto={<AutoInforme imagenUrl={i.imagenUrl} />} titulo={i.titulo} datos={fechaInforme(i.listoAt || i.pedidoAt)} estado={<Estado tono={r.tono}>{r.texto}</Estado>} onAbrir={() => ir(informePath(i.id))} />; })}</div></>}
      {auto && <HojaInforme auto={auto} onCerrar={() => setAuto(null)} />}
    </>
  );
}

/** El contenido de «Informes de otros autos», igual en el computador y en el celular. `id`: el informe abierto. */
export default function InformesOtros({ id }) {
  return id ? <Detalle key={id} id={id} /> : <Lista />;
}
