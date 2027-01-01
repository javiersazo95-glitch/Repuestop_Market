import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  AlertCircle, ArrowLeft, BadgeCheck, CalendarDays, CarFront, CheckCheck, CheckCircle2, ChevronLeft, ChevronRight, CircleHelp, Cog, Eye, FileText, Flag, Fuel, Gauge, HandCoins, Heart, HeartPulse, KeyRound,
  Lock, LockOpen, Mail, MapPin, MessageCircleQuestion, MessagesSquare, PauseCircle, Pencil, Phone, PlayCircle, Scale, ScrollText, Share2, ShieldCheck, Tag, Trash2, XCircle,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import ConfirmDialog from '../ConfirmDialog';
import { garagePath, offerGaragePath, personPath, profilePath, ROUTES } from '../../routes/paths';
import { resolveMediaUrl } from '../../services/api';
import { metricasDeVenta, obtenerVenta, ofertasRecibidasDeVenta, pedirAccesoInforme, registrarVisitaDeVenta } from '../../services/ventasApi';
import { diasPublicadoTexto, selloSalud } from '../../utils/automotora';
import { fechaLarga } from '../../utils/garage/fechas';
import { fechaCorta } from '../../utils/garage/documentacion';
import { enPrecio, kmTexto, precioAvisoTexto, precioTexto } from '../../utils/ventas';
import { FUENTE_KM, saludTexto, usoDeclarado } from '../../utils/ventaValor';
import FotoAuto from '../garage/FotoAuto';
import AccesoInforme from '../informes/AccesoInforme';
import Candado from '../planes/Candado';
import ConsultasGarage from '../planes/ConsultasGarage';
import { Anillo, Aviso, Cargando, CifraViva, Contadores, ErrorVista, Estado, VistaPerfil } from '../vista';
import { HojaChat } from './Chats';
import { COLOR_TONO, FichaRecibida, MiOferta, useDecidir } from './Ofertas';
import Preguntas from './Preguntas';
import PublicarVehiculo from './PublicarVehiculo';
import { Corazon } from './TarjetaVehiculo';
import { useAccionesAviso } from './acciones';
import useVerGarage from './useVerGarage';
import { Cara, EstadoAviso, MedidorPrecio, Reportar, SelloPrecio, mayuscula, plural, useRefrescarVentas } from './comun';

const SISTEMA = {
  AL_DIA: { icono: CheckCircle2, clase: 'is-verde', texto: 'Al día' },
  PRONTO: { icono: AlertCircle, clase: 'is-ambar', texto: 'Le toca pronto' },
  POR_ATENDER: { icono: XCircle, clase: 'is-rojo', texto: 'Por atender' },
  SIN_DATO: { icono: CircleHelp, clase: 'is-gris', texto: 'Sin registro' },
};
const FILAS = 8;

/** Las fotos: una grande, las demás abajo. Flechas del teclado y deslizar para pasar. */
function Galeria({ venta: v, children }) {
  const r = v.resumen;
  const [i, setI] = useState(0);
  const toque = useRef(null);
  const total = v.fotos.length;
  const pasar = (n) => setI((actual) => (actual + n + total) % total);
  return (
    <section className="ve-galeria" aria-label="Fotos" tabIndex={total > 1 ? 0 : undefined}
      onKeyDown={(e) => { if (total > 1 && e.key === 'ArrowLeft') pasar(-1); if (total > 1 && e.key === 'ArrowRight') pasar(1); }}
      onTouchStart={(e) => { toque.current = e.touches[0].clientX; }} onTouchEnd={(e) => { const lado = e.changedTouches[0].clientX - toque.current; if (total > 1 && Math.abs(lado) > 45) pasar(lado > 0 ? -1 : 1); }}>
      <div className="ve-galeria-grande">
        {total ? <img key={v.fotos[i]} src={resolveMediaUrl(v.fotos[i])} alt={`${r.titulo}, foto ${i + 1} de ${total}`} referrerPolicy="no-referrer" /> : <FotoAuto auto={{ imagenUrl: r.imagenUrl, carroceria: v.carroceria, color: v.color }} alt={r.titulo} perezosa={false} />}
        {children}
        {!total && <small className="ve-referencial">Foto de referencia</small>}
        {total > 1 && <><button type="button" className="ve-flecha is-antes" onClick={() => pasar(-1)} aria-label="Foto anterior"><ChevronLeft size={24} /></button><button type="button" className="ve-flecha" onClick={() => pasar(1)} aria-label="Foto siguiente"><ChevronRight size={24} /></button><span className="ve-cuenta">{i + 1} de {total}</span></>}
      </div>
      {total > 1 && <div className="ve-miniaturas">{v.fotos.map((foto, n) => <button key={foto} type="button" aria-label={`Ver la foto ${n + 1}`} aria-current={n === i || undefined} onClick={() => setI(n)}><img src={resolveMediaUrl(foto)} alt="" referrerPolicy="no-referrer" loading="lazy" /></button>)}</div>}
    </section>
  );
}

