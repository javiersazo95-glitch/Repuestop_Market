import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { garagePath, personPath, profilePath, vehicleSalePath } from '../../../routes/paths';
import { resolveMediaUrl } from '../../../services/api';
import { cifraCorta, diasPublicadoTexto, fichaCortaFlota, selloSalud, tituloSinAnio } from '../../../utils/automotora';
import { shareLink } from '../../../utils/shareLink';
import { enPrecio, precioAvisoTexto } from '../../../utils/ventas';
import { CuposAutomotora, sinFotos } from '../../automotora/flota';
import ChipPlan from '../../planes/ChipPlan';
import TarjetaPlanes from '../../planes/TarjetaPlanes';
import { Boton, Cargando, Contador, Estado, Fallo, Ico, IconoApp, PantallaApp, Tocable, Txt } from '../ui';
import { BuscarFlota, Carta, ControlesFlota, Dato, Encabezado, EstadoSolicitud, Foto, Menu, SinCoincidencias, opcionesDeAuto, useFlota } from './comunes';

const MAX_EN_PANEL = 3;
const miles = (n) => n.toLocaleString('es-CL');

/** El local de la automotora con su foto, su nombre, su plan y el acceso a su perfil público. */
function Portada({ cuenta, foto }) {
  const [rota, setRota] = useState(null);
  return (
    <section className="am-portada">
      <span className="am-logo">{foto && rota !== foto ? <img src={foto} alt="" referrerPolicy="no-referrer" onError={() => setRota(foto)} /> : <Ico n="m:storefront" s={32} />}</span>
      <div><span><Txt v="h2" c="inverse" l={2}>{cuenta.nombreFantasia}</Txt>{cuenta.estado === 'APROBADO' && <i role="img" aria-label="Automotora verificada"><Ico n="m:check-decagram" s={20} /></i>}</span><Txt v="caption">Cuenta de automotora</Txt><ChipPlan className="am-plan" /></div>
      <Tocable to={personPath(cuenta.usuarioId)} className="am-perfil" aria-label="Ver mi perfil público"><Ico n="m:account-outline" s={16} /><Txt v="label">Mi perfil</Txt><Ico n="m:chevron-right" s={16} /></Tocable>
    </section>
  );
}

function Cifra({ icono, tono, valor, lineas, aviso, ...resto }) {
  return <Tocable className={`am-cifra am-${tono}`} aria-label={[valor, ...lineas, aviso && 'hay sin leer'].filter((x) => x || x === 0).join(' ')} {...resto}><Ico n={icono} s={24} /><Txt v="h3" as="b" w={800} className={aviso ? 'con-aviso' : ''}>{cifraCorta(valor)}</Txt>{lineas.map((l) => <Txt key={l} v="overline" c="muted">{l}</Txt>)}</Tocable>;
}

function Acceso({ dibujo, texto, bajada, cuantos, verde, ...resto }) {
  return <Tocable className={`am-acceso ${verde ? 'es-verde' : ''}`} {...resto}>{dibujo ? <IconoApp nombre={dibujo} s={40} /> : <i><Ico n="m:plus" s={24} /></i>}<Txt v="caption" w={700} l={2}>{texto}</Txt>{bajada && <Txt v="overline" c="muted">{bajada}</Txt>}<Contador n={cuantos} /></Tocable>;
}

