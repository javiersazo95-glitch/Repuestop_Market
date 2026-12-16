import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Ban, CarFront, CheckCircle2, Eye, Loader2, LockOpen, PartyPopper, Plus, ShieldAlert, Sparkles, Tag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { garagePath, profilePath, vehicleSalePath } from '../../routes/paths';
import { listarGarage } from '../../services/garageApi';
import { borradorDeVenta, editarVenta, obtenerVenta, publicarVenta } from '../../services/ventasApi';
import { useAutomotora } from '../../hooks/useAutomotora';
import { vehiculoTitulo } from '../../utils/garage/garage';
import { kmTexto, precioAvisoTexto, precioTexto, TRACCIONES } from '../../utils/ventas';
import { celularValido, correoValido, diferenciaEnVivo, posicionEnVivo } from '../../utils/ventaValor';
import FotosSubir from '../comunidad/FotosSubir';
import FotoAuto from '../garage/FotoAuto';
import { Aviso, Cargando, Confeti, ErrorVista, Etapas, HojaVista, Vacio } from '../vista';
import { AceptarNormas, MedidorPrecio, conPuntos, soloDigitos, useGeografia, useRefrescarVentas, useYo } from './comun';

const EQUIPAMIENTO = ['Cámara de reversa', 'Sensores de estacionamiento', 'Bluetooth', 'Aire acondicionado', 'Airbags', 'ABS', 'Techo solar', 'Llantas de aleación', 'Control crucero', 'Asientos de cuero'];
const PASOS = ['Precio', 'Descripción', 'Contacto'];
const IDEAS = ['Único dueño', 'Mantenciones al día', 'Sin choques', 'Revisión técnica al día', 'Dos llaves'];
const VACIO = { precio: '', sinPrecio: false, ofertas: false, descripcion: '', fotos: [], traccion: '', equipamiento: [], telefono: '', correo: '', regionId: '', comunaId: '' };
const celular = (texto) => String(texto || '').replace(/\D/g, '').replace(/^56(?=9\d{8})/, '').slice(0, 9);

/** Lo que falta en cada paso, dicho para quien lo llena; null si está bien. */
function faltaEnPaso(paso, f) {
  if (paso === 0) return !f.sinPrecio && !(Number(f.precio) > 0) ? ['precio', 'Escribe el precio o elige recibir solo ofertas.'] : null;
  if (paso === 1) return !f.descripcion.trim() ? ['descripcion', 'Cuenta algo de tu auto: con una o dos frases basta.'] : null;
  if (!celularValido(f.telefono)) return ['telefono', 'El celular lleva 9 números y parte con 9.'];
  if (f.correo.trim() && !correoValido(f.correo)) return ['correo', 'Revisa el correo o déjalo vacío.'];
  return !f.comunaId ? ['comunaId', 'Elige la región y la comuna.'] : null;
}

