import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CalendarClock, MapPin } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { etiquetaCitaVigente } from '../../data/agendaConfig';
import { profilePath } from '../../routes/paths';
import { fetchMyAppointments } from '../../services/talleresStorage';
import { autosEnElTaller, estadoDelAvance, textoCliente } from '../../utils/avanceTrabajo';
import { vehiculoTitulo } from '../../utils/garage/garage';
import { cuandoEs } from '../taller/TarjetaTrabajo';
import { BarraVida, Estado } from '../vista';
import FotoAuto from './FotoAuto';
import SeguimientoTrabajo from './SeguimientoTrabajo';
import '../../styles/avance-trabajo.css';

/** Los autos del dueño que están (o estarán pronto) en un taller, con el avance del trabajo. Se refresca cada minuto. */
export function useAutosEnTaller(autos, activa = true) {
  const { user } = useAuth();
  const yo = String(user?.userId ?? user?.id ?? '');
  const hay = Boolean(activa && yo && autos?.length);
  const citas = useQuery({ queryKey: ['garage', 'citas'], queryFn: ({ signal }) => fetchMyAppointments({ signal }), enabled: hay, refetchInterval: 60_000, staleTime: 20_000 });
  return hay ? autosEnElTaller(citas.data || [], autos, yo, new Date()) : [];
}

/** Lo que dice Repuestín del auto que está en el taller. */
export function consejoEnTaller({ cita, auto, avance, llego }) {
  const { actual, listo } = estadoDelAvance(avance);
  const nombre = vehiculoTitulo(auto);
  if (listo) return { texto: `Tu ${nombre} está listo en ${cita.tallerName || 'el taller'}. Coordina el retiro con ellos.` };
  if (!llego) return { texto: `${cita.tallerName || 'El taller'} te espera ${cuandoEs(cita, new Date()).toLowerCase()} con tu ${nombre}. Aquí verás cada fase del trabajo.` };
  return { texto: `${textoCliente(actual, true)}. Te aviso apenas el taller termine cada fase.` };
}

const rutaCita = (cita) => `${profilePath('mi_taller')}?${new URLSearchParams({ citas: 'pedidas', cita: cita.id })}`;

/** Cada auto en el taller: su foto, en qué fase va y la línea de tiempo del trabajo con lo que el taller ha marcado. */
export default function AutoEnTaller({ items }) {
  if (!items?.length) return null;
  const ahora = new Date();
  return (
    <section className="vp av-garage-lista" aria-label="Tus autos en el taller">
      {items.map(({ cita, auto, avance, llego }) => {
        const { actual, listo, porcentaje, hechas, total, empezado } = estadoDelAvance(avance);
        const [tono, chapa] = listo ? ['verde', 'Listo para retirar'] : llego ? ['azul', 'En el taller'] : ['gris', 'Por llegar'];
        return (
          <article key={cita.id} className={`vp-caja av-garage is-${tono}`}>
            <div className="av-garage-foto">
              <FotoAuto auto={auto} alt="" />
              <Estado tono={tono}>{chapa}</Estado>
            </div>
            <div className="av-garage-cuerpo">
              <header>
                <small>{cita.tallerName || 'Tu taller'}</small>
                <h3>{listo ? `¡Tu ${vehiculoTitulo(auto)} está listo!` : empezado ? textoCliente(actual, true) : llego ? `Tu ${vehiculoTitulo(auto)} está en el taller` : `Tu hora con tu ${vehiculoTitulo(auto)}`}</h3>
                <p>
                  {empezado ? `${hechas} de ${total} fases listas` : <><CalendarClock size={15} aria-hidden="true" /> {cuandoEs(cita, ahora)} · {etiquetaCitaVigente(cita.date, cita.time)}</>}
                  {cita.workshopAddress && <span><MapPin size={15} aria-hidden="true" /> {cita.workshopAddress}</span>}
                </p>
              </header>
              {empezado && <BarraVida valor={porcentaje} color={listo ? '#12945a' : '#0F4EC2'} etiqueta={`Avance del trabajo: ${porcentaje}%`} />}
              {empezado ? <SeguimientoTrabajo avance={avance} ahora={ahora} />
                : <p className="av-garage-espera">Cuando el taller empiece, aquí verás cada fase: cuando llegue, cuando sepan qué tiene, mientras lo reparan y cuando esté listo para retirar.</p>}
              <footer><Link className="vp-enlace" to={rutaCita(cita)}>Ver mi cita y escribirle al taller <ArrowRight size={16} aria-hidden="true" /></Link></footer>
            </div>
          </article>
        );
      })}
    </section>
  );
}