/** Cómo está por dentro, según su Garage. */
function Mecanica({ mecanica: m, children }) {
  const salud = selloSalud(m.salud);
  const uso = usoDeclarado(m.uso);
  return (
    <section className="vp-caja ve-mecanica">
      <h3><HeartPulse size={21} aria-hidden="true" /> Cómo está por dentro</h3>
      <div className="ve-mecanica-arriba">
        <Anillo valor={m.salud} color={COLOR_TONO[salud?.tone || 'neutral']} tamano={112} texto={m.salud == null ? 'sin datos' : 'de salud'} />
        <div>
          <b>{saludTexto(m.salud)}</b>
          <p>{m.mantenciones || m.reparaciones ? [m.mantenciones > 0 && plural(m.mantenciones, 'mantención', 'mantenciones'), m.reparaciones > 0 && plural(m.reparaciones, 'arreglo')].filter(Boolean).join(' y ') + ' en su historial.' : 'Aún no tiene mantenciones anotadas: pregunta por ellas.'}</p>
          {m.verificadosTaller > 0 && <Estado tono="verde" icono={ShieldCheck}>{plural(m.verificadosTaller, 'trabajo')} con sello de taller</Estado>}
          {m.kmFuente && <small>Kilómetros: {FUENTE_KM[m.kmFuente].toLowerCase()}{m.kmFecha ? `, ${fechaLarga(String(m.kmFecha).slice(0, 10))}` : ''}.</small>}
        </div>
      </div>
      {m.sistemas?.length > 0 && <ul className="ve-sistemas">{m.sistemas.map((s) => { const e = SISTEMA[s.estado] || SISTEMA.SIN_DATO; return <li key={s.clave} className={e.clase}><e.icono size={22} aria-hidden="true" /><span><b>{s.nombre}</b><small>{e.texto}</small></span></li>; })}</ul>}
      {m.linea?.length > 0 && <details className="ve-mas"><summary>Lo último que se le hizo</summary><ol className="ve-linea">{m.linea.map((h, n) => <li key={n}><b>{h.piezas.length ? h.piezas.join(', ') : h.tipo === 'MANTENCION' ? 'Mantención' : 'Arreglo'}{h.verificado && <BadgeCheck size={16} aria-label="Con sello de taller" />}</b><small>{[fechaLarga(String(h.fecha).slice(0, 10)), kmTexto(h.km)].filter(Boolean).join(' · ')}</small></li>)}</ol></details>}
      {uso.length > 0 && <details className="ve-mas"><summary>Lo que cuenta su dueño</summary><dl className="vp-datos">{uso.map(({ titulo, valor }) => <div key={titulo}><dt>{titulo}</dt><dd>{valor}</dd></div>)}</dl></details>}
      {children}
    </section>
  );
}

