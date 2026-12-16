import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Building2, Camera, CheckCircle2, FileText, Loader2, MapPin, Paperclip, Send } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ESTADO_SOLICITUD } from '../../hooks/useAutomotora';
import { getComunasApi, getPaisesApi, getRegionesApi, resolveMediaUrl, uploadProfileImageApi } from '../../services/api';
import { formatRut, isValidRut } from '../../services/adapters';
import { enviarAutomotora, miAutomotora } from '../../services/automotoraApi';
import { FILE_LIMITS, validateUpload } from '../../utils/fileValidation';
import { Aviso, Cargando, Confeti, ErrorVista, Etapas, VistaPerfil } from '../vista';

const DOCUMENTOS = [
  { id: 'identidad', campo: 'documentoIdentidadNombre', titulo: 'Cédula del representante', detalle: 'Por ambos lados, en PDF o foto.' },
  { id: 'inicioActividades', campo: 'inicioActividadesNombre', titulo: 'Inicio de actividades', detalle: 'El del SII, con el giro de compraventa.' },
  { id: 'patenteMunicipal', campo: 'patenteMunicipalNombre', titulo: 'Patente municipal', detalle: 'Vigente, de la dirección de la automotora.' },
];
const EDITABLES = ['SIN_SOLICITUD', 'POR_CORREGIR', 'RECHAZADO'];
const soloCelular = (texto) => String(texto || '').replace(/\D/g, '').replace(/^56(?=9\d{8})/, '').slice(0, 9);

/** Lo primero que falta para enviar la solicitud, y en qué campo; null si está completa. */
export function faltaEnSolicitud(d, archivos, automotora) {
  const corto = (valor, minimo) => String(valor || '').trim().length < minimo;
  if (corto(d.nombreFantasia, 2)) return ['nombreFantasia', 'Escribe el nombre de la automotora.'];
  if (corto(d.razonSocial, 2)) return ['razonSocial', 'Escribe la razón social.'];
  if (!isValidRut(d.rutEmpresa || '')) return ['rutEmpresa', 'Revisa el RUT de la empresa.'];
  if (corto(d.giro, 2)) return ['giro', 'Escribe el giro.'];
  if (corto(d.responsable, 2)) return ['responsable', 'Escribe el nombre del responsable.'];
  if (!d.regionId) return ['regionId', 'Elige la región.'];
  if (!d.comunaId) return ['comunaId', 'Elige la comuna.'];
  if (corto(d.direccion, 4)) return ['direccion', 'Escribe la dirección.'];
  if (!/^9\d{8}$/.test(d.telefono || '')) return ['telefono', 'El celular tiene 9 números y parte con 9.'];
  const documento = DOCUMENTOS.find(({ id, campo }) => !archivos[id] && !automotora?.[campo]);
  return documento ? [documento.id, `Adjunta: ${documento.titulo.toLowerCase()}.`] : null;
}

