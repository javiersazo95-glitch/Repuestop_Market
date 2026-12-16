import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Building2, Check, Store, User, UserPlus, Users, Wrench, X } from 'lucide-react';
import { personPath } from '../../routes/paths';
import { listarConductores } from '../../services/comunidadApi';
import { guardarRecientes, leerRecientes, olvidarBusqueda, recordarBusqueda } from '../../utils/comunidad';
import { BarraBuscar, Cargando, CifraViva, Contadores, ErrorVista, SinResultados, useInclinar, Vacio, VistaPerfil } from '../vista';
import { Cara, EtiquetaPerfil, useDecir } from './Piezas';
import { useCuentaId, useSeguidos, useSeguir } from './usarComunidad';

const TIPOS = [
  { id: 'TODOS', texto: 'Todos', icono: Users, tono: 'gris' },
  { id: 'COMPRADOR', texto: 'Conductores', icono: User, tono: 'azul' },
  { id: 'TALLER', texto: 'Talleres', icono: Wrench, tono: 'verde' },
  { id: 'TIENDA', texto: 'Tiendas', icono: Store, tono: 'ambar' },
  { id: 'AUTOMOTORA', texto: 'Automotoras', icono: Building2, tono: 'rojo' },
];

export function BotonSeguir({ siguiendo, onClick, nombre, disabled }) {
  return <button type="button" className={`vp-boton ${siguiendo ? 'is-suave is-puesto' : ''}`} aria-pressed={siguiendo} disabled={disabled} onClick={onClick} aria-label={siguiendo ? `Dejar de seguir a ${nombre}` : `Seguir a ${nombre}`}>{siguiendo ? <><Check size={18} aria-hidden="true" /> Siguiendo</> : <><UserPlus size={18} aria-hidden="true" /> Seguir</>}</button>;
}

function TarjetaPersona({ autor, publicaciones, siguiendo, propio, onSeguir, onAbrir }) {
  const inclinar = useInclinar(3);
  return (
    <article className={`co-persona is-${autor.perfil.toLowerCase()}`} {...inclinar}>
      <Link to={personPath(autor.usuarioId)} onClick={onAbrir}>
        <Cara autor={autor} tamano={76} />
        <b>{autor.nombre}</b>
        <EtiquetaPerfil perfil={autor.perfil} />
        <small>{publicaciones === 0 ? 'Aún no publica' : `${publicaciones} ${publicaciones === 1 ? 'publicación' : 'publicaciones'}`}</small>
      </Link>
      {propio ? <small className="co-tu">Este es tu perfil</small> : <BotonSeguir siguiendo={siguiendo} nombre={autor.nombre} onClick={onSeguir} />}
    </article>
  );
}

