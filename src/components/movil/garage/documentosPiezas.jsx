import React, { useRef, useState } from 'react';
import { formatCLP } from '../../../utils/garage/base';
import { ARCHIVOS, CAV_TRAMITE, fechaCorta, FUENTE_EJEMPLO, PUNTOS } from '../../../utils/garage/documentacion';
import { cuandoLabel, fechaLarga } from '../../../utils/garage/fechas';
import { nombreVehiculo } from '../../../utils/garage/garage';
import { useAccion } from '../../garage/comun';
import { actualizarDocumento, eliminarArchivoDocumento, enlaceArchivoDocumento, obtenerInformeExterno, subirArchivoDocumento } from '../../../services/garageApi';
import FotoAuto from '../../garage/FotoAuto';
import Candado from '../../planes/Candado';
import { Aviso, Boton, Campo, Confirmar, Estado, Hoja, Ico, Txt, Vacio } from '../ui';
import { Ayuda } from './comunes';

const MAX_PDF = 10 * 1024 * 1024;
const TONO_ICONO = { green: 'checkmark-circle', amber: 'time-outline', red: 'warning', blue: 'cloud-upload-outline' };
const AYUDA = [
  'El porcentaje es cuántos puntos están vigentes o sin deuda, de los que tenemos dato. El CAV no cuenta.',
  'Los puntos que aún no se consultan aparecen como «Próximamente» o «Sin consultar» y no entran en el cálculo.',
  'Si no anotas una fecha, la estimamos y la marcamos como «Estimada». Repuestín te avisa antes de cada vencimiento.',
];

const Bandera = () => <svg width="24" height="18" viewBox="0 0 24 18" aria-hidden="true"><path fill="#fff" d="M0 0h24v18H0z" /><path fill="#D52B1E" d="M0 9h24v9H0z" /><path fill="#0039A6" d="M0 0h9v9H0z" /><path fill="#fff" d="m4.5 2 .6 1.8H7L5.5 4.9l.6 1.8-1.6-1.1-1.6 1.1.6-1.8L2 3.8h1.9z" /></svg>;

/** Arco de 270° con el porcentaje adentro. */
function Medidor({ valor }) {
  const largo = 2 * Math.PI * 46;
  const trazo = (p) => ({ strokeDasharray: `${largo * 0.75 * p} ${largo}`, transform: 'rotate(135 50 50)' });
  const color = valor >= 80 ? 'var(--bien)' : valor >= 50 ? 'var(--ojo)' : 'var(--mal)';
  return (
    <span className="af-medidor" role="img" aria-label={valor == null ? 'Cumplimiento legal: sin datos' : `Cumplimiento legal: ${valor} por ciento`}>
      <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" stroke="var(--linea)" {...trazo(1)} />{valor > 0 && <circle cx="50" cy="50" r="46" stroke={color} {...trazo(valor / 100)} />}</svg>
      <Txt v="h2" as="b">{valor == null ? '—' : `${valor}%`}</Txt><Txt v="overline" c="muted" centro>Cumplimiento legal</Txt>
    </span>
  );
}

/** Foto, datos y patente del auto con su medidor de cumplimiento. */
export function AutoDocumentos({ auto, resumen }) {
  return (
    <section className="af-doc-auto">
      <FotoAuto auto={auto} />
      <div><Txt v="strong" as="h2">{nombreVehiculo(auto.marca, auto.modelo, 'Mi vehículo')}</Txt><Txt v="caption" c="muted">{[auto.carroceria, auto.version, auto.anio].filter(Boolean).join(' • ')}</Txt><span><Bandera /><Txt v="strong">{auto.patente}</Txt></span></div>
      <div><Medidor valor={resumen.cumplimiento} /><Txt v="overline" c="muted">{resumen.cumplimiento == null ? 'Sin datos' : `según ${resumen.conDato} de 7`}</Txt></div>
      <Ayuda seccion="documentos" titulo="Cumplimiento legal" parrafos={AYUDA} />
    </section>
  );
}

