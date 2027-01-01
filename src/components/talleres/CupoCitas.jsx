import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CalendarX2, Star, Store } from 'lucide-react';
import { useContador, usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { ROUTES, tallerPath } from '../../routes/paths';
import { fetchTalleres } from '../../services/talleresStorage';
import { talleresParaReservar } from '../../utils/cupoCitas';
import { abrirCandado } from '../../utils/permisosTienda';
import { formatDistanceKm } from '../../utils/geoDistance';
import Candado from '../planes/Candado';
import Contador from '../planes/Contador';
import { abrirTiendita } from '../tiendita/Tiendita';
import '../../styles/cupo-citas.css';

const CITAS = 'citas.max_mes';
/** Desde aquí se ofrece sumar citas: antes de quedarse sin ninguna. */
const CERCA = 0.8;

/** Citas del taller · cuántas le quedan este mes. Sin tope no aparece; con un plan sin citas en línea, el candado. */
export function CupoCitas() {
  const { permitido } = usePermisosCuenta();
  const cupo = useContador(CITAS);
  if (!permitido(CITAS)) {
    return (
      <button type="button" className="cc es-cerrado" onClick={() => abrirCandado(CITAS)}>
        <span><b>Tu plan no recibe citas en línea</b><small>Las que ya aceptaste siguen aquí: puedes verlas y terminarlas.</small></span>
        <Candado clave={CITAS} />
      </button>
    );
  }
  if (!cupo) return null;
  return (
    <section className="cc-cupo" aria-label="Citas de este mes">
      <Contador clave={CITAS} />
      {cupo.lleno && <small>Hasta entonces no recibes reservas nuevas. Las confirmadas siguen igual.</small>}
      {cupo.usados >= cupo.maximo * CERCA && <button type="button" className="vp-boton" onClick={() => abrirTiendita('extras')}>Sumar 10 citas</button>}
    </section>
  );
}

/** Perfil de un taller que completó sus citas del mes: se le puede escribir, y aquí hay otros cerca que sí reciben. */
export function CitasCompletas({ taller }) {
  const { data = [] } = useQuery({ queryKey: ['talleres', 'para-reservar'], queryFn: async () => (await fetchTalleres()).talleres, staleTime: 60_000, retry: false });
  const otros = talleresParaReservar(data, taller);
  return (
    <section className="container cc-otros" aria-labelledby="cc-titulo">
      <div>
        <CalendarX2 size={26} aria-hidden="true" />
        <p><b id="cc-titulo">Este taller completó sus citas de este mes</b><span>{otros.length ? 'Puedes escribirle o pedir hora en otro taller cercano.' : 'Puedes escribirle para coordinar.'}</span></p>
      </div>
      {otros.length > 0 && (
        <ul>
          {otros.map(({ taller: t, km }) => (
            <li key={t.id}>
              <Link to={tallerPath(t)} aria-label={`Pedir hora en ${t.name}`}>
                {t.logo ? <img src={t.logo} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <i aria-hidden="true"><Store size={20} /></i>}
                <span><b>{t.name}</b><small>{[t.commune, km != null && formatDistanceKm(km)].filter(Boolean).join(' · ')}{t.reviewsCount > 0 && <> · <Star size={12} fill="currentColor" aria-hidden="true" /> {Number(t.rating).toFixed(1).replace('.', ',')}</>}</small></span>
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link className="cc-todos" to={ROUTES.talleres}>Ver todos los talleres</Link>
    </section>
  );
}
