import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CalendarX2, Lock, Star, Store } from 'lucide-react';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { ROUTES, profilePath, tallerPath } from '../../routes/paths';
import { fetchCupoCitas, fetchTalleres } from '../../services/talleresStorage';
import { talleresParaReservar } from '../../utils/cupoCitas';
import { abrirCandado } from '../../utils/permisosTienda';
import { formatDistanceKm } from '../../utils/geoDistance';
import { abrirTiendita } from '../tiendita/Tiendita';
import '../../styles/cupo-citas.css';

const CITAS = 'citas.max_mes';

/** Citas del taller · cuántas lleva este mes de las que incluye su plan; con el Gratis, que no las recibe. Sin tope no aparece. */
export function CupoCitas() {
  const { permitido } = usePermisosCuenta();
  const { data: c } = useQuery({ queryKey: ['citas', 'cupo'], queryFn: fetchCupoCitas, staleTime: 30_000, retry: false });
  if (!permitido(CITAS) || (c?.activo && c.tope === 0)) {
    return (
      <section className="cc" aria-label="Citas en línea">
        <div>
          <p><Lock size={18} aria-hidden="true" /> <b>Con el plan Gratis no recibes citas en línea</b></p>
          <small>Las que ya aceptaste siguen aquí: puedes verlas y terminarlas.</small>
        </div>
        <span><button type="button" className="vp-boton" onClick={() => abrirCandado(CITAS)}>Ver planes</button></span>
      </section>
    );
  }
  if (!c?.activo || c.tope == null) return null;
  const cerca = c.completo || c.usadas * 100 >= c.tope * 80;
  const renueva = new Date(`${c.renuevaEl}T12:00:00`).toLocaleDateString('es-CL', { day: 'numeric', month: 'long' });
  return (
    <section className={`cc ${c.completo ? 'is-completo' : cerca ? 'is-cerca' : ''}`} aria-label="Citas de este mes">
      <div>
        <p><b>{c.usadas} de {c.tope}</b> citas confirmadas este mes</p>
        <i role="progressbar" aria-valuenow={Math.min(c.usadas, c.tope)} aria-valuemin={0} aria-valuemax={c.tope} aria-label="Citas usadas"><span style={{ width: `${Math.min(100, (c.usadas / c.tope) * 100)}%` }} /></i>
        <small>{c.completo ? `No recibes reservas nuevas hasta el ${renueva}. Las confirmadas siguen igual.` : `Se renuevan el ${renueva}.`}</small>
      </div>
      {cerca && (
        <span>
          <button type="button" className="vp-boton" onClick={() => abrirTiendita('extras')}>Sumar 10 citas</button>
          <Link className="vp-boton is-suave" to={profilePath('mi_plan')}>Ver planes</Link>
        </span>
      )}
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