/** Un punto legal: icono, nombre, estado y su fecha o monto. `cerrado`: el plan no lo trae; va su candado y no se inventa un estado. */
export function TarjetaPunto({ punto: p, cerrado, onClick }) {
  const info = PUNTOS[p.id];
  if (cerrado) return <button type="button" className="af-punto es-neutral" onClick={cerrado.onClick}><span className="af-punto-titulo"><Ico n={`m:${info.icono}`} s={24} /><Txt v="overline" w={800}>{info.titulo}</Txt></span><Candado clave={cerrado.clave} /></button>;
  return (
    <button type="button" className={`af-punto es-${p.tono}`} aria-label={`${info.titulo}: ${p.etiqueta}${p.pie ? `, ${p.pie.rotulo} ${p.pie.valor}` : ''}`} onClick={onClick}>
      <span className="af-punto-titulo"><Ico n={`m:${info.icono}`} s={24} /><Txt v="overline" w={800}>{info.titulo}</Txt></span>
      {p.ejemplo && <em>EJEMPLO</em>}
      <span className="af-punto-estado">{TONO_ICONO[p.tono] && <Ico n={TONO_ICONO[p.tono]} s={16} />}<Txt v="overline">{p.etiqueta}</Txt></span>
      <span className="af-punto-pie"><span>{p.pie && <><Txt v="overline" c="muted"><Ico n={`m:${p.pie.icono}`} s={12} /> {p.pie.rotulo}</Txt><Txt v="overline">{p.pie.valor}</Txt></>}</span><Ico n="chevron-forward" s={16} c="var(--marino)" /></span>
    </button>
  );
}

export function ResumenLegal({ resumen: r }) {
  const mal = r.problema > 0;
  const cifras = [['checkmark-circle', 'es-success', r.alDia, 'Al día'], ['time-outline', 'es-warning', r.porVencer, 'Por vencer'], ['warning', 'es-error', r.problema, 'Vencido o deuda'], ['document-text-outline', 'es-blue', r.adjuntar, 'Por adjuntar']];
  return (
    <section className="af-carta af-legal">
      <header><i><Ico n="m:shield-check-outline" s={24} /></i><div><Txt v="h3" as="h2">Resumen Legal</Txt><Txt v="caption" c="muted">Situación general de tu documentación.</Txt></div></header>
      <p className={mal ? 'es-mal' : ''}><Ico n={mal ? 'warning' : 'checkmark-circle'} s={20} /><Txt v="strong">{mal ? 'Tienes alertas que resolver' : 'Sin alertas críticas'}</Txt></p>
      <dl>{cifras.map(([icono, tono, n, texto]) => <div key={texto}><dd className={`ap-t is-h3 ${tono}`}><Ico n={icono} s={20} /> {n}</dd><Txt v="overline" as="dt" c="muted" centro>{texto}</Txt></div>)}</dl>
      {r.conEjemplo && <Txt v="caption" c="warning" centro>Incluye datos de ejemplo en multas y TAG: no son de tu vehículo.</Txt>}
      {r.sinConsultar > 0 && <Txt v="caption" c="muted" centro>{r.sinConsultar === 1 ? 'Queda 1 punto' : `Quedan ${r.sinConsultar} puntos`} sin consultar: no están incluidos aquí.</Txt>}
    </section>
  );
}

const EVENTO = { FECHA_ANOTADA: ['calendar-outline', (e) => `Anotaste el vencimiento: ${fechaCorta(e.vence)}`], FECHA_ESTIMADA: ['calculator-outline', () => 'Volviste a la fecha estimada'], ARCHIVO_SUBIDO: ['cloud-upload-outline', () => 'Adjuntaste el PDF'], ARCHIVO_ELIMINADO: ['trash-outline', () => 'Eliminaste el PDF'] };

export function HistorialDocumentos({ historial }) {
  if (!historial.length) return <Vacio icono="time-outline" titulo="Aún no hay movimientos">Cuando anotes una fecha o adjuntes un documento, quedará registrado aquí.</Vacio>;
  return <ul className="af-carta af-movimientos">{historial.map((e) => { const [icono, texto] = EVENTO[e.accion] || EVENTO.ARCHIVO_ELIMINADO; return <li key={e.id}><i><Ico n={icono} s={20} /></i><span><Txt v="strong">{PUNTOS[e.tipo]?.titulo}</Txt><Txt v="caption" c="muted">{texto(e)}</Txt></span><Txt v="caption" c="muted">{fechaCorta(e.fecha)}</Txt></li>; })}</ul>;
}

/** Abre la pestaña antes de pedir el enlace: si se abre después, el navegador la bloquea. */
async function abrirArchivo(id, tipo) {
  const ventana = window.open('', '_blank');
  try {
    const { url } = await enlaceArchivoDocumento(id, tipo);
    if (ventana) { ventana.opener = null; ventana.location.href = url; } else window.location.assign(url);
  } catch (e) { ventana?.close(); throw e; }
}

