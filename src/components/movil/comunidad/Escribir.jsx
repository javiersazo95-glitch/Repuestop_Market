import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useTieneGarage from '../../../hooks/useTieneGarage';
import { ROUTES } from '../../../routes/paths';
import { resolveMediaUrl } from '../../../services/api';
import { ETIQUETA_PERFIL, ETIQUETA_RESPUESTA } from '../../../utils/comunidad';
import { precioAvisoTexto } from '../../../utils/ventas';
import { useMisAvisos, useMisRepuestos, useResponder } from '../../comunidad/formularios';
import { Boton, Buscador, Cargando, Chip, Hoja, Ico, Txt } from '../ui';

const MODOS = { TIENDA: ['COMENTARIO', 'LO_TENGO', 'LO_PUEDO_TRAER'], TALLER: ['COMENTARIO', 'DIAGNOSTICO', 'RECOMENDACION'] };
const GUIA = { COMENTARIO: 'Escribe un comentario', LO_TENGO: 'Agrega un mensaje (opcional)', LO_PUEDO_TRAER: 'Agrega un mensaje (opcional)', DIAGNOSTICO: 'Qué crees que puede ser', RECOMENDACION: 'Escribe un comentario' };

function Opcion({ imagenUrl, icono, children, ...resto }) {
  return <button type="button" className="ac-opcion" {...resto}>{imagenUrl ? <img src={resolveMediaUrl(imagenUrl)} alt="" referrerPolicy="no-referrer" /> : <i><Ico n={icono} s={20} /></i>}<span>{children}</span></button>;
}

/** La tienda elige de su catálogo el repuesto que tiene. */
function ElegirRepuesto({ sellerId, onElegir, onCerrar }) {
  const { texto, setTexto, data, isPending, error } = useMisRepuestos(sellerId);
  return (
    <Hoja titulo="Elige el repuesto que tienes" onCerrar={onCerrar}>
      <Buscador valor={texto} onCambio={setTexto} placeholder="Buscar en tu catálogo" />
      {isPending ? <Cargando filas={3} alto={48} /> : error ? <Txt v="caption" c="error" role="alert">{error.message}</Txt> : !data.length ? <Txt v="caption" c="muted">No hay repuestos publicados y con stock que calcen.</Txt>
        : <div className="ac-opciones">{data.map((r) => <Opcion key={r.id} imagenUrl={r.imagenUrl} icono="cube-outline" aria-label={`Elegir ${r.nombre}`} onClick={() => onElegir(r)}><Txt v="caption" w={700} l={2}>{r.nombre}</Txt><Txt v="label" c="muted">{r.stock} en stock</Txt></Opcion>)}</div>}
    </Hoja>
  );
}

/** Elegir cuál de mis autos en venta ofrezco. */
function ElegirAuto({ onElegir, onCerrar }) {
  const ir = useNavigate();
  const { activos, isPending, error } = useMisAvisos();
  return (
    <Hoja titulo="Ofrecer mi vehículo" onCerrar={onCerrar}>
      {isPending ? <Cargando filas={2} alto={48} /> : error ? <Txt v="caption" c="error" role="alert">{error.message}</Txt> : !activos.length ? (
        <><Txt c="muted" as="p">Aún no tienes un vehículo a la venta. Publícalo en Venta de Vehículos y podrás ofrecerlo aquí.</Txt><Boton ancho onClick={() => ir(ROUTES.vehicles)}>Vender mi vehículo</Boton></>
      ) : <div className="ac-opciones es-autos">{activos.map((v) => <Opcion key={v.id} imagenUrl={v.imagenUrl} icono="car-sport" aria-label={`Ofrecer ${v.titulo}`} onClick={() => onElegir(v)}><Txt w={700} l={1}>{v.titulo}</Txt><Txt v="caption" c="primary" w={700}>{precioAvisoTexto(v.precio)}</Txt></Opcion>)}</div>}
      <Boton tipo="plano" onClick={onCerrar}>Cancelar</Boton>
    </Hoja>
  );
}