function Informacion({ venta: v }) {
  const [todo, setTodo] = useState(false);
  const r = v.resumen;
  const propias = [['Marca', v.marca], ['Modelo', v.modelo], ['Versión', v.version], ['Año', r.anio], ['Motor', v.motor], ['Tracción', v.traccion], ['Color', mayuscula(v.color)], ['Carrocería', mayuscula(v.carroceria)]].filter(([, valor]) => valor);
  const ya = new Set([...propias.map(([t]) => t), 'Kilometraje', 'Transmisión', 'Combustible'].map((t) => t.toLowerCase()));
  const filas = [...propias, ...(v.fichaTecnica || []).filter((d) => d.valor && !ya.has(d.etiqueta.toLowerCase())).map((d) => [d.etiqueta, d.valor])];
  return (
    <section className="vp-caja">
      <h3><ScrollText size={21} aria-hidden="true" /> Datos del auto</h3>
      <dl className="vp-datos ve-ficha-datos">{(todo ? filas : filas.slice(0, FILAS)).map(([t, valor]) => <div key={t}><dt>{t}</dt><dd>{valor}</dd></div>)}</dl>
      {filas.length > FILAS && <button type="button" className="vp-enlace" aria-expanded={todo} onClick={() => setTodo(!todo)}>{todo ? 'Ver menos' : `Ver ${filas.length - FILAS} datos más`}</button>}
      {v.equipamiento.length > 0 && <div className="vp-etiquetas">{v.equipamiento.map((e) => <span key={e}><CheckCircle2 size={15} aria-hidden="true" /> {e}</span>)}</div>}
    </section>
  );
}

/** Ver su historial: depende de si el dueño lo tiene abierto, cerrado o ya me respondió. */
function Historial({ venta: v }) {
  const { permiso, abrir, descuenta } = useVerGarage(v);
  const automotora = v.resumen.vendedorTipo === 'AUTOMOTORA';
  const refrescar = useRefrescarVentas();
  const [preguntar, setPreguntar] = useState(false);
  const pedir = useMutation({ mutationFn: () => pedirAccesoInforme(v.resumen.id), onSuccess: () => { setPreguntar(false); return refrescar(); } });
  const acceso = v.mecanica ? v.acceso : 'NO_DISPONIBLE';
  if (acceso === 'PROPIO') return null;
  if (acceso === 'ABIERTO' || acceso === 'CON_PERMISO') return <><ConsultasGarage descuenta={descuenta} /><button type="button" className="ve-historial is-verde" onClick={abrir}><LockOpen size={24} aria-hidden="true" /><span><b>{automotora ? 'Revisar informe completo' : 'Visitar Garage'}</b><small>Míralo en 3D, sus piezas, su historia y sus papeles</small></span><Candado clave={permiso} /><ChevronRight size={20} aria-hidden="true" /></button></>;
  if (acceso === 'EN_REVISION') return <p className="ve-historial is-ambar"><KeyRound size={24} aria-hidden="true" /><span><b>{automotora ? 'Pediste ver el informe' : 'Pediste visitar su Garage'}</b><small>Te avisamos cuando respondan</small></span></p>;
  if (acceso === 'CERRADO') {
    return (
      <>
        <button type="button" className="ve-historial is-azul" onClick={() => setPreguntar(true)}><Lock size={24} aria-hidden="true" /><span><b>{automotora ? 'Pedir el informe completo' : 'Pedir visitar su Garage'}</b><small>Está cerrado: quien lo vende decide</small></span><ChevronRight size={20} aria-hidden="true" /></button>
        {preguntar && <ConfirmDialog isOpen tone="success" title={automotora ? '¿Pedir el informe completo?' : '¿Pedir visitar su Garage?'} message="Le avisamos a quien lo vende. Si acepta, verás sus piezas, mantenciones y arreglos." confirmLabel="Sí, pedirlo" cancelLabel="Volver" isBusy={pedir.isPending} error={pedir.error?.message} onCancel={() => setPreguntar(false)} onConfirm={() => pedir.mutate()} />}
      </>
    );
  }
  return <p className="ve-historial is-gris"><Lock size={24} aria-hidden="true" /><span><b>{acceso === 'RECHAZADA' ? 'No quiso mostrar su historial' : 'Sin historial'}</b><small>{acceso === 'RECHAZADA' ? 'Pregúntale por las mantenciones en el chat' : 'Este aviso no lo muestra'}</small></span></p>;
}

