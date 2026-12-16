import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MessagesSquare, Trophy } from 'lucide-react';
import { COMUNIDAD_ACTIVA } from '../../config/comunidad';
import { ROUTES } from '../../routes/paths';
import { listarConcursos } from '../../services/comunidadApi';
import { useCuentaId } from './usarComunidad';
import '../../styles/accesos-comunidad.css';

/**
 * Comunidad y Concursos a un toque, en la portada de los cuatro perfiles. En el celular no hay portada, así que van en el
 * resumen con `enFila`. Cuando hay concursos abiertos, dice cuántos.
 */
export default function AccesosComunidad({ enFila = false }) {
  const cuenta = useCuentaId();
  const { data } = useQuery({ queryKey: ['comunidad', cuenta, 'concursos'], queryFn: listarConcursos, staleTime: 60_000, enabled: COMUNIDAD_ACTIVA });
  if (!COMUNIDAD_ACTIVA) return null;
  const abiertos = (data || []).filter((c) => c.estado === 'VIGENTE').length;
  return (
    <nav className={`ac ${enFila ? 'is-fila' : ''}`} aria-label="Comunidad y concursos">
      <Link to={ROUTES.community}><MessagesSquare size={19} aria-hidden="true" /> Comunidad</Link>
      <Link to={ROUTES.contests} className={`is-concursos ${abiertos ? 'is-abierto' : ''}`}><Trophy size={19} aria-hidden="true" /> Concursos{abiertos > 0 && <b>{abiertos}<span> {abiertos === 1 ? 'abierto' : 'abiertos'}</span></b>}</Link>
    </nav>
  );
}