function ElegirAuto({ onElegir, onCerrar }) {
  const navigate = useNavigate();
  const { esAutomotora } = useAutomotora();
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['ventas', 'garage'], queryFn: listarGarage });
  useEffect(() => { if (data?.length === 1) onElegir(data[0].id); }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  if (isPending) return <Cargando filas={2} texto="Cargando tus autos…" />;
  if (isError) return <ErrorVista onReintentar={refetch} />;
  if (!data.length) {
    return (
      <Vacio icono={CarFront} titulo="Primero agrega tu auto" accion={<button type="button" className="vp-boton" onClick={() => { onCerrar(); navigate(profilePath(esAutomotora ? 'flota' : 'garage')); }}><Plus size={18} aria-hidden="true" /> {esAutomotora ? 'Ir a mi flota' : 'Ir a mi Garage'}</button>}>
        Con la patente sacamos la marca, el modelo y el año. Así publicas en un minuto.
      </Vacio>
    );
  }
  return (
    <div className="ve-elegir" role="group" aria-label="Tus autos">
      {data.map((auto) => (
        <button key={auto.id} type="button" onClick={() => onElegir(auto.id)}>
          <FotoAuto auto={auto} /><span><b>{vehiculoTitulo(auto)}</b><small>{[auto.anio, kmTexto(auto.kmActual)].filter(Boolean).join(' · ')}</small></span><ArrowRight size={18} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

/**
 * Publicar o editar el aviso de un auto, paso a paso. Con `ventaId` edita; con `garageId` parte de ese auto; sin nada, deja
 * elegir uno. Al terminar avisa con `onListo(detalle)` y muestra el resultado hasta que se cierra.
 */
export default function PublicarVehiculo({ ventaId, garageId, onCerrar, onListo }) {
  const navigate = useNavigate();
  const refrescar = useRefrescarVentas();
  const editando = ventaId != null;
  const [elegido, setElegido] = useState(garageId ?? null);
  const [paso, setPaso] = useState(0);
  const [f, setF] = useState(VACIO);
  const [llenado, setLlenado] = useState(false);
  const [mal, setMal] = useState(null);
  const [subiendo, setSubiendo] = useState(false);
  const caja = useRef(null);

  const yo = useYo();
  const venta = useQuery({ queryKey: ['ventas', 'editar', ventaId], queryFn: () => obtenerVenta(Number(ventaId)), enabled: editando, gcTime: 0, refetchOnWindowFocus: false });
  const autoId = editando ? venta.data?.resumen.garageVehiculoId : elegido;
  const borrador = useQuery({ queryKey: ['ventas', 'borrador', autoId], queryFn: () => borradorDeVenta(Number(autoId)), enabled: autoId != null, gcTime: 0, refetchOnWindowFocus: false });
  const b = borrador.data;

  useEffect(() => {
    if (llenado || !b || (editando && !venta.data)) return;
    const v = venta.data;
    setF(editando ? {
      precio: v.resumen.precio == null ? '' : String(v.resumen.precio), sinPrecio: v.resumen.precio == null, ofertas: v.resumen.modalidad === 'OFERTAS', descripcion: v.descripcion || '', fotos: v.fotos,
      traccion: v.traccion || '', equipamiento: v.equipamiento, telefono: celular(v.contactoTelefono), correo: v.contactoEmail || '', regionId: String(v.regionId || ''), comunaId: String(v.comunaId || ''),
    } : { ...VACIO, telefono: celular(b.contactoTelefono), correo: b.contactoEmail || '', regionId: String(b.regionId || ''), comunaId: String(b.comunaId || '') });
    setLlenado(true);
  }, [b, venta.data, editando, llenado]);

  const { regiones, comunas } = useGeografia(f.regionId);

  const poner = (cambio) => { setF((actual) => ({ ...actual, ...cambio })); setMal(null); };
  const { mutate: guardar, isPending: guardando, error, data: listo } = useMutation({
    mutationFn: () => {
      const comun = {
        descripcion: f.descripcion.trim(), modalidad: f.sinPrecio || f.ofertas ? 'OFERTAS' : 'FIJO', precio: f.sinPrecio ? undefined : Number(f.precio), traccion: f.traccion || undefined,
        equipamiento: f.equipamiento, fotos: f.fotos, contactoTelefono: `+56${f.telefono}`, contactoEmail: f.correo.trim() || (editando ? '' : undefined), comunaId: Number(f.comunaId), garageAbierto: true,
      };
      return editando ? editarVenta(Number(ventaId), { ...comun, sinPrecio: f.sinPrecio || undefined }) : publicarVenta({ garageVehiculoId: b.garageVehiculoId, ...comun });
    },
    onSuccess: (detalle) => { refrescar(); onListo?.(detalle); },
  });

  const irA = (destino) => { setPaso(destino); setMal(null); caja.current?.closest('.vp-hoja-cuerpo')?.scrollTo({ top: 0 }); };
  const seguir = () => {
    const falta = faltaEnPaso(paso, f);
    if (falta) { setMal(falta); caja.current?.querySelector(`[name="${falta[0]}"]`)?.focus(); return; }
    if (paso < PASOS.length - 1) irA(paso + 1); else guardar();
  };
  const errorDe = (campo) => (mal?.[0] === campo ? { 'aria-invalid': true, 'aria-describedby': 've-mal' } : {});
  const ayudaMal = (campo) => mal?.[0] === campo && <small id="ve-mal" className="is-mal" role="alert">{mal[1]}</small>;

  const nombre = b ? [b.marca, b.modelo, b.anio].filter(Boolean).join(' ') || b.titulo : '';
  const precio = Number(f.precio) || null;
  const posicion = posicionEnVivo(precio, b?.valor);
  const sinCupo = b && !editando && !b.yaPublicado && b.avisosMax != null && (b.avisosVivos ?? 0) >= b.avisosMax;
  const ir = (ruta) => { onCerrar(); navigate(ruta); };

  let cuerpo;
  let pie = null;
  if (listo) {
    cuerpo = (
      <div className="ve-listo">
        <Confeti clave={editando ? null : `publicado-${listo.resumen.id}`} />
        <FotoAuto auto={listo.resumen} cubrir={!listo.resumen.imagenGenerica} />
        <h3>{editando ? <CheckCircle2 size={24} aria-hidden="true" /> : <PartyPopper size={24} aria-hidden="true" />} {editando ? 'Cambios guardados' : '¡Tu auto ya está a la venta!'}</h3>
        <p>{listo.resumen.titulo} · <b>{precioAvisoTexto(listo.resumen.precio)}</b></p>
        {!editando && <p>Te avisaremos cuando alguien pregunte, te escriba o te haga una oferta. Responder rápido ayuda a vender.</p>}
      </div>
    );
    pie = <><button type="button" className="vp-boton is-suave" onClick={onCerrar}>Cerrar</button><button type="button" className="vp-boton" onClick={() => ir(vehicleSalePath(listo.resumen.id))}><Eye size={18} aria-hidden="true" /> Ver mi aviso</button></>;
  } else if (venta.isError || borrador.isError || yo.isError) {
    const fallo = venta.error || borrador.error || yo.error;
    cuerpo = <ErrorVista titulo="No pudimos abrir el formulario" onReintentar={() => { if (venta.isError) venta.refetch(); if (borrador.isError) borrador.refetch(); if (yo.isError) yo.refetch(); }}>{fallo.message}</ErrorVista>;
  } else if (yo.isPending || (autoId != null && !llenado) || (editando && !venta.data)) {
    cuerpo = <Cargando filas={2} texto="Preparando tu aviso…" />;
  } else if (yo.data.suspendido) {
    cuerpo = <Vacio icono={Ban} titulo="Por ahora no puedes publicar">Tu participación en la Comunidad está suspendida. Puedes seguir mirando los autos en venta.</Vacio>;
  } else if (!yo.data.normasAceptadas) {
    cuerpo = <AceptarNormas />;
  } else if (autoId == null) {
    cuerpo = <ElegirAuto onElegir={setElegido} onCerrar={onCerrar} />;
  } else if (!editando && b.yaPublicado) {
    cuerpo = <Vacio icono={Tag} titulo="Este auto ya está a la venta" accion={b.ventaId && <button type="button" className="vp-boton" onClick={() => ir(vehicleSalePath(b.ventaId))}>Ver mi aviso</button>}>Puedes editarlo desde el aviso.</Vacio>;
  } else if (!editando && b.bloqueo) {
    cuerpo = <Vacio icono={ShieldAlert} titulo="Aún no puedes publicar" accion={<button type="button" className="vp-boton" onClick={() => ir(profilePath('mi_automotora'))}>Ver mi verificación</button>}>{b.bloqueo}</Vacio>;
  } else if (sinCupo) {
    cuerpo = <Vacio icono={ShieldAlert} titulo="Llegaste al máximo de avisos" accion={<button type="button" className="vp-boton" onClick={() => ir(profilePath(b.vendedorTipo === 'AUTOMOTORA' ? 'flota' : 'mis_ventas'))}>Ver mis avisos</button>}>Tienes {b.avisosVivos} de {b.avisosMax}. Pausa uno o márcalo como vendido para publicar otro.</Vacio>;
  } else {
    cuerpo = (
      <div className="ve-publicar" ref={caja}>
        <div className="ve-publicar-auto"><FotoAuto auto={f.fotos[0] ? { ...b, imagenUrl: f.fotos[0] } : b} cubrir={Boolean(f.fotos[0])} /><div><b>{nombre}</b><small>{[kmTexto(b.km), b.combustible, b.transmision].filter(Boolean).join(' · ')}</small><small>{b.mecanica?.mantenciones ? 'Su historial del Garage va incluido en el aviso.' : 'Agrega sus mantenciones en el Garage: da más confianza.'}</small></div></div>
        <Etapas pasos={PASOS} actual={paso} chica />

        {paso === 0 && (
          <div className="ve-paso" key="precio">
            <div className="ve-modos" role="group" aria-label="Cómo lo vendes">
              {[[false, 'Con precio', 'Todos ven cuánto pides.'], [true, 'Solo ofertas', 'Cada interesado te propone un monto.']].map(([valor, titulo, texto]) => (
                <button key={titulo} type="button" aria-pressed={f.sinPrecio === valor} onClick={() => poner({ sinPrecio: valor, ofertas: valor || f.ofertas })}><b>{titulo}</b><small>{texto}</small></button>
              ))}
            </div>
            {!f.sinPrecio && (
              <>
                <label className="vp-campo ve-monto">¿Cuánto pides?<span><i aria-hidden="true">$</i><input name="precio" inputMode="numeric" autoComplete="off" placeholder="9.900.000" value={conPuntos(f.precio)} onChange={(e) => poner({ precio: soloDigitos(e.target.value) })} {...errorDe('precio')} /></span>{ayudaMal('precio')}</label>
                {b.valor?.sugerido > 0 && (
                  <div className="ve-sugerido"><Sparkles size={20} aria-hidden="true" /><span>Precio sugerido: <b>{precioTexto(b.valor.sugerido)}</b></span><button type="button" className="vp-boton is-suave" disabled={precio === Math.round(b.valor.sugerido)} onClick={() => poner({ precio: String(Math.round(b.valor.sugerido)) })}>Usar</button></div>
                )}
                <MedidorPrecio precio={precio} valor={b.valor} posicion={posicion} diferencia={diferenciaEnVivo(precio, b.valor)} tipo={b.vendedorTipo} />
                <label className="ve-interruptor"><input type="checkbox" role="switch" checked={f.ofertas} onChange={(e) => poner({ ofertas: e.target.checked })} /><span><b>También recibo ofertas</b><small>Son privadas: las ven solo quien las hace y tú.</small></span></label>
              </>
            )}
            {b.valor?.retoma > 0 && <p className="ve-nota">Una automotora te daría cerca de {precioTexto(b.valor.retoma)} en parte de pago. Vendiéndolo tú, recibes más.</p>}
          </div>
        )}

        {paso === 1 && (
          <div className="ve-paso" key="descripcion">
            <label className="vp-campo">Cuéntanos de tu auto<textarea name="descripcion" maxLength={2000} placeholder="Único dueño, siempre con sus mantenciones…" value={f.descripcion} onChange={(e) => poner({ descripcion: e.target.value })} {...errorDe('descripcion')} />{ayudaMal('descripcion')}</label>
            <div className="ve-ideas"><small>Toca para agregar:</small>{IDEAS.filter((idea) => !f.descripcion.includes(idea)).map((idea) => <button key={idea} type="button" className="vp-chip" onClick={() => poner({ descripcion: `${f.descripcion.trim()}${f.descripcion.trim() ? `${/[.!?]$/.test(f.descripcion.trim()) ? '' : '.'} ` : ''}${idea}.` })}><Plus size={15} aria-hidden="true" /> {idea}</button>)}</div>
            <div className="vp-campo">Fotos (opcional)<FotosSubir fotos={f.fotos} onCambio={(fotos) => poner({ fotos })} maximo={12} onSubiendo={setSubiendo} ayuda="Con fotos tuyas se vende antes. Sin ellas mostramos una imagen de referencia." /></div>
            <details className="ve-mas" open={Boolean(f.traccion || f.equipamiento.length)}>
              <summary>Tracción y equipamiento (opcional)</summary>
              <fieldset className="vp-filtro"><legend>Tracción</legend>{TRACCIONES.map((t) => <button key={t} type="button" className="vp-chip" aria-pressed={f.traccion === t} onClick={() => poner({ traccion: f.traccion === t ? '' : t })}>{t}</button>)}</fieldset>
              <fieldset className="vp-filtro"><legend>Qué trae</legend>{EQUIPAMIENTO.map((e) => <button key={e} type="button" className="vp-chip" aria-pressed={f.equipamiento.includes(e)} onClick={() => poner({ equipamiento: f.equipamiento.includes(e) ? f.equipamiento.filter((x) => x !== e) : [...f.equipamiento, e] })}>{e}</button>)}</fieldset>
            </details>
          </div>
        )}

        {paso === 2 && (
          <div className="ve-paso" key="contacto">
            <div className="vp-campos">
              <label className="vp-campo">Celular<span className="ve-prefijo"><i aria-hidden="true">+56</i><input name="telefono" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="912345678" value={f.telefono} onChange={(e) => poner({ telefono: celular(e.target.value) })} {...errorDe('telefono')} /></span>{ayudaMal('telefono')}</label>
              <label className="vp-campo">Correo (opcional)<input name="correo" type="email" autoComplete="email" maxLength={160} value={f.correo} onChange={(e) => poner({ correo: e.target.value })} {...errorDe('correo')} />{ayudaMal('correo')}</label>
              <label className="vp-campo">Región<select name="regionId" value={f.regionId} onChange={(e) => poner({ regionId: e.target.value, comunaId: '' })}><option value="">Elige la región</option>{(regiones.data || []).map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}</select>{regiones.isError && <small className="is-mal">No pudimos cargar las regiones. Cierra y vuelve a abrir.</small>}</label>
              <label className="vp-campo">Comuna<select name="comunaId" value={f.comunaId} disabled={!f.regionId} onChange={(e) => poner({ comunaId: e.target.value })} {...errorDe('comunaId')}><option value="">{f.regionId ? 'Elige la comuna' : 'Primero la región'}</option>{(comunas.data || []).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>{ayudaMal('comunaId')}</label>
            </div>
            <Aviso tono="azul" icono={LockOpen} titulo="Su historial quedará a la vista">Mientras el aviso esté activo, cualquiera podrá ver sus mantenciones y arreglos. Tu nombre y los documentos no se muestran. Al pausarlo o venderlo puedes cerrarlo otra vez.</Aviso>
            {b.km != null && <p className="ve-nota">El aviso muestra {kmTexto(b.km)}, según tu Garage. <button type="button" className="vp-enlace" onClick={() => ir(garagePath(b.garageVehiculoId))}>¿Cambió? Actualízalo</button></p>}
            {error && <Aviso tono="rojo" titulo="No pudimos guardarlo">{error.message}</Aviso>}
          </div>
        )}
      </div>
    );
    pie = (
      <>
        {paso > 0 ? <button type="button" className="vp-boton is-suave ve-atras" disabled={guardando} onClick={() => irA(paso - 1)}><ArrowLeft size={18} aria-hidden="true" /> Atrás</button> : <button type="button" className="vp-boton is-suave ve-atras" onClick={onCerrar}>Cancelar</button>}
        <button type="button" className={`vp-boton ${paso === 2 ? 'is-verde' : ''}`} disabled={guardando || subiendo} onClick={seguir}>
          {guardando || subiendo ? <Loader2 className="spin" size={18} aria-hidden="true" /> : null}{subiendo ? 'Subiendo fotos…' : paso < 2 ? 'Seguir' : editando ? 'Guardar cambios' : 'Publicar mi auto'}{!guardando && !subiendo && paso < 2 && <ArrowRight size={18} aria-hidden="true" />}
        </button>
      </>
    );
  }

  return (
    <HojaVista titulo={listo ? 'Listo' : editando ? 'Editar mi aviso' : autoId == null ? '¿Qué auto vendes?' : 'Vender mi auto'} bajada={autoId == null && !listo ? 'Elige uno de los que tienes guardados.' : undefined} ancha onCerrar={onCerrar} fijo={guardando} pie={pie} className="ve-hoja">
      {cuerpo}
    </HojaVista>
  );
}