/** Un auto de la flota: foto, ficha, precio y salud; debajo, cómo le va a su aviso y los botones del día a día. */
function TarjetaAuto({ auto, f, onCompartir }) {
  const ir = useNavigate();
  const a = auto.aviso;
  const salud = selloSalud(auto.saludPuntaje);
  const ficha = fichaCortaFlota(auto);
  const mensajes = a && (a.mensajes ?? a.mensajesSinLeer);
  const ofertas = a && (a.ofertasRecibidas ?? a.ofertasActivas);
  const cifras = a ? [
    ['m:eye-outline', 'celeste', cifraCorta(a.vistas), a.vistas === 1 ? 'Vista' : 'Vistas'],
    ['m:message-processing-outline', 'teal', cifraCorta(mensajes), mensajes === 1 ? 'Mensaje' : 'Mensajes', a.mensajesSinLeer > 0],
    ['m:tag-outline', 'naranja', ofertas, ofertas === 1 ? 'Oferta' : 'Ofertas', a.ofertasActivas > 0],
    ['m:calendar-blank-outline', 'azul', diasPublicadoTexto(a.diasPublicado), a.estado === 'VENDIDO' ? 'En venderse' : 'Publicado'],
  ] : [];
  const detalle = a && { icono: 'm:eye-outline', texto: 'Detalle', to: vehicleSalePath(a.id) };
  const botones = !a ? [
    { icono: 'm:bullhorn-outline', texto: 'Publicar', azul: true, disabled: !f.puede, onClick: () => f.publicar(auto.garageVehiculoId) },
    { icono: 'm:car-info', texto: 'Ver ficha', to: garagePath(auto.garageVehiculoId) },
  ] : a.estado === 'VENDIDO' ? [detalle] : [
    detalle,
    { icono: 'm:message-text-outline', texto: 'Mensajes', to: f.bandeja('chats') },
    { icono: 'm:tag-outline', texto: 'Ofertas', cuantos: ofertas, azul: true, to: vehicleSalePath(a.id, { seccion: 'ofertas' }) },
    // Pausado, el aviso no se ve: no hay qué compartir.
    { icono: 'm:share-variant-outline', texto: 'Compartir', disabled: a.estado !== 'ACTIVO', onClick: () => onCompartir(auto) },
  ];
  return (
    <Carta>
      <div className="am-auto">
        <Tocable to={f.verAuto(auto)} aria-label={`Ver ${a ? 'aviso' : 'ficha'} de ${auto.titulo}`}><Foto auto={auto} ancho={104} /></Tocable>
        <div>
          <div className="am-auto-nombre"><Txt v="h3" l={1} className="am-marino">{tituloSinAnio(auto.titulo, auto.anio)}</Txt><Menu titulo={auto.titulo} etiqueta={`Más acciones de ${auto.titulo}`} className="am-puntos" opciones={opcionesDeAuto(auto, f, ir, true)}><Ico n="m:dots-vertical" s={20} c="var(--gris)" /></Menu></div>
          {ficha && <Txt v="caption" c="muted" l={1}>{ficha}</Txt>}
          {a && <Txt v="price" className="am-marino">{precioAvisoTexto(a.precio)}</Txt>}
          <div className="am-sellos">{salud && <Estado chico tono={salud.tone} icono="pulse">{salud.label}</Estado>}{!a ? <Estado chico tono="blue">Sin publicar</Estado> : a.estado === 'PAUSADO' ? <Estado chico tono="amber">Pausado</Estado> : a.estado === 'VENDIDO' && <Estado chico>Vendido</Estado>}</div>
        </div>
      </div>
      {a && <ul className="am-auto-cifras">{cifras.map(([icono, tono, valor, texto, atento]) => <li key={texto} className={`am-${tono} ${atento ? 'es-atento' : ''}`}><Ico n={icono} s={20} /><span><Txt v="strong" w={700}>{valor}</Txt><Txt v="overline" c="muted">{texto}</Txt></span></li>)}</ul>}
      {a?.preguntasSinResponder > 0 && a.estado !== 'VENDIDO' && <Tocable to={vehicleSalePath(a.id, { seccion: 'preguntas' })} className="am-preguntas am-naranja"><Ico n="m:comment-question-outline" s={20} /><Txt v="label">{a.preguntasSinResponder === 1 ? '1 pregunta sin responder' : `${a.preguntasSinResponder} preguntas sin responder`}</Txt><Ico n="m:chevron-right" s={20} /></Tocable>}
      <div className="am-auto-botones">{botones.map(({ icono, texto, cuantos, azul, ...resto }) => <Tocable key={texto} className={azul ? 'es-azul' : ''} aria-label={`${texto}${cuantos != null ? ` (${cuantos})` : ''}: ${auto.titulo}`} {...resto}><span><Ico n={icono} s={20} />{cuantos != null && <Txt v="label" w={800}>{cuantos}</Txt>}</span><Txt v="label" l={1}>{texto}</Txt></Tocable>)}</div>
    </Carta>
  );
}