/** Botones de un PDF: adjuntar, o ver, reemplazar y eliminar. */
function AccionesPdf({ id, tipo, archivo, onCambio }) {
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
  const elegir = () => entrada.current.click();
  return (
    <>
      {archivo ? (
        <div className="af-botones">
          <Boton alto="sm" aria-label={`Ver el PDF: ${archivo.nombre}`} disabled={ocupado} onClick={() => correr(() => abrirArchivo(id, tipo))}>Ver</Boton>
          <Boton alto="sm" tipo="borde" cargando={ocupado && !quitando} onClick={elegir}>Reemplazar</Boton>
          <Boton alto="sm" tipo="plano" aria-label={`Eliminar el PDF: ${archivo.nombre}`} disabled={ocupado} onClick={() => { setError(''); setQuitando(true); }}>Eliminar</Boton>
        </div>
      ) : <Boton alto="sm" ancho icono="cloud-upload-outline" cargando={ocupado} onClick={elegir}>Adjuntar PDF</Boton>}
      <input ref={entrada} type="file" accept="application/pdf" hidden onChange={subir} />
      {error && !quitando && <Txt v="caption" c="error" as="p" role="alert">{error}</Txt>}
      {quitando && <Confirmar peligro icono="trash-outline" titulo="Eliminar el PDF" texto="El archivo se borra y no se puede recuperar." confirmar="Eliminar" ocupado={ocupado} error={error} onCerrar={() => setQuitando(false)} onConfirmar={async () => { if (await correr(async () => { await eliminarArchivoDocumento(id, tipo); await onCambio(); })) setQuitando(false); }} />}
    </>
  );
}

export function MisDocumentos({ id, archivos, onCambio, onCav }) {
  return (
    <>
      <p className="af-privado"><Ico n="lock-closed" s={16} c="var(--p)" /><Txt v="caption">Solo tú ves estos archivos. Se borran si vendes o quitas el vehículo de tu Garage. PDF de hasta 10 MB.</Txt></p>
      {ARCHIVOS.map(({ tipo, nombre }) => {
        const archivo = archivos.find((a) => a.tipo === tipo);
        return (
          <section key={tipo} className="af-carta">
            <header className="af-archivo"><Ico n={archivo ? 'm:file-check-outline' : 'm:file-outline'} s={24} c={archivo ? 'var(--bien-t)' : 'var(--gris)'} /><div><Txt v="strong" as="h3">{nombre}</Txt><Txt v="caption" c="muted" l={1}>{archivo ? `${archivo.nombre} · subido el ${fechaCorta(archivo.subidoAt)}` : 'Sin PDF adjunto'}</Txt></div></header>
            <AccionesPdf id={id} tipo={tipo} archivo={archivo} onCambio={onCambio} />
            {tipo === 'CAV' && <Boton alto="sm" tipo="plano" onClick={onCav}>¿Cómo lo saco y cuánto cuesta?</Boton>}
          </section>
        );
      })}
    </>
  );
}

const Cav = () => (
  <div className="af-cav">
    <Txt v="strong" as="h4">Cómo sacarlo en el Registro Civil</Txt>
    <ol>{CAV_TRAMITE.pasos.map((p, i) => <li key={p}><b>{i + 1}</b><Txt>{p}</Txt></li>)}</ol>
    <p><Ico n="cash-outline" s={20} c="var(--bien-t)" /><Txt v="strong">{CAV_TRAMITE.precio}</Txt></p>
    <Txt v="caption" c="muted">{CAV_TRAMITE.oficina}</Txt>
    <Boton tipo="borde" ancho icono="open-outline" href={CAV_TRAMITE.url} target="_blank" rel="noopener noreferrer">Ir a registrocivil.cl</Boton>
  </div>
);

