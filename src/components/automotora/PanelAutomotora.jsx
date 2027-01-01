import React, { useState } from 'react';
import { ArrowRight, CarFront, Eye, Gauge, HandCoins, Heart, ImageOff, Inbox, Megaphone, MessageCircleQuestion, MessagesSquare, Plus, ShoppingBag, Store, TrendingUp, Trophy } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import AccesosComunidad from '../comunidad/AccesosComunidad';
import { personPath, profilePath, ROUTES, vehicleSalePath } from '../../routes/paths';
import { useAutomotora } from '../../hooks/useAutomotora';
import { useContador, usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { cifraCorta, cupoTexto } from '../../utils/automotora';
import FotoAuto from '../garage/FotoAuto';
import { Anillo, BarraVida, Cargando, CifraViva, Contadores, ErrorVista, VistaPerfil } from '../vista';
import TarjetaPlanes from '../planes/TarjetaPlanes';
import PublicarVehiculo from '../ventas/PublicarVehiculo';
import { plural } from '../ventas/comun';
import { AgregarAuto, Bloqueo, CuposAutomotora, TarjetaFlota, pendientesDe, sinFotos, usePanel, usePublicarDeFlota } from './flota';

/** La portada de la automotora: primero lo que espera respuesta, después cómo van sus autos. `onIr(pestaña)`. */
export default function PanelAutomotora({ onIr }) {
  const navigate = useNavigate();
  const { pendientes } = useAutomotora();
  const [ventana, setVentana] = useState(null);
  const { data: p, isPending, isError, refetch } = usePanel();
  const { porAprobar } = usePermisosCuenta();
  const publicar = usePublicarDeFlota(setVentana);
  // Con un plan rigiendo, avisos y flota ya se cuentan arriba.
  const cupoAvisos = useContador('autos.max');
  const cupoFlota = useContador('flota.max');
  const contados = Boolean(cupoAvisos || cupoFlota);
  if (isPending) return <VistaPerfil vista="resumen" icono={Gauge}><Cargando texto="Cargando tu panel…" /></VistaPerfil>;
  if (isError) return <VistaPerfil vista="resumen" icono={Gauge}><ErrorVista onReintentar={refetch} /></VistaPerfil>;

  const { cuenta, cupos, conteos, totales: t, flota } = p;
  const bandeja = (ver) => navigate(`${profilePath('bandeja')}?ver=${ver}`);
  const irFlota = (filtro) => navigate(`${profilePath('flota')}?filtro=${filtro}`);
  const faltanFotos = flota.filter(sinFotos).length;
  const puede = !cuenta.bloqueo;
  const porHacer = [
    t.ofertasPorResponder > 0 && { icono: HandCoins, tono: 'verde', titulo: `${plural(t.ofertasPorResponder, 'oferta')} por responder`, texto: 'Te proponen un precio. Acepta o rechaza.', ir: () => bandeja('ofertas') },
    t.preguntasSinResponder > 0 && { icono: MessageCircleQuestion, tono: 'ambar', titulo: `${plural(t.preguntasSinResponder, 'pregunta')} sin responder`, texto: 'Tu respuesta la ven todos en el aviso.', ir: () => bandeja('preguntas') },
    t.mensajesSinLeer > 0 && { icono: MessagesSquare, tono: 'rojo', titulo: `${plural(t.mensajesSinLeer, 'mensaje')} sin leer`, texto: 'Interesados en tus autos.', ir: () => bandeja('chats') },
    pendientes.comoInteresado > 0 && { icono: ShoppingBag, tono: 'azul', titulo: `${plural(pendientes.comoInteresado, 'respuesta')} por autos que quieres comprar`, texto: 'Te escribieron de vuelta.', ir: () => bandeja('mis_chats') },
    puede && conteos.sinPublicar > 0 && { icono: Megaphone, tono: 'azul', titulo: `${plural(conteos.sinPublicar, 'auto')} sin publicar`, texto: conteos.sinPublicar === 1 ? 'Ponle precio y súbelo a la vitrina.' : 'Ponles precio y súbelos a la vitrina.', ir: () => irFlota('SIN_PUBLICAR') },
    faltanFotos > 0 && { icono: ImageOff, tono: 'morado', titulo: `${plural(faltanFotos, 'aviso')} sin fotos tuyas`, texto: 'Con fotos reales preguntan más.', ir: () => irFlota('SIN_FOTOS') },
    !flota.length && { icono: CarFront, tono: 'azul', titulo: 'Agrega tu primer auto', texto: 'Solo necesitas su patente.', ir: () => setVentana('agregar') },
  ].filter(Boolean);
  const primera = porHacer[0];
  const vivos = flota.filter((a) => a.aviso && a.aviso.estado !== 'VENDIDO');
  const vistos = vivos.filter((a) => a.aviso.vistas > 0).sort((a, b) => b.aviso.vistas7d - a.aviso.vistas7d || b.aviso.vistas - a.aviso.vistas).slice(0, 4);
  const tope = Math.max(1, ...vistos.map((a) => a.aviso.vistas));
  const destacados = [...flota].filter((a) => a.aviso?.estado !== 'VENDIDO').sort((a, b) => pendientesDe(b) - pendientesDe(a)).slice(0, 4);

  let consejo;
  if (['POR_CORREGIR', 'RECHAZADO'].includes(cuenta.estado)) consejo = { texto: 'Tu solicitud necesita cambios. Lee nuestro comentario, corrígela y vuelve a enviarla.', boton: 'Corregir solicitud', alTocar: () => onIr('mi_automotora') };
  else if (cuenta.estado === 'SUSPENDIDO') consejo = { texto: 'Tus avisos están pausados. Escríbenos y lo revisamos contigo.', boton: 'Hablar con soporte', alTocar: () => onIr('consultas'), tono: 'rojo' };
  else if (cuenta.bloqueo) consejo = { texto: porAprobar ? 'Podrás agregar autos a tu flota cuando aprobemos tu cuenta.' : 'Ya puedes armar tu flota. Cuando aprobemos tu solicitud, la publicas con el sello de verificada.', boton: 'Ver mi solicitud', alTocar: () => onIr('mi_automotora'), tono: 'ambar' };
  else if (!flota.length) consejo = { texto: 'Bienvenida tu automotora. Agrega tu primer auto: con la patente traemos sus datos.', boton: 'Agregar un auto', alTocar: () => setVentana('agregar') };
  else if (primera) consejo = { texto: `Hoy parte por esto: ${primera.titulo}. ${t.ofertasPorResponder + t.preguntasSinResponder + t.mensajesSinLeer ? 'Quien responde primero vende antes.' : primera.texto}`, boton: 'Ir ahora', alTocar: primera.ir };
  else consejo = { texto: `Todo respondido. Tus autos tuvieron ${plural(t.vistas7d, 'vista')} esta semana.`, boton: 'Ver mi flota', alTocar: () => onIr('flota') };

  return (
    <VistaPerfil vista="resumen" icono={Gauge} consejo={consejo} accion={<button type="button" className="vp-boton" onClick={() => (puede && conteos.sinPublicar ? publicar() : setVentana('agregar'))}><Plus size={18} aria-hidden="true" /> {puede && conteos.sinPublicar ? 'Publicar un auto' : 'Agregar un auto'}</button>}>
      <AccesosComunidad enFila esAutomotora />
      <Bloqueo cuenta={cuenta} />
      <CuposAutomotora />
      <Contadores etiqueta="Tu automotora en números" items={[
        { id: 'venta', valor: <CifraViva valor={conteos.publicados} />, texto: 'en venta', icono: CarFront, tono: 'azul', alTocar: () => irFlota('PUBLICADOS') },
        { id: 'vistas', valor: <CifraViva valor={t.vistas30d ?? t.vistas} formato={cifraCorta} />, texto: t.vistas30d == null ? 'vistas' : 'vistas este mes', icono: Eye, tono: 'morado', detalle: `${cifraCorta(t.vistas7d)} esta semana` },
        { id: 'ofertas', valor: <CifraViva valor={t.ofertasRecibidas ?? t.ofertasPorResponder} />, texto: 'ofertas recibidas', icono: HandCoins, tono: 'verde', alTocar: () => bandeja('ofertas') },
        { id: 'mensajes', valor: <CifraViva valor={t.mensajes ?? t.mensajesSinLeer} />, texto: 'mensajes', icono: MessagesSquare, tono: 'rojo', alTocar: () => bandeja('chats') },
        { id: 'guardados', valor: <CifraViva valor={t.favoritos} />, texto: 'veces guardados', icono: Heart, tono: 'ambar' },
      ]} />

      {puede && <TarjetaPlanes clave="automotora" />}

      <div className="au-panel">
        <section className="vp-caja">
          <h3><Inbox size={21} aria-hidden="true" /> Por hacer</h3>
          {porHacer.length ? <ul className="au-hacer">{porHacer.map(({ icono: Icono, tono, titulo, texto, ir }) => <li key={titulo}><button type="button" className={`is-${tono}`} onClick={ir}><i><Icono size={22} aria-hidden="true" /></i><span><b>{titulo}</b><small>{texto}</small></span><ArrowRight size={19} aria-hidden="true" /></button></li>)}</ul> : <p className="ve-nota">Estás al día. Te avisaremos cuando alguien pregunte, escriba u ofrezca.</p>}
        </section>
        <section className="vp-caja au-cupo">
          <h3><Store size={21} aria-hidden="true" /> Tu espacio</h3>
          <div>{!contados && cupos.avisosMax != null && <Anillo valor={Math.round((cupos.avisos / Math.max(1, cupos.avisosMax)) * 100)} color="#8f1d35" tamano={104} etiqueta={`${cupos.avisos} avisos de ${cupos.avisosMax}`} texto="% usado" />}<dl className="vp-cuentas">{!contados && <><div><dt>Avisos</dt><dd>{cupoTexto(cupos.avisos, cupos.avisosMax)}</dd></div><div><dt>Autos en la flota</dt><dd>{cupoTexto(cupos.vehiculos, cupos.vehiculosMax)}</dd></div></>}<div><dt>Vendidos</dt><dd>{conteos.vendidos}</dd></div></dl></div>
          <button type="button" className="vp-enlace" onClick={() => navigate(personPath(cuenta.usuarioId))}>Ver cómo me ven los compradores <ArrowRight size={17} aria-hidden="true" /></button>
        </section>
      </div>

      {vistos.length > 0 && (
        <section className="vp-caja"><h3><TrendingUp size={21} aria-hidden="true" /> Los que más miran</h3>
          <ol className="au-vistos">{vistos.map((a) => <li key={a.aviso.id}><button type="button" onClick={() => navigate(vehicleSalePath(a.aviso.id))}><FotoAuto auto={a} /><span><b>{a.titulo}</b><BarraVida valor={(a.aviso.vistas / tope) * 100} color="#8f1d35" etiqueta={plural(a.aviso.vistas, 'vista')} /></span><strong>{cifraCorta(a.aviso.vistas)} <small>{a.aviso.vistas7d} esta semana</small></strong></button></li>)}</ol>
        </section>
      )}

      {destacados.length > 0 && (
        <>
          <div className="vp-subtitulo"><h3>Tus autos</h3><button type="button" className="vp-enlace" onClick={() => onIr('flota')}>Ver toda la flota <ArrowRight size={17} aria-hidden="true" /></button></div>
          <div className="au-flota">{destacados.map((auto, i) => <TarjetaFlota key={auto.garageVehiculoId} auto={auto} orden={i} puedePublicar={puede} onEditar={(ventaId) => setVentana({ ventaId })} onPublicar={publicar} />)}</div>
        </>
      )}

      <nav className="au-atajos" aria-label="También puedes">
        <button type="button" onClick={() => navigate(ROUTES.vehicles)}><ShoppingBag size={24} aria-hidden="true" /><span><b>Comprar autos</b><small>Ofrece por los de personas y otras automotoras</small></span></button>
        <button type="button" onClick={() => navigate(ROUTES.garageConsult)}><Eye size={24} aria-hidden="true" /><span><b>Revisar el historial de un auto</b><small>Antes de recibirlo en parte de pago</small></span></button>
        <button type="button" onClick={() => navigate(ROUTES.contests)}><Trophy size={24} aria-hidden="true" /><span><b>Concursos</b><small>Mira los que están abiertos</small></span></button>
      </nav>
      {ventana === 'agregar' && <AgregarAuto cupos={cupos} onCerrar={() => setVentana(null)} onPublicar={publicar} />}
      {ventana && ventana !== 'agregar' && <PublicarVehiculo {...ventana} onCerrar={() => setVentana(null)} />}
    </VistaPerfil>
  );
}