function OfertasDelAviso({ venta: v }) {
  const r = v.resumen;
  const navigate = useNavigate();
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['ventas', 'ofertas', 'aviso', r.id], queryFn: () => ofertasRecibidasDeVenta(r.id) });
  const { pedir, dialogo } = useDecidir();
  const aviso = { id: r.id, titulo: r.titulo, precio: r.precio, estado: r.estado };
  return (
    <section className="vp-caja">
      <h3><HandCoins size={21} aria-hidden="true" /> Ofertas{data?.length > 0 && ` (${data.length})`}</h3>
      {isPending ? <Cargando filas={1} /> : isError ? <ErrorVista onReintentar={refetch} /> : !data.length ? <p className="ve-nota">Aún no te hacen ofertas. Son privadas: solo las verán tú y quien la haga.</p> : data.map((oferta) => <FichaRecibida key={oferta.id} oferta={oferta} aviso={aviso} conAviso={false} onDecidir={pedir} onVerFicha={(oferta) => navigate(offerGaragePath(oferta))} onChat={() => navigate(`${profilePath(r.vendedorTipo === 'AUTOMOTORA' ? 'bandeja' : 'mis_ventas')}?ver=chats`)} />)}
      {dialogo}
    </section>
  );
}

function consejoDueno(v, m) {
  const r = v.resumen;
  if (r.estado === 'VENDIDO') return { texto: 'Lo vendiste, ¡felicitaciones! Si aún no lo haces, entrégale el historial a su nuevo dueño desde el Garage.' };
  if (r.estado === 'PAUSADO') return { texto: 'Tu aviso está pausado: nadie más lo ve. Actívalo cuando quieras seguir vendiendo.', tono: 'ambar' };
  if (m?.ofertasActivas > 0) return { texto: `Tienes ${plural(m.ofertasActivas, 'oferta')} por responder${m.mejorOferta ? `. La mejor es de ${precioTexto(m.mejorOferta)}` : ''}.`, ir: 'ofertas', boton: 'Ver ofertas' };
  if (m?.preguntasSinResponder > 0) return { texto: `Hay ${plural(m.preguntasSinResponder, 'pregunta')} sin responder. Quien contesta rápido vende antes.`, ir: 'preguntas', boton: 'Responder' };
  if (!v.fotos.length) return { texto: 'Tu aviso usa una foto de referencia. Con fotos tuyas la gente confía más.', editar: true, boton: 'Agregar fotos' };
  if (v.valor?.posicion === 'SOBRE') return { texto: `Tu precio está ${Math.abs(v.valor.diferenciaPct ?? 0)}% sobre el promedio. Si no te escriben, prueba bajarlo un poco.`, editar: true, boton: 'Cambiar precio' };
  return { texto: 'Tu aviso va bien. Compártelo con tus conocidos para que lo vea más gente.' };
}
function consejoComprador(v) {
  const r = v.resumen;
  const m = v.mecanica;
  if (r.estado === 'VENDIDO') return { texto: 'Este auto ya se vendió. Hay más esperándote.' };
  const atender = m?.sistemas?.filter((s) => s.estado === 'POR_ATENDER').map((s) => s.nombre.toLowerCase()) || [];
  if (atender.length) return { texto: `Pregunta por ${atender.slice(0, 2).join(' y ')}: según su historial, le toca mantención. Te sirve para conversar el precio.`, tono: 'ambar' };
  if (v.valor?.posicion === 'BAJO') return { texto: `Está ${Math.abs(v.valor.diferenciaPct ?? 0)}% bajo el promedio. Pregunta por qué lo vende y hazlo revisar antes de decidir.` };
  if (v.valor?.posicion === 'SOBRE') return { texto: `Pide ${Math.abs(v.valor.diferenciaPct ?? 0)}% más que el promedio. ${r.modalidad === 'OFERTAS' ? 'Puedes hacerle una oferta.' : 'Mira si su estado lo justifica.'}` };
  if (m?.salud == null) return { texto: 'Su dueño aún no anota mantenciones. Pide las boletas y hazlo revisar por un mecánico antes de comprar.' };
  return { texto: 'Míralo de día, pruébalo y hazlo revisar por un mecánico. Nunca pagues por adelantado para reservarlo.' };
}

