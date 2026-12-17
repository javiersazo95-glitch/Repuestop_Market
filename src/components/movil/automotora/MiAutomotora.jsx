import React, { useState } from 'react';
import { profilePath } from '../../../routes/paths';
import { formatRut } from '../../../services/adapters';
import useSolicitud, { DOCUMENTOS, soloCelular } from '../../automotora/useSolicitud';
import { Aviso, Boton, Campo, Cargando, Fallo, Ico, PantallaApp, Txt } from '../ui';
import { Carta, Dato, Encabezado, EstadoSolicitud } from './comunes';

/** El logo que ven los compradores en cada aviso. */
function Logo({ s, nombre }) {
  const [roto, setRoto] = useState(null);
  return (
    <Carta className="am-marca">
      <span className="am-logo">{s.logoSrc && roto !== s.logoSrc ? <img src={s.logoSrc} alt="" referrerPolicy="no-referrer" onError={() => setRoto(s.logoSrc)} /> : <Ico n="m:storefront" s={32} />}</span>
      <div><Txt v="strong" as="h2" className="am-marino">Tu logo</Txt><Txt v="caption" c="muted" as="p">Así te ven los compradores en cada aviso.</Txt></div>
      <label className="ap-boton is-tonal es-sm" aria-busy={s.logo.isPending || undefined}>{s.logo.isPending ? <span className="ap-giro" aria-label="Subiendo el logo" /> : 'Cambiar'}<input type="file" accept="image/*" className="sr-only" aria-label={`Cambiar el logo de ${nombre || 'tu automotora'}`} disabled={s.logo.isPending} onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) s.logo.mutate(f); }} /></label>
    </Carta>
  );
}

/** Lo que se envió, solo para leer. */
function Datos({ a }) {
  const filas = [
    ['m:card-account-details-outline', 'RUT', a.rutEmpresa],
    ['m:briefcase-outline', 'Giro', a.giro],
    ['m:account-tie-outline', 'Responsable', a.responsable],
    ['m:map-marker-outline', 'Dirección', [a.direccion, a.comuna, a.region].filter(Boolean).join(', ')],
    ['m:phone-outline', 'Celular', a.telefono && `+56 ${soloCelular(a.telefono)}`],
    ['m:file-document-multiple-outline', 'Documentos', DOCUMENTOS.map((d) => a[d.campo]).filter(Boolean).join(' · ')],
  ].filter(([, , valor]) => valor);
  return <Carta><Encabezado icono="m:domain" titulo={a.nombreFantasia} bajada={a.razonSocial} />{filas.map(([icono, titulo, valor]) => <Dato key={titulo} icono={icono} titulo={titulo} bajada={valor} />)}<Txt v="caption" c="muted" as="p">¿Cambió algo? Escríbenos a soporte y lo actualizamos.</Txt></Carta>;
}

