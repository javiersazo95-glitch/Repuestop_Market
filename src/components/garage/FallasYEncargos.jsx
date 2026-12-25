import React, { lazy, Suspense, useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, PackageSearch, Wrench } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { CONSULTAS_ABIERTOS, useAbiertos } from '../../hooks/useAbiertos';
import { usePestanaEnRuta } from '../../hooks/usePestanaEnRuta';
import { auctionDetailPath, faultDetailPath, garagePath } from '../../routes/paths';
import { borradorFalla, contextoRepuesto } from '../../utils/garage/acciones';
import { vehiculoTitulo } from '../../utils/garage/garage';
import { orderPrefill, toAssistantContext } from '../../utils/partAssistant';
import { Aviso, Cargando } from '../vista';
import { MarcoAuto, Pestanas, plural } from './comun';
import { usePermisos } from './useAcciones';
import '../../styles/garage-agendamientos.css';

const CrearFalla = lazy(() => import('../faults/CreateFaultModal'));
const CrearEncargo = lazy(() => import('../CreateAuctionModal'));
const MisFallas = lazy(() => import('../faults/MisFallas'));
const MisEncargos = lazy(() => import('../ProfileMyAuctions'));

/** El borrador se arma una vez: si el auto se vuelve a pedir, lo que la persona ya escribió no se pierde. */
function FormularioFalla({ auto, accion, onListo }) {
  const { user } = useAuth();
  const [borrador] = useState(() => borradorFalla(auto, accion.titulo, user || {}));
  return <CrearFalla isOpen embebido fault={borrador} onCreated={onListo} />;
}
function FormularioEncargo({ auto, accion, onListo }) {
  const [borrador] = useState(() => orderPrefill(toAssistantContext(contextoRepuesto(auto, accion.repuesto, accion))));
  return <CrearEncargo isOpen enPerfil embebido prefill={borrador} initialPatente={auto.patente} onSuccess={onListo} />;
}

export const GESTIONES = {
  falla: {
    icono: Wrench, titulo: 'Fallas de mi auto', bajada: 'Tus fallas y lo que responden los talleres.',
    mis: 'Mis fallas', nuevo: 'Registrar falla', cargando: 'Cargando tus fallas…',
    Lista: ({ onNuevo }) => <MisFallas embebida onNueva={onNuevo} />, Formulario: FormularioFalla,
    listo: ['Registramos tu falla', 'Los talleres ya la pueden ver. Aquí te llegan sus diagnósticos.', faultDetailPath],
    consejo: (n, auto) => ({
      mis: n > 0 ? `Tienes ${plural(n, 'falla abierta', 'fallas abiertas')}. Revisa qué te dicen los talleres antes de pedir hora.` : 'Aquí verás las fallas que registres y los diagnósticos de los talleres.',
      nuevo: `Cuéntame qué le pasa. Los datos de tu ${auto} ya van puestos.`,
    }),
  },
  encargar: {
    icono: PackageSearch, titulo: 'Encargos', bajada: 'Los repuestos que pediste y las ofertas de las tiendas.',
    mis: 'Mis encargos', nuevo: 'Encargar', cargando: 'Cargando tus encargos…',
    Lista: ({ onNuevo }) => <MisEncargos embebida onNuevo={onNuevo} />, Formulario: FormularioEncargo,
    listo: ['Publicamos tu encargo', 'Las tiendas ya lo pueden ver. Aquí te llegan sus ofertas.', (encargo) => auctionDetailPath(encargo.id)],
    consejo: (n, auto) => ({
      mis: n > 0 ? `Tienes ${plural(n, 'encargo en curso', 'encargos en curso')}. Compara las ofertas y elige la que más te convenga.` : 'Aquí verás los repuestos que encargues y las ofertas que te lleguen.',
      nuevo: `Dime qué repuesto buscas. Los datos de tu ${auto} ya van puestos.`,
    }),
  },
};

