import React, { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { garagePath } from '../../../routes/paths';
import { obtenerDocumentacion } from '../../../services/garageApi';
import { armarPuntos, consultadoEl, FILAS, PUNTOS, resumirPuntos } from '../../../utils/garage/documentacion';
import { K, useAccion, useAuto } from '../../garage/comun';
import { descargarInforme } from '../../garage/informePdf';
import useAvisosCerrados from '../../garage/useAvisosCerrados';
import { avisarGuardado } from '../../../utils/permisosTienda';
import TambienRevisamos from '../../informes/TambienRevisamos';
import { Boton, Cargando, Fallo, Ico, PantallaApp, Txt } from '../ui';
import { AutoDocumentos, HistorialDocumentos, HojaPunto, MisDocumentos, ResumenLegal, TarjetaPunto } from './documentosPiezas';
import '../../../styles/movil-garage-funciones.css';

/** Los ocho cuadros dibujados en la portada (1836 × 857) y dónde empieza cada uno. */
const CUADROS = [['REVISION_TECNICA', 56], ['SOAP', 240], ['PERMISO_CIRCULACION', 412], ['MULTAS_TAG', 591], ['MULTAS_TRANSITO', 764], ['MULTAS_IMPAGAS', 938], ['ENCARGO_ROBO', 1113], ['CAV', 1284]];
const PESTANAS = [['estado', 'Estado Actual', 'm:clipboard-check-outline'], ['historial', 'Historial', 'm:history'], ['archivos', 'Mis Documentos', 'm:file-document-outline']];

const Hero = ({ onAbrir }) => (
  <section className="af-hero">
    <img src="/garage/documentos-banner.webp" alt="Documentación del vehículo: estado legal, permisos, multas y antecedentes" />
    {CUADROS.map(([p, x]) => <button key={p} type="button" aria-label={PUNTOS[p].corto} style={{ left: `${x / 18.36}%` }} onClick={() => onAbrir(p)} />)}
  </section>
);

function Papeles({ id, auto }) {
  const intentos = useRef(0);
  const cierre = useAvisosCerrados();
  // Leerla revisa el auto la primera vez, y eso usa un cupo del mes.
  const { data, error, isPending, refetch } = useQuery({ queryKey: K.de(id, 'documentacion'), queryFn: () => obtenerDocumentacion(id).finally(avisarGuardado) });
  const [pestana, setPestana] = useState('estado');
  const [abierto, setAbierto] = useState(null);
  const bajar = useAccion();
  // La primera consulta de un auto se completa en segundo plano: se vuelve a leer unas pocas veces.
  useEffect(() => {
    if (!data?.actualizando || intentos.current >= 5) return undefined;
    const espera = setTimeout(() => { intentos.current += 1; refetch(); }, 4000);
    return () => clearTimeout(espera);
  }, [data, refetch]);
  if (isPending) return <Cargando />;
  if (!data) return <Fallo titulo="No pudimos abrir tus papeles" onReintentar={refetch}>{error?.message}</Fallo>;
  const puntos = armarPuntos(data);
  const resumen = resumirPuntos(puntos);
  const consulta = consultadoEl(data);
  return (
    <>
      <Hero onAbrir={setAbierto} />
      <AutoDocumentos auto={auto} resumen={resumen} />
      <div className="af-pestanas" role="tablist" aria-label="Documentación">{PESTANAS.map(([p, texto, icono]) => <button key={p} type="button" role="tab" aria-selected={p === pestana} onClick={() => setPestana(p)}><Ico n={icono} s={16} /><Txt v="label">{texto}</Txt></button>)}</div>
      {pestana === 'estado' && (
        <>
          <div className="af-puntos">{FILAS.flat().map((p) => <TarjetaPunto key={p} punto={puntos[p]} cerrado={cierre(p)} onClick={() => setAbierto(p)} />)}</div>
          <TambienRevisamos id={id} />
          <ResumenLegal resumen={resumen} />
          {consulta && <Txt v="caption" c="muted" as="p" centro>Multas y antecedentes consultados el {consulta}.</Txt>}
          <Boton tipo="borde" ancho icono="download-outline" cargando={bajar.ocupado} onClick={() => bajar.correr(() => descargarInforme(auto, data))}>Descargar informe (PDF)</Boton>
          {bajar.error && <Txt v="caption" c="error" as="p" centro role="alert">{bajar.error}</Txt>}
        </>
      )}
      {pestana === 'historial' && <HistorialDocumentos historial={data.historial || []} />}
      {pestana === 'archivos' && <MisDocumentos id={id} archivos={data.archivos} onCambio={refetch} onCav={() => setAbierto('CAV')} />}
      {abierto && <HojaPunto key={abierto} id={id} punto={puntos[abierto]} datos={data} onCambio={refetch} onCerrar={() => setAbierto(null)} />}
    </>
  );
}

/** Los papeles del auto: qué está al día, multas, encargo por robo y los PDF del dueño. */
export default function Documentos({ id }) {
  const { data, error, isPending, refetch } = useAuto(id);
  return (
    <PantallaApp titulo="Mi garage" volver={garagePath(id)} className="af-doce af-documentos">
      {data ? <Papeles id={id} auto={data.vehiculo} /> : isPending ? <Cargando /> : <Fallo titulo="No pudimos abrir este auto" onReintentar={refetch}>{error?.message}</Fallo>}
    </PantallaApp>
  );
}
