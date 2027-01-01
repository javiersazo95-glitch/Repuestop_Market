import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useAutomotora } from '../../../hooks/useAutomotora';
import useTieneGarage from '../../../hooks/useTieneGarage';
import { ROUTES, garagePath, profilePath, vehicleSalePath } from '../../../routes/paths';
import { listarGarage } from '../../../services/garageApi';
import { vehiculoTitulo } from '../../../utils/garage/garage';
import { TRACCIONES, kmTexto, precioTexto } from '../../../utils/ventas';
import { celularValido, correoValido } from '../../../utils/ventaValor';
import { PAPELES_BAJADA, PAPELES_FALTA, PAPELES_TITULO } from '../../../utils/garage/papeles';
import { usePermisosCuenta } from '../../../hooks/usePermisosCuenta';
import { abrirCandado } from '../../../utils/permisosTienda';
import FotosSubir from '../../comunidad/FotosSubir';
import PapelesAuto, { usePapeles } from '../../garage/PapelesAuto';
import { conPuntos, soloDigitos } from '../../ventas/comun';
import usePublicar, { EQUIPAMIENTO, celular } from '../../ventas/usePublicar';
import Contador from '../../planes/Contador';
import { Boton, Campo, Cargando, Chip, Fallo, Hoja, Ico, Interruptor, Txt, Vacio } from '../ui';
import { Encabezado, Foto, Medidor, Normas, Plegable } from './piezas';

const MAX_FOTOS = 12;
const queFalta = (f, precio) => (!f.sinPrecio && !(precio > 0) ? 'Indica el precio o elige recibir solo ofertas.' : !f.descripcion.trim() ? 'Escribe una descripción.' : !celularValido(f.telefono) ? 'Indica un celular válido (9 dígitos, parte con 9).' : f.correo.trim() && !correoValido(f.correo) ? 'Revisa el correo o déjalo vacío.' : !f.comunaId ? 'Elige la comuna.' : '');

/** Lo que el aviso toma del Garage, para que se vea que ya está puesto. */
function datosDelGarage(b) {
  const m = b.mecanica;
  return [b.marca, b.modelo, b.anio, b.version, b.motor, b.transmision, b.combustible, b.color, kmTexto(b.km), m?.salud != null && `Salud ${m.salud}%`, m?.mantenciones > 0 && (m.mantenciones === 1 ? '1 mantención' : `${m.mantenciones} mantenciones`), b.imagenUrl && 'Imagen del auto'].filter(Boolean);
}

const Tarjeta = ({ icono, titulo, bajada, tono, children }) => <section className="ap-carta av-carta"><Encabezado icono={icono} tono={tono} titulo={titulo} bajada={bajada} />{children}</section>;

/**
 * Publicar o editar un aviso en el celular (`app/comunidad/vender.tsx`): una pantalla completa sobre la que esté abierta. Mismas propiedades que
 * `PublicarVehiculo`, que la carga sola bajo 769 px. Al guardar lleva al aviso.
 */