/** La pestaña de una gestión: con algo andando parte en lo ya registrado; sin nada, en el formulario. */
export function usePestanaGestion(tipo) {
  const { abiertos, cargando } = useAbiertos(tipo);
  return { ...usePestanaEnRuta(['mis', 'nuevo'], cargando ? null : abiertos > 0 ? 'mis' : 'nuevo'), abiertos };
}

/**
 * Lo de cada pestaña; lo comparten el computador y el celular. El formulario, una vez abierto, queda detrás de la lista: ir a mirarla
 * no borra lo escrito. Lo que se publica pasa a la lista con su aviso.
 */
export function ContenidoGestion({ tipo, auto, pestana, elegir }) {
  const { Lista, Formulario, cargando, listo: [titulo, texto, ruta] } = GESTIONES[tipo];
  const { state } = useLocation();
  const cache = useQueryClient();
  // Desde una pieza o desde Repuestín, el repuesto o la falla vienen dichos: valen solo para el primer formulario.
  const [borrador, setBorrador] = useState(() => ({ numero: 0, accion: state?.accion || {} }));
  const [abierto, setAbierto] = useState(false);
  const [publicado, setPublicado] = useState(null);
  if (pestana === 'nuevo' && !abierto) setAbierto(true);
  // Se quita al volver al formulario y no al publicar: la pestaña todavía es esa mientras cambia la dirección.
  useEffect(() => { if (pestana === 'nuevo') setPublicado(null); }, [pestana]);
  if (!pestana) return <Cargando texto={cargando} />;
  const alPublicar = (creado) => {
    setPublicado(creado || {});
    setBorrador((b) => ({ numero: b.numero + 1, accion: {} }));
    cache.invalidateQueries({ queryKey: CONSULTAS_ABIERTOS[tipo].queryKey });
    elegir('mis');
    window.scrollTo({ top: 0 });
  };
  return (
    <Suspense fallback={<Cargando />}>
      {pestana === 'mis' && (
        <>
          {publicado && <Aviso tono="verde" icono={CheckCircle2} titulo={titulo}>{texto}{publicado.id && <> <Link className="vp-enlace" to={ruta(publicado)}>Ver detalle <ArrowRight size={16} aria-hidden="true" /></Link></>}</Aviso>}
          <Lista onNuevo={() => elegir('nuevo')} />
        </>
      )}
      {abierto && <div hidden={pestana !== 'nuevo'}><Formulario key={borrador.numero} auto={auto} accion={borrador.accion} onListo={alPublicar} /></div>}
    </Suspense>
  );
}

function Gestion({ id, tipo }) {
  const permisos = usePermisos();
  const { pestana, elegir, abiertos } = usePestanaGestion(tipo);
  const { icono, titulo, bajada, mis, nuevo, consejo } = GESTIONES[tipo];
  const decir = ({ vehiculo }) => (pestana ? {
    texto: consejo(abiertos, vehiculoTitulo(vehiculo))[pestana],
    ...(pestana === 'mis' && { boton: nuevo, alTocar: () => elegir('nuevo') }),
  } : null);
  if (!permisos[tipo]) return <Navigate to={garagePath(id)} replace />;
  return (
    <MarcoAuto id={id} vista={tipo} icono={icono} titulo={titulo} bajada={bajada} consejo={decir}>
      {({ vehiculo }) => (
        <>
          <Pestanas etiqueta={titulo} activa={pestana} onElegir={elegir} items={[{ id: 'mis', texto: mis, cuantos: abiertos }, { id: 'nuevo', texto: nuevo }]} />
          <ContenidoGestion tipo={tipo} auto={vehiculo} pestana={pestana} elegir={elegir} />
        </>
      )}
    </MarcoAuto>
  );
}

/** Fallas del Garage: las que registró y el formulario para contar otra. */
export const Fallas = ({ id }) => <Gestion id={id} tipo="falla" />;
/** Encargos del Garage: los que pidió y el formulario para pedir otro. */
export const Encargos = ({ id }) => <Gestion id={id} tipo="encargar" />;
