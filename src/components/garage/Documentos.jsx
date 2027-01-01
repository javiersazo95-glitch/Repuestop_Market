import React, { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, ExternalLink, FileText, FolderOpen, RefreshCw, Trash2, Upload } from 'lucide-react';
import { actualizarDocumento, eliminarArchivoDocumento, enlaceArchivoDocumento, obtenerDocumentacion, obtenerInformeExterno, subirArchivoDocumento } from '../../services/garageApi';
import { formatCLP, TONO } from '../../utils/garage/base';
import { armarPuntos, ARCHIVOS, CAV_TRAMITE, consultadoEl, FILAS, fechaCorta, PUNTOS, resumirPuntos } from '../../utils/garage/documentacion';
import { cuandoLabel, fechaLarga } from '../../utils/garage/fechas';
import { useAutomotora } from '../../hooks/useAutomotora';
import ConfirmDialog from '../ConfirmDialog';
import { avisarGuardado } from '../../utils/permisosTienda';
import TambienRevisamos from '../informes/TambienRevisamos';
import Candado from '../planes/Candado';
import { Anillo, Aviso, Cargando, ErrorVista, HojaVista } from '../vista';
import { K, MarcoAuto, mensajeDe, useAccion, useRefrescar } from './comun';
import { ICONO_PUNTO } from './iconos';
import { descargarInforme } from './informePdf';
import useAvisosCerrados from './useAvisosCerrados';

const MAX_PDF = 10 * 1024 * 1024;
const GRUPOS = ['Para circular', 'Multas', 'Antes de vender'];

/** Abre la pestaña antes de pedir el enlace: si se abre después, el navegador la bloquea. */
async function abrirArchivo(id, tipo) {
  const ventana = window.open('', '_blank');
  try {
    const { url } = await enlaceArchivoDocumento(id, tipo);
    if (ventana) { ventana.opener = null; ventana.location.href = url; } else window.location.assign(url);
  } catch (e) { ventana?.close(); throw e; }
}

function Archivo({ id, tipo, archivo, onCambio }) {
  const entrada = useRef(null);
  const [quitando, setQuitando] = useState(false);
  const { ocupado, error, correr, setError } = useAccion();
  const subir = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.type !== 'application/pdf') { setError('El archivo tiene que ser un PDF.'); return; }
    if (file.size > MAX_PDF) { setError('El PDF pesa más de 10 MB. Prueba con uno más liviano.'); return; }
    const datos = new FormData();
    datos.append('file', file);
    correr(async () => { await subirArchivoDocumento(id, tipo, datos); await onCambio(); });
  };
  return (
    <div className="ga-archivo">
      <FileText size={22} aria-hidden="true" />
      <span><strong>{archivo ? archivo.nombre : 'Guarda aquí el PDF'}</strong><small>{archivo ? `Subido el ${fechaCorta(archivo.subidoAt)}` : 'Queda privado: solo lo ves tú.'}</small></span>
      <div className="ga-botones">
        {archivo && <button type="button" className="vp-boton is-suave" disabled={ocupado} onClick={() => correr(() => abrirArchivo(id, tipo))}><ExternalLink size={17} aria-hidden="true" /> Abrir</button>}
        <button type="button" className="vp-boton is-suave" disabled={ocupado} onClick={() => entrada.current.click()}><Upload size={17} aria-hidden="true" /> {ocupado ? 'Un momento…' : archivo ? 'Cambiar' : 'Subir PDF'}</button>
        {archivo && <button type="button" className="vp-enlace is-peligro" disabled={ocupado} onClick={() => setQuitando(true)}><Trash2 size={17} aria-hidden="true" /> Quitar</button>}
      </div>
      <input ref={entrada} type="file" accept="application/pdf" hidden onChange={subir} />
      {error && !quitando && <p className="ga-error" role="alert">{error}</p>}
      <ConfirmDialog isOpen={quitando} title="¿Quitar este PDF?" message="Se borra de RepuesTop. Si lo necesitas otra vez, tendrás que subirlo de nuevo." confirmLabel="Sí, quitarlo" cancelLabel="Conservarlo" isBusy={ocupado} error={quitando ? error : ''} onCancel={() => setQuitando(false)}
        onConfirm={async () => { if (await correr(async () => { await eliminarArchivoDocumento(id, tipo); await onCambio(); })) setQuitando(false); }} />
    </div>
  );
}

