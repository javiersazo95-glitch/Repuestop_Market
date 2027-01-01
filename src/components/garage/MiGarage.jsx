import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Car, FileSearch, KeyRound, Lightbulb, Plus, ScanSearch, Search, Star, Tag } from 'lucide-react';
import { garagePath, profilePath, ROUTES } from '../../routes/paths';
import { useInformeDisponible } from '../../hooks/useInformeDisponible';
import { useAutosEnPausa } from '../../hooks/usePlanGarage';
import { marcarPrincipal, obtenerPrincipal } from '../../services/garageApi';
import { TONO } from '../../utils/garage/base';
import { datosInforme, frase } from '../../utils/datosInforme';
import { estadoVehiculo, formatKm, proximaCorta, vehiculoTitulo } from '../../utils/garage/garage';
import { useContador } from '../../hooks/usePermisosCuenta';
import { MAX_VEHICULOS_GARAGE } from '../../utils/garage/limites';
import { colorPorVida } from '../../utils/garage/piezas';
import { saludoPortada } from '../../utils/garage/repuestin';
import { Anillo, Aviso, Cargando, ErrorVista, Estado, useInclinar, VistaPerfil } from '../vista';
import { K, mensajeDe, Pestanas, Placa, plural, useAccion, useGarage } from './comun';
import FotoAuto from './FotoAuto';
import Novedades from './Novedades';
import Contador from '../planes/Contador';
import Gestiones, { useGestiones } from './Gestiones';
import { HojaAgregar } from './Hojas';
import Solicitudes, { useSolicitudes } from './Solicitudes';
import AutoEnTaller, { consejoEnTaller, useAutosEnTaller } from './AutoEnTaller';
import TrabajoNuevo, { consejoDelTrabajo, useTrabajosNuevos } from './TrabajoNuevo';
import { usePermisos } from './useAcciones';
import { useEntradaDirecta } from '../../hooks/useEntradaDirecta';

const ATAJOS = [['repuestin', 'Repuestín', 'repuestin'], ['documentos', 'Papeles', 'documentos'], ['historial', 'Historial', 'historial'], ['llave', 'Llave', 'llave']];

function TarjetaAuto({ auto, principal, unico, enPausa, onPrincipal, ocupado }) {
  const inclinar = useInclinar(3);
  const estado = estadoVehiculo(auto.proxima);
  return (
    <article className={`ga-auto is-${TONO[estado.tone]}`} {...inclinar}>
      <Link to={garagePath(auto.id)} className="ga-auto-foto" aria-label={`Abrir tu ${vehiculoTitulo(auto)}`}><FotoAuto auto={auto} alt="" /><Placa patente={auto.patente} /></Link>
      <div className="ga-auto-cuerpo">
        <header><div><h3><Link to={garagePath(auto.id)}>{vehiculoTitulo(auto)}</Link></h3><p>{[auto.alias && [auto.marca, auto.modelo].filter(Boolean).join(' '), auto.anio, auto.kmActual != null && formatKm(auto.kmActual)].filter(Boolean).join(' · ')}</p></div>
          <Anillo valor={auto.saludPuntaje} color={colorPorVida(auto.saludPuntaje)} tamano={76} etiqueta={auto.saludPuntaje == null ? 'Salud: falta información' : `Salud ${auto.saludPuntaje} de 100`} /></header>
        {enPausa ? <Estado tono="ambar">En pausa por tu plan</Estado> : <Estado tono={TONO[estado.tone]}>{estado.label}</Estado>}
        <p className="ga-auto-sigue">{auto.proxima ? <><strong>{auto.proxima.nombre}</strong> {proximaCorta(auto.proxima)}</> : 'Cuéntanos qué le han cambiado y te avisamos a tiempo.'}</p>
        <div className="ga-botones"><Link className="vp-boton" to={garagePath(auto.id)}>Abrir <ArrowRight size={18} aria-hidden="true" /></Link><Link className="vp-boton is-suave" to={garagePath(auto.id, 'inspeccion')}><ScanSearch size={18} aria-hidden="true" /> Verlo en 3D</Link></div>
        {unico && <nav className="ga-atajos" aria-label="Accesos rápidos">{ATAJOS.map(([f, texto, imagen]) => <Link key={f} to={garagePath(auto.id, f)}><img src={`/garage/funciones/${imagen}.png`} alt="" loading="lazy" />{texto}</Link>)}</nav>}
        {!unico && <button type="button" className="ga-principal" aria-pressed={principal} disabled={ocupado} onClick={() => !principal && onPrincipal(auto.id)}><Star size={18} aria-hidden="true" fill={principal ? 'currentColor' : 'none'} /> {principal ? 'Tu auto principal' : 'Hacerlo principal'}</button>}
      </div>
    </article>
  );
}

