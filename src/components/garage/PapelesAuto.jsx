import React, { useId, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileText, ShieldCheck, Upload } from 'lucide-react';
import { obtenerDueno, subirCertificadoAuto, subirPapeles } from '../../services/garageApi';
import { fechaCorta } from '../../utils/garage/documentacion';
import { faltanPapeles, revisarArchivo } from '../../utils/garage/papeles';
import { K, useAccion } from './comun';
import '../../styles/papeles-auto.css';

/** Los papeles de un auto. Solo pregunta si hace falta; una cuenta particular recibe `papeles` vacío. */
export function usePapeles(id, activa = true) {
  const cache = useQueryClient();
  const clave = K.de(id, 'dueno');
  const consulta = useQuery({ queryKey: clave, queryFn: () => obtenerDueno(Number(id)), enabled: activa && id != null });
  return { papeles: consulta.data?.papeles ?? null, faltan: faltanPapeles(consulta.data), enRevision: Boolean(consulta.data?.papeles && consulta.data.enRevision), guardar: (estado) => cache.setQueryData(clave, estado) };
}

/**
 * «Papeles del auto» de una automotora (aprobado el 22-dic): el padrón, en foto o PDF, y la declaración de que puede venderlo. Una vez por auto, y
 * se guarda solo al tener las dos cosas. Después ofrece el certificado, que suma el sello al aviso. La caja y el título los pone quien la usa.
 */
export default function PapelesAuto({ id, papeles, enRevision, onGuardado }) {
  const [archivo, setArchivo] = useState(null);
  const [declara, setDeclara] = useState(false);
  const [cambiando, setCambiando] = useState(false);
  const { ocupado, error, correr, setError } = useAccion();
  const padron = useRef(null);
  const certificado = useRef(null);
  const nombre = useId();

  const guardar = (file) => correr(async () => {
    const datos = new FormData();
    datos.append('padron', file);
    datos.append('declara', 'true');
    onGuardado(await subirPapeles(Number(id), datos));
    setArchivo(null);
    setDeclara(false);
    setCambiando(false);
  });
  const elegir = (e, soloPdf, usar) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const mal = revisarArchivo(file, soloPdf);
    if (mal) setError(mal); else { setError(''); usar(file); }
  };
  const marcar = (valor) => { setDeclara(valor); if (valor && archivo) guardar(archivo); };
  const sellar = (file) => correr(async () => { const datos = new FormData(); datos.append('certificado', file); onGuardado(await subirCertificadoAuto(Number(id), datos)); });

  if (enRevision) return <p className="pa-nota" role="status">Estamos revisando los papeles de este auto. Te avisamos apenas esté listo.</p>;

  if (papeles.listos && !cambiando) {
    return (
      <div className="pa">
        <div className="pa-fila es-lista"><CheckCircle2 size={24} aria-hidden="true" /><span><b>Papeles listos</b><small>{papeles.subidosAt ? 'Padrón y declaración guardados' : 'Auto verificado'}</small></span>{papeles.subidosAt && <button type="button" disabled={ocupado} onClick={() => { setError(''); setCambiando(true); }}>Cambiar</button>}</div>
        {papeles.subidosAt && (
          <div className="pa-fila"><ShieldCheck size={24} aria-hidden="true" /><span><b>{papeles.certificadoFecha ? 'Tu aviso lleva el sello' : 'Suma un sello a tu aviso'}</b><small>{papeles.certificadoFecha ? `Certificado del ${fechaCorta(papeles.certificadoFecha)}` : 'Opcional: sube el certificado de anotaciones, en PDF original'}</small></span><button type="button" disabled={ocupado} onClick={() => certificado.current.click()}>{ocupado ? 'Revisando…' : papeles.certificadoFecha ? 'Renovar' : 'Subir'}</button></div>
        )}
        <input ref={certificado} type="file" accept="application/pdf" hidden onChange={(e) => elegir(e, true, sellar)} />
        {error && <p className="pa-error" role="alert">{error}</p>}
      </div>
    );
  }

  return (
    <div className="pa">
      <button type="button" className={`pa-subir ${archivo ? 'esta-listo' : ''}`} disabled={ocupado} onClick={() => padron.current.click()}>
        {archivo ? <FileText size={24} aria-hidden="true" /> : <Upload size={24} aria-hidden="true" />}
        <span><b>{archivo ? archivo.name : 'Sube el padrón'}</b><small>{archivo ? 'Toca para cambiarlo' : 'Foto o PDF. Que se lean la patente y el dueño.'}</small></span>
      </button>
      <input ref={padron} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" hidden onChange={(e) => elegir(e, false, (file) => { setArchivo(file); if (declara) guardar(file); })} />
      <label className="pa-declara" htmlFor={nombre}><input id={nombre} type="checkbox" checked={declara} disabled={ocupado} onChange={(e) => marcar(e.target.checked)} /> <span>{papeles.declaracion}</span></label>
      {ocupado && <p className="pa-nota" role="status">Guardando…</p>}
      {error && <p className="pa-error" role="alert">{error}{archivo && declara && !ocupado && <> <button type="button" onClick={() => guardar(archivo)}>Reintentar</button></>}</p>}
      {cambiando && !ocupado && <button type="button" className="pa-dejar" onClick={() => { setError(''); setArchivo(null); setDeclara(false); setCambiando(false); }}>Dejar el que tengo</button>}
    </div>
  );
}
