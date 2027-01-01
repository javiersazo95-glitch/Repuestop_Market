import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ROUTES, garagePath, personPath, profilePath } from '../../../routes/paths';
import { resolveMediaUrl } from '../../../services/api';
import { metricasDeVenta, obtenerVenta, pedirAccesoInforme, registrarVisitaDeVenta } from '../../../services/ventasApi';
import { diasPublicadoTexto } from '../../../utils/automotora';
import { fechaCorta } from '../../../utils/garage/documentacion';
import { enPrecio, kmTexto, precioAvisoTexto, precioTexto } from '../../../utils/ventas';
import FotoAuto from '../../garage/FotoAuto';
import AccesoInforme from '../../informes/AccesoInforme';
import Candado from '../../planes/Candado';
import ConsultasGarage from '../../planes/ConsultasGarage';
import PublicarVehiculo from '../../ventas/PublicarVehiculo';
import { useAccionesAviso } from '../../ventas/acciones';
import useVerGarage from '../../ventas/useVerGarage';
import { Reportar, mayuscula, useFavorito, useRefrescarVentas } from '../../ventas/comun';
import { Aviso as Nota, Boton, Cargando, Confirmar, Estado, Fallo, Ico, PantallaApp, Tocable, Txt } from '../ui';
import PantallaChat from './Chats';
import Comentarios from './Comentarios';
import Ofertas, { rutaMensajes } from './Ofertas';
import { BuenPrecio, Encabezado, Pregunta, SelloPrecio } from './piezas';

const FILAS = 6;
const ICONO_FICHA = {
  puertas: 'm:car-door', asientos: 'm:car-seat', pasajeros: 'm:account-group-outline', cilindrada: 'm:engine-outline', potencia: 'm:lightning-bolt-outline', cilindros: 'm:engine-outline', válvulas: 'm:engine-outline', 'tipo de vehículo': 'm:car-info',
  categoría: 'm:shape-outline', 'mes de revisión técnica': 'm:calendar-check-outline', origen: 'm:earth', 'país de origen': 'm:earth', 'país de la marca': 'm:earth', fabricante: 'm:factory', peso: 'm:weight',
};
const TONOS_FICHA = ['azul', 'teal', 'celeste', 'verde', 'dorado', 'grafito', 'ambar', 'rosa', 'naranja'];

function Corazon({ venta }) {
  const [marcado, alternar] = useFavorito(venta);
  return <button type="button" className={marcado ? 'es-mio' : ''} aria-pressed={marcado} aria-label={marcado ? 'Quitar de favoritos' : 'Guardar en favoritos'} onClick={alternar}><Ico n={marcado ? 'heart' : 'heart-outline'} s={20} /></button>;
}