export default function Personas() {
  const cuenta = useCuentaId();
  const { decir, nodo } = useDecir();
  const [pestana, setPestana] = useState('buscar');
  const [tipo, setTipo] = useState('TODOS');
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [recientes, setRecientes] = useState(() => leerRecientes(cuenta));
  useEffect(() => { const t = setTimeout(() => setQ(texto.trim()), 200); return () => clearTimeout(t); }, [texto]);

  const personas = useQuery({ queryKey: ['comunidad', cuenta, 'personas', q], queryFn: () => listarConductores(q), placeholderData: (antes) => antes, staleTime: 30_000 });
  const seguidos = useSeguidos();
  const seguir = useSeguir(decir);
  const ids = useMemo(() => new Set((seguidos.data || []).map((s) => s.autor.usuarioId)), [seguidos.data]);

  const enSeguidos = pestana === 'seguidos';
  const origen = enSeguidos ? seguidos : personas;
  const base = origen.data || [];
  const lista = tipo === 'TODOS' ? base : base.filter((c) => c.autor.perfil === tipo);
  const porConocer = (personas.data || []).filter((c) => c.autor.usuarioId !== cuenta && !ids.has(c.autor.usuarioId) && c.publicaciones > 0).sort((a, b) => b.publicaciones - a.publicaciones)[0];
  const consejo = !seguidos.data || !personas.data ? null
    : !seguidos.data.length && porConocer ? { texto: `${porConocer.autor.nombre} ya publicó ${porConocer.publicaciones === 1 ? 'una vez' : `${porConocer.publicaciones} veces`}. Si te sirve lo que cuenta, síguelo para encontrarlo rápido.`, boton: 'Seguir', alTocar: () => seguir.mutate({ ...porConocer, seguir: true }) }
      : seguidos.data.length ? { texto: `Sigues a ${seguidos.data.length} ${seguidos.data.length === 1 ? 'cuenta' : 'cuentas'}. Entra a su perfil para ver lo último que publicaron.`, boton: enSeguidos ? null : 'Ver a quienes sigo', alTocar: () => setPestana('seguidos') }
        : { texto: 'Busca por nombre, o por la marca y el modelo de un auto: así encuentras a quien tiene uno como el tuyo.' };
  const limpiar = () => { setTexto(''); setTipo('TODOS'); };

  return (
    <VistaPerfil vista="personas" perfil="comunidad" icono={Users} consejo={consejo}>
      <div className="vp-pestanas" role="group" aria-label="Qué personas ver">
        <button type="button" aria-pressed={!enSeguidos} onClick={() => setPestana('buscar')}>Buscar</button>
        <button type="button" aria-pressed={enSeguidos} onClick={() => setPestana('seguidos')}>Sigo{seguidos.data ? ` (${seguidos.data.length})` : ''}</button>
      </div>
      {!enSeguidos && <BarraBuscar valor={texto} onCambio={setTexto} placeholder="Nombre, o marca y modelo de auto" />}
      {!enSeguidos && !texto && recientes.length > 0 && (
        <section className="co-recientes" aria-label="Búsquedas recientes">
          <header><h3>Viste hace poco</h3><button type="button" className="vp-enlace" onClick={() => setRecientes(guardarRecientes(cuenta, []))}>Borrar</button></header>
          <ul>{recientes.map((a) => <li key={`${a.usuarioId}-${a.perfil}`}><Link to={personPath(a.usuarioId)}><Cara autor={a} tamano={36} /> {a.nombre}</Link><button type="button" onClick={() => setRecientes(olvidarBusqueda(cuenta, a))} aria-label={`Quitar a ${a.nombre}`}><X size={16} aria-hidden="true" /></button></li>)}</ul>
        </section>
      )}
      <Contadores
        etiqueta="Filtrar por tipo" activo={tipo} onElegir={(id) => setTipo(id === tipo ? 'TODOS' : id)}
        items={TIPOS.map((t) => ({ ...t, valor: <CifraViva valor={t.id === 'TODOS' ? base.length : base.filter((c) => c.autor.perfil === t.id).length} /> }))}
      />
      {origen.isPending ? <Cargando /> : origen.isError ? <ErrorVista onReintentar={origen.refetch} /> : lista.length ? (
        <div className={`co-personas ${personas.isPlaceholderData && !enSeguidos ? 'is-buscando' : ''}`}>
          {lista.map((c) => (
            <TarjetaPersona
              key={`${c.autor.usuarioId}-${c.autor.perfil}`} autor={c.autor} publicaciones={c.publicaciones} siguiendo={ids.has(c.autor.usuarioId)} propio={c.autor.usuarioId === cuenta}
              onSeguir={() => seguir.mutate({ ...c, seguir: !ids.has(c.autor.usuarioId) })} onAbrir={() => recordarBusqueda(cuenta, c.autor)}
            />
          ))}
        </div>
      ) : enSeguidos && tipo === 'TODOS' ? (
        <Vacio icono={UserPlus} titulo="Aún no sigues a nadie" accion={<button type="button" className="vp-boton" onClick={() => setPestana('buscar')}>Buscar personas</button>}>Sigue a quien publique cosas que te sirvan y quedará aquí.</Vacio>
      ) : <SinResultados que="personas" onLimpiar={limpiar} />}
      {nodo}
    </VistaPerfil>
  );
}
