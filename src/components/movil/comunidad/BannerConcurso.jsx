import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, generatePath } from 'react-router-dom';
import { ROUTES } from '../../../routes/paths';
import { listarConcursos } from '../../../services/comunidadApi';
import { useCuentaId } from '../../comunidad/usarComunidad';
import { Ico, Txt } from '../ui';
import '../../../styles/movil-comunidad.css';

/** El concurso que está recibiendo participaciones. Sin ninguno (o si falla) no se muestra nada. */
export default function BannerConcurso() {
  const cuenta = useCuentaId();
  const { data } = useQuery({ queryKey: ['comunidad', cuenta, 'concursos'], queryFn: listarConcursos, staleTime: 60_000 });
  const concurso = (Array.isArray(data) ? data : []).find((c) => c.estado === 'VIGENTE');
  if (!concurso) return null;
  return (
    <Link to={generatePath(ROUTES.contest, { id: String(concurso.id) })} className="ac-concurso" aria-label={`Ver concurso ${concurso.titulo}`}>
      <img src="/comunidad/regalo.webp" alt="" />
      <span><em><Ico n="trophy-outline" s={11} /> Concurso</em><Txt v="strong" w={800} l={2}>{concurso.titulo}</Txt><Txt v="label" w={400} c="muted" l={3}>{concurso.descripcion}</Txt></span>
      <b>Ver concurso <Ico n="arrow-forward" s={12} /></b>
    </Link>
  );
}
