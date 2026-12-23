import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useInformeDisponible } from '../../../hooks/useInformeDisponible';
import { useInformeLegal } from '../../../hooks/useInformeLegal';
import { ROUTES } from '../../../routes/paths';
import { obtenerAnalisisGarage } from '../../../services/garageApi';
import { conLegalPagado } from '../../../utils/garage/compra';
import { formatKm, nombreVehiculo } from '../../../utils/garage/garage';
import { estadoGeneral } from '../../../utils/garage/invitado';
import { RepuestinAvatar } from '../../assistant/AssistantBits';
import AssistantBubble from '../../assistant/AssistantBubble';
import FotoAuto from '../../garage/FotoAuto';
import AccesoInforme from '../../informes/AccesoInforme';
import LegalPagado from '../../informes/LegalPagado';
import RepuesTopLogo from '../../RepuesTopLogo';
import { Boton, Cargando, Ico, PantallaApp, Txt, Vacio } from '../ui';
import { InvitadoInformeLegal, InvitadoLegal, InvitadoValor } from './InvitadoCompra';
import InvitadoMecanica from './InvitadoMecanica';
import InvitadoResumen from './InvitadoResumen';
import Porton from './Porton';
import '../../../styles/movil-consulta.css';

const deHojas = (nombre) => lazy(() => import('./InvitadoHojas').then((m) => ({ default: m[nombre] })));
const HOJAS = { resumen: deHojas('HojaResumen'), informe: deHojas('HojaInforme'), repuestin: deHojas('HojaRepuestin') };
const PESTANAS = [['resumen', 'Resumen', 'm:clipboard-check-outline'], ['mecanica', 'Mecánica', 'm:tools'], ['legal', 'Legal', 'm:shield-check-outline'], ['valor', 'Valor y compra', 'm:database-outline']];

/** Pantalla de la consulta: fondo celeste y el logo al centro, como en la app. `nombre`: cómo se llama para quien no la ve. */
export const PantallaConsulta = ({ nombre, className = '', children, ...resto }) => <PantallaApp {...resto} className={`ai ${className}`} titulo={<><RepuesTopLogo height={30} className="ai-logo" /><span className="sr-only">{nombre}</span></>}>{children}</PantallaApp>;

/** El estado general, que además despliega: resumen, informe en PDF o lo que cuenta Repuestín. */
function EstadoGeneral({ puntaje, conRepuestin, onAbrir }) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef(null);
  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => { if (!caja.current?.contains(e.target)) setAbierto(false); };
    const tecla = (e) => { if (e.key === 'Escape') { setAbierto(false); caja.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', tecla); };
  }, [abierto]);
  const e = estadoGeneral(puntaje);
  const elegir = (hoja) => { setAbierto(false); onAbrir(hoja); };
  return (
    <div className="ai-estado" ref={caja}>
      <button type="button" aria-expanded={abierto} aria-label={`Estado general: ${e.label}. Abrir opciones`} onClick={() => setAbierto(!abierto)}><Txt v="label">Estado general</Txt><span><Txt v="label" w="700" className={`ai-estado-valor es-${e.tone}`}><Ico n={e.icon} s={16} /><span>{e.label}</span></Txt><Ico n={abierto ? 'chevron-up' : 'chevron-down'} s={16} /></span></button>
      {abierto && (
        <div>
          <button type="button" onClick={() => elegir('resumen')}><Ico n="m:clipboard-text-outline" s={24} c="var(--marino)" /><Txt v="strong">Resumen</Txt></button>
          <button type="button" onClick={() => elegir('informe')}><Ico n="m:file-document-outline" s={24} c="var(--marino)" /><Txt v="strong">Informe del auto</Txt></button>
          {conRepuestin && <button type="button" onClick={() => elegir('repuestin')}><RepuestinAvatar size={28} /><Txt v="strong">Repuestín</Txt></button>}
        </div>
      )}
    </div>
  );
}

/**
 * El Garage de otro usuario, para quien tiene acceso: portada con sus cuatro pestañas, el vehículo con su estado y la pestaña elegida.
 * `sinLegal`: se abrió desde un aviso de venta (lo legal va en su informe). `venta`: { precio, valor, mecanica, tipo }, para Repuestín. `nota`: al final.
 */
