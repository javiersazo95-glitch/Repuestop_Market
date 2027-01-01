import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, CarFront, Eye, HandCoins, Heart, HeartPulse, ImageOff, Loader2, Megaphone, MessageCircleQuestion, MessagesSquare, PauseCircle, Pencil, PlayCircle, Plus, Sparkles, Tag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { garagePath, profilePath, vehicleSalePath } from '../../routes/paths';
import { ESTADO_SOLICITUD } from '../../hooks/useAutomotora';
import { panelDeAutomotora } from '../../services/automotoraApi';
import { agregarAlGarage } from '../../services/garageApi';
import { cifraCorta, cupoLleno, diasPublicadoTexto, fichaCortaFlota, selloSalud, tituloSinAnio } from '../../utils/automotora';
import { useContador, usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { abrirCandado } from '../../utils/permisosTienda';
import { TONO } from '../../utils/garage/base';
import { kmTexto, precioAvisoTexto } from '../../utils/ventas';
import FotoAuto from '../garage/FotoAuto';
import Candado from '../planes/Candado';
import Contador from '../planes/Contador';
import OfertaPermiso from '../planes/OfertaPermiso';
import { Aviso, Estado, HojaVista, useInclinar } from '../vista';
import { EstadoAviso, plural } from '../ventas/comun';

const FLOTA = 'flota.max';
const AVISOS = 'autos.max';

export const usePanel = () => useQuery({ queryKey: ['automotora', 'panel'], queryFn: panelDeAutomotora });

/** Preguntas, ofertas y mensajes de un aviso que esperan a la automotora. */
export const pendientesDe = ({ aviso: a }) => (a && a.estado !== 'VENDIDO' ? a.preguntasSinResponder + a.ofertasActivas + a.mensajesSinLeer : 0);
export const sinFotos = ({ aviso: a }) => Boolean(a && a.estado !== 'VENDIDO' && !a.fotosPropias);

/** La cuenta está en revisión, su plan no trae autos o ya los llenó. Sin un plan que rija vale el tope de siempre, sin candado. */
export function useFlotaCerrada(cupos) {
  const { permitido, porAprobar } = usePermisosCuenta();
  const cupo = useContador(FLOTA);
  const lleno = Boolean(cupos && cupoLleno(cupos.vehiculos, cupos.vehiculosMax));
  return { lleno, cupo, porAprobar, cerrada: porAprobar || !permitido(FLOTA) || Boolean(cupo?.lleno), mensaje: cupo ? `${cupo.texto}.` : undefined };
}

/** Publicar uno de la flota (o elegir cuál, sin `garageId`): primero cuántas publicaciones quedan. `avisado`: el formulario no lo repite. */
export function usePublicarDeFlota(abrir) {
  const { porAprobar, conCupo } = usePermisosCuenta();
  const cupo = useContador(AVISOS);
  return (garageId) => (porAprobar ? abrirCandado(AVISOS) : conCupo(AVISOS, {
    titulo: '¿Publicar este vehículo?', boton: 'Seguir con el aviso', nota: 'Se descuenta recién cuando lo publicas.', seguir: () => abrir({ garageId, avisado: Boolean(cupo) }),
  }));
}

/** Lo que queda de publicaciones y de lugares en la flota, arriba del panel y de la flota. Sin un plan que rija no se ve. */
export function CuposAutomotora() {
  const avisos = useContador(AVISOS);
  const flota = useContador(FLOTA);
  const { permitido } = usePermisosCuenta();
  if (!avisos && !flota && permitido(AVISOS) && permitido(FLOTA)) return null;
  return <div className="ctd-par"><Contador clave={AVISOS} /><Contador clave={FLOTA} /></div>;
}

/** Agregar un auto con su patente: la consulta trae marca, modelo y año. */
export function AgregarAuto({ cupos, onCerrar, onPublicar }) {
  const navigate = useNavigate();
  const cliente = useQueryClient();
  const [patente, setPatente] = useState('');
  const limpia = patente.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const valida = /^([A-Z]{2}\d{4}|[A-Z]{4}\d{2}|[A-Z]{3}\d{2,3})$/.test(limpia);
  const { mutate, isPending, error, data: auto } = useMutation({
    mutationFn: () => agregarAlGarage(limpia),
    onSuccess: () => Promise.all(['ventas', 'automotora', 'garage'].map((clave) => cliente.invalidateQueries({ queryKey: [clave] }))),
  });
  const { conCupo } = usePermisosCuenta();
  const { lleno, cupo, cerrada, mensaje } = useFlotaCerrada(cupos);
  const agregar = () => conCupo(FLOTA, { titulo: '¿Agregar este vehículo?', boton: 'Agregar a mi flota', seguir: () => mutate() });
  if (cerrada && !auto && !isPending) return <OfertaPermiso clave={FLOTA} mensaje={mensaje} onCerrar={onCerrar} />;
  return (
    <HojaVista titulo={auto ? 'Auto agregado' : 'Agregar un auto'} bajada={auto ? undefined : 'Con la patente traemos la marca, el modelo y el año.'} onCerrar={onCerrar} fijo={isPending}
      pie={auto ? <><button type="button" className="vp-boton is-suave" onClick={() => { onCerrar(); navigate(garagePath(auto.id)); }}>Completar su historial</button><button type="button" className="vp-boton" onClick={() => onPublicar(auto.id)}><Megaphone size={18} aria-hidden="true" /> Publicarlo</button></> : <button type="submit" form="au-agregar" className="vp-boton" disabled={!valida || isPending || lleno}>{isPending ? <Loader2 className="spin" size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />} Agregar a mi flota</button>}>
      {auto ? <div className="ve-publicar-auto"><FotoAuto auto={auto} /><div><b>{[auto.marca, auto.modelo, auto.anio].filter(Boolean).join(' ')}</b><small>{[auto.version, auto.color, auto.combustible].filter(Boolean).join(' · ')}</small></div></div> : (
        <form id="au-agregar" className="au-agregar" onSubmit={(e) => { e.preventDefault(); if (valida && !lleno) agregar(); }}>
          <Contador clave={FLOTA} />
          <label className="vp-campo">Patente<input className="au-patente" autoFocus autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="ABCD12" maxLength={8} value={limpia} onChange={(e) => setPatente(e.target.value)} /><small>Sin puntos ni guiones.</small></label>
          {lleno && !cupo && <Aviso tono="ambar" titulo="Tu flota está completa">Tienes {cupos.vehiculos} de {cupos.vehiculosMax} autos.</Aviso>}
          {error && <Aviso tono="rojo" titulo="No pudimos agregarlo">{error.message}</Aviso>}
        </form>
      )}
    </HojaVista>
  );
}

/** Un auto de la flota con cómo le va a su aviso y lo que se puede hacer con él. `completa` agrega pausar y vender. */
export function TarjetaFlota({ auto, orden = 0, completa, ocupado, puedePublicar, onEditar, onPublicar, onAccion }) {
  const navigate = useNavigate();
  const inclinar = useInclinar(2);
  const a = auto.aviso;
  const salud = selloSalud(auto.saludPuntaje);
  const espera = pendientesDe(auto);
  const abrir = () => { if (a) navigate(vehicleSalePath(a.id)); else if (auto.enGarage) navigate(garagePath(auto.garageVehiculoId)); };
  const cifras = a && [
    [Eye, cifraCorta(a.vistas), a.vistas === 1 ? 'vista' : 'vistas', a.vistas7d ? `${a.vistas7d} esta semana` : ''],
    [Heart, a.favoritos, a.favoritos === 1 ? 'guardado' : 'guardados'],
    [HandCoins, a.ofertasRecibidas ?? a.ofertasActivas, 'ofertas', '', a.ofertasActivas > 0],
    [MessagesSquare, a.mensajes ?? a.mensajesSinLeer, 'mensajes', '', a.mensajesSinLeer > 0],
    [CalendarDays, diasPublicadoTexto(a.diasPublicado), a.estado === 'VENDIDO' ? 'en venderse' : 'publicado'],
  ];
  return (
    <article className={`au-auto ${espera ? 'is-espera' : ''} ${a?.estado === 'VENDIDO' ? 'is-vendido' : ''}`} style={{ '--i': Math.min(orden, 11) }} {...inclinar}>
      <div className="au-auto-arriba">
        <button type="button" className="au-auto-foto" onClick={abrir} aria-label={`Ver ${auto.titulo}`}><FotoAuto auto={auto} cubrir={Boolean(a?.fotosPropias)} /></button>
        <div>
          <h3><button type="button" onClick={abrir}>{tituloSinAnio(auto.titulo, auto.anio)}</button></h3>
          <p>{[fichaCortaFlota(auto), kmTexto(auto.km)].filter(Boolean).join(' · ')}</p>
          <strong>{a ? precioAvisoTexto(a.precio) : 'Aún sin precio'}</strong>
          <div className="ve-sellos">{a ? <EstadoAviso estado={a.estado} /> : <Estado tono="azul" icono={Megaphone}>Sin publicar</Estado>}{salud && <Estado tono={TONO[salud.tone]} icono={HeartPulse}>Salud: {salud.label.toLowerCase()}</Estado>}{auto.patente && <span className="au-patente-chica">{auto.patente}</span>}</div>
        </div>
      </div>
      {cifras && <ul className="au-auto-cifras">{cifras.map(([Icono, valor, texto, detalle, alerta]) => <li key={texto} className={alerta ? 'is-alerta' : ''} title={detalle || undefined}><Icono size={17} aria-hidden="true" /><b>{valor}</b><small>{texto}</small></li>)}</ul>}
      {espera > 0 && (
        <div className="au-auto-espera">
          {a.ofertasActivas > 0 && <button type="button" onClick={() => navigate(vehicleSalePath(a.id, { seccion: 'ofertas' }))}><HandCoins size={17} aria-hidden="true" /> {plural(a.ofertasActivas, 'oferta')} por responder</button>}
          {a.preguntasSinResponder > 0 && <button type="button" onClick={() => navigate(vehicleSalePath(a.id, { seccion: 'preguntas' }))}><MessageCircleQuestion size={17} aria-hidden="true" /> {plural(a.preguntasSinResponder, 'pregunta')} sin responder</button>}
          {a.mensajesSinLeer > 0 && <button type="button" onClick={() => navigate(`${profilePath('bandeja')}?ver=chats`)}><MessagesSquare size={17} aria-hidden="true" /> {plural(a.mensajesSinLeer, 'mensaje')} sin leer</button>}
        </div>
      )}
      {sinFotos(auto) && <button type="button" className="au-auto-fotos" onClick={() => onEditar(a.id)}><ImageOff size={17} aria-hidden="true" /> Agrégale fotos tuyas: se ve más confiable</button>}
      <div className="au-auto-acciones">
        {!a ? (
          <><button type="button" className="vp-boton" disabled={!puedePublicar} onClick={() => onPublicar(auto.garageVehiculoId)}><Megaphone size={18} aria-hidden="true" /> Publicar <Candado clave={AVISOS} /></button><button type="button" className="vp-boton is-suave" onClick={() => navigate(garagePath(auto.garageVehiculoId))}><CarFront size={18} aria-hidden="true" /> Su ficha</button></>
        ) : (
          <>
            {a.estado !== 'VENDIDO' && <button type="button" className="vp-boton is-suave" onClick={() => onEditar(a.id)}><Pencil size={17} aria-hidden="true" /> Editar</button>}
            <button type="button" className="vp-boton is-suave" onClick={() => navigate(vehicleSalePath(a.id))}><Eye size={17} aria-hidden="true" /> Ver aviso</button>
            {completa && a.estado === 'ACTIVO' && <button type="button" className="vp-boton is-suave" disabled={ocupado === a.id} onClick={() => onAccion(a.id, 'PAUSADO')}><PauseCircle size={17} aria-hidden="true" /> Pausar</button>}
            {completa && a.estado === 'PAUSADO' && <button type="button" className="vp-boton" disabled={ocupado === a.id || !puedePublicar} onClick={() => onAccion(a.id, 'ACTIVO')}><PlayCircle size={17} aria-hidden="true" /> Activar</button>}
            {completa && a.estado !== 'VENDIDO' && <button type="button" className="vp-boton is-verde" disabled={ocupado === a.id} onClick={() => onAccion(a.id, 'VENDIDO')}><Tag size={17} aria-hidden="true" /> Vendido</button>}
          </>
        )}
      </div>
    </article>
  );
}

/** La cuenta aún no puede publicar: por qué, y a dónde ir. */
export function Bloqueo({ cuenta }) {
  const navigate = useNavigate();
  if (!cuenta?.bloqueo) return null;
  return <Aviso tono={['RECHAZADO', 'SUSPENDIDO'].includes(cuenta.estado) ? 'rojo' : 'ambar'} icono={Sparkles} titulo={['RECHAZADO', 'SUSPENDIDO'].includes(cuenta.estado) ? ESTADO_SOLICITUD[cuenta.estado].titulo : 'Aún no puedes publicar'} accion={<button type="button" className="vp-boton is-suave" onClick={() => navigate(profilePath('mi_automotora'))}>Ver mi solicitud</button>}>{cuenta.estado === 'PENDIENTE' ? cuenta.bloqueo : ESTADO_SOLICITUD[cuenta.estado]?.detalle || cuenta.bloqueo}</Aviso>;
}