export default function Publicar({ ventaId, garageId, avisado, onCerrar, onListo }) {
  const navigate = useNavigate();
  const puedeVender = useTieneGarage();
  const { esAutomotora } = useAutomotora();
  const { permiso } = usePermisosCuenta();
  const [subiendo, setSubiendo] = useState(false);
  const ir = (ruta, opcion) => { onCerrar?.(); navigate(ruta, opcion); };
  const { f, poner, editando, yo, venta, b, autoId, llenado, regiones, comunas, elegir, nombre, precio, posicion, diferencia, sinCupo, clave, cupo, guardar, guardando, error, fallo, reintentar } = usePublicar({
    ventaId, garageId, avisado, onListo: (detalle) => { onListo?.(detalle); ir(vehicleSalePath(detalle.resumen.id), { replace: true }); },
  });
  const conMas = permiso(clave)?.abreEn?.length > 0;
  const papeles = usePapeles(autoId, b?.vendedorTipo === 'AUTOMOTORA');
  const eligiendo = !editando && garageId == null;
  const flota = useQuery({ queryKey: ['ventas', 'garage'], queryFn: listarGarage, enabled: eligiendo && puedeVender });
  const autos = flota.data || [];
  useEffect(() => { if (eligiendo && autoId == null && flota.data?.length === 1) elegir(flota.data[0].id); }, [flota.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const formulario = () => (
    <>
      <section className="av-repuestin">
        <div><img src="/garage/repuestin-saluda.webp" alt="" width="96" height="88" /><span><Txt v="strong">Repuestín ya tiene los datos de tu {nombre}</Txt><Txt v="caption" c="muted">Los tomé de tu Garage. Solo agrega precio, descripción, teléfono y comuna.</Txt></span></div>
        <ul>{datosDelGarage(b).map((d) => <li key={d}><Ico n="m:check-circle" s={12} /><Txt v="label">{d}</Txt></li>)}</ul>
      </section>

      {papeles.papeles && <Tarjeta icono="m:file-document-outline" titulo={PAPELES_TITULO} bajada={PAPELES_BAJADA}><PapelesAuto id={autoId} papeles={papeles.papeles} enRevision={papeles.enRevision} onGuardado={papeles.guardar} /></Tarjeta>}

      <Tarjeta icono="m:cash" titulo="Precio" bajada={f.sinPrecio ? 'Sin precio publicado: quienes se interesen te harán ofertas.' : 'Te mostramos cómo queda frente al promedio.'}>
        <div className="av-linea"><span className="av-crece av-grupo es-junto"><Txt v="strong">Solo ofertas (sin precio)</Txt><Txt v="caption" c="muted">El aviso dice «Recibe ofertas» y cada interesado te propone su precio en privado.</Txt></span><Interruptor activo={f.sinPrecio} etiqueta="Solo ofertas, sin precio" onCambiar={(sinPrecio) => poner({ sinPrecio, ofertas: sinPrecio || f.ofertas })} /></div>
        {!f.sinPrecio && (
          <>
            <Campo etiqueta="Precio de venta">{(p) => <span className="av-prefijo"><i aria-hidden="true">$</i><input {...p} inputMode="numeric" autoComplete="off" placeholder="15.890.000" value={conPuntos(f.precio)} onChange={(e) => poner({ precio: soloDigitos(e.target.value) })} /></span>}</Campo>
            {b.valor?.sugerido > 0 && <div className="av-sugerido"><span><Txt v="caption" c="muted">Precio sugerido</Txt><Txt v="strong">{precioTexto(b.valor.sugerido)}</Txt></span><Boton tipo="borde" alto="sm" onClick={() => poner({ precio: String(Math.round(b.valor.sugerido)) })}>Usar sugerido</Boton></div>}
            <Medidor precio={precio} valor={b.valor} posicion={posicion} diferencia={diferencia} tipo={b.vendedorTipo} />
          </>
        )}
        {b.valor?.retoma > 0 && <Txt v="caption" c="muted" as="p">Una automotora te ofrecería cerca de {precioTexto(b.valor.retoma)} en parte de pago. Vendiéndolo tú, recibes más.</Txt>}
      </Tarjeta>

      <Tarjeta icono="m:text-box-edit-outline" titulo="Descripción" bajada="Cuenta por qué es un buen auto: cuidados, extras, motivo de venta.">
        <Campo etiqueta="Descripción"><textarea rows={2} maxLength={2000} placeholder="Único dueño, siempre con mantenciones en la marca…" value={f.descripcion} onChange={(e) => poner({ descripcion: e.target.value })} /></Campo>
      </Tarjeta>

      <Tarjeta icono="m:phone-outline" titulo="Contacto y ubicación" bajada="Te llamarán, escribirán por WhatsApp o enviarán un correo.">
        <Campo etiqueta="Celular">{(p) => <span className="av-prefijo es-ancho"><i aria-hidden="true">+56</i><input {...p} type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="912345678" value={f.telefono} onChange={(e) => poner({ telefono: celular(e.target.value) })} /></span>}</Campo>
        <Campo etiqueta="Correo (opcional)"><input type="email" autoComplete="email" autoCapitalize="none" maxLength={160} placeholder="tucorreo@ejemplo.cl" value={f.correo} onChange={(e) => poner({ correo: e.target.value })} /></Campo>
        <Campo etiqueta="Región" error={regiones.isError && 'No pudimos cargar las regiones. Cierra y vuelve a abrir.'}><select value={f.regionId} onChange={(e) => poner({ regionId: e.target.value, comunaId: '' })}><option value="">Elige la región</option>{(regiones.data || []).map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select></Campo>
        <Campo etiqueta="Comuna"><select value={f.comunaId} disabled={!f.regionId} onChange={(e) => poner({ comunaId: e.target.value })}><option value="">{f.regionId ? 'Elige la comuna' : 'Primero elige la región'}</option>{(comunas.data || []).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></Campo>
      </Tarjeta>

      <Plegable titulo="Mejora tu aviso" bajada="Opcional: fotos, equipamiento y más.">
        <div className="av-grupo av-fotos"><Txt v="label">Fotos ({f.fotos.length} de {MAX_FOTOS})</Txt><Txt v="caption" c="muted">Sin fotos tuyas, se muestra la imagen referencial de tu Garage.</Txt><FotosSubir fotos={f.fotos} onCambio={(fotos) => poner({ fotos })} maximo={MAX_FOTOS} onSubiendo={setSubiendo} /></div>
        <div className="av-grupo" role="group" aria-label="¿Recibes ofertas?"><Txt v="label">¿Recibes ofertas?</Txt><div className="ap-chips"><Chip activo={!f.sinPrecio && !f.ofertas} disabled={f.sinPrecio} onClick={() => poner({ ofertas: false })}>Precio fijo</Chip><Chip activo={f.sinPrecio || f.ofertas} onClick={() => poner({ ofertas: true })}>Recibo ofertas</Chip></div>{(f.sinPrecio || f.ofertas) && <Txt v="caption" c="muted">Las ofertas son privadas: solo las ven quien la hace y tú.</Txt>}</div>
        <div className="av-grupo" role="group" aria-label="Tracción"><Txt v="label">Tracción</Txt><div className="ap-chips">{TRACCIONES.map((t) => <Chip key={t} activo={f.traccion === t} onClick={() => poner({ traccion: f.traccion === t ? '' : t })}>{t}</Chip>)}</div></div>
        <div className="av-grupo" role="group" aria-label="Equipamiento"><Txt v="label">Equipamiento</Txt><div className="ap-chips">{EQUIPAMIENTO.map((e) => <Chip key={e} activo={f.equipamiento.includes(e)} onClick={() => poner({ equipamiento: f.equipamiento.includes(e) ? f.equipamiento.filter((x) => x !== e) : [...f.equipamiento, e] })}>{e}</Chip>)}</div></div>
      </Plegable>

      {b.km != null && <button type="button" className="av-km" onClick={() => ir(garagePath(b.garageVehiculoId))}><Ico n="speedometer-outline" s={16} /><Txt v="caption" c="primary">El aviso muestra {kmTexto(b.km)} según tu Garage. ¿Cambió? Actualízalo ahí.</Txt></button>}
      <section className="av-abierto"><Ico n="lock-open-outline" s={20} /><div><Txt v="strong">Tu Garage quedará abierto</Txt><Txt v="caption" as="p">Todo vehículo publicado en RepuesTop, a precio fijo o recibiendo ofertas, deja su Garage abierto mientras el aviso esté activo: los interesados verán su historial de mantenciones y arreglos sin pedirte permiso. Tu nombre, tu contacto y los documentos legales no se muestran. Al pausar o cerrar el aviso puedes volver a cerrarlo.</Txt></div></section>
      {error && <Txt v="caption" c="error" as="p" role="alert">{error.message}</Txt>}
      <Boton alto="lg" ancho cargando={guardando} falta={subiendo ? 'Espera a que terminen de subir las fotos.' : !editando && papeles.faltan ? PAPELES_FALTA : queFalta(f, precio)} onFalta={() => setTimeout(() => document.querySelector('.av-pantalla .ap-falta')?.scrollIntoView({ block: 'nearest' }))} onClick={() => guardar()}>{editando ? 'Guardar cambios' : 'Publicar aviso'}</Boton>
    </>
  );

  const deEsteAuto = () => {
    if (autoId == null) return null;
    if (!llenado) return <Cargando filas={2} alto={150} />;
    if (!editando && b.yaPublicado) return <Tarjeta icono="m:tag-check-outline" titulo="Este auto ya está a la venta" bajada="Puedes editar el aviso que ya tienes publicado.">{b.ventaId && <Boton tipo="borde" onClick={() => ir(vehicleSalePath(b.ventaId))}>Ver mi aviso</Boton>}</Tarjeta>;
    if (!editando && b.bloqueo) return <Tarjeta icono="m:shield-lock-outline" tono="ojo" titulo="Aún no puedes publicar" bajada={b.bloqueo}><Boton tipo="borde" onClick={() => ir(profilePath('mi_automotora'))}>Ver mi acreditación</Boton></Tarjeta>;
    if (sinCupo) return <Tarjeta icono="m:alert-circle-outline" tono="ojo" titulo="Llegaste al máximo de avisos" bajada={`${cupo ? '' : `Tienes ${b.avisosVivos ?? 0} de ${b.avisosMax} avisos publicados. `}${clave === 'autos.max' ? 'Pausa o marca como vendido uno' : 'Marca como vendido o elimina uno'} para publicar otro.`}>{conMas && <Boton tipo="borde" onClick={() => { onCerrar?.(); abrirCandado(clave, cupo ? `${cupo.texto}.` : undefined); }}>Ver planes</Boton>}</Tarjeta>;
    return formulario();
  };

  let cuerpo;
  if (!puedeVender && !editando) cuerpo = <Vacio icono="car-outline" titulo="Tu cuenta no vende vehículos" accion={<Boton onClick={() => ir(ROUTES.vehicles)}>Ver vehículos en venta</Boton>}>Los vehículos los publican las personas y las automotoras.</Vacio>;
  else if (fallo || flota.isError) cuerpo = <Fallo titulo="No pudimos abrir el formulario" onReintentar={() => { reintentar(); if (flota.isError) flota.refetch(); }}>{(fallo || flota.error).message}</Fallo>;
  else if (yo.isPending || (eligiendo && flota.isPending) || (editando && !venta.data)) cuerpo = <Cargando filas={3} alto={130} />;
  else if (yo.data.suspendido) cuerpo = <Vacio icono="ban-outline" titulo="Tu participación está suspendida">Puedes seguir mirando los vehículos a la venta.</Vacio>;
  else if (!yo.data.normasAceptadas) cuerpo = <Normas yo={yo.data} />;
  else if (eligiendo && !autos.length) cuerpo = <Vacio icono="car-outline" titulo="Primero agrega tu vehículo al Garage" accion={<Boton onClick={() => ir(profilePath(esAutomotora ? 'flota' : 'garage'))}>Ir a mi Garage</Boton>}>Repuestín toma de tu Garage la marca, el modelo, el año, el kilometraje y su historial, así publicas en un minuto.</Vacio>;
  else {
    cuerpo = (
      <>
        {eligiendo && autos.length > 1 && (
          <Tarjeta icono="m:garage-variant" titulo="¿Qué auto vendes?" bajada="Elige uno de tu Garage.">
            {autos.map((a) => <button key={a.id} type="button" className="av-auto" aria-pressed={autoId === a.id} onClick={() => elegir(a.id)}><Foto auto={a} ancho={64} /><span><Txt v="strong" l={1}>{vehiculoTitulo(a)}</Txt><Txt v="caption" c="muted">{[a.anio, a.patente].filter(Boolean).join('  •  ')}</Txt></span>{autoId === a.id && <Ico n="checkmark-circle" s={20} c="var(--p)" />}</button>)}
          </Tarjeta>
        )}
        {deEsteAuto()}
      </>
    );
  }

  return (
    <Hoja titulo={editando ? 'Editar aviso' : 'Vender mi vehículo'} fijo={guardando} onCerrar={onCerrar} className="av-pantalla" icono={<button type="button" className="ap-barra-boton" aria-label="Volver" disabled={guardando} onClick={onCerrar}><Ico n="arrow-back" s={24} /></button>}>
      {puedeVender && !editando && !b?.bloqueo && !b?.yaPublicado && <Contador clave={clave} />}
      {cuerpo}
    </Hoja>
  );
}