export function FichaInvitado({ ficha: original, sinLegal: deAviso = false, venta, nota }) {
  // Quien ya pagó su informe ve el Garage con esos datos legales: el veredicto nunca contradice lo que el informe encontró.
  const pagado = useInformeLegal({ patente: original.patente, ventaId: venta?.id });
  const ficha = useMemo(() => (pagado ? conLegalPagado(original, pagado.filas) : original), [original, pagado]);
  const sinLegal = deAviso && !pagado;
  const [pestana, setPestana] = useState('resumen');
  const [pedido, setPedido] = useState(null);
  const [hoja, setHoja] = useState(null);
  const [sinBurbuja, setSinBurbuja] = useState(false);
  const [lugar, setLugar] = useState(null);
  const conInforme = useInformeDisponible();
  const { data: analisis } = useQuery({ queryKey: ['garage', 'analisis', ficha.patente], queryFn: () => obtenerAnalisisGarage(ficha.patente), staleTime: 10 * 60_000, retry: false });
  const Abierta = HOJAS[hoja];
  const abrir = (cual) => { if (cual === 'repuestin') setSinBurbuja(false); setHoja(cual); };
  return (
    <>
      <div className="ai-portada">
        <img src="/garage/garaje-invitado-banner.webp" width="1290" height="600" alt="Garaje. Estás consultando el garaje de otro usuario. Vista como invitado" />
        <div role="tablist" aria-label="Partes del Garage">{PESTANAS.map(([id, texto, icono]) => <button key={id} type="button" role="tab" className={`de-${id}`} aria-selected={pestana === id} onClick={() => setPestana(id)}><Ico n={icono} /><span>{texto}</span></button>)}</div>
      </div>
      <div className="ai-hoja-clara">
        <section className="ai-tarjeta ai-auto">
          <span className="ai-auto-foto"><FotoAuto auto={ficha} alt="" perezosa={false} /></span>
          <div className="ai-auto-datos"><Txt v="h3" w="800" as="h2" className="ai-placa">{ficha.patente}</Txt><Txt v="caption">{[ficha.carroceria, ficha.combustible, ficha.anio].filter(Boolean).join(' • ')}</Txt><Txt v="caption"><Ico n="car-outline" s={16} /> <span>{nombreVehiculo(ficha.marca, ficha.modelo, 'Vehículo')}</span></Txt><Txt v="caption"><Ico n="speedometer-outline" s={16} /> <span>{ficha.kmActual != null ? formatKm(ficha.kmActual) : 'Km sin dato'}</span></Txt></div>
          <EstadoGeneral puntaje={ficha.saludPuntaje} conRepuestin={Boolean(analisis)} onAbrir={abrir} />
        </section>
        {pestana === 'resumen' && <InvitadoResumen ficha={ficha} pedido={pedido} sinLegal={sinLegal} onIr={setPestana} onInforme={() => setHoja('informe')} />}
        {pestana === 'mecanica' && <InvitadoMecanica ficha={ficha} pedido={pedido} sinLegal={sinLegal} />}
        {pestana === 'legal' && (pagado ? <LegalPagado informe={pagado} /> : <AccesoInforme auto={{ patente: ficha.patente }} />)}
        {pestana === 'legal' && !pagado && (!sinLegal ? <InvitadoLegal ficha={ficha} /> : !conInforme && <InvitadoInformeLegal patente={ficha.patente} />)}
        {pestana === 'valor' && <InvitadoValor ficha={ficha} pedido={pedido} onPedido={setPedido} />}
        <p className="ai-aviso"><Ico n="shield-checkmark-outline" s={20} c="var(--gris)" /><Txt v="caption">El dueño sabe que consultaste su vehículo. Nunca verás su nombre completo ni su contacto, ni el VIN o el número de motor.</Txt></p>
        {nota}
      </div>
      {analisis && !sinBurbuja && <div className="ai-burbuja"><AssistantBubble count={0} position={lugar} isMobile onPress={() => setHoja('repuestin')} onMove={setLugar} onDismiss={() => setSinBurbuja(true)} /></div>}
      {Abierta && (hoja !== 'repuestin' || analisis) && <Suspense fallback={null}><Abierta ficha={ficha} analisis={analisis} venta={venta} pedido={pedido} sinLegal={sinLegal} onCerrar={() => setHoja(null)} /></Suspense>}
    </>
  );
}

/**
 * Una visita completa: la entrada animada, la espera, lo que pueda fallar y la ficha. `consulta`: { data, error, isPending, refetch } con
 * `data.ficha`. `otro`: { texto, alTocar }, la salida si no se pudo abrir. `cerrado`: qué mostrar si no hay acceso. Lo demás va a la ficha.
 */
export default function Invitado({ consulta, nombre = 'Garaje', volver = ROUTES.garageConsult, onVolver, otro, cerrado, icono = 'car-outline', titulo = 'No pudimos abrir este Garage', ...ficha }) {
  const [entrada, setEntrada] = useState(true);
  const { data, error, isPending, refetch } = consulta;
  const atras = onVolver || (() => window.history.back());
  useEffect(() => { window.scrollTo({ top: 0 }); }, []);
  return (
    <PantallaConsulta nombre={nombre} volver={volver} onVolver={onVolver} className={data?.ficha ? 'ai-visita' : ''}>
      {data?.ficha ? <FichaInvitado ficha={data.ficha} {...ficha} />
        : isPending ? <Cargando filas={2} />
          : error ? <Vacio icono={icono} titulo={titulo} accion={<div className="ai-salidas"><Boton onClick={() => refetch()}>Reintentar</Boton>{otro && <Boton tipo="plano" onClick={otro.alTocar}>{otro.texto}</Boton>}</div>}>{error.message}</Vacio>
            : cerrado}
      {entrada && <Porton estado={data?.ficha ? 'listo' : isPending ? 'cargando' : 'fallo'} auto={data?.ficha} onFin={() => setEntrada(false)} onVolver={atras} />}
    </PantallaConsulta>
  );
}
