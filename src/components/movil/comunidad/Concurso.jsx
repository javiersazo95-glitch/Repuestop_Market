import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { postPath, ROUTES } from '../../../routes/paths';
import { obtenerConcurso } from '../../../services/comunidadApi';
import { hitoConcurso, parrafosBases } from '../../../utils/comunidad';
import { precioTexto } from '../../../utils/ventas';
import { useDecir } from '../../comunidad/Piezas';
import { useCuentaId, useMiComunidad } from '../../comunidad/usarComunidad';
import { Boton, Cargando, Fallo, Ico, PantallaApp, Tocable, Txt, Vacio } from '../ui';
import Muro from './Muro';
import { Suspendido } from './Normas';
import { Cara, Etiqueta } from './piezas';
import { aParticipar, Compartir, Cuenta, ImagenPremio, miles } from './premios';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const dia = (d) => `${d.getDate()} ${MESES[d.getMonth()]} ${d.getFullYear()}`;
const hora = (d) => `${[d.getHours(), d.getMinutes()].map((n) => String(n).padStart(2, '0')).join(':')} h`;
const PASOS = [['document-text-outline', 'Lee y acepta las bases del concurso.'], ['create-outline', 'Publica tu participación en la Comunidad (una por persona).'], ['trophy-outline', 'Al cierre se elige al ganador y lo anunciamos aquí.']];

function Detalle({ concurso: c, yo, decir, onFin }) {
  const [verBases, setVerBases] = useState(false);
  const hito = hitoConcurso(c);
  const soloMira = c.soloCompradores && yo && !yo.perfiles.some((p) => p.perfil === 'COMPRADOR');
  return (
    <>
      <ImagenPremio concurso={c} grande />
      <div className="ac-concurso-titulo"><Txt v="h2">{c.titulo}</Txt><Compartir concurso={c} decir={decir} className="es-grande" /></div>
      <Txt c="muted" as="p" className="ac-parrafo">{c.descripcion}</Txt>
      <section className="ac-oro"><i><Ico n="gift" s={24} /></i><div><Txt v="overline">Premio</Txt><Txt v="strong" as="p">{c.premio}</Txt>{c.premioValor ? <Txt v="caption" c="muted" as="p">Valor referencial {precioTexto(c.premioValor)}</Txt> : null}</div></section>
      {hito && <Cuenta hito={hito} onFin={onFin} />}
      <dl className="ac-fechas">
        <div><Txt v="caption" c="muted" as="dt">{c.participaciones === 1 ? 'Participa' : 'Participan'}</Txt><Txt v="h3" as="dd">{miles(c.participaciones)}</Txt></div>
        {[['Inicio', new Date(c.iniciaEn)], ['Cierre', new Date(c.terminaEn)]].map(([texto, d]) => <div key={texto}><Txt v="caption" c="muted" as="dt">{texto}</Txt><dd><Txt v="label" w={700}>{dia(d)}</Txt><Txt v="caption" c="muted">{hora(d)}</Txt></dd></div>)}
      </dl>
      {c.ganador && (
        <Tocable to={c.ganadorPublicacionId ? postPath(c.ganadorPublicacionId) : undefined} disabled={c.ganadorPublicacionId ? undefined : true} className="ac-ganador es-grande" aria-label={`Ganó ${c.ganador.nombre}`}>
          <Cara autor={c.ganador} /><span><Txt v="overline">Ganó</Txt><Txt v="strong" l={1}>{c.ganador.nombre}</Txt><Etiqueta perfil={c.ganador.perfil} /></span><Ico n="trophy" s={32} c="var(--oro)" />
        </Tocable>
      )}
      <Suspendido yo={yo} />
      {c.miParticipacionId ? <Boton tipo="tonal" ancho to={postPath(c.miParticipacionId)}>Ver mi participación</Boton>
        : c.estado === 'VIGENTE' && (soloMira ? <Txt v="caption" c="muted" as="p" centro>En este concurso participan solo compradores.</Txt> : !yo?.suspendido && <Boton alto="lg" ancho icono="gift" to={aParticipar(c.id)}>¡Participar ahora!</Boton>)}
      <section className="ac-pasos"><Txt v="h3">Cómo participar</Txt><ol>{PASOS.map(([icono, texto], i) => <li key={texto}><Txt v="label" w={700}>{i + 1}</Txt><Ico n={icono} s={20} c="var(--p)" /><Txt>{texto}</Txt></li>)}</ol></section>
      <section className="ac-bases">
        <button type="button" aria-expanded={verBases} onClick={() => setVerBases((v) => !v)}><Ico n="document-text-outline" s={20} /><Txt v="strong">{verBases ? 'Ocultar las bases' : 'Leer las bases del concurso'}</Txt><Ico n={verBases ? 'chevron-up' : 'chevron-down'} s={20} /></button>
        {verBases && parrafosBases(c.bases).map((p) => <Txt key={p} v="caption" as="p">{p}</Txt>)}
      </section>
      <Txt v="h3">Participaciones ({miles(c.participaciones)})</Txt>
      <Muro clave={`concurso-${c.id}`} filtro={{ concurso: c.id }} vacio="Todavía nadie participa. ¡Anímate!" decir={decir} />
    </>
  );
}

/** Un concurso: premio, cuánto falta, cómo participar, bases, ganador y participaciones (`app/comunidad/concurso/[id]`). */
export default function Concurso({ id }) {
  const numero = Number(id);
  const cuenta = useCuentaId();
  const { decir, nodo } = useDecir();
  const { data: yo } = useMiComunidad();
  const { data, isPending, isError, error, refetch } = useQuery({ queryKey: ['comunidad', cuenta, 'concurso', numero], queryFn: () => obtenerConcurso(numero), enabled: numero > 0, retry: false });
  return (
    <PantallaApp titulo="Concurso" volver={ROUTES.contests} className="ac ac-amplia">
      {!(numero > 0) ? <Vacio icono="trophy-outline" titulo="No encontramos este concurso" accion={<Link className="ap-enlace" to={ROUTES.contests}>Ver los concursos</Link>} />
        : isPending ? <Cargando filas={3} alto={160} /> : isError ? <Fallo titulo="No pudimos abrir el concurso" onReintentar={refetch}>{error.message}</Fallo>
          : <Detalle concurso={data} yo={yo} decir={decir} onFin={refetch} />}
      {nodo}
    </PantallaApp>
  );
}
