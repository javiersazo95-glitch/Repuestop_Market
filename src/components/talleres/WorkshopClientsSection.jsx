import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarClock, History, Mail, MapPin, Car, Phone, QrCode, Star, UserCheck, UserPlus, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { profilePath } from '../../routes/paths';
import { APPOINTMENTS_UPDATED_EVENT, fetchMyAppointments } from '../../services/talleresStorage';
import { applyClientQuery, buildWorkshopClients, countActiveClientFilters, EMPTY_CLIENT_QUERY } from '../../utils/workshopClients';
import { consejoClientes } from '../../utils/consejosPerfil';
import AuctionAvatar from '../AuctionAvatar';
import { BarraBuscar, Cargando, Contadores, Elegir, ErrorVista, Estado, Ficha, FiltroOpciones, SinResultados, Vacio, VistaPerfil } from '../vista';
import '../../styles/vista-agenda.css';

const ORDEN = [
  { id: 'recent', texto: 'Última visita más reciente' },
  { id: 'oldest', texto: 'Hace más que no vienen' },
  { id: 'name', texto: 'Nombre (A-Z)' },
  { id: 'most', texto: 'Más citas' },
  { id: 'rating', texto: 'Mejor calificados' },
];
const NOTAS = [{ id: 'all', texto: 'Todos' }, { id: 'rated', texto: 'Con calificación' }, { id: 'unrated', texto: 'Sin calificación' }];
const CITAS = [{ id: 'all', texto: 'Todos' }, { id: 'current', texto: 'Con una cita por venir' }];

const cuantas = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;
const fecha = (iso) => {
  const dia = new Date(`${iso}T12:00:00`);
  return Number.isNaN(dia.getTime()) ? iso : dia.toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });
};

function Cliente({ cliente, marcado, onHistorial }) {
  return (
    <Ficha
      className={marcado ? 'vg-cliente is-marcada' : 'vg-cliente'}
      foto={<AuctionAvatar className="vg-cara-ficha" src={cliente.photoUrl} name={cliente.name} />}
      titulo={cliente.name}
      estado={<Estado tono={cliente.isReturning ? 'verde' : 'azul'}>{cliente.isReturning ? 'Ya atendido' : 'Nuevo'}</Estado>}
      datos={[
        cliente.rating && <span key="nota" className="vg-linea"><Star size={16} fill="#f5a300" color="#f5a300" aria-hidden="true" /> {cliente.rating.toFixed(1)} como comprador{cliente.ratingCount > 0 && ` · ${cuantas(cliente.ratingCount, 'calificación', 'calificaciones')}`}</span>,
        <span key="autos" className="vg-linea"><Car size={16} aria-hidden="true" /> {cliente.vehicles.join(', ') || 'Auto no informado'}</span>,
        cliente.location && <span key="donde" className="vg-linea"><MapPin size={16} aria-hidden="true" /> {cliente.location}</span>,
      ]}
      acciones={(
        <>
          <button type="button" className="vp-boton" onClick={onHistorial}><History size={17} aria-hidden="true" /> Ver sus citas</button>
          {cliente.phone && <a className="vp-boton is-suave" href={`tel:${cliente.phone}`} aria-label={`Llamar a ${cliente.name}`}><Phone size={17} aria-hidden="true" /> Llamar</a>}
          {cliente.email && <a className="vp-boton is-suave" href={`mailto:${cliente.email}`} aria-label={`Escribir un correo a ${cliente.name}`}><Mail size={17} aria-hidden="true" /> Correo</a>}
        </>
      )}
    >
      <div className="vp-etiquetas">
        <span>{cuantas(cliente.totalAppointments, 'cita', 'citas')}</span>
        <span>{cuantas(cliente.attendedAppointments, 'atendida', 'atendidas')}</span>
        {cliente.currentAppointments > 0 && <span>{cliente.currentAppointments} por venir</span>}
        <span>Última: {fecha(cliente.lastDate)}</span>
      </div>
    </Ficha>
  );
}

