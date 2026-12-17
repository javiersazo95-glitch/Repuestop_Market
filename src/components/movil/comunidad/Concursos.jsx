import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ROUTES } from '../../../routes/paths';
import { listarConcursos, resumenConcursos } from '../../../services/comunidadApi';
import { montoCorto, PESTANA_DE } from '../../../utils/comunidad';
import { useDecir } from '../../comunidad/Piezas';
import { useCuentaId, useMiComunidad } from '../../comunidad/usarComunidad';
import { Cargando, Fallo, Ico, PantallaApp, Pestanas, Portada, Txt, Vacio } from '../ui';
import { HojaBases, miles, TarjetaConcurso } from './premios';

const VACIOS = { VIGENTES: 'Ahora no hay concursos abiertos. Revisa los próximos.', PROXIMOS: 'Pronto anunciaremos nuevos concursos.', FINALIZADOS: 'Aún no hay concursos terminados.' };

/** Concursos de la Comunidad (`app/comunidad/concursos`). */
export default function Concursos() {
  const cuenta = useCuentaId();
  const { decir, nodo } = useDecir();
  const { data: yo } = useMiComunidad();
  const [elegida, setElegida] = useState(null);
  const [bases, setBases] = useState(null);
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['comunidad', cuenta, 'concursos'], queryFn: listarConcursos, staleTime: 60_000 });
  const { data: r } = useQuery({ queryKey: ['comunidad', cuenta, 'concursos-resumen'], queryFn: resumenConcursos, staleTime: 60_000 });

  const de = (id) => (data || []).filter((c) => PESTANA_DE[c.estado] === id);
  // Se abre en la primera pestaña que tenga algo.
  const activa = elegida || Object.keys(VACIOS).find((id) => de(id).length) || 'VIGENTES';
  const visibles = de(activa);
  const esComprador = !yo || yo.perfiles.some((p) => p.perfil === 'COMPRADOR');
  const puede = (c) => !c.soloCompradores || esComprador;
  const cifras = r && [['trophy', miles(r.realizados), r.realizados === 1 ? 'Concurso realizado' : 'Concursos realizados'], ['people', miles(r.participantes), 'Participantes'], r.premiosEntregados > 0 && ['gift', `+${montoCorto(r.premiosEntregados)}`, 'En premios entregados']].filter(Boolean);

  return (
    <PantallaApp titulo="Concursos" volver={ROUTES.community} className="ac ac-amplia">
      <Portada imagen="/comunidad/banner-concursos.webp" proporcion={1200 / 560} alt="¡Participa en nuestros concursos! Gana increíbles premios, conoce la app y sé parte de la comunidad automotriz más completa." />
      {r && (r.realizados > 0 || r.participantes > 0) && <ul className="ac-cifras" aria-label="Concursos en cifras">{cifras.map(([icono, n, texto]) => <li key={texto}><i><Ico n={icono} s={20} /></i><Txt v="strong" l={1}>{n}</Txt><Txt v="caption" c="muted" centro l={2}>{texto}</Txt></li>)}</ul>}
      <Pestanas compacto etiqueta="Qué concursos ver" activa={activa} onElegir={setElegida} items={[{ id: 'VIGENTES', texto: 'Vigentes', cuantos: de('VIGENTES').length }, { id: 'PROXIMOS', texto: 'Próximos' }, { id: 'FINALIZADOS', texto: 'Finalizados' }]} />
      {isPending ? <Cargando filas={1} alto={420} /> : isError ? <Fallo titulo="No pudimos cargar los concursos" onReintentar={refetch} />
        : visibles.length ? visibles.map((c) => <TarjetaConcurso key={c.id} concurso={c} puede={puede(c)} decir={decir} onBases={() => setBases(c)} onFin={refetch} />)
          : <Vacio icono="trophy-outline" titulo="Por ahora no hay concursos aquí">{VACIOS[activa]}</Vacio>}
      {bases && <HojaBases concurso={bases} puede={puede(bases)} onCerrar={() => setBases(null)} />}
      {nodo}
    </PantallaApp>
  );
}