function Formulario({ s }) {
  const { a, datos, falta, mostrarFalta, setCambios, poner } = s;
  const error = (id) => (mostrarFalta && falta?.[0] === id ? falta[1] : undefined);
  const campo = (id, etiqueta, extra) => <Campo etiqueta={etiqueta} error={error(id)}><input data-campo={id} value={datos[id]} onChange={poner(id)} autoComplete="off" {...extra} /></Campo>;
  const lista = (id, etiqueta, vacio, opciones, extra) => <Campo etiqueta={etiqueta} error={error(id)}><select data-campo={id} value={datos[id]} onChange={poner(id)} {...extra}><option value="">{vacio}</option>{(opciones || []).map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select></Campo>;
  return (
    <form ref={s.formulario} onSubmit={s.enviar} className="am-formulario" noValidate>
      <Carta>
        <Encabezado icono="m:domain" titulo="La empresa" bajada="Tal como aparece en el SII." />
        {campo('nombreFantasia', 'Nombre de la automotora', { maxLength: 120 })}
        {campo('razonSocial', 'Razón social', { maxLength: 180 })}
        {campo('rutEmpresa', 'RUT de la empresa', { maxLength: 12, placeholder: '76.123.456-7', autoCapitalize: 'characters', onBlur: () => setCambios((c) => ({ ...c, rutEmpresa: formatRut(datos.rutEmpresa) })) })}
        {campo('giro', 'Giro', { maxLength: 180, placeholder: 'Compraventa de vehículos' })}
        {campo('responsable', 'Responsable', { maxLength: 180 })}
      </Carta>
      <Carta>
        <Encabezado icono="m:map-marker-outline" titulo="Dónde están" bajada="Los compradores verán la comuna en tus avisos." />
        {lista('regionId', 'Región', 'Elige la región', s.regiones.data, { onChange: (e) => setCambios((c) => ({ ...c, regionId: e.target.value, comunaId: '' })) })}
        {lista('comunaId', 'Comuna', datos.regionId ? 'Elige la comuna' : 'Primero elige la región', s.comunas.data, { disabled: !datos.regionId })}
        {campo('direccion', 'Dirección', { maxLength: 300 })}
        <Campo etiqueta="Celular de contacto" error={error('telefono')}>{(p) => <span className="am-celular"><Txt c="muted">+56</Txt><input {...p} data-campo="telefono" type="tel" inputMode="numeric" autoComplete="off" value={datos.telefono} onChange={(e) => setCambios((c) => ({ ...c, telefono: soloCelular(e.target.value) }))} /></span>}</Campo>
      </Carta>
      <Carta>
        <Encabezado icono="m:file-document-multiple-outline" titulo="Documentos" bajada="PDF o foto, hasta 10 MB cada uno. Solo los ve nuestro equipo." />
        {DOCUMENTOS.map(({ id, campo: nombre, titulo, detalle }) => {
          const listo = s.archivos[id]?.name || a?.[nombre];
          return (
            <label key={id} className={`am-documento ${listo ? 'esta-listo' : ''} ${error(id) ? 'esta-mal' : ''}`}>
              <Ico n={listo ? 'm:check-circle' : 'm:paperclip'} s={20} /><span><Txt v="strong">{titulo}</Txt><Txt v="caption" c="muted" l={2}>{listo || detalle}</Txt></span><Txt v="caption" c="primary" w={700}>{listo ? 'Cambiar' : 'Adjuntar'}</Txt>
              <input data-campo={id} type="file" accept="application/pdf,image/*" className="sr-only" onChange={s.elegirArchivo(id)} />
            </label>
          );
        })}
      </Carta>
      {s.error && <Aviso tono="red" icono="alert-circle-outline">{s.error}</Aviso>}
      <Boton alto="lg" ancho cargando={s.envio.isPending} falta={falta?.[1] ?? null} onFalta={s.enviar} onClick={s.enviar}>{['POR_CORREGIR', 'RECHAZADO'].includes(s.estado) ? 'Reenviar solicitud' : 'Enviar solicitud'}</Boton>
    </form>
  );
}

/** «Datos y acreditación» (`app/automotora.tsx`): cómo va la solicitud y los datos de la empresa, para completarlos o solo leerlos. Suma el logo, que en la web se cambia aquí. */
export default function MiAutomotora() {
  const s = useSolicitud();
  const { consulta, a } = s;
  return (
    <PantallaApp titulo="Datos y acreditación" volver={profilePath('resumen')} className="am">
      {consulta.isPending ? <Cargando filas={2} alto={160} /> : consulta.isError ? <Fallo titulo="No pudimos cargar tu automotora" onReintentar={consulta.refetch}>{consulta.error.message}</Fallo> : (
        <>
          {s.enviada > 0 && <Aviso tono="green" icono="checkmark-circle-outline" titulo="Solicitud enviada">Revisaremos los documentos de tu automotora y te avisaremos por notificación y correo.</Aviso>}
          <EstadoSolicitud estado={s.estado} notas={a?.notasRevision} />
          {s.editable ? <Formulario s={s} /> : <>{s.error && <Aviso tono="red" icono="alert-circle-outline">{s.error}</Aviso>}<Datos a={a} /></>}
          <Logo s={s} nombre={s.datos.nombreFantasia} />
        </>
      )}
    </PantallaApp>
  );
}
