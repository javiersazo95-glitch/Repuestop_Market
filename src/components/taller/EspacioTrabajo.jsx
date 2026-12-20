import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarClock, CalendarDays, ClipboardCheck, ClipboardList, Hourglass, Loader2, Megaphone, Search, Wrench } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import usePagedList from '../../hooks/usePagedList';
import { profilePath } from '../../routes/paths';
import { consejoEspacioTrabajo } from '../../utils/consejosPerfil';
import {
  autosConTrabajo, contarTrabajos, CUANDO_TRABAJO, ESTADOS_TRABAJO, FILTROS_TRABAJO, filtrarTrabajos, ORDEN_TRABAJO, ORIGENES_TRABAJO, trabajosDelTaller,
} from '../../utils/espacioTrabajo';
import { momentoDeCita } from '../../utils/trabajoTaller';
import ListPager from '../ListPager';
import AppointmentChatDialog from '../talleres/AppointmentChatDialog';
import { Aviso, BarraBuscar, Cargando, Contadores, Elegir, ErrorVista, FiltroOpciones, SinResultados, Vacio, VistaPerfil } from '../vista';
import RepuestosDelTrabajo, { useRepuestosParaAuto } from './RepuestosDelTrabajo';
import TarjetaTrabajo from './TarjetaTrabajo';
import { useCitasTaller } from './useCitasTaller';
import '../../styles/mesa-trabajo.css';

const ICONOS = { revisar: Wrench, registrar: ClipboardList, llegar: CalendarClock, registrado: ClipboardCheck };
const TITULOS = { revisar: 'En tu taller ahora', registrar: 'Falta registrar lo que se hizo', llegar: 'Por llegar', registrado: 'Trabajos registrados' };
const POR_PAGINA = 12;

/**
 * Espacio de trabajo del taller: cada auto que tiene entre manos, por revisar, por registrar o por llegar, y lo ya
 * registrado. Se busca y se filtra; cada auto abre su mesa de trabajo, y desde aquí mismo se le buscan o encargan
 * repuestos. Las citas (aceptar, rechazar, cambiar de hora) se llevan en «Citas del taller».
 */