function HojaPunto({ id, punto, datos, onCambio, onCerrar }) {
  const info = PUNTOS[punto.id];
  const documento = datos.documentos.find((d) => d.tipo === punto.id);
  const antecedente = datos.antecedentes.find((a) => a.tipo === punto.id);
  const [vence, setVence] = useState(documento?.vence || '');
  const { ocupado, error, correr } = useAccion();
  const guardar = (fecha) => correr(async () => { await actualizarDocumento(id, punto.id, fecha); await onCambio(); onCerrar(); });
  const conArchivo = ARCHIVOS.some((a) => a.tipo === punto.id);
  return (
    <HojaVista titulo={info.titulo} bajada={punto.etiqueta} fijo={ocupado} onCerrar={onCerrar}
      pie={documento && <><button type="button" className="vp-boton is-suave" onClick={onCerrar} disabled={ocupado}>Cancelar</button><button type="button" className="vp-boton" disabled={ocupado || !vence || (vence === documento.vence && !documento.estimado)} onClick={() => guardar(vence)}>{ocupado ? 'Guardando…' : 'Guardar la fecha'}</button></>}>
      <div className="ga-formulario">
        {documento && (
          <>
            <p className="ga-apoyo">{documento.detalle}</p>
            <label className="vp-campo"><span>¿Cuándo vence?</span><input type="date" value={vence} onChange={(e) => setVence(e.target.value)} /><small>{documento.vence ? `${documento.estimado ? 'La calculamos nosotros' : 'La anotaste tú'}: ${fechaLarga(documento.vence)}, ${cuandoLabel(documento.dias)}.` : 'Mira la fecha en el papel o en el parabrisas.'}</small></label>
            {documento.vence && !documento.estimado && <button type="button" className="vp-enlace" disabled={ocupado} onClick={() => guardar(null)}>Borrar mi fecha y volver a la calculada</button>}
          </>
        )}
        {!documento && info.ayuda.map((t) => <p key={t} className="ga-apoyo">{t}</p>)}
        {punto.ejemplo && <Aviso tono="ambar" titulo="Esto es un dato de ejemplo">Todavía no tenemos la consulta oficial de este punto. No corresponde a tu auto.</Aviso>}
        {antecedente?.nota && !punto.ejemplo && <p className="ga-apoyo">{antecedente.nota}</p>}
        {antecedente?.items?.length > 0 && <ul className="ga-antecedentes">{antecedente.items.map((it, i) => <li key={i}><strong>{it.titulo}</strong><span>{[it.detalle, fechaCorta(it.fecha), it.estado].filter(Boolean).join(' · ')}</span>{it.monto != null && <b>{formatCLP(it.monto)}</b>}</li>)}</ul>}
        {antecedente?.portalUrl && /^https:\/\//.test(antecedente.portalUrl) && <a className="vp-boton is-suave" href={antecedente.portalUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={17} aria-hidden="true" /> Revisar en el sitio oficial</a>}
        {punto.id === 'RECALL' && punto.grupo === 'sinConsultar' && <button type="button" className="vp-boton is-suave" disabled={ocupado} onClick={() => correr(async () => { await obtenerInformeExterno(id, 'recall'); await onCambio(); onCerrar(); })}><RefreshCw size={17} aria-hidden="true" /> {ocupado ? 'Consultando, puede tardar…' : 'Consultar ahora'}</button>}
        {punto.id === 'CAV' && (
          <details className="ga-mas" open={punto.grupo === 'adjuntar' || undefined}><summary>Cómo sacar el certificado</summary><ol className="vp-pasos">{CAV_TRAMITE.pasos.map((p) => <li key={p}>{p}</li>)}</ol><p className="ga-apoyo">{CAV_TRAMITE.precio} {CAV_TRAMITE.oficina}</p><a className="vp-enlace" href={CAV_TRAMITE.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={17} aria-hidden="true" /> Ir a registrocivil.cl</a></details>
        )}
        {conArchivo && <Archivo id={id} tipo={punto.id} archivo={datos.archivos.find((a) => a.tipo === punto.id)} onCambio={onCambio} />}
        {error && <Aviso tono="rojo">{error}</Aviso>}
      </div>
    </HojaVista>
  );
}

function Papeles({ id, vehiculo }) {
  const refrescar = useRefrescar();
  const intentos = useRef(0);
  const cierre = useAvisosCerrados();
  // Leerla revisa el auto la primera vez, y eso usa un cupo del mes.
  const { data, error, isPending, refetch } = useQuery({ queryKey: K.de(id, 'documentacion'), queryFn: () => obtenerDocumentacion(id).finally(avisarGuardado) });
  const [abierto, setAbierto] = useState(null);
  const bajar = useAccion();
  // La primera consulta de un auto se completa en segundo plano: se vuelve a leer unas pocas veces.
  useEffect(() => {
    if (!data?.actualizando || intentos.current >= 5) return undefined;
    const espera = setTimeout(() => { intentos.current += 1; refetch(); }, 4000);
    return () => clearTimeout(espera);
  }, [data, refetch]);
  if (isPending) return <Cargando />;
  if (!data) return <ErrorVista titulo="No pudimos abrir tus papeles" onReintentar={refetch}>{mensajeDe(error)}</ErrorVista>;
  const puntos = armarPuntos(data);
  const r = resumirPuntos(puntos);
  const urgente = data.documentos.filter((d) => d.dias != null).sort((a, b) => a.dias - b.dias)[0];
  const consulta = consultadoEl(data);
  return (
    <>
      <section className="vp-caja ga-papeles-resumen">
        <Anillo valor={r.cumplimiento} color={r.problema ? '#d6161d' : r.porVencer ? '#f2a20c' : '#12945a'} tamano={104} texto="% en regla" etiqueta={`Papeles en regla: ${r.cumplimiento ?? 'sin datos'}`} />
        <div><h3>{r.problema ? `${r.problema} ${r.problema === 1 ? 'cosa' : 'cosas'} por resolver` : r.porVencer ? 'Algo vence pronto' : 'Todo en regla'}</h3>
          <p>{urgente ? `Lo más cercano: ${urgente.nombre.toLowerCase()}, ${cuandoLabel(urgente.dias)}.` : 'Anota cuándo vencen tus papeles y te avisamos antes.'}</p>
          {r.conEjemplo && <p className="ga-apoyo">Los puntos marcados «de ejemplo» no son datos reales de tu auto.</p>}</div>
        <button type="button" className="vp-boton" disabled={bajar.ocupado} onClick={() => bajar.correr(() => descargarInforme(vehiculo, data))}><Download size={18} aria-hidden="true" /> {bajar.ocupado ? 'Preparando…' : 'Descargar informe'}</button>
      </section>
      {bajar.error && <Aviso tono="rojo">{bajar.error}</Aviso>}
      {FILAS.map((fila, i) => (
        <section key={GRUPOS[i]} className="ga-grupo">
          <h3>{GRUPOS[i]}</h3>
          <div className="ga-puntos">
            {fila.map((pid) => {
              const p = puntos[pid];
              const Icono = ICONO_PUNTO[pid];
              const cerrado = cierre(pid);
              if (cerrado) return <button key={pid} type="button" className="ga-punto is-gris" onClick={cerrado.onClick}><i><Icono size={22} aria-hidden="true" /></i><span><strong>{PUNTOS[pid].corto}</strong><Candado clave={cerrado.clave} /></span></button>;
              return (
                <button key={pid} type="button" className={`ga-punto is-${TONO[p.tono]}`} onClick={() => setAbierto(pid)}>
                  <i><Icono size={22} aria-hidden="true" /></i>
                  <span><strong>{PUNTOS[pid].corto}</strong><b>{p.etiqueta}</b>{p.pie && <small>{p.pie.rotulo}: {p.pie.valor}</small>}{p.ejemplo && <small className="ga-ejemplo">Dato de ejemplo</small>}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
      <TambienRevisamos id={id} />
      <section className="vp-caja"><h3>Tus PDF guardados</h3><div className="ga-archivos">{ARCHIVOS.map((a) => <div key={a.tipo}><h4>{a.nombre}</h4><Archivo id={id} tipo={a.tipo} archivo={data.archivos.find((x) => x.tipo === a.tipo)} onCambio={() => refetch()} /></div>)}</div></section>
      {consulta && <p className="ga-apoyo">Antecedentes consultados el {consulta}. Es información de referencia: no reemplaza a los certificados oficiales.</p>}
      {abierto && <HojaPunto id={id} punto={puntos[abierto]} datos={data} onCambio={async () => { await refetch(); refrescar(id); }} onCerrar={() => setAbierto(null)} />}
    </>
  );
}

export default function Documentos({ id }) {
  const { esAutomotora } = useAutomotora();
  return (
    <MarcoAuto id={id} vista="documentos" icono={FolderOpen} titulo="Papeles del auto" bajada="Qué está al día, qué vence pronto y tus PDF en un solo lugar."
      consejo={{ texto: esAutomotora ? 'Papeles al día y a la vista: lo primero que pregunta quien compra. Toca cada uno para anotar su fecha.' : 'Toca un papel y anota su fecha. Yo te aviso antes de que venza.' }}>
      {({ vehiculo }) => <Papeles id={id} vehiculo={vehiculo} />}
    </MarcoAuto>
  );
}
