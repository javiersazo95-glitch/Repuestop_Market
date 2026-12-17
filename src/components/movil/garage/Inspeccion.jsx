import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../context/AuthContext';
import { garagePath } from '../../../routes/paths';
import { listarDiagnosticos, listarRegistros, marcarMantencion, obtenerComprasPiezas, obtenerRecomendaciones, REGISTROS_POR_PAGINA } from '../../../services/garageApi';
import { fetchMyAppointments, fetchTalleres } from '../../../services/talleresStorage';
import { piezasConDesgaste } from '../../../utils/garage/desgaste';
import { saludDePiezas } from '../../../utils/garage/garage';
import { piezaDe, zonasDelVehiculo } from '../../../utils/garage/piezas';
import { K, useAccion, useAuto, useRefrescar } from '../../garage/comun';
import { fechaHaceMeses, HojaCambie } from '../../garage/Hojas';
import { useAcciones, usePermisos } from '../../garage/useAcciones';
import { Cargando, Contador, Fallo, Ico, PantallaApp, Txt } from '../ui';
import { Anillo, Ayuda } from './comunes';
import DetalleServicio, { citaComoServicio } from './DetalleServicio';
import { porComprar } from './diagnosticos';
import FichaPieza from './FichaPieza';
import RayosX, { colorEstado } from './RayosX';
import { useZonasVistas } from './repuestosPieza';
import ResumenAuto from './ResumenAuto';
import '../../../styles/movil-garage-funciones.css';

const ChatCita = lazy(() => import('../../talleres/AppointmentChatDialog'));

const AYUDA = [
  'Estás en modo rayos X: arrastra el auto con el dedo para girarlo y verlo desde cualquier ángulo, o usa las vistas de abajo (3/4, lado, frente, atrás, arriba).',
  'Cada punto es una zona. Tócala y se abre un anillo con sus piezas: elige una para ver cuánta vida útil le queda, el repuesto recomendado y los talleres que la instalan.',
  'Si una pieza no tiene datos, responde cuándo la cambiaste y queda registrada. Completa todas para terminar la misión de tu Garage.',
];

/** Todo el historial (hasta 100 arreglos): de él salen las citas cerradas y los cambios de cada pieza. */
async function todoElHistorial(id) {
  const todos = [];
  for (let pagina = 0; pagina < 5; pagina += 1) {
    const lista = await listarRegistros(id, pagina);
    todos.push(...lista);
    if (lista.length < REGISTROS_POR_PAGINA) break;
  }
  return todos;
}