/** «Mi automotora»: los datos de la empresa, los tres documentos y cómo va la verificación. */
export default function MiAutomotora() {
  const [logoRoto, setLogoRoto] = useState(null);
  const { user, updateProfile } = useAuth();
  const queryClient = useQueryClient();
  const formulario = useRef(null);
  const [cambios, setCambios] = useState({});
  const [archivos, setArchivos] = useState({});
  const [mostrarFalta, setMostrarFalta] = useState(false);
  const [error, setError] = useState('');
  const [enviada, setEnviada] = useState(0);

  const consulta = useQuery({ queryKey: ['automotora', 'expediente'], queryFn: miAutomotora });
  const a = consulta.data;
  const regiones = useQuery({
    queryKey: ['geografia', 'regiones', 'chile'],
    queryFn: async () => {
      const paises = await getPaisesApi();
      const chile = paises.find((p) => /chile/i.test(p.nombre)) || paises[0];
      return getRegionesApi(chile.id);
    },
    staleTime: Infinity,
  });
  const datos = {
    nombreFantasia: a?.nombreFantasia || user?.dealerName || '', razonSocial: a?.razonSocial || '', rutEmpresa: a?.rutEmpresa || '', giro: a?.giro || '',
    responsable: a?.responsable || user?.userName || '', regionId: a?.regionId || '', comunaId: a?.comunaId || '', direccion: a?.direccion || '',
    telefono: soloCelular(a?.telefono || user?.phone), ...cambios,
  };
  const comunas = useQuery({ queryKey: ['geografia', 'comunas', String(datos.regionId)], queryFn: () => getComunasApi(datos.regionId), enabled: Boolean(datos.regionId), staleTime: Infinity });

  const estado = a?.estado || 'SIN_SOLICITUD';
  const logoSrc = resolveMediaUrl(a?.logoUrl || user?.userProfileUrl);
  const editable = EDITABLES.includes(estado);
  const falta = editable ? faltaEnSolicitud(datos, archivos, a) : null;
  const poner = (campo) => (event) => { setError(''); setCambios((c) => ({ ...c, [campo]: event.target.value })); };

  const logo = useMutation({
    mutationFn: async (archivo) => {
      const problema = validateUpload(archivo, { maxBytes: 20 * 1024 * 1024, accept: 'image', label: 'La imagen' });
      if (problema) throw new Error(problema);
      return uploadProfileImageApi(archivo);
    },
    onSuccess: async (respuesta) => {
      const url = respuesta?.userProfileUrl || respuesta?.url;
      if (url) await updateProfile({ userProfileUrl: url });
      queryClient.invalidateQueries({ queryKey: ['automotora'] });
    },
    onError: (e) => setError(e.message),
  });
  const envio = useMutation({
    mutationFn: () => enviarAutomotora({
      nombreFantasia: datos.nombreFantasia.trim(), razonSocial: datos.razonSocial.trim(), rutEmpresa: datos.rutEmpresa.trim(), giro: datos.giro.trim(),
      responsable: datos.responsable.trim(), regionId: Number(datos.regionId), comunaId: Number(datos.comunaId), direccion: datos.direccion.trim(),
      telefono: datos.telefono, logoUrl: a?.logoUrl ?? null,
    }, archivos),
    onSuccess: (guardada) => {
      queryClient.setQueryData(['automotora', 'expediente'], guardada);
      queryClient.invalidateQueries({ queryKey: ['automotora'] });
      setCambios({});
      setArchivos({});
      setEnviada(Date.now());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    onError: (e) => setError(e.message),
  });

  useEffect(() => { if (mostrarFalta && falta) formulario.current?.querySelector(`[data-campo="${falta[0]}"]`)?.focus(); }, [mostrarFalta]); // eslint-disable-line react-hooks/exhaustive-deps

  const enviar = (event) => {
    event.preventDefault();
    if (envio.isPending) return;
    if (falta) {
      setMostrarFalta(true);
      formulario.current.querySelector(`[data-campo="${falta[0]}"]`)?.focus();
      return;
    }
    setError('');
    envio.mutate();
  };
  const elegirArchivo = (id) => (event) => {
    const archivo = event.target.files[0];
    event.target.value = '';
    if (!archivo) return;
    const problema = validateUpload(archivo, { maxBytes: FILE_LIMITS.DOCUMENT, accept: 'image-or-pdf', label: 'El documento' });
    setError(problema || '');
    if (!problema) setArchivos((actuales) => ({ ...actuales, [id]: archivo }));
  };

  const campo = (id, etiqueta, extra = {}, ayuda) => {
    const mal = mostrarFalta && falta?.[0] === id;
    return (
      <label className="vp-campo">
        <span>{etiqueta}</span>
        <input data-campo={id} value={datos[id]} onChange={poner(id)} aria-invalid={mal || undefined} autoComplete="off" {...extra} />
        {(mal || ayuda) && <small className={mal ? 'is-mal' : ''}>{mal ? falta[1] : ayuda}</small>}
      </label>
    );
  };

  const texto = ESTADO_SOLICITUD[estado];
  const listos = DOCUMENTOS.filter(({ id, campo: nombre }) => archivos[id] || a?.[nombre]).length;
  const consejo = consulta.isPending ? null : editable
    ? { texto: falta ? `${estado === 'SIN_SOLICITUD' ? '¡Partamos! ' : ''}${falta[1]}` : a?.notasRevision ? 'Corrige lo que dice nuestro comentario y envíala otra vez.' : 'Está todo. Envíala y la revisamos.', boton: falta ? 'Ir a lo que falta' : 'Enviar solicitud', alTocar: (event) => enviar(event) }
    : { texto: texto.detalle, tono: texto.tono === 'rojo' ? 'rojo' : undefined };

  return (
    <VistaPerfil vista="mi_automotora" icono={Building2} consejo={consejo}>
      <Confeti clave={enviada} />
      {consulta.isPending ? <Cargando /> : consulta.isError ? <ErrorVista onReintentar={() => consulta.refetch()}>{consulta.error.message}</ErrorVista> : (
        <>
          {estado !== 'SUSPENDIDO' && <Etapas tono="morado" pasos={['Tus datos', 'En revisión', 'Verificada']} actual={estado === 'APROBADO' ? 2 : estado === 'PENDIENTE' ? 1 : 0} listo={estado === 'APROBADO'} />}
          <Aviso tono={texto.tono} icono={estado === 'APROBADO' ? BadgeCheck : FileText} titulo={texto.titulo}>{texto.detalle}</Aviso>
          {a?.notasRevision && estado !== 'APROBADO' && <Aviso tono="ambar" titulo="Nuestro comentario">{a.notasRevision}</Aviso>}

          <section className="vp-caja au-marca">
            <span className="au-logo">{logoSrc && logoRoto !== logoSrc ? <img src={logoSrc} alt="" referrerPolicy="no-referrer" onError={() => setLogoRoto(logoSrc)} /> : <Building2 size={34} aria-hidden="true" />}</span>
            <div><h3>{datos.nombreFantasia || 'Tu automotora'}</h3><p>Así te ven los compradores en cada aviso.</p></div>
            <label className="vp-boton is-suave">
              {logo.isPending ? <Loader2 size={17} className="spin" aria-hidden="true" /> : <Camera size={17} aria-hidden="true" />} {logo.isPending ? 'Subiendo…' : 'Cambiar logo'}
              <input type="file" accept="image/*" className="vp-solo-lector" disabled={logo.isPending} onChange={(event) => { const f = event.target.files[0]; event.target.value = ''; if (f) logo.mutate(f); }} />
            </label>
          </section>

          {editable ? (
            <form ref={formulario} onSubmit={enviar} className="au-solicitud" noValidate>
              <section className="vp-caja">
                <header><h3><Building2 size={20} aria-hidden="true" /> La empresa</h3><p>Tal como aparece en el SII.</p></header>
                <div className="vp-campos">
                  {campo('nombreFantasia', 'Nombre de la automotora', { maxLength: 120 })}
                  {campo('razonSocial', 'Razón social', { maxLength: 180 })}
                  {campo('rutEmpresa', 'RUT de la empresa', { maxLength: 12, placeholder: '76.123.456-7', onBlur: () => setCambios((c) => ({ ...c, rutEmpresa: formatRut(datos.rutEmpresa) })) })}
                  {campo('giro', 'Giro', { maxLength: 180, placeholder: 'Compraventa de vehículos' })}
                  {campo('responsable', 'Responsable', { maxLength: 180 })}
                </div>
              </section>
              <section className="vp-caja">
                <header><h3><MapPin size={20} aria-hidden="true" /> Dónde están</h3><p>Los compradores verán la comuna en tus avisos.</p></header>
                <div className="vp-campos">
                  <label className="vp-campo"><span>Región</span>
                    <select data-campo="regionId" value={datos.regionId} aria-invalid={(mostrarFalta && falta?.[0] === 'regionId') || undefined} onChange={(event) => setCambios((c) => ({ ...c, regionId: event.target.value, comunaId: '' }))}>
                      <option value="">Elige la región</option>{(regiones.data || []).map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
                    </select>
                  </label>
                  <label className="vp-campo"><span>Comuna</span>
                    <select data-campo="comunaId" value={datos.comunaId} disabled={!datos.regionId} aria-invalid={(mostrarFalta && falta?.[0] === 'comunaId') || undefined} onChange={poner('comunaId')}>
                      <option value="">{datos.regionId ? 'Elige la comuna' : 'Primero elige la región'}</option>{(comunas.data || []).map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
                    </select>
                  </label>
                  {campo('direccion', 'Dirección', { maxLength: 300 })}
                  {campo('telefono', 'Celular de contacto (+56)', { inputMode: 'numeric', placeholder: '912345678', onChange: (event) => setCambios((c) => ({ ...c, telefono: soloCelular(event.target.value) })) })}
                </div>
              </section>
              <section className="vp-caja">
                <header><h3><FileText size={20} aria-hidden="true" /> Documentos <small>{listos} de 3</small></h3><p>PDF o foto, hasta 10 MB cada uno. Solo los ve nuestro equipo.</p></header>
                <div className="au-documentos">
                  {DOCUMENTOS.map(({ id, campo: nombre, titulo, detalle }) => {
                    const listo = archivos[id]?.name || a?.[nombre];
                    return (
                      <label key={id} className={`au-documento ${listo ? 'is-listo' : ''} ${mostrarFalta && falta?.[0] === id ? 'is-falta' : ''}`}>
                        {listo ? <CheckCircle2 size={24} aria-hidden="true" /> : <Paperclip size={24} aria-hidden="true" />}
                        <span><b>{titulo}</b><small>{listo || detalle}</small></span><em>{listo ? 'Cambiar' : 'Adjuntar'}</em>
                        <input data-campo={id} type="file" accept="application/pdf,image/*" className="vp-solo-lector" onChange={elegirArchivo(id)} />
                      </label>
                    );
                  })}
                </div>
              </section>
              {(error || (mostrarFalta && falta)) && <Aviso tono="rojo">{error || falta[1]}</Aviso>}
              <button type="submit" className="vp-boton au-enviar" disabled={envio.isPending}>{envio.isPending ? <Loader2 size={18} className="spin" aria-hidden="true" /> : <Send size={18} aria-hidden="true" />} {envio.isPending ? 'Enviando…' : estado === 'SIN_SOLICITUD' ? 'Enviar solicitud' : 'Reenviar solicitud'}</button>
            </form>
          ) : (
            <section className="vp-caja">
              <header><h3>Datos de la empresa</h3><p>¿Cambió algo? Escríbenos a soporte y lo actualizamos.</p></header>
              <dl className="vp-datos">
                {[['Razón social', a.razonSocial], ['RUT', a.rutEmpresa], ['Giro', a.giro], ['Responsable', a.responsable], ['Dirección', [a.direccion, a.comuna, a.region].filter(Boolean).join(', ')], ['Celular', a.telefono && `+56 ${soloCelular(a.telefono)}`],
                  ['Documentos', DOCUMENTOS.filter((d) => a[d.campo]).map((d) => d.titulo).join(' · ')]].filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
              </dl>
              {error && <Aviso tono="rojo">{error}</Aviso>}
            </section>
          )}
        </>
      )}
    </VistaPerfil>
  );
}