/** Lo que entrega la fuente externa: su nota, los registros y el sitio oficial. */
function Fuente({ antecedente: a }) {
  const ejemplo = a.fuente === FUENTE_EJEMPLO;
  return (
    <div className="af-fuente">
      {ejemplo && <Aviso tono="amber" icono="flask-outline">Datos de ejemplo para ver cómo se mostrará. No corresponden a tu vehículo.</Aviso>}
      {a.nota && !ejemplo && <Txt v="strong" as="p">{a.nota}</Txt>}
      {a.items?.length > 0 && <><Txt v="overline" c="muted" as="h4">HISTORIAL</Txt><ul>{a.items.map((it, i) => <li key={i}><span><Txt v="strong">{it.titulo}</Txt><Txt v="caption" c="muted">{[fechaCorta(it.fecha), it.detalle, it.estado].filter(Boolean).join(' · ')}</Txt></span>{it.monto > 0 && <Txt v="strong">{formatCLP(it.monto)}</Txt>}</li>)}</ul></>}
      {a.fuente && !ejemplo && <Txt v="caption" c="muted">Fuente: {a.fuente}{a.consultadoAt && ` · consultado el ${fechaCorta(a.consultadoAt)}`}</Txt>}
      {/^https:\/\//.test(a.portalUrl || '') && <Boton tipo="borde" ancho icono="open-outline" href={a.portalUrl} target="_blank" rel="noopener noreferrer">Ver en el sitio oficial</Boton>}
    </div>
  );
}

/** El detalle de un punto: su estado, la fecha real, el PDF y cómo revisarlo. */
export function HojaPunto({ id, punto, datos, onCambio, onCerrar }) {
  const info = PUNTOS[punto.id];
  const documento = datos.documentos.find((d) => d.tipo === punto.id);
  const antecedente = datos.antecedentes.find((a) => a.tipo === punto.id);
  const archivo = datos.archivos.find((a) => a.tipo === punto.id);
  const [editando, setEditando] = useState(false);
  const [vence, setVence] = useState('');
  const { ocupado, error, correr, setError } = useAccion();
  const guardar = async (fecha) => { if (await correr(async () => { await actualizarDocumento(id, punto.id, fecha); await onCambio(); })) setEditando(false); };
  return (
    <Hoja titulo={info.titulo} fijo={ocupado} onCerrar={onCerrar} icono={<i className="af-cuadro"><Ico n={`m:${info.icono}`} s={20} /></i>} className="af-hoja-punto">
      {punto.id !== 'CAV' && <Estado tono={punto.tono}>{punto.etiqueta}</Estado>}
      {documento && (
        <>
          <Txt v="strong" as="p">{documento.vence ? `${fechaLarga(documento.vence)} · ${cuandoLabel(documento.dias)}` : 'No tenemos la fecha'}</Txt>
          {documento.estimado && <p className="af-estimada"><Ico n="calculator-outline" s={16} /><Txt v="caption">{documento.tipo === 'REVISION_TECNICA' ? 'Estimada según el último dígito de tu patente.' : 'Estimada: vence el 31 de marzo de cada año.'}</Txt></p>}
          <Txt c="muted" as="p">{documento.detalle}</Txt>
        </>
      )}
      {info.ayuda.map((t) => <Txt key={t} c="muted" as="p">{t}</Txt>)}
      {punto.id === 'CAV' && <Cav />}
      {antecedente && (antecedente.estado !== 'SIN_CONSULTA' || antecedente.nota) && <Fuente antecedente={antecedente} />}
      {punto.id === 'RECALL' && punto.grupo === 'sinConsultar' && <Boton tipo="borde" ancho icono="refresh" cargando={ocupado} onClick={() => correr(async () => { await obtenerInformeExterno(id, 'recall'); await onCambio(); })}>Consultar ahora</Boton>}
      {documento && (editando ? (
        <form className="af-editor" onSubmit={(e) => { e.preventDefault(); if (vence) guardar(vence); else setError('Elige la fecha que sale en el papel.'); }}>
          <Campo etiqueta="Fecha de vencimiento" error={error}><input type="date" value={vence} onChange={(e) => { setVence(e.target.value); setError(''); }} /></Campo>
          <div className="af-botones"><Boton type="submit" cargando={ocupado}>Guardar</Boton><Boton tipo="borde" disabled={ocupado} onClick={() => { setEditando(false); setError(''); }}>Cancelar</Boton></div>
          {!documento.estimado && documento.vence && <Boton tipo="plano" alto="sm" disabled={ocupado} onClick={() => guardar(null)}>Usar la fecha estimada</Boton>}
        </form>
      ) : <Boton tipo="borde" ancho icono="calendar-outline" onClick={() => { setVence(documento.estimado ? '' : documento.vence || ''); setEditando(true); }}>{documento.estimado || !documento.vence ? 'Anotar la fecha real' : 'Cambiar la fecha'}</Boton>)}
      {(punto.id === 'CAV' || documento) && <div className="af-adjunto"><Txt v="strong">{archivo?.nombre || 'Sin PDF adjunto'}</Txt><AccionesPdf id={id} tipo={punto.id} archivo={archivo} onCambio={onCambio} /></div>}
      {error && !editando && <Txt v="caption" c="error" as="p" role="alert">{error}</Txt>}
    </Hoja>
  );
}