function Escena({ id, detalle }) {
  const ir = useNavigate();
  const { user } = useAuth();
  const [parametros, setParametros] = useSearchParams();
  const { vehiculo: auto, mantenciones } = detalle;
  const zonas = useMemo(() => zonasDelVehiculo(mantenciones), [mantenciones]);
  const elegida = mantenciones.find((m) => m.codigo === parametros.get('pieza'));
  const zona = zonas.find((z) => z.zona.id === (elegida ? piezaDe(elegida.codigo).zona : parametros.get('zona')));
  const pieza = elegida || zona?.principal;
  const [cambiando, setCambiando] = useState(null);
  const [fiesta, setFiesta] = useState(null);
  const [servicio, setServicio] = useState(null);
  const [chat, setChat] = useState(null);
  const fila = useRef(null);
  const refrescar = useRefrescar();
  const rapido = useAccion();
  const permisos = usePermisos();
  const { ejecutar, capas } = useAcciones(auto);
  const { vistas, ver } = useZonasVistas(id);
  const registros = useQuery({ queryKey: K.de(id, 'registros-todos'), queryFn: () => todoElHistorial(id) });
  const compras = useQuery({ queryKey: K.de(id, 'compras'), queryFn: () => obtenerComprasPiezas(id), enabled: permisos.compras });
  const diagnosticos = useQuery({ queryKey: K.de(id, 'diagnosticos'), queryFn: () => listarDiagnosticos(auto.patente) });
  const citas = useQuery({ queryKey: ['garage', 'citas'], queryFn: () => fetchMyAppointments() });
  const talleres = useQuery({ queryKey: ['garage', 'logos-talleres'], queryFn: () => fetchTalleres(), staleTime: 10 * 60_000, enabled: Boolean(citas.data?.length || diagnosticos.data?.length) });
  const reco = useQuery({ queryKey: K.de(id, `recomendaciones-${pieza?.codigo}`), queryFn: () => obtenerRecomendaciones(id, pieza.codigo), enabled: Boolean(pieza && permisos.buscar), staleTime: 5 * 60_000 });
  const logos = Object.fromEntries((talleres.data?.talleres || []).map((t) => [t.id, t.logo || t.imagen]));
  const conDato = mantenciones.filter((m) => m.estado !== 'SIN_DATO').length;
  const completo = conDato === mantenciones.length;
  const desgaste = piezasConDesgaste(mantenciones).length;

  const zonaId = zona?.zona.id;
  useEffect(() => { if (zonaId) ver(zonaId); }, [zonaId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { fila.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }); }, [pieza?.codigo]);

  const elegir = (cambio) => setParametros(cambio, { replace: true, preventScrollReset: true });
  const celebrar = (m, texto) => { elegir({ pieza: m.codigo }); setFiesta({ id: Date.now(), codigo: m.codigo, texto }); };
  const responder = (m, meses) => rapido.correr(async () => { refrescar(id, await marcarMantencion(id, m.codigo, { ultimaFecha: fechaHaceMeses(meses) })); celebrar(m, '¡Pieza registrada!'); });
  const abrirCita = (cita) => {
    const registro = registros.data?.find((r) => String(r.agendamientoId ?? '') === cita.id);
    setServicio(registro ? { item: registro } : { ...citaComoServicio(cita, logos, diagnosticos.data || []), onEscribir: () => { setServicio(null); setChat(cita); } });
  };

  return (
    <div className="af-inspeccion">
      <header className="af-hud">
        <button type="button" aria-label="Salir de la inspección" onClick={() => (window.history.state?.idx > 0 ? ir(-1) : ir(garagePath(id), { replace: true }))}><Ico n="close" s={20} /></button>
        <div className="af-hud-panel"><Anillo puntaje={saludDePiezas(mantenciones)} s={44} /><div><Txt v="label">SALUD</Txt><Txt v="caption" w={700} c="inverse">{conDato ? 'de 100' : 'Sin datos'}</Txt></div></div>
        <div className="af-hud-panel"><Ico n="school" s={16} c="var(--oro)" /><Txt v="caption" w={700} c="inverse">Conoces {zonas.filter((z) => vistas.includes(z.zona.id)).length}/{zonas.length}</Txt></div>
        <Ayuda clara seccion="inspeccion_completa" titulo="Inspección del vehículo" parrafos={AYUDA} />
      </header>
      <div className="af-mision"><Ico n="trophy" s={16} /><Txt v="overline" w={800}>{completo ? 'GARAGE COMPLETO' : 'MISIÓN: REGISTRA TUS PIEZAS'}</Txt><span role="progressbar" aria-label="Piezas registradas" aria-valuemin={0} aria-valuemax={mantenciones.length} aria-valuenow={conDato}><i style={{ width: `${mantenciones.length ? (conDato / mantenciones.length) * 100 : 0}%` }} /></span><Txt v="overline" w={800} c="inverse">{conDato}/{mantenciones.length}</Txt></div>
      <RayosX auto={auto} zonas={zonas} zona={zonaId} pieza={pieza?.codigo} vistas={vistas} onZona={(z) => elegir({ zona: z })} onPieza={(codigo) => elegir({ pieza: codigo })} fiesta={fiesta} />
      {rapido.error && <p className="af-hud-error" role="alert">{rapido.error}</p>}
      <div className="af-piezas">
        <div><Txt v="overline" as="h2" w={800}>TUS {mantenciones.length} PIEZAS</Txt>{desgaste > 0 && permisos.buscar && <Link to={garagePath(id, 'mantencion')} aria-label={`Buscar los repuestos de las ${desgaste} piezas con desgaste`}><Ico n="cart" s={20} /><Txt v="caption" w={800}>Repuestos con desgaste</Txt><b>{desgaste}</b></Link>}</div>
        <div className="af-piezas-fila" ref={fila}>
          <button type="button" aria-pressed={!pieza} aria-label="Ver resumen de compras" onClick={() => elegir({})}><Ico n="bag-handle" s={16} /><Txt v="caption" w={700}>Resumen</Txt><Contador n={porComprar(diagnosticos.data?.filter((d) => d.esCliente) || [])} /></button>
          {zonas.flatMap((z) => z.mantenciones.map((m) => <button key={m.codigo} type="button" aria-pressed={m.codigo === pieza?.codigo} aria-label={`${m.nombre}, ${z.zona.nombre}`} onClick={() => elegir({ pieza: m.codigo })}><i style={{ background: colorEstado(m.estado) }} />{compras.data?.some((c) => c.codigo === m.codigo) && <Ico n="bag-check" s={16} c="var(--bien)" />}<Txt v="caption" w={700}>{m.nombre}</Txt></button>))}
        </div>
      </div>
      <div className="af-panel">
        {pieza ? <FichaPieza key={pieza.codigo} {...{ id, pieza, reco, permisos, ejecutar }} zona={zona.zona} compras={compras.data || []} registros={registros.data || (registros.error ? [] : null)} ocupado={rapido.ocupado} onCambie={setCambiando} onRapido={responder} onRegistro={(item) => setServicio({ item })} />
          : <ResumenAuto {...{ auto, compras, diagnosticos, citas, logos, permisos, ejecutar }} onCita={abrirCita} />}
      </div>
      {cambiando && <HojaCambie id={id} pieza={cambiando} onCerrar={() => setCambiando(null)} onListo={(m) => celebrar(m, '¡Pieza nueva!')} />}
      {servicio && <DetalleServicio {...servicio} auto={auto} nombres={Object.fromEntries(mantenciones.map((m) => [m.codigo, m.nombre]))} onCerrar={() => setServicio(null)} />}
      {chat && <Suspense fallback={null}><ChatCita appointment={chat} sessionUserId={user?.id} onClose={() => setChat(null)} /></Suspense>}
      {capas}
    </div>
  );
}

/** El auto en rayos X arriba, con sus zonas y piezas tocables; abajo, la ficha de la pieza elegida o el resumen de compras y citas. */
export default function Inspeccion({ id }) {
  const { data, error, isPending, refetch } = useAuto(id);
  return (
    <PantallaApp titulo="Inspección del vehículo" volver={garagePath(id)} className={data ? 'af-rayos' : ''}>
      {data ? <Escena id={id} detalle={data} /> : isPending ? <Cargando filas={2} /> : <Fallo titulo="No pudimos abrir este auto" onReintentar={refetch}>{error?.message}</Fallo>}
    </PantallaApp>
  );
}