/** Un auto a la venta: fotos, precio, cómo está y cómo contactar a quien lo vende; a su dueño, además, cómo le va. */
export default function AvisoVehiculo({ id }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const ventaId = Number(id);
  const { data: v, isPending, isError, error, refetch } = useQuery({ queryKey: ['ventas', 'aviso', ventaId], queryFn: () => obtenerVenta(ventaId), retry: 1 });
  const r = v?.resumen;
  const { data: m } = useQuery({ queryKey: ['ventas', 'metricas', ventaId], queryFn: () => metricasDeVenta(ventaId), enabled: Boolean(r?.propio) });
  const [ventana, setVentana] = useState(null); // 'editar' | 'reportar' | 'compartido'
  const refrescar = useRefrescarVentas();
  const acciones = useAccionesAviso({ alEliminar: () => navigate(profilePath(r?.vendedorTipo === 'AUTOMOTORA' ? 'flota' : 'mis_ventas')) });

  const irA = (seccion) => document.getElementById(`ve-${seccion}`)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  const seccion = params.get('seccion');
  const chat = params.get('chat');
  const cargado = Boolean(v);
  const contada = useRef(false);
  useEffect(() => {
    if (!cargado || r.propio || r.estado !== 'ACTIVO' || contada.current) return;
    contada.current = true;
    registrarVisitaDeVenta(ventaId);
  }, [cargado]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!cargado || !['ofertas', 'preguntas'].includes(seccion)) return undefined;
    const espera = setTimeout(() => irA(seccion), 450);
    return () => clearTimeout(espera);
  }, [cargado, seccion]);

  const volver = <button type="button" className="vp-boton is-suave" onClick={() => navigate(ROUTES.vehicles)}><ArrowLeft size={18} aria-hidden="true" /> Ver todos los autos</button>;
  if (isPending) return <VistaPerfil perfil="comunidad" vista="vehiculos" accion={volver}><Cargando texto="Abriendo el aviso…" /></VistaPerfil>;
  if (isError) return <VistaPerfil perfil="comunidad" vista="vehiculos" accion={volver}><ErrorVista titulo="No pudimos abrir este aviso" onReintentar={refetch}>{error.message}</ErrorVista></VistaPerfil>;

  const automotora = r.vendedorTipo === 'AUTOMOTORA';
  const activo = r.estado === 'ACTIVO';
  const vendido = r.estado === 'VENDIDO';
  const conOfertas = r.modalidad === 'OFERTAS';
  const bajo = r.precio != null && r.precioAnterior > r.precio;
  const nombre = [v.marca, v.modelo].filter(Boolean).join(' ') || r.titulo;
  const vendedor = v.vendedorInfo?.nombre || r.vendedor.nombre;
  const conChat = !r.propio && v.chatDisponible && (activo || v.conversacionId);
  const telefono = v.contactoTelefono?.replace(/[^\d+]/g, '');
  const contactable = !r.propio && activo;
  const saludo = `Hola, vi tu ${r.titulo} en RepuesTop${enPrecio(r.precio)}. ¿Sigue disponible?`;
  const abrirChat = (conversacion) => setParams((p) => { p.set('chat', conversacion || 'nuevo'); return p; });
  const cerrarChat = () => { setParams((p) => { p.delete('chat'); return p; }, { replace: true }); refrescar(); };
  const compartir = async () => {
    const url = `${window.location.origin}/comunidad/vehiculos/${r.id}`;
    try {
      if (navigator.share) await navigator.share({ title: r.titulo, text: `${r.titulo}${enPrecio(r.precio)}`, url });
      else { await navigator.clipboard.writeText(url); setVentana('compartido'); }
    } catch { /* se cerró sin compartir */ }
  };
  const base = r.propio ? consejoDueno(v, m) : consejoComprador(v);
  const consejo = { ...base, alTocar: () => (base.editar ? setVentana('editar') : irA(base.ir)) };
  const rapidos = [[Gauge, 'Kilómetros', kmTexto(r.km)], [CalendarDays, 'Año', r.anio], [Fuel, 'Combustible', mayuscula(r.combustible)], [Cog, 'Caja', mayuscula(v.transmision)], [MapPin, 'Ubicación', v.ubicacion || r.comuna]].filter(([, , valor]) => valor);

  return (
    <VistaPerfil perfil="comunidad" vista="vehiculos" icono={CarFront} titulo={`${nombre}${r.anio ? ` ${r.anio}` : ''}`} bajada={[mayuscula(v.carroceria), v.version, mayuscula(v.color)].filter(Boolean).join(' · ')} consejo={consejo} accion={volver} className="ve-vista-aviso">
      {acciones.dialogo}
      {vendido && <Aviso tono="verde" icono={CheckCheck} titulo="Este auto ya se vendió">El aviso queda solo como historial.</Aviso>}
      {ventana === 'compartido' && <Aviso tono="verde" icono={CheckCircle2} titulo="Enlace copiado" accion={<button type="button" className="vp-enlace" onClick={() => setVentana(null)}>Listo</button>}>Pégalo donde quieras compartirlo.</Aviso>}

      {r.propio && m && (
        <Contadores etiqueta="Cómo va tu aviso" items={[
          { id: 'vistas', valor: <CifraViva valor={m.vistas} />, texto: m.vistas === 1 ? 'vista' : 'vistas', icono: Eye, tono: 'azul', detalle: `${m.vistas7d} esta semana` },
          { id: 'guardados', valor: <CifraViva valor={m.favoritos} />, texto: m.favoritos === 1 ? 'lo guardó' : 'lo guardaron', icono: Heart, tono: 'rojo' },
          conOfertas && { id: 'ofertas', valor: <CifraViva valor={m.ofertasActivas} />, texto: 'ofertas por responder', icono: HandCoins, tono: m.ofertasActivas ? 'ambar' : 'gris', detalle: m.mejorOferta ? `La mejor: ${precioTexto(m.mejorOferta)}` : undefined, alTocar: () => irA('ofertas') },
          automotora && { id: 'preguntas', valor: <CifraViva valor={m.preguntasSinResponder} />, texto: 'preguntas sin responder', icono: MessageCircleQuestion, tono: m.preguntasSinResponder ? 'ambar' : 'gris', alTocar: () => irA('preguntas') },
          { id: 'mensajes', valor: <CifraViva valor={m.mensajesSinLeer} />, texto: 'mensajes sin leer', icono: MessagesSquare, tono: m.mensajesSinLeer ? 'rojo' : 'gris', alTocar: () => navigate(`${profilePath(automotora ? 'bandeja' : 'mis_ventas')}?ver=chats`) },
          { id: 'dias', valor: diasPublicadoTexto(m.diasPublicado), texto: vendido ? 'tardó en venderse' : 'publicado', icono: CalendarDays, tono: 'morado' },
        ]} />
      )}

      <div className="ve-aviso">
        <Galeria venta={v}>
          <div className="ve-galeria-acciones">
            {!r.propio && <Corazon key={r.favorito} venta={r} className="is-fijo" />}
            {activo && <button type="button" className="ve-corazon is-fijo" onClick={compartir} aria-label="Compartir"><Share2 size={20} aria-hidden="true" /></button>}
            {!r.propio && <button type="button" className="ve-corazon is-fijo" onClick={() => setVentana('reportar')} aria-label="Reportar este aviso"><Flag size={19} aria-hidden="true" /></button>}
          </div>
        </Galeria>

        <aside className="ve-lado">
          <section className="vp-caja ve-compra">
            <div className="ve-sellos"><SelloPrecio posicion={v.valor?.posicion} />{(r.propio || !activo) && <EstadoAviso estado={r.estado} />}{bajo && <Estado tono="verde">Bajó de precio</Estado>}{v.papelesRevisados && <Estado tono="verde" icono={ShieldCheck}>Papeles revisados · {fechaCorta(v.papelesRevisados)}</Estado>}</div>
            <div className="ve-precio is-grande"><strong>{precioAvisoTexto(r.precio)}</strong>{bajo && <s>{precioTexto(r.precioAnterior)}</s>}<small>{vendido ? 'Lo que pedía' : r.precio == null ? 'Propón tú el precio' : conOfertas ? 'Precio conversable' : 'Precio fijo'}</small></div>

            {r.propio ? (
              <div className="ve-botonera">
                {!vendido && <button type="button" className="vp-boton" onClick={() => setVentana('editar')}><Pencil size={18} aria-hidden="true" /> Editar aviso</button>}
                {activo && <button type="button" className="vp-boton is-suave" disabled={acciones.ocupado === r.id} onClick={() => acciones.hacer(r.id, 'PAUSADO')}><PauseCircle size={18} aria-hidden="true" /> Pausar</button>}
                {r.estado === 'PAUSADO' && <button type="button" className="vp-boton is-suave" disabled={acciones.ocupado === r.id} onClick={() => acciones.hacer(r.id, 'ACTIVO')}><PlayCircle size={18} aria-hidden="true" /> Activar</button>}
                {!vendido && <button type="button" className="vp-boton is-verde" onClick={() => acciones.hacer(r.id, 'VENDIDO')}><Tag size={18} aria-hidden="true" /> Ya lo vendí</button>}
                <button type="button" className="vp-boton is-suave" onClick={() => navigate(garagePath(r.garageVehiculoId))}><FileText size={18} aria-hidden="true" /> Ver su historial</button>
                {v.valor?.retoma > 0 && !vendido && <p className="ve-nota">Una automotora te daría cerca de {precioTexto(v.valor.retoma)} en parte de pago. Solo tú ves esto.</p>}
                <button type="button" className="vp-enlace is-peligro" onClick={() => acciones.hacer(r.id, 'ELIMINAR')}><Trash2 size={17} aria-hidden="true" /> Eliminar aviso</button>
              </div>
            ) : (
              <div className="ve-botonera">
                {conChat && <button type="button" className="vp-boton" onClick={() => abrirChat(v.conversacionId)}><MessagesSquare size={19} aria-hidden="true" /> {v.conversacionId ? 'Seguir conversando' : 'Conversar'}{v.mensajesSinLeer > 0 && <b className="is-rojo">{v.mensajesSinLeer}</b>}</button>}
                {activo && conOfertas && <button type="button" className="vp-boton is-suave" onClick={() => irA('ofertas')}><HandCoins size={19} aria-hidden="true" /> Hacer una oferta</button>}
                {contactable && telefono && <div className="ve-contacto"><a className="vp-boton is-suave" href={`tel:${telefono}`}><Phone size={18} aria-hidden="true" /> Llamar</a><a className="vp-boton is-suave" href={`https://wa.me/${telefono.replace(/\D/g, '').replace(/^(?=9\d{8}$)/, '56')}?text=${encodeURIComponent(saludo)}`} target="_blank" rel="noreferrer">WhatsApp</a>{v.contactoEmail && <a className="vp-boton is-suave" href={`mailto:${v.contactoEmail}?subject=${encodeURIComponent(`${r.titulo} en RepuesTop`)}&body=${encodeURIComponent(saludo)}`}><Mail size={18} aria-hidden="true" /> Correo</a>}</div>}
              </div>
            )}
          </section>

          {contactable && <AccesoInforme auto={{ ventaId: r.id }} precio={v.informeLegal?.precio} />}
          {!r.propio && (
            <button type="button" className={`ve-vendedor ${automotora ? 'is-automotora' : ''}`} onClick={() => navigate(personPath(r.vendedor.usuarioId))}>
              <Cara autor={{ ...r.vendedor, nombre: vendedor, fotoUrl: v.vendedorInfo?.logoUrl || r.vendedor.fotoUrl }} tamano={54} />
              <span><small>{automotora ? 'Lo vende una automotora' : 'Lo vende su dueño'}</small><b>{vendedor}{v.vendedorInfo?.verificado && <BadgeCheck size={17} aria-label="Verificada" />}</b><small>{[v.vendedorInfo?.comuna, v.vendedorInfo?.avisosActivos > 1 && plural(v.vendedorInfo.avisosActivos, 'auto en venta', 'autos en venta')].filter(Boolean).join(' · ')}</small></span><ChevronRight size={20} aria-hidden="true" />
            </button>
          )}
          {!r.propio && <Historial venta={v} />}
        </aside>

        <div className="ve-cuerpo">
          <ul className="ve-rapidos">{rapidos.map(([Icono, titulo, valor]) => <li key={titulo}><i><Icono size={21} aria-hidden="true" /></i><span><b>{valor}</b><small>{titulo}</small></span></li>)}</ul>
          {v.descripcion && <section className="vp-caja"><h3>Lo que cuenta quien lo vende</h3><p className="ve-descripcion">{v.descripcion}</p></section>}
          {r.precio != null && <section className="vp-caja"><h3><Scale size={21} aria-hidden="true" /> ¿Está bien el precio?</h3><MedidorPrecio precio={r.precio} valor={v.valor} posicion={v.valor?.posicion} diferencia={v.valor?.diferenciaPct} tipo={r.vendedorTipo} /></section>}
          {v.mecanica && <Mecanica mecanica={v.mecanica} />}
          <Informacion venta={v} />
          {conOfertas && (r.propio || activo) && (
            <div id="ve-ofertas" className="ve-ancla">{r.propio ? <OfertasDelAviso venta={v} /> : <section className="vp-caja"><h3><HandCoins size={21} aria-hidden="true" /> Tu oferta</h3><MiOferta ventaId={r.id} precio={r.precio} quienVende={automotora ? 'la automotora' : 'quien vende'} onChat={abrirChat} /></section>}</div>
          )}
          <div id="ve-preguntas" className="ve-ancla"><Preguntas ventaId={r.id} esDueno={r.propio} deAutomotora={automotora} /></div>
          {v.informeLegal?.estado === 'PROXIMAMENTE' && (
            <details className="vp-caja ve-legal"><summary><ShieldCheck size={21} aria-hidden="true" /><span><b>Situación legal</b><small>Lo que podrás revisar antes de comprar</small></span><Estado tono="morado">Muy pronto</Estado></summary><ul>{v.informeLegal.incluye.map((x) => <li key={x}>{x}</li>)}</ul><p className="ve-nota">Mientras tanto, pide el certificado de anotaciones vigentes en el Registro Civil.</p></details>
          )}
        </div>
      </div>

      {chat && (chat !== 'nuevo' || !r.propio) && <HojaChat {...(chat === 'nuevo' ? { ventaId: r.id } : { id: Number(chat) })} onCerrar={cerrarChat} />}
      {ventana === 'editar' && <PublicarVehiculo ventaId={r.id} onCerrar={() => setVentana(null)} onListo={() => setVentana(null)} />}
      {ventana === 'reportar' && <Reportar tipo="COMUNIDAD_VENTA" id={r.id} titulo={r.titulo} onCerrar={() => setVentana(null)} />}
    </VistaPerfil>
  );
}