export default function EspacioTrabajo() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const { citas, ahora, cargando, error, reintentar } = useCitasTaller();
  const [filtros, setFiltros] = useState(FILTROS_TRABAJO);
  const [chat, setChat] = useState(null);
  const [autoElegido, setAutoElegido] = useState(null);
  const repuestos = useRepuestosParaAuto();

  const estado = ESTADOS_TRABAJO.some((e) => e.id === params.get('estado')) ? params.get('estado') : null;
  const elegirEstado = (id) => setParams((actual) => {
    const siguiente = new URLSearchParams(actual);
    if (id && id !== estado) siguiente.set('estado', id); else siguiente.delete('estado');
    return siguiente;
  }, { replace: true });
  const cambiar = (cambio) => setFiltros((actual) => ({ ...actual, ...cambio }));

  const items = useMemo(() => trabajosDelTaller(citas, ahora), [citas, ahora]);
  const cuantos = useMemo(() => contarTrabajos(items), [items]);
  const solicitudes = useMemo(() => citas.filter((c) => momentoDeCita(c, ahora) === 'responder').length, [citas, ahora]);
  const vistos = useMemo(() => filtrarTrabajos(items, { ...filtros, estado }, ahora), [items, filtros, estado, ahora]);
  const autos = useMemo(() => autosConTrabajo(items), [items]);
  const elegido = autoElegido && (autoElegido === 'ninguno' || autos.some((a) => a.id === autoElegido)) ? autoElegido : autos[0]?.id || 'ninguno';
  const plano = Boolean(estado || filtros.texto.trim());
  const { pageItems, pagerProps } = usePagedList(vistos, JSON.stringify([filtros, estado]), POR_PAGINA);
  const activos = (filtros.origen !== 'todos') + (filtros.cuando !== 'todos');

  const listo = !cargando && !error;
  const consejo = listo ? consejoEspacioTrabajo(cuantos, solicitudes) : null;
  const tocarConsejo = () => (consejo.filtro ? elegirEstado(consejo.filtro) : navigate(profilePath(consejo.destino)));

  const tarjeta = ({ cita, auto }) => (
    <TarjetaTrabajo key={cita.id} cita={cita} ahora={ahora} al={{ mensaje: setChat }}
      extra={(
        <span className="et-acciones" role="group" aria-label={`Repuestos para el ${auto.nombre}`}>
          <button type="button" className="vp-boton is-suave" onClick={() => repuestos.buscar(auto, cita.id)} disabled={Boolean(repuestos.buscando)} title="Buscar repuesto para este auto">
            {repuestos.buscando === cita.id ? <Loader2 size={17} className="spin-icon" aria-hidden="true" /> : <Search size={17} aria-hidden="true" />}<span>Repuesto</span>
          </button>
          <button type="button" className="vp-boton is-suave" onClick={() => repuestos.encargar(auto)} title="Encargar un repuesto para este auto">
            <Megaphone size={17} aria-hidden="true" /><span>Encargar</span>
          </button>
        </span>
      )} />
  );

  return (
    <VistaPerfil vista="espacio_trabajo" perfil="workshop" className="vg et" icono={Wrench}
      consejo={consejo && { ...consejo, alTocar: tocarConsejo }}
      accion={<Link className="vp-boton is-suave" to={profilePath('citas_taller')}><CalendarDays size={17} aria-hidden="true" /> Citas del taller</Link>}>
      {!listo ? (error ? <ErrorVista titulo="No pudimos cargar tus trabajos" onReintentar={reintentar} /> : <Cargando texto="Cargando los autos de tu taller…" />) : (
        <>
          <Contadores activo={estado} onElegir={elegirEstado} items={ESTADOS_TRABAJO.map((e) => ({ id: e.id, valor: cuantos[e.id], texto: e.texto, icono: ICONOS[e.id], tono: e.tono, detalle: e.detalle }))} />

          {solicitudes > 0 && (
            <Aviso tono="ambar" icono={Hourglass} titulo={`${solicitudes === 1 ? '1 persona te pide' : `${solicitudes} personas te piden`} hora`}
              accion={<Link className="vp-boton" to={profilePath('citas_taller')}>Responder</Link>}>
              Cuando confirmes, su auto aparecerá aquí para trabajarlo.
            </Aviso>
          )}

          <RepuestosDelTrabajo autos={autos} elegido={elegido} onElegir={setAutoElegido} repuestos={repuestos} />

          {items.length === 0 ? (
            <Vacio icono={Wrench} titulo="Todavía no tienes autos para trabajar"
              accion={<Link className="vp-boton is-suave" to={profilePath('citas_taller')}><CalendarDays size={17} aria-hidden="true" /> Ver mis citas</Link>}>
              Cuando confirmes la hora de un cliente, su auto aparecerá aquí para que registres lo que le hiciste.
            </Vacio>
          ) : (
            <>
              <BarraBuscar valor={filtros.texto} onCambio={(texto) => cambiar({ texto })} placeholder="Busca por patente, auto, cliente o servicio"
                activos={activos} onLimpiar={() => cambiar({ origen: 'todos', cuando: 'todos' })}
                filtros={(
                  <>
                    <FiltroOpciones titulo="De dónde viene" opciones={ORIGENES_TRABAJO} elegidas={filtros.origen} onElegir={(origen) => cambiar({ origen })} />
                    <FiltroOpciones titulo="Cuándo" opciones={CUANDO_TRABAJO} elegidas={filtros.cuando} onElegir={(cuando) => cambiar({ cuando })} />
                  </>
                )}>
                <Elegir etiqueta="Ordenar" valor={filtros.orden} opciones={ORDEN_TRABAJO} onCambio={(orden) => cambiar({ orden })} />
              </BarraBuscar>

              {vistos.length === 0 ? (
                plano || activos ? <SinResultados que="autos" onLimpiar={() => { setFiltros(FILTROS_TRABAJO); elegirEstado(null); }} />
                  : <Vacio icono={ClipboardCheck} titulo="No tienes autos pendientes" accion={<button type="button" className="vp-boton is-suave" onClick={() => elegirEstado('registrado')}>Ver los trabajos registrados</button>}>Todo lo que llegó ya quedó registrado.</Vacio>
              ) : plano ? (
                <section className="vg-seccion">
                  <div className="vp-subtitulo">
                    <h3>{estado ? TITULOS[estado] : 'Resultados'} <span className="vg-cuantas">{vistos.length}</span></h3>
                    {estado && <button type="button" className="vp-enlace" onClick={() => elegirEstado(null)}>Ver todo lo pendiente</button>}
                  </div>
                  <div className="mt-grilla">{pageItems.map(tarjeta)}</div>
                  <ListPager pagerProps={pagerProps} itemLabel="autos" />
                </section>
              ) : ESTADOS_TRABAJO.filter((e) => e.id !== 'registrado').map(({ id }) => {
                const grupo = vistos.filter((i) => i.estado === id);
                return grupo.length > 0 && (
                  <section key={id} className="vg-seccion">
                    <div className="vp-subtitulo">
                      <h3>{TITULOS[id]} <span className="vg-cuantas">{grupo.length}</span></h3>
                      {grupo.length > 6 && <button type="button" className="vp-enlace" onClick={() => elegirEstado(id)}>Ver los {grupo.length}</button>}
                    </div>
                    <div className="mt-grilla">{grupo.slice(0, 6).map(tarjeta)}</div>
                  </section>
                );
              })}
              {!plano && cuantos.registrado > 0 && <button type="button" className="vp-enlace et-registrados" onClick={() => elegirEstado('registrado')}><ClipboardCheck size={18} aria-hidden="true" /> Ver los {cuantos.registrado} trabajos registrados</button>}
            </>
          )}
        </>
      )}
      {repuestos.capa}
      {chat && <AppointmentChatDialog appointment={chat} sessionUserId={user?.userId ?? user?.id} onClose={() => setChat(null)} />}
    </VistaPerfil>
  );
}
