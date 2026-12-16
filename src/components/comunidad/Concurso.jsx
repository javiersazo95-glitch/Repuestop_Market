import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Award, CalendarDays, CheckCircle2, FileText, Gift, Share2, Trophy, Users } from 'lucide-react';
import { postPath, ROUTES } from '../../routes/paths';
import { obtenerConcurso } from '../../services/comunidadApi';
import { fechaHora, hitoConcurso, insigniaConcurso, montoCorto, parrafosBases, textoCompartir } from '../../utils/comunidad';
import { Aviso, Cargando, CifraViva, Confeti, ErrorVista, Estado, HojaVista, Vacio } from '../vista';
import CuentaRegresiva from './CuentaRegresiva';
import HojaPublicar from './HojaPublicar';
import Muro from './Muro';
import { AvisoSuspendido, useNormas } from './Normas';
import { Firma, FotoPremio, useDecir } from './Piezas';
import { useCuentaId } from './usarComunidad';

const PASOS = ['Lee y acepta las bases del concurso.', 'Publica tu participación en la Comunidad (una por persona).', 'Al cierre se elige al ganador y lo anunciamos aquí.'];

export default function Concurso({ id }) {
  const numero = Number(id);
  const cuenta = useCuentaId();
  const { decir, nodo } = useDecir();
  const { yo, exigir, hojaNormas } = useNormas();
  const [hoja, setHoja] = useState(null);
  const [fiesta, setFiesta] = useState(0);
  const { data: c, isPending, isError, error, refetch } = useQuery({ queryKey: ['comunidad', cuenta, 'concurso', numero], queryFn: () => obtenerConcurso(numero), enabled: numero > 0, retry: false });

  const volver = <Link className="vp-enlace co-volver" to={ROUTES.contests}><ArrowLeft size={18} aria-hidden="true" /> Ver todos los concursos</Link>;
  if (!(numero > 0)) return <div className="vp">{volver}<Vacio titulo="No encontramos este concurso" /></div>;
  if (isPending) return <div className="vp">{volver}<Cargando filas={2} /></div>;
  if (isError) return <div className="vp">{volver}<ErrorVista titulo="No pudimos abrir este concurso" onReintentar={refetch}>{error.message}</ErrorVista></div>;

  const insignia = insigniaConcurso(c, Date.now());
  const hito = hitoConcurso(c);
  const soloMira = c.soloCompradores && yo && !yo.perfiles.some((p) => p.perfil === 'COMPRADOR');
  const puede = c.estado === 'VIGENTE' && !c.miParticipacionId && yo && !yo.suspendido && !soloMira;

  const compartir = async () => {
    const datos = { title: c.titulo, text: textoCompartir(c), url: window.location.href };
    try {
      if (navigator.share) await navigator.share(datos);
      else { await navigator.clipboard.writeText(`${datos.text} ${datos.url}`); decir('Enlace copiado'); }
    } catch (e) { if (e.name !== 'AbortError') decir('No pudimos copiar el enlace'); }
  };

  return (
    <div className="vp co-detalle is-ancho">
      <Confeti clave={fiesta} />
      {volver}
      <section className="co-portada">
        <div className="co-portada-foto"><FotoPremio src={c.imagenUrl} /></div>
        <div className="co-portada-texto">
          <Estado tono={insignia.tono} icono={Trophy}>{insignia.texto}</Estado>
          <h1>{c.titulo}</h1>
          <p className="co-premio"><Gift size={22} aria-hidden="true" /> <span>Premio: <b>{c.premio}</b></span>{c.premioValor ? <em>{montoCorto(c.premioValor)}</em> : null}</p>
          {hito && <CuentaRegresiva iso={hito.iso} etiqueta={hito.etiqueta} onFin={refetch} />}
          <div className="co-portada-acciones">
            {puede && <button type="button" className="vp-guia-boton" onClick={() => exigir(() => setHoja('participar'))}><Trophy size={19} aria-hidden="true" /> Participar gratis</button>}
            {c.miParticipacionId && <Link className="vp-guia-boton" to={postPath(c.miParticipacionId)}><CheckCircle2 size={19} aria-hidden="true" /> Ver mi participación</Link>}
            <button type="button" className="co-claro" onClick={() => setHoja('bases')}><FileText size={19} aria-hidden="true" /> Bases</button>
            <button type="button" className="co-claro" onClick={compartir}><Share2 size={19} aria-hidden="true" /> Compartir</button>
          </div>
        </div>
      </section>

      <AvisoSuspendido yo={yo} />
      {soloMira && c.estado === 'VIGENTE' && <Aviso icono={Users}>En este concurso participan solo compradores.</Aviso>}
      {c.miParticipacionId && c.estado === 'VIGENTE' && <Aviso tono="verde" icono={CheckCircle2} titulo="Ya estás participando">Te avisamos cuando elijamos al ganador.</Aviso>}
      {c.estado === 'EN_REVISION' && <Aviso tono="ambar" icono={Award} titulo="Eligiendo al ganador">Ya no se reciben participaciones. Lo anunciaremos aquí.</Aviso>}
      {c.ganador && (
        <section className="co-gano">
          <Award size={34} aria-hidden="true" />
          <div><small>{c.ganador.usuarioId === cuenta ? '¡Ganaste este concurso!' : 'Ganó este concurso'}</small><Firma autor={c.ganador} tamano={52} /></div>
          {c.ganadorPublicacionId && <Link className="vp-boton" to={postPath(c.ganadorPublicacionId)}>Ver lo que publicó</Link>}
        </section>
      )}

      <div className="co-dos">
      <div className="co-info">
        <section className="vp-caja"><h3>De qué se trata</h3><p className="co-hoja-texto">{c.descripcion}</p></section>
        <section className="vp-caja"><h3>Cómo participar</h3><ol className="co-pasos">{PASOS.map((p, i) => <li key={p}><b>{i + 1}</b> {p}</li>)}</ol></section>
        <section className="vp-caja co-fechas">
          <h3>Fechas</h3>
          <p><CalendarDays size={19} aria-hidden="true" /> <span>Parte <b>{fechaHora(c.iniciaEn)}</b></span></p>
          <p><CalendarDays size={19} aria-hidden="true" /> <span>Cierra <b>{fechaHora(c.terminaEn)}</b></span></p>
          <p><Users size={19} aria-hidden="true" /> <span><b><CifraViva valor={c.participaciones} /></b> {c.participaciones === 1 ? 'participación' : 'participaciones'}</span></p>
        </section>
      </div>

      {c.estado !== 'PROXIMO' && (
        <section className="co-conversa">
          <h2>Participaciones</h2>
          <Muro clave={`concurso-${c.id}`} filtro={{ concurso: c.id }} decir={decir} vacio={<Vacio icono={Trophy} titulo="Aún no participa nadie" accion={puede && <button type="button" className="vp-boton" onClick={() => exigir(() => setHoja('participar'))}>Participar</button>}>{c.estado === 'VIGENTE' ? 'La primera puede ser la tuya.' : 'Este concurso no recibió participaciones.'}</Vacio>} />
        </section>
      )}
      </div>

      {hoja === 'bases' && <HojaVista titulo="Bases del concurso" bajada={c.titulo} icono={<FileText size={24} aria-hidden="true" />} onCerrar={() => setHoja(null)} pie={<button type="button" className="vp-boton" onClick={() => setHoja(null)}>Entendido</button>}>{parrafosBases(c.bases).map((p) => <p key={p} className="co-hoja-texto">{p}</p>)}</HojaVista>}
      {hoja === 'participar' && <HojaPublicar yo={yo} concurso={c} onCerrar={() => setHoja(null)} onPublicada={() => { setHoja(null); setFiesta(Date.now()); window.scrollTo({ top: 0, behavior: 'smooth' }); decir('¡Ya estás participando! Mucha suerte.'); }} />}
      {hojaNormas}
      {nodo}
    </div>
  );
}
