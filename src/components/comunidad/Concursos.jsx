import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Award, CheckCircle2, Gift, Trophy, Users } from 'lucide-react';
import { contestPath } from '../../routes/paths';
import { listarConcursos, resumenConcursos } from '../../services/comunidadApi';
import { faltante, hitoConcurso, insigniaConcurso, montoCorto, PESTANA_DE } from '../../utils/comunidad';
import { Cargando, CifraViva, Contadores, ErrorVista, Estado, useInclinar, Vacio, VistaPerfil } from '../vista';
import CuentaRegresiva from './CuentaRegresiva';
import { FotoPremio } from './Piezas';
import { useCuentaId } from './usarComunidad';

const PESTANAS = [
  { id: 'VIGENTES', texto: 'Abiertos', vacio: ['No hay concursos abiertos', 'Te avisaremos cuando parta uno nuevo.'] },
  { id: 'PROXIMOS', texto: 'Próximos', vacio: ['No hay concursos anunciados', 'Cuando anunciemos el próximo, lo verás aquí.'] },
  { id: 'FINALIZADOS', texto: 'Finalizados', vacio: ['Aún no termina ninguno', 'Aquí verás quién ganó cada concurso.'] },
];

function TarjetaConcurso({ concurso: c, onFin }) {
  const inclinar = useInclinar(2);
  const insignia = insigniaConcurso(c, Date.now());
  const hito = hitoConcurso(c);
  return (
    <Link className="co-concurso" to={contestPath(c.id)} {...inclinar}>
      <span className="co-concurso-foto"><FotoPremio src={c.imagenUrl} /><Estado tono={insignia.tono}>{insignia.texto}</Estado></span>
      <span className="co-concurso-texto">
        <b>{c.titulo}</b>
        <span className="co-premio"><Gift size={19} aria-hidden="true" /> <span>{c.premio}</span>{c.premioValor ? <em>{montoCorto(c.premioValor)}</em> : null}</span>
        {hito ? <CuentaRegresiva iso={hito.iso} etiqueta={hito.etiqueta} compacta onFin={onFin} /> : c.ganador ? <span className="co-ganador"><Award size={19} aria-hidden="true" /> Ganó {c.ganador.nombre}</span> : <span>Estamos eligiendo al ganador.</span>}
        <small><Users size={17} aria-hidden="true" /> {c.participaciones} {c.participaciones === 1 ? 'participación' : 'participaciones'}</small>
        {c.miParticipacionId ? <span className="co-dentro"><CheckCircle2 size={19} aria-hidden="true" /> Ya estás participando</span> : <span className="vp-boton">{c.estado === 'VIGENTE' ? 'Ver y participar' : 'Ver concurso'} <ArrowRight size={18} aria-hidden="true" /></span>}
      </span>
    </Link>
  );
}

export default function Concursos() {
  const cuenta = useCuentaId();
  const navegar = useNavigate();
  const [elegida, setElegida] = useState(null);
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['comunidad', cuenta, 'concursos'], queryFn: listarConcursos, staleTime: 60_000 });
  const resumen = useQuery({ queryKey: ['comunidad', cuenta, 'concursos-resumen'], queryFn: resumenConcursos, staleTime: 60_000 });

  const de = (id) => (data || []).filter((c) => PESTANA_DE[c.estado] === id);
  const activa = elegida || PESTANAS.find((p) => de(p.id).length)?.id || 'VIGENTES';
  const lista = de(activa);
  const abierto = de('VIGENTES').sort((a, b) => a.terminaEn.localeCompare(b.terminaEn))[0];
  const porEntrar = de('VIGENTES').find((c) => !c.miParticipacionId);
  const dias = abierto && faltante(abierto.terminaEn, Date.now()).dias;
  const consejo = !data ? null
    : porEntrar ? { texto: `Puedes ganar ${porEntrar.premio}. ${dias > 1 ? `Quedan ${dias} días` : 'Queda muy poco'} y participar es gratis.`, boton: 'Quiero participar', alTocar: () => navegar(contestPath(porEntrar.id)) }
      : abierto ? { texto: `Ya estás dentro de «${abierto.titulo}». Te avisamos cuando haya ganador.`, boton: 'Ver mi concurso', alTocar: () => navegar(contestPath(abierto.id)), tono: 'verde' }
        : { texto: 'Ahora no hay concursos abiertos. Te avisaré cuando parta el próximo.' };
  const r = resumen.data;

  return (
    <VistaPerfil vista="concursos" perfil="comunidad" icono={Trophy} consejo={consejo}>
      {r && (r.realizados > 0 || r.participantes > 0) && (
        <Contadores etiqueta="Concursos en cifras" items={[
          { id: 'realizados', valor: <CifraViva valor={r.realizados} />, texto: 'Con ganador', icono: Trophy, tono: 'ambar' },
          { id: 'participantes', valor: <CifraViva valor={r.participantes} />, texto: 'Participaciones', icono: Users, tono: 'azul' },
          r.premiosEntregados > 0 && { id: 'premios', valor: <CifraViva valor={r.premiosEntregados} formato={montoCorto} />, texto: 'En premios entregados', icono: Gift, tono: 'verde' },
        ]}
        />
      )}
      <div className="vp-pestanas" role="group" aria-label="Qué concursos ver">
        {PESTANAS.map((p) => <button key={p.id} type="button" aria-pressed={activa === p.id} onClick={() => setElegida(p.id)}>{p.texto}{data && ` (${de(p.id).length})`}</button>)}
      </div>
      {isPending ? <Cargando /> : isError ? <ErrorVista onReintentar={refetch} /> : lista.length
        ? <div className="co-concursos">{lista.map((c) => <TarjetaConcurso key={c.id} concurso={c} onFin={refetch} />)}</div>
        : <Vacio icono={Trophy} titulo={PESTANAS.find((p) => p.id === activa).vacio[0]}>{PESTANAS.find((p) => p.id === activa).vacio[1]}</Vacio>}
    </VistaPerfil>
  );
}