/** «Mis clientes»: quienes le agendaron alguna cita al taller. `?cliente=KEY` (desde una cita) deja a esa persona primero. */
export default function WorkshopClientsSection() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const elegido = searchParams.get('cliente');
  const [citas, setCitas] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState(EMPTY_CLIENT_QUERY);
  const cambiar = (parte) => setQuery((actual) => ({ ...actual, ...parte }));

  const cargar = useCallback(() => {
    setError('');
    fetchMyAppointments().then(setCitas).catch((err) => setError(err?.message || 'No pudimos cargar a tus clientes.'));
  }, []);
  useEffect(() => {
    cargar();
    window.addEventListener(APPOINTMENTS_UPDATED_EVENT, cargar);
    return () => window.removeEventListener(APPOINTMENTS_UPDATED_EVENT, cargar);
  }, [cargar]);

  const propio = String(user?.userId ?? user?.id ?? '');
  const clientes = useMemo(() => buildWorkshopClients((citas || []).filter((cita) => propio && String(cita.ownerUserId ?? '') === propio)), [citas, propio]);
  const visibles = useMemo(() => {
    const lista = applyClientQuery(clientes, query);
    // El cliente al que se llega desde una cita va primero.
    return elegido ? [...lista].sort((a, b) => Number(b.key === elegido) - Number(a.key === elegido)) : lista;
  }, [clientes, query, elegido]);

  const invitar = () => navigate(profilePath('invitar_compradores'));
  const conCita = clientes.filter((c) => c.currentAppointments > 0).length;
  const conocidos = clientes.filter((c) => c.isReturning).length;
  const consejo = citas && consejoClientes(clientes.length);

  return (
    <VistaPerfil vista="clientes_taller" className="vg" icono={Users} consejo={consejo && { ...consejo, alTocar: invitar }}
      accion={clientes.length > 0 && <button type="button" className="vp-boton is-suave" onClick={invitar}><QrCode size={17} aria-hidden="true" /> Invitar clientes</button>}>
      {!citas ? (error ? <ErrorVista onReintentar={cargar}>{error}</ErrorVista> : <Cargando texto="Cargando a tus clientes…" />) : clientes.length === 0 ? (
        <Vacio icono={Users} titulo="Todavía no tienes clientes aquí" accion={<button type="button" className="vp-boton" onClick={invitar}>Invitar clientes</button>}>
          Aquí aparecerán las personas que te agenden una cita, para que reconozcas rápido si es un cliente nuevo o uno que ya atendiste.
        </Vacio>
      ) : (
        <>
          <Contadores
            activo={query.activity === 'current' ? 'current' : query.status}
            onElegir={(id) => cambiar(id === 'current' ? { status: 'all', activity: 'current' } : { status: id, activity: 'all' })}
            items={[
              { id: 'all', valor: clientes.length, texto: 'Todos', icono: Users, tono: 'azul' },
              { id: 'returning', valor: conocidos, texto: 'Ya atendidos', icono: UserCheck, tono: 'verde' },
              { id: 'new', valor: clientes.length - conocidos, texto: 'Nuevos', icono: UserPlus, tono: 'morado' },
              { id: 'current', valor: conCita, texto: 'Con cita por venir', icono: CalendarClock, tono: 'ambar' },
            ]}
          />
          <BarraBuscar valor={query.text} onCambio={(text) => cambiar({ text })} placeholder="Busca por nombre, teléfono, auto o comuna"
            activos={countActiveClientFilters({ ...query, status: 'all' })} onLimpiar={() => cambiar({ rating: 'all', activity: 'all' })}
            filtros={(
              <>
                <FiltroOpciones titulo="Calificación como comprador" opciones={NOTAS} elegidas={query.rating} onElegir={(rating) => cambiar({ rating })} />
                <FiltroOpciones titulo="Citas" opciones={CITAS} elegidas={query.activity} onElegir={(activity) => cambiar({ activity })} />
              </>
            )}>
            <Elegir etiqueta="Ordenar" valor={query.sort} opciones={ORDEN} onCambio={(sort) => cambiar({ sort })} />
          </BarraBuscar>
          {visibles.length === 0 ? <SinResultados que="clientes" onLimpiar={() => setQuery(EMPTY_CLIENT_QUERY)} /> : (
            <div className="vp-lista is-doble">
              {visibles.map((cliente) => (
                <Cliente key={cliente.key} cliente={cliente} marcado={cliente.key === elegido}
                  onHistorial={() => navigate(`${profilePath('citas_taller')}?vista=historial&cliente=${encodeURIComponent(cliente.key)}`)} />
              ))}
            </div>
          )}
        </>
      )}
    </VistaPerfil>
  );
}