function Primero({ onAgregar }) {
  return (
    <section className="ga-primero">
      <img src="/garage/portada-taller.webp" alt="" />
      <div><h3>Tu auto, siempre a punto</h3><p>Escribe tu patente y listo: sabrás qué le toca, cuándo y cuánto le queda a cada pieza.</p>
        <ul><li>Te avisamos antes de que falle</li><li>Papeles y arreglos en un solo lugar</li><li>Buscas repuestos que sí le sirven</li></ul>
        <div className="ga-botones"><button type="button" className="vp-guia-boton" onClick={onAgregar}><Plus size={19} aria-hidden="true" /> Agregar mi auto</button><Link className="ga-claro" to={ROUTES.garageReceive}><KeyRound size={18} aria-hidden="true" /> Compré uno con código</Link></div></div>
    </section>
  );
}

/** La pestaña «Mi Garage»: mis autos, lo que está andando, quién me pidió algo y qué más se puede hacer. */
export default function MiGarage() {
  const ir = useNavigate();
  const cache = useQueryClient();
  const [parametros, setParametros] = useSearchParams();
  const ver = parametros.get('ver') === 'solicitudes' ? 'solicitudes' : 'autos';
  const permisos = usePermisos();
  const { data: autos, error, isPending, refetch } = useGarage();
  const cupo = useContador('vehiculos.max');
  const principal = useQuery({ queryKey: K.principal, queryFn: obtenerPrincipal });
  useEntradaDirecta(autos, principal.data?.vehiculoId, principal.isFetched || principal.isError);
  const { pendientes } = useSolicitudes();
  const gestiones = useGestiones(null, permisos.comprador);
  const { trabajos, ver: verTrabajo } = useTrabajosNuevos(autos, permisos.comprador && ver === 'autos');
  const enTaller = useAutosEnTaller(autos, permisos.comprador && ver === 'autos');
  const [agregando, setAgregando] = useState(false);
  const marcar = useAccion();
  const elegido = principal.data?.vehiculoId;
  const pausados = useAutosEnPausa();
  const conInformes = useInformeDisponible();
  const ordenados = [...(autos || [])].sort((a, b) => (b.id === elegido) - (a.id === elegido));
  const urgente = ordenados.find((a) => ['TOCA', 'VENCIDO'].includes(a.proxima?.estado));
  const consejo = !autos ? undefined : enTaller.length ? consejoEnTaller(enTaller[0]) : trabajos.length ? consejoDelTrabajo(trabajos[0]) : pendientes && ver !== 'autos' ? { texto: 'Abre la solicitud, mira quién es y decide. Puedes quitarle el permiso cuando quieras.' } : pendientes && ver === 'autos' ? { texto: `Tienes ${plural(pendientes, 'solicitud', 'solicitudes')} por responder.`, boton: 'Ver quién es', alTocar: () => setParametros({ ver: 'solicitudes' }) }
    : urgente ? { texto: saludoPortada(ordenados).replace('su box', 'su ficha'), boton: 'Mostrarme dónde', alTocar: () => ir(`${garagePath(urgente.id, 'inspeccion')}?pieza=${urgente.proxima.codigo}`) }
      : autos.length === 0 ? { texto: '¡Hola! Soy Repuestín, tu mecánico. Agrega tu primer auto con la patente y yo me acuerdo de cada mantención.' } : { texto: saludoPortada(ordenados) };
  return (
    <VistaPerfil vista="garage" perfil="buyer" titulo="Mi Garage" bajada="Tus autos, cómo están y qué les toca." icono={Car} className="ga" consejo={consejo}
      accion={autos?.length > 0 && <button type="button" className="vp-boton" onClick={() => setAgregando(true)}><Plus size={18} aria-hidden="true" /> Agregar un auto</button>}>
      <Pestanas etiqueta="Ver de mi Garage" activa={ver} onElegir={(v) => setParametros(v === 'solicitudes' ? { ver: v } : {}, { replace: true })} items={[{ id: 'autos', texto: 'Mis autos' }, { id: 'solicitudes', texto: 'Solicitudes', cuantos: pendientes }]} />
      {ver === 'solicitudes' ? <Solicitudes /> : isPending ? <Cargando /> : !autos ? <ErrorVista titulo="No pudimos abrir tu Garage" onReintentar={refetch}>{mensajeDe(error)}</ErrorVista> : (
        <>
          {autos.length > 0 && <Contador clave="vehiculos.max" chico />}
          <AutoEnTaller items={enTaller} />
          <TrabajoNuevo trabajos={trabajos} onVer={verTrabajo} />
          {autos.length === 0 ? <Primero onAgregar={() => setAgregando(true)} /> : (
            <div className={`ga-autos ${autos.length === 1 ? 'es-uno' : ''}`}>
              {ordenados.map((a) => <TarjetaAuto key={a.id} auto={a} enPausa={pausados.includes(a.id)} unico={autos.length === 1} principal={a.id === elegido} ocupado={marcar.ocupado} onPrincipal={(id) => marcar.correr(async () => { cache.setQueryData(K.principal, await marcarPrincipal(id)); })} />)}
              {autos.length > 1 && autos.length < MAX_VEHICULOS_GARAGE && <button type="button" className="ga-auto-nuevo" onClick={() => setAgregando(true)}><Plus size={30} aria-hidden="true" /><strong>Agregar otro auto</strong><span>{cupo?.texto ?? `Caben ${MAX_VEHICULOS_GARAGE}`}</span></button>}
            </div>
          )}
          {marcar.error && <Aviso tono="rojo">{marcar.error}</Aviso>}
          {gestiones.length > 0 && <section className="ga-grupo"><h3>Lo que está andando</h3><Gestiones items={gestiones} /></section>}
          <section className="ga-grupo ga-tambien">
            <h3>También puedes</h3>
            <div className="ga-caminos">
              <Link to={ROUTES.garageReceive}><KeyRound size={26} aria-hidden="true" /><strong>Recibir un auto</strong><span>Con el código que te dio quien te lo vendió.</span></Link>
              <Link to={ROUTES.garageConsult}><Search size={26} aria-hidden="true" /><strong>Mirar otro auto</strong><span>Revisa su historia antes de comprarlo o arreglarlo.</span></Link>
              {conInformes && <Link to={ROUTES.garageReports}><FileSearch size={26} aria-hidden="true" /><strong>Informes de otros autos</strong><span>{frase(datosInforme().hay)}, antes de comprar.</span></Link>}
              <Link to={profilePath('mis_ventas')}><Tag size={26} aria-hidden="true" /><strong>Mis autos en venta</strong><span>Tus avisos, las ofertas que te hacen y tus conversaciones.</span></Link>
              <Link to={ROUTES.garageTips}><Lightbulb size={26} aria-hidden="true" /><strong>Consejos del mecánico</strong><span>Cuida tu auto y gasta menos.</span></Link>
            </div>
          </section>
          <Novedades autos={autos} />
        </>
      )}
      {agregando && <HojaAgregar cuantos={autos?.length || 0} onCerrar={() => setAgregando(false)} />}
    </VistaPerfil>
  );
}