/** Las fotos a todo el ancho, con sus miniaturas. Sin fotos, la imagen del Garage rotulada como referencial. */
function Galeria({ venta: v, children }) {
  const [actual, setActual] = useState(0);
  const tira = useRef(null);
  const { fotos } = v;
  const ir = (i) => tira.current?.scrollTo({ left: i * tira.current.clientWidth, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  return (
    <section className="av-galeria" aria-label="Fotos">
      <div className="av-galeria-caja">
        {fotos.length ? <div ref={tira} className="av-galeria-tira" tabIndex={fotos.length > 1 ? 0 : undefined} onScroll={(e) => setActual(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>{fotos.map((foto, i) => <img key={foto} src={resolveMediaUrl(foto)} alt={`${v.resumen.titulo}, foto ${i + 1} de ${fotos.length}`} loading={i ? 'lazy' : undefined} referrerPolicy="no-referrer" />)}</div>
          : <div className="av-galeria-ref"><span className="av-foto"><FotoAuto auto={{ ...v.resumen, carroceria: v.carroceria, color: v.color }} perezosa={false} /></span><Txt v="overline" c="muted"><Ico n="information-circle-outline" s={16} /> Imagen referencial del Garage</Txt></div>}
        <div className="av-galeria-botones">{children}</div>
        {fotos.length > 1 && (
          <>
            {actual > 0 && <button type="button" className="av-flecha es-antes" aria-label="Foto anterior" onClick={() => ir(actual - 1)}><Ico n="chevron-back" s={20} /></button>}
            {actual < fotos.length - 1 && <button type="button" className="av-flecha es-despues" aria-label="Foto siguiente" onClick={() => ir(actual + 1)}><Ico n="chevron-forward" s={20} /></button>}
            <span className="av-cuenta"><Ico n="images-outline" s={16} /><Txt v="label" c="inverse">{actual + 1} / {fotos.length}</Txt></span>
          </>
        )}
      </div>
      {fotos.length > 1 && <div className="av-miniaturas">{fotos.map((foto, i) => <button key={foto} type="button" aria-label={`Ver foto ${i + 1}`} aria-current={i === actual || undefined} onClick={() => ir(i)}><img src={resolveMediaUrl(foto)} alt="" loading="lazy" referrerPolicy="no-referrer" /></button>)}</div>}
    </section>
  );
}

const Metrica = ({ icono, tono, valor, texto, lleno, ...resto }) => { const Caja = resto.onClick || resto.to ? Tocable : 'span'; return <Caja {...resto} className={`av-metrica av-${tono} ${lleno ? 'es-lleno' : ''}`}><Ico n={icono} s={16} /><Txt v="label">{valor}</Txt><Txt v="overline">{texto}</Txt></Caja>; };

/** Cómo le va al aviso, solo para su dueño; lo que espera respuesta lleva a donde se atiende. */
function Rendimiento({ m, automotora, vendido, irA }) {
  const n = (valor) => valor.toLocaleString('es-CL');
  return (
    <section className="ap-carta av-carta">
      <Encabezado icono="m:chart-line" tono="celeste" titulo="Cómo va tu aviso" bajada={`${n(m.vistas7d)} visualizaciones en los últimos 7 días. Solo tú ves esto.`} />
      <div className="av-metricas">
        <Metrica icono="m:eye-outline" tono="azul" valor={n(m.vistas)} texto={m.vistas === 1 ? 'vista' : 'vistas'} />
        <Metrica icono="m:calendar-clock-outline" tono="grafito" valor={diasPublicadoTexto(m.diasPublicado)} texto={vendido ? 'en venderse' : 'publicado'} />
        {m.favoritos > 0 && <Metrica icono="m:heart-outline" tono="rosa" valor={m.favoritos} texto={m.favoritos === 1 ? 'guardado' : 'guardados'} />}
        {automotora && m.preguntasSinResponder > 0 && <Metrica lleno icono="m:comment-question-outline" tono="naranja" valor={m.preguntasSinResponder} texto="sin responder" onClick={() => irA('preguntas')} />}
        {m.ofertasActivas > 0 && <Metrica lleno icono="m:hand-coin-outline" tono="rosa" valor={m.ofertasActivas} texto={m.ofertasActivas === 1 ? 'oferta' : 'ofertas'} onClick={() => irA('ofertas')} />}
        {m.mensajesSinLeer > 0 && <Metrica lleno icono="m:message-text-outline" tono="teal" valor={m.mensajesSinLeer} texto={m.mensajesSinLeer === 1 ? 'mensaje' : 'mensajes'} to={rutaMensajes(automotora)} />}
      </div>
    </section>
  );
}

function Acceso({ icono, tono, titulo, texto, clave, to, onClick }) {
  const activo = to || onClick;
  const Caja = activo ? Tocable : 'div';
  return <Caja className={`av-acceso es-${tono}`} {...(activo ? { to, onClick } : {})}><span><i><Ico n={icono} s={20} /></i>{clave && <Candado clave={clave} />}{activo && <Ico n="chevron-forward" s={16} c="var(--marino)" />}</span><Txt v="strong" l={1} className="av-marino">{titulo}</Txt><Txt v="caption" c="muted" l={2}>{texto}</Txt></Caja>;
}

/** El Garage y el informe, lado a lado: los dos cambian según el acceso que dio el dueño. */
function GarageEInforme({ venta: v }) {
  const refrescar = useRefrescarVentas();
  const [preguntar, setPreguntar] = useState(false);
  const pedir = useMutation({ mutationFn: () => pedirAccesoInforme(v.resumen.id), onSuccess: () => { setPreguntar(false); return refrescar(); } });
  const acceso = v.mecanica ? v.acceso : 'NO_DISPONIBLE';
  const { permiso, abrir, descuenta } = useVerGarage(v);
  const seAbre = acceso === 'ABIERTO' || acceso === 'CON_PERMISO';
  const abierto = { garage: ['m:garage-open-variant', 'verde', 'Garage abierto', 'Revisa su historial y mantenimientos'], informe: ['azul', 'Previsualízalo o descárgalo en PDF'] };
  const { garage, informe } = {
    NO_DISPONIBLE: { garage: ['m:garage-variant', 'gris', 'Sin Garage', 'Este aviso ya no muestra su historial'], informe: ['gris', 'No disponible para este aviso'] },
    PROPIO: { garage: ['m:garage-open-variant', 'verde', 'Tu Garage', 'Revisa tu historial y mantenimientos', garagePath(v.resumen.garageVehiculoId)], informe: ['azul', 'Quien compre podrá verlo y descargarlo en PDF'] },
    ABIERTO: abierto, CON_PERMISO: abierto,
    EN_REVISION: { garage: ['m:garage-variant', 'ojo', 'Acceso solicitado', 'Te avisamos cuando el dueño responda'], informe: ['gris', 'Lo verás cuando el dueño dé acceso'] },
    RECHAZADA: { garage: ['m:garage-lock', 'gris', 'Garage privado', 'El dueño no dio acceso por ahora'], informe: ['gris', 'No disponible para este aviso'] },
  }[acceso] || { garage: ['m:garage-lock', 'ojo', 'Garage privado', 'Pide acceso a su historial'], informe: ['azul', 'Pide acceso al Garage para verlo'] };
  const alTocar = seAbre ? abrir : acceso === 'CERRADO' ? () => setPreguntar(true) : undefined;
  const clave = seAbre ? permiso : undefined;
  return (
    <>
    {seAbre && <ConsultasGarage descuenta={descuenta} />}
    <div className="av-accesos">
      <Acceso icono={garage[0]} tono={garage[1]} titulo={garage[2]} texto={garage[3]} clave={clave} to={garage[4]} onClick={alTocar} />
      <Acceso icono="m:file-document-outline" tono={informe[0]} titulo="Informe del auto" texto={informe[1]} clave={clave} onClick={alTocar} />
      {preguntar && <Confirmar icono="key-outline" titulo="¿Pedir acceso al Garage?" texto="Le avisamos al dueño en la app y por correo. Si acepta, verás su historial completo." confirmar="Pedir acceso" ocupado={pedir.isPending} error={pedir.error?.message} onCerrar={() => setPreguntar(false)} onConfirmar={() => pedir.mutate()} />}
    </div>
    </>
  );
}

function Informacion({ venta: v }) {
  const [todo, setTodo] = useState(false);
  const propias = [
    ['m:car-outline', 'Marca', v.marca, 'azul'], ['m:car-side', 'Modelo', v.modelo, 'celeste'], ['m:tag-outline', 'Versión', v.version, 'dorado'], ['m:calendar-month-outline', 'Año', v.resumen.anio, 'verde'],
    ['m:engine-outline', 'Motor', v.motor, 'grafito'], ['m:car-traction-control', 'Tracción', v.traccion, 'ambar'], ['m:palette-outline', 'Color', v.color, 'rosa'], ['m:map-marker-outline', 'Ubicación', v.ubicacion, 'naranja'],
  ].filter(([, , valor]) => valor);
  const ya = new Set([...propias.map(([, t]) => t), 'Kilometraje', 'Transmisión', 'Combustible', 'Carrocería'].map((t) => t.toLowerCase()));
  const extra = (v.fichaTecnica || []).filter((d) => d.valor && !ya.has(d.etiqueta.toLowerCase())).map((d, i) => [ICONO_FICHA[d.etiqueta.toLowerCase()] || 'm:information-outline', d.etiqueta, d.valor, TONOS_FICHA[i % TONOS_FICHA.length]]);
  const filas = [...propias, ...extra];
  const ocultas = filas.length - FILAS;
  if (!filas.length && !v.equipamiento.length) return null;
  return (
    <section className="ap-carta av-carta">
      <Encabezado icono="m:clipboard-text-outline" titulo="Información del vehículo" />
      <dl className="av-filas">{(todo ? filas : filas.slice(0, FILAS)).map(([icono, titulo, valor, tono]) => <div key={titulo} className={`av-${tono}`}><Ico n={icono} s={20} /><Txt v="strong" as="dt" l={1}>{titulo}</Txt><Txt v="label" w={700} as="dd">{valor}</Txt></div>)}</dl>
      {ocultas > 0 && <button type="button" className="av-ver-mas" aria-expanded={todo} onClick={() => setTodo(!todo)}>{todo ? 'Ver menos' : `Ver más (${ocultas})`} <Ico n={todo ? 'chevron-up' : 'chevron-down'} s={16} /></button>}
      {v.equipamiento.length > 0 && <div className="av-equipo"><Txt v="strong" as="h3">Equipamiento</Txt><ul>{v.equipamiento.map((e) => <li key={e} className="av-verde"><Ico n="checkmark-circle" s={12} /><Txt v="label" w={700}>{e}</Txt></li>)}</ul></div>}
    </section>
  );
}

/** Botones en fila, cada uno con su color. `botones`: { icono, texto, tono, href, alTocar, ocupado }. */
const Acciones = ({ botones }) => <div className="av-acciones">{botones.filter(Boolean).map((b) => <Tocable key={b.texto} className={`av-${b.tono}`} {...(b.href ? { href: b.href, target: b.href.startsWith('http') ? '_blank' : undefined, rel: 'noreferrer' } : { onClick: b.alTocar, disabled: b.ocupado, 'aria-busy': b.ocupado || undefined })}><i><Ico n={b.icono} s={20} /></i><Txt v="label" w={700} l={1}>{b.texto}</Txt></Tocable>)}</div>;

/** El aviso de un auto (`app/comunidad/venta/[id].tsx`). `?chat=` abre la conversación y `?seccion=ofertas|preguntas` baja a esa parte. */
export default function Aviso({ id }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const ventaId = Number(id);
  const { data: v, isError, error, refetch } = useQuery({ queryKey: ['ventas', 'aviso', ventaId], queryFn: () => obtenerVenta(ventaId), retry: 1 });
  const r = v?.resumen;
  const { data: m } = useQuery({ queryKey: ['ventas', 'metricas', ventaId], queryFn: () => metricasDeVenta(ventaId), enabled: Boolean(r?.propio) });
  const [ventana, setVentana] = useState(null); // 'editar' | 'reportar' | 'compartido'
  const refrescar = useRefrescarVentas();
  const acciones = useAccionesAviso({ Pregunta, alEliminar: () => navigate(profilePath(r?.vendedorTipo === 'AUTOMOTORA' ? 'flota' : 'mis_ventas'), { replace: true }) });

  const irA = (seccion) => document.getElementById(`av-${seccion}`)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  const seccion = params.get('seccion');
  const chat = params.get('chat');
  const cargado = Boolean(v);
  const contada = useRef(null);
  useEffect(() => {
    if (!cargado || r.propio || r.estado !== 'ACTIVO' || contada.current === ventaId) return;
    contada.current = ventaId;
    registrarVisitaDeVenta(ventaId);
  }, [cargado, ventaId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!cargado || chat || !['ofertas', 'preguntas'].includes(seccion)) return undefined;
    const espera = setTimeout(() => irA(seccion), 450);
    return () => clearTimeout(espera);
  }, [cargado, seccion, chat]);

  const cerrarChat = () => { setParams((p) => { p.delete('chat'); return p; }, { replace: true }); refrescar(); };
  if (chat && (chat !== 'nuevo' || (r && !r.propio))) return <PantallaChat key={chat} {...(chat === 'nuevo' ? { ventaId } : { id: Number(chat) })} onVolver={cerrarChat} />;
  if (!v) return <PantallaApp titulo="Auto a la venta" volver={ROUTES.vehicles}>{isError ? <Fallo titulo="No pudimos abrir el aviso" onReintentar={refetch}>{error.message}</Fallo> : <Cargando filas={4} alto={150} />}</PantallaApp>;

  const automotora = r.vendedorTipo === 'AUTOMOTORA';
  const activo = r.estado === 'ACTIVO';
  const vendido = r.estado === 'VENDIDO';
  const conOfertas = r.modalidad === 'OFERTAS';
  const bajo = r.precio != null && r.precioAnterior > r.precio;
  const titulo = [v.marca, v.modelo].filter(Boolean).join(' ') || r.titulo;
  const vendedor = v.vendedorInfo?.nombre ?? r.vendedor.nombre;
  const conChat = !r.propio && v.chatDisponible && (activo || v.conversacionId);
  const telefono = v.contactoTelefono?.replace(/[^\d+]/g, '');
  const contactable = !r.propio && activo && telefono;
  const saludo = `Hola, vi tu ${r.titulo} en RepuesTop${enPrecio(r.precio)}. ¿Sigue disponible?`;
  const ocupado = acciones.ocupado === r.id;
  const abrirChat = (conversacion) => setParams((p) => { p.set('chat', conversacion || 'nuevo'); return p; });
  const compartir = async () => {
    const url = `${window.location.origin}/comunidad/vehiculos/${r.id}`;
    try {
      if (navigator.share) await navigator.share({ title: r.titulo, text: `${r.titulo}${enPrecio(r.precio)}`, url });
      else { await navigator.clipboard.writeText(url); setVentana('compartido'); }
    } catch { /* se cerró sin compartir */ }
  };
  const rapidos = [['m:speedometer', 'Kilometraje', kmTexto(r.km), 'azul'], ['m:car-shift-pattern', 'Transmisión', v.transmision, 'teal'], ['m:gas-station-outline', 'Combustible', r.combustible, 'naranja'], ['m:car-outline', 'Carrocería', v.carroceria, 'rosa']].filter(([, , valor]) => valor);
  const tipo = <Ico n={automotora ? 'm:storefront-outline' : 'm:account-outline'} s={20} />;

  return (
    <PantallaApp titulo="Auto a la venta" volver={ROUTES.vehicles} className="av-detalle">
      <Galeria key={r.id} venta={v}>
        <button type="button" aria-label="Compartir aviso" onClick={compartir}><Ico n="share-social-outline" s={20} /></button>
        {!r.propio && <button type="button" aria-label="Reportar publicación" onClick={() => setVentana('reportar')}><Ico n="flag-outline" s={20} /></button>}
        {!r.propio && <Corazon key={r.favorito} venta={r} />}
      </Galeria>
      {acciones.dialogo}
      {ventana === 'compartido' && <Nota tono="green" icono="checkmark-circle" titulo="Enlace copiado" accion={<button type="button" className="ap-enlace" onClick={() => setVentana(null)}>Listo</button>}>Pégalo donde quieras compartirlo.</Nota>}

      <header className="av-titular"><div><Txt v="h1" as="h2" className="av-marino">{titulo}</Txt><Txt c="muted" as="p">{[v.carroceria, v.motor, r.combustible, r.anio].filter(Boolean).join('  •  ')}</Txt></div>
        {r.propio ? <span className="av-pildora">{tipo} Tu aviso</span> : <Tocable to={personPath(r.vendedor.usuarioId)} className="av-pildora" aria-label={`Ver perfil de ${vendedor}, ${automotora ? 'automotora' : 'particular'}`}>{tipo} Ver perfil <Ico n="chevron-forward" s={16} /></Tocable>}</header>
      {(bajo || !activo || v.papelesRevisados) && <div className="av-insignias">{v.papelesRevisados && <Estado chico tono="green" icono="shield-checkmark">Papeles revisados · {fechaCorta(v.papelesRevisados)}</Estado>}{bajo && <Estado chico tono="green" icono="trending-down">Bajó de precio</Estado>}{r.estado === 'PAUSADO' && <Estado chico tono="amber" icono="pause-circle-outline">{r.propio ? 'Pausado: nadie más lo ve' : 'Pausado'}</Estado>}{vendido && <Estado chico icono="checkmark-done">Vendido</Estado>}</div>}

      <section className="av-precios" aria-label="Precio">
        <div>
          <div className="av-precio"><Txt v="price" className="av-marino">{precioAvisoTexto(r.precio)}</Txt><BuenPrecio posicion={v.valor?.posicion} /></div>
          {bajo && <Txt v="caption" c="subtle" as="s">{precioTexto(r.precioAnterior)}</Txt>}
          <Txt c="muted" as="p">{conOfertas ? 'Precio conversable' : 'Precio fijo'}</Txt>
          {r.propio && v.valor?.retoma > 0 && <Txt v="caption" c="muted" as="p">Una automotora te ofrecería cerca de {precioTexto(v.valor.retoma)} en parte de pago. Solo tú ves este dato.</Txt>}
          <SelloPrecio posicion={v.valor?.posicion} />
        </div>
        {r.propio && !vendido ? <button type="button" className="av-pildora" onClick={() => setVentana('editar')}><Ico n="m:pencil-outline" s={20} /> Editar precio <Ico n="chevron-forward" s={16} /></button> : conOfertas && activo && <button type="button" className="av-pildora es-rosa" onClick={() => irA('ofertas')}><Ico n="m:tag-outline" s={20} /> Recibe ofertas <Ico n="chevron-forward" s={16} /></button>}
      </section>

      {!r.propio && activo && <AccesoInforme auto={{ ventaId: r.id }} precio={v.informeLegal?.precio} />}
      {r.propio && m && <Rendimiento m={m} automotora={automotora} vendido={vendido} irA={irA} />}
      {rapidos.length > 0 && <ul className="ap-carta av-rapidos">{rapidos.map(([icono, nombre, valor, tono]) => <li key={nombre} className={`av-${tono}`}><i><Ico n={icono} s={20} /></i><Txt v="caption" w={700} l={1}>{valor}</Txt><Txt v="overline" c="muted" l={1}>{nombre}</Txt></li>)}</ul>}
      <GarageEInforme venta={v} />
      <Informacion venta={v} />
      {v.descripcion && <section className="ap-carta av-carta"><Encabezado icono="m:text-box-edit-outline" tono="celeste" titulo="Descripción" /><Txt as="p" className="av-descripcion">{v.descripcion}</Txt></section>}

      {r.propio && !vendido && <Acciones botones={[
        { icono: 'create-outline', texto: 'Editar', tono: 'azul', alTocar: () => setVentana('editar') },
        activo ? { icono: 'pause-circle-outline', texto: 'Pausar', tono: 'ambar', ocupado, alTocar: () => acciones.hacer(r.id, 'PAUSADO') } : { icono: 'play-circle-outline', texto: 'Reactivar', tono: 'teal', ocupado, alTocar: () => acciones.hacer(r.id, 'ACTIVO') },
        { icono: 'checkmark-done-circle-outline', texto: 'Vendido', tono: 'verde', ocupado, alTocar: () => acciones.hacer(r.id, 'VENDIDO') },
      ]} />}
      {conChat && <Boton tipo={contactable ? 'tonal' : 'primario'} icono="chatbubbles-outline" onClick={() => abrirChat(v.conversacionId)}>{v.mensajesSinLeer > 0 ? `Chat con ${vendedor} (${v.mensajesSinLeer} sin leer)` : `Chatear con ${vendedor}`}</Boton>}
      {contactable && <Acciones botones={[
        { icono: 'call-outline', texto: 'Teléfono', tono: 'azul', href: `tel:${telefono}` },
        { icono: 'logo-whatsapp', texto: 'WhatsApp', tono: 'verde', href: `https://wa.me/${telefono.replace(/\D/g, '').replace(/^(?=9\d{8}$)/, '56')}?text=${encodeURIComponent(saludo)}` },
        v.contactoEmail && { icono: 'mail-outline', texto: 'Correo', tono: 'naranja', href: `mailto:${v.contactoEmail}?subject=${encodeURIComponent(`${r.titulo} en RepuesTop`)}&body=${encodeURIComponent(saludo)}` },
      ]} />}

      {conOfertas && <div id="av-ofertas"><Ofertas venta={r} onChat={abrirChat} /></div>}
      <div id="av-preguntas"><Comentarios ventaId={r.id} esDueno={r.propio} deAutomotora={automotora} /></div>
      {r.propio && <Boton tipo="plano" alto="sm" className="av-eliminar" onClick={() => acciones.hacer(r.id, 'ELIMINAR')}>Eliminar aviso</Boton>}

      {ventana === 'editar' && <PublicarVehiculo ventaId={r.id} onCerrar={() => setVentana(null)} />}
      {ventana === 'reportar' && <Reportar tipo="COMUNIDAD_VENTA" id={r.id} titulo={mayuscula(r.titulo)} onCerrar={() => setVentana(null)} />}
    </PantallaApp>
  );
}