/** El cuadro para comentar: la tienda y el taller eligen entre sus respuestas; una persona puede ofrecer su auto en venta. */
export default function Escribir({ yo, publicacionId, sellerId, respondeA, onDejar, onEnviado, campoRef }) {
  const tieneGarage = useTieneGarage();
  const [hoja, setHoja] = useState(null);
  const r = useResponder({ yo, publicacionId, respondeA, conModos: MODOS, onEnviado });
  const guia = GUIA[r.modo];
  return (
    <form className="ac-escribir" onSubmit={(e) => { e.preventDefault(); if (r.listo && !r.enviar.isPending) r.enviar.mutate(); }}>
      {yo.perfiles.length > 1 && <div className="ap-chips" role="group" aria-label="Comentar como">{yo.perfiles.map((p) => <Chip key={p.perfil} activo={r.perfil === p.perfil} onClick={() => r.elegirPerfil(p.perfil)}>{p.perfil === 'COMPRADOR' ? 'Comprador' : ETIQUETA_PERFIL[p.perfil]}</Chip>)}</div>}
      {respondeA && <button type="button" className="ac-respondiendo" aria-label="Dejar de responder" onClick={onDejar}><Txt v="label" c="muted" l={1}>Respondiendo a {respondeA.autor.nombre}</Txt><Ico n="close" s={14} c="var(--gris)" /></button>}
      {r.modos && <div className="ap-chips" role="group" aria-label="Tipo de respuesta">{r.modos.map((m) => <Chip key={m} activo={r.modo === m} onClick={() => r.setModo(m)}>{ETIQUETA_RESPUESTA[m]}</Chip>)}</div>}
      {tieneGarage && !respondeA && r.modo === 'COMENTARIO' && (
        <button type="button" className="ac-adjuntar" aria-label={r.auto ? `Dejar de ofrecer ${r.auto.titulo}` : undefined} onClick={() => (r.auto ? r.setAuto(null) : setHoja('auto'))}><Ico n="car-sport-outline" s={18} /><Txt v="caption" w={700} l={1}>{r.auto ? `Ofreciendo: ${r.auto.titulo}` : 'Ofrecer mi vehículo'}</Txt><Ico n={r.auto ? 'close' : 'chevron-forward'} s={16} /></button>
      )}
      {r.modo === 'LO_TENGO' && <button type="button" className="ac-adjuntar" onClick={() => setHoja('repuesto')}><Ico n="cube-outline" s={18} /><Txt v="caption" w={700} l={1}>{r.producto ? r.producto.nombre : 'Elegir repuesto de mi catálogo'}</Txt><Ico n="chevron-forward" s={16} /></button>}
      {r.modo === 'LO_PUEDO_TRAER' && (
        <div className="ac-encargo">
          <input value={r.repuesto} maxLength={120} placeholder="Qué repuesto" aria-label="Qué repuesto puedes traer" onChange={(e) => r.setRepuesto(e.target.value)} />
          <input value={r.dias} inputMode="numeric" maxLength={2} placeholder="Días" aria-label="En cuántos días, de 1 a 90" aria-invalid={Boolean(r.dias && !r.plazoBien)} onChange={(e) => r.setDias(e.target.value)} />
        </div>
      )}
      {r.enviar.isError && <Txt v="caption" c="error" as="p" role="alert">{r.enviar.error.message}</Txt>}
      <div className="ac-enviar">
        <textarea ref={campoRef} rows={1} maxLength={1000} value={r.texto} placeholder={guia} aria-label={respondeA ? `Responde a ${respondeA.autor.nombre}` : guia} onChange={(e) => r.setTexto(e.target.value)} />
        <button type="submit" aria-label="Enviar comentario" disabled={!r.listo || r.enviar.isPending}>{r.enviar.isPending ? <span className="ap-giro" /> : <Ico n="send" s={18} />}</button>
      </div>
      {hoja === 'repuesto' && <ElegirRepuesto sellerId={sellerId} onCerrar={() => setHoja(null)} onElegir={(p) => { r.setProducto(p); setHoja(null); }} />}
      {hoja === 'auto' && <ElegirAuto onCerrar={() => setHoja(null)} onElegir={(v) => { r.setAuto(v); setHoja(null); }} />}
    </form>
  );
}
