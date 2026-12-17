import React, { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { contestPath, postPath, ROUTES } from '../../../routes/paths';
import { resolveMediaUrl } from '../../../services/api';
import { obtenerConcurso } from '../../../services/comunidadApi';
import { ETIQUETA_PERFIL, ETIQUETA_TEMA, ETIQUETA_TIPO } from '../../../utils/comunidad';
import { vehiculoTitulo } from '../../../utils/garage/garage';
import { usePublicar, useSubirFotos } from '../../comunidad/formularios';
import { useCuentaId, useMiComunidad } from '../../comunidad/usarComunidad';
import { Boton, Campo, Cargando, Chip, Fallo, Ico, PantallaApp, Txt, Vacio } from '../ui';
import Normas from './Normas';
import { Cara, Etiqueta } from './piezas';

const MAX_FOTOS = 4;

function Grupo({ titulo, opciones, elegida, onElegir }) {
  return <div className="ac-grupo" role="group" aria-label={titulo}><Txt v="label" c="muted">{titulo}</Txt><div className="ap-chips">{opciones.map(([id, texto]) => <Chip key={id} activo={elegida === id} onClick={() => onElegir(id)}>{texto}</Chip>)}</div></div>;
}

/** Hasta cuatro fotos, de la galería o con la cámara. `desde`: cuál se abre al entrar, si se tocó su botón en la portada. */
function Fotos({ fotos, onCambio, onSubiendo, desde }) {
  const campo = useRef(null);
  const { subiendo, error, elegir } = useSubirFotos({ fotos, onCambio, maximo: MAX_FOTOS, onSubiendo });
  const abrir = (de) => {
    if (de === 'camara') campo.current.setAttribute('capture', 'environment'); else campo.current.removeAttribute('capture');
    campo.current.click();
  };
  useEffect(() => { if (desde) abrir(desde); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {fotos.length + subiendo > 0 && (
        <ul className="ac-fotos">
          {fotos.map((f, i) => <li key={f}><img src={resolveMediaUrl(f)} alt={`Foto ${i + 1}`} referrerPolicy="no-referrer" /><button type="button" aria-label={`Quitar foto ${i + 1}`} onClick={() => onCambio(fotos.filter((x) => x !== f))}><Ico n="close" s={14} /></button></li>)}
          {Array.from({ length: subiendo }, (_, i) => <li key={i}><span className="ap-giro" role="status" aria-label="Subiendo la foto" /></li>)}
        </ul>
      )}
      {fotos.length < MAX_FOTOS && <div className="ac-fila">{[['galeria', 'Galería', 'image-outline'], ['camara', 'Cámara', 'camera-outline']].map(([de, texto, icono]) => <Boton key={de} tipo="borde" alto="sm" disabled={subiendo > 0} onClick={() => abrir(de)}><Ico n={icono} s={16} /> {texto}</Boton>)}</div>}
      <input ref={campo} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={elegir} />
      {error && <Txt v="caption" c="error" as="p" role="alert">{error}</Txt>}
    </>
  );
}

function Formulario({ yo, concurso, foto, tipo }) {
  const ir = useNavigate();
  const f = usePublicar({ yo, tipo: tipo || 'CONSULTA', concurso, onPublicada: (nueva) => ir(postPath(nueva.id), { replace: true }) });
  const autor = f.perfiles.find((p) => p.perfil === f.perfil);
  if (!autor) return <Vacio icono="people-outline" titulo="En este concurso participan solo compradores." />;
  return (
    <form className="ac-publicar" onSubmit={(e) => { e.preventDefault(); if (f.listo) f.enviar.mutate(); }}>
      <div className="ac-yo"><Cara autor={autor} /><span><Txt v="strong" l={1}>{autor.nombre}</Txt><Etiqueta perfil={autor.perfil} /></span></div>
      {concurso && (
        <section className="ac-participas">
          <Txt v="strong" as="p">Participas en: {concurso.titulo}</Txt>
          <Txt v="caption" c="muted" as="p">Premio: {concurso.premio}. Una participación por persona.</Txt>
          <label><input type="checkbox" checked={f.acepta} onChange={(e) => f.setAcepta(e.target.checked)} /><Ico n={f.acepta ? 'checkbox' : 'square-outline'} s={22} c="var(--p)" /><Txt v="caption">Leí y acepto las bases del concurso</Txt></label>
          <Link to={contestPath(concurso.id)} className="ap-enlace">Leer las bases</Link>
        </section>
      )}
      {f.perfiles.length > 1 && <Grupo titulo="Publicar como" opciones={f.perfiles.map((p) => [p.perfil, p.perfil === 'COMPRADOR' ? 'Comprador' : ETIQUETA_PERFIL[p.perfil]])} elegida={f.perfil} onElegir={f.setPerfil} />}
      <Grupo titulo="Tipo" opciones={Object.entries(ETIQUETA_TIPO)} elegida={f.tipo} onElegir={f.setTipo} />
      <Grupo titulo="Tema" opciones={Object.entries(ETIQUETA_TEMA)} elegida={f.tema} onElegir={f.setTema} />
      <Campo etiqueta="Título"><input value={f.titulo} maxLength={120} placeholder="Ej: ¿Cada cuánto cambiar las pastillas?" onChange={(e) => f.setTitulo(e.target.value)} /></Campo>
      <Campo etiqueta="Cuéntanos"><textarea rows={5} value={f.texto} maxLength={2000} placeholder="Tu duda, consejo o experiencia" onChange={(e) => f.setTexto(e.target.value)} /></Campo>
      {f.autos.length > 0 && <Grupo titulo="Mi vehículo (opcional)" opciones={f.autos.map((v) => [v.id, vehiculoTitulo(v)])} elegida={f.vehiculoId} onElegir={(v) => f.setVehiculoId(v === f.vehiculoId ? '' : v)} />}
      <Fotos fotos={f.fotos} onCambio={f.setFotos} onSubiendo={f.setSubiendo} desde={foto} />
      <Txt v="caption" c="muted" as="p">No muestres patentes ni caras de otras personas, y no escribas teléfonos ni enlaces.</Txt>
      {f.enviar.isError && <Txt v="caption" c="error" as="p" role="alert">{f.enviar.error.message}</Txt>}
      <Boton ancho type="submit" cargando={f.enviar.isPending || f.subiendo} disabled={!f.listo}>Publicar</Boton>
    </form>
  );
}

/** Nueva publicación a pantalla completa (`app/comunidad/publicar`). Con `concursoId`, es la participación. */
export default function Publicar({ concursoId, foto, tipo }) {
  const cuenta = useCuentaId();
  const yo = useMiComunidad();
  const concurso = useQuery({ queryKey: ['comunidad', cuenta, 'concurso', concursoId], queryFn: () => obtenerConcurso(concursoId), enabled: Boolean(concursoId), retry: false });
  const fallo = [yo, concurso].find((q) => q.isError);
  const lista = yo.data && (!concursoId || concurso.data);
  return (
    <PantallaApp titulo="Nueva publicación" volver={concursoId ? contestPath(concursoId) : ROUTES.community} className="ac">
      {fallo ? <Fallo titulo="No pudimos abrir la comunidad" onReintentar={fallo.refetch} /> : !lista ? <Cargando filas={4} alto={64} />
        : yo.data.suspendido ? <Vacio icono="ban-outline" titulo="Tu participación está suspendida">Puedes seguir leyendo la comunidad.</Vacio>
          : !yo.data.normasAceptadas ? <Normas yo={yo.data} /> : <Formulario yo={yo.data} concurso={concurso.data} foto={foto} tipo={tipo} />}
    </PantallaApp>
  );
}