/** El Panel de la automotora (`InicioAutomotora`): su marca, las cifras del mes, los accesos, su flota y las estadísticas de sus avisos. */
export default function Panel({ onIr, pendientes }) {
  const { user } = useAuth();
  const f = useFlota();
  const estadisticas = useRef(null);
  const [copiado, setCopiado] = useState('');
  if (!f.panel) return <PantallaApp marca titulo="Panel" className="am">{f.cargando ? <Cargando filas={3} alto={140} /> : <Fallo titulo="No pudimos cargar tu panel" onReintentar={f.recargar}>{f.error?.message}</Fallo>}</PantallaApp>;

  const { cuenta, conteos, totales: t } = f.panel;
  const vacia = !f.flota.length;
  const faltanFotos = f.flota.filter(sinFotos).length;
  const masVistos = f.flota.filter((a) => a.aviso?.estado === 'ACTIVO' && a.aviso.vistas7d > 0).sort((a, b) => b.aviso.vistas7d - a.aviso.vistas7d).slice(0, 3);
  const con30 = typeof t.vistas30d === 'number';
  const verEstadisticas = () => estadisticas.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const enVenta = `${profilePath('flota')}?filtro=PUBLICADOS`;
  const compartir = async (auto) => {
    const r = await shareLink({ url: vehicleSalePath(auto.aviso.id), title: auto.titulo, text: `${auto.titulo}${enPrecio(auto.aviso.precio)}. Míralo en RepuesTop, con el resumen de su Garage.` });
    if (r !== 'copied' && r !== 'failed') return;
    setCopiado(r === 'copied' ? 'Enlace copiado' : 'No se pudo copiar el enlace');
    setTimeout(() => setCopiado(''), 2500);
  };

  return (
    <PantallaApp marca titulo="Panel" className="am">
      <Portada cuenta={cuenta} foto={resolveMediaUrl(user?.userProfileUrl || cuenta.logoUrl)} />
      <nav className="am-cifras" aria-label="Tu automotora en números">
        <Cifra icono="m:car-side" tono="grafito" valor={conteos.publicados} lineas={['Vehículos', 'en venta']} to={enVenta} />
        <Cifra icono="m:eye-outline" tono="celeste" valor={con30 ? t.vistas30d : t.vistas} lineas={['Visualizaciones', con30 ? '(últimos 30 días)' : '(en total)']} onClick={verEstadisticas} />
        <Cifra icono="m:message-processing-outline" tono="teal" valor={t.mensajes ?? t.mensajesSinLeer} lineas={['Mensajes']} aviso={t.mensajesSinLeer > 0} to={f.bandeja('chats')} />
        <Cifra icono="m:tag-outline" tono="rosa" valor={t.ofertasRecibidas ?? t.ofertasPorResponder} lineas={['Ofertas', 'recibidas']} to={f.bandeja('ofertas')} />
      </nav>
      {cuenta.bloqueo && <EstadoSolicitud estado={cuenta.estado} notas={cuenta.notasRevision} onAccion={() => onIr('mi_automotora')} />}
      <CuposAutomotora />
      <nav className="am-accesos" aria-label="Accesos rápidos">
        <Acceso texto="Publicar vehículo" onClick={() => (conteos.sinPublicar > 0 ? f.irAFlota('SIN_PUBLICAR') : f.agregar())} />
        <Acceso verde dibujo="vehiculos_venta" texto="Mi flota" bajada={`${conteos.publicados} en venta`} to={enVenta} />
        <Acceso dibujo="cotizaciones" texto="Ofertas recibidas" cuantos={t.ofertasPorResponder} to={f.bandeja('ofertas')} />
        <Acceso dibujo="mis_preguntas" texto="Mensajes" cuantos={t.mensajesSinLeer} to={f.bandeja('chats')} />
        <Acceso dibujo="mis_compras" texto="Compras" bajada="Mis ofertas" cuantos={pendientes.comoInteresado} to={f.bandeja('mis_ofertas')} />
        <Acceso dibujo="panel" texto="Estadísticas" bajada="De tus avisos" onClick={verEstadisticas} />
      </nav>

      {!vacia && (t.preguntasSinResponder > 0 || faltanFotos > 0) && (
        <Carta>
          <Encabezado icono="m:bell-ring-outline" tono="naranja" titulo="Necesita tu atención" bajada="Responder rápido vende más: los compradores eligen a quien contesta." />
          {t.preguntasSinResponder > 0 && <Dato icono="m:comment-question-outline" tono="naranja" titulo="Preguntas sin responder" bajada="Tu respuesta queda pública en el aviso." valor={t.preguntasSinResponder} to={f.bandeja('preguntas')} />}
          {faltanFotos > 0 && <Dato icono="m:camera-plus-outline" tono="ambar" titulo="Avisos sin fotos propias" bajada="Con fotos reales reciben más visitas." valor={faltanFotos} to={`${profilePath('flota')}?filtro=SIN_FOTOS`} />}
        </Carta>
      )}

      {!cuenta.bloqueo && <TarjetaPlanes clave="automotora" />}
      <section className="am-flota">
        <div><Txt v="h2" className="am-marino">Mi flota de vehículos</Txt><Txt v="caption" c="muted" as="p">Gestiona y monitorea tu inventario en venta.</Txt></div>
        {vacia ? (
          <Carta className="am-primero"><i><Ico n="m:car-multiple" s={32} c="var(--p)" /></i><Txt v="h3" centro className="am-marino">Carga tu primer vehículo</Txt><Txt c="muted" as="p" centro>Solo con la patente: completamos la ficha, la imagen y el historial. Aquí verás cómo le va a cada aviso.</Txt><Boton ancho onClick={f.agregar}>Agregar vehículo</Boton></Carta>
        ) : (
          <>
            <div className="am-controles"><Txt v="label" c="muted" l={1} role="status">{f.filtro.texto} · {f.visibles.length} de {f.flota.length}</Txt><ControlesFlota f={f} titulo="Filtrar flota" /></div>
            <BuscarFlota f={f} />
            {f.visibles.slice(0, MAX_EN_PANEL).map((auto) => <TarjetaAuto key={auto.aviso?.id ?? `g${auto.garageVehiculoId}`} auto={auto} f={f} onCompartir={compartir} />)}
            {!f.visibles.length && <SinCoincidencias />}
            {f.visibles.length > MAX_EN_PANEL && <Boton tipo="borde" iconoFin="m:chevron-right" onClick={() => f.irAFlota(f.filtro.id)}>Ver toda mi flota ({f.visibles.length})</Boton>}
          </>
        )}
      </section>

      {!vacia && (
        <div ref={estadisticas} className="am-estadisticas">
          <Carta>
            <Encabezado icono="m:chart-line" tono="celeste" titulo="Estadísticas de tus avisos" bajada="Visualizaciones de los últimos 7 días." />
            <div className="am-semana"><Txt v="display" as="strong" className="am-marino">{miles(t.vistas7d)}</Txt><div>
              {con30 && <Medida icono="m:calendar-month-outline" tono="celeste" valor={miles(t.vistas30d)}>en 30 días</Medida>}
              <Medida icono="m:eye-outline" tono="azul" valor={miles(t.vistas)}>en total</Medida>
              <Medida icono="m:heart-outline" tono="rosa" valor={t.favoritos}>guardados</Medida>
            </div></div>
            {masVistos.map((a) => <Dato key={a.aviso.id} gris icono="m:trophy-outline" tono="dorado" titulo={a.titulo} bajada={a.patente} valor={`${a.aviso.vistas7d} vistas`} to={vehicleSalePath(a.aviso.id)} />)}
          </Carta>
        </div>
      )}
      {copiado && <p className="am-aviso-flotante" role="status">{copiado}</p>}
      {f.ventanas}
    </PantallaApp>
  );
}

function Medida({ icono, tono, valor, children }) {
  return <span className={`am-medida am-${tono}`}><Ico n={icono} s={16} /><Txt v="label">{valor}</Txt><Txt v="overline">{children}</Txt></span>;
}
