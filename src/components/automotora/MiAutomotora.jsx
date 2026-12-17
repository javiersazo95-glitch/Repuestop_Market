import React, { useState } from 'react';
import { BadgeCheck, Building2, Camera, CheckCircle2, FileText, Loader2, MapPin, Paperclip, Send } from 'lucide-react';
import { ESTADO_SOLICITUD } from '../../hooks/useAutomotora';
import { formatRut } from '../../services/adapters';
import { Aviso, Cargando, Confeti, ErrorVista, Etapas, VistaPerfil } from '../vista';
import useSolicitud, { DOCUMENTOS, soloCelular } from './useSolicitud';

/** «Mi automotora»: los datos de la empresa, los tres documentos y cómo va la verificación. */
export default function MiAutomotora() {
  const [logoRoto, setLogoRoto] = useState(null);
  const { consulta, a, estado, editable, datos, setCambios, poner, archivos, elegirArchivo, regiones, comunas, falta, mostrarFalta, formulario, enviar, envio, enviada, logo, logoSrc, error } = useSolicitud();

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
