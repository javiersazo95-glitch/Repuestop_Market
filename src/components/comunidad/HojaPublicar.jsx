import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { HelpCircle, Lightbulb, MessagesSquare, Trophy } from 'lucide-react';
import { publicar } from '../../services/comunidadApi';
import { listarGarage } from '../../services/garageApi';
import { ETIQUETA_PERFIL, ETIQUETA_TEMA, parrafosBases, perfilPorDefecto } from '../../utils/comunidad';
import { vehiculoTitulo } from '../../utils/garage/garage';
import { Aviso, HojaVista } from '../vista';
import FotosSubir from './FotosSubir';
import { useCuentaId } from './usarComunidad';
import useTieneGarage from '../../hooks/useTieneGarage';

export const TIPOS = [
  { id: 'CONSULTA', icono: HelpCircle, texto: 'Pregunta', ayuda: 'Tengo una duda', titulo: '¿Qué quieres saber?', ejemplo: 'Ej.: ¿Cada cuánto se cambia la correa?' },
  { id: 'CONSEJO', icono: Lightbulb, texto: 'Consejo', ayuda: 'Sé algo que sirve', titulo: '¿Cuál es tu consejo?', ejemplo: 'Ej.: Cómo revisar el aceite en casa' },
  { id: 'EXPERIENCIA', icono: MessagesSquare, texto: 'Experiencia', ayuda: 'Quiero contar algo', titulo: '¿De qué se trata?', ejemplo: 'Ej.: Mi viaje al sur con el auto cargado' },
];

/** Escribir una publicación. Con `concurso`, es la participación y pide aceptar sus bases. */
export default function HojaPublicar({ yo, tipo: tipoInicial = 'CONSULTA', concurso, onCerrar, onPublicada }) {
  const cuenta = useCuentaId();
  const cliente = useQueryClient();
  const perfiles = concurso?.soloCompradores ? yo.perfiles.filter((p) => p.perfil === 'COMPRADOR') : yo.perfiles;
  const [perfil, setPerfil] = useState(() => perfilPorDefecto(perfiles)?.perfil);
  const [tipo, setTipo] = useState(concurso ? 'EXPERIENCIA' : tipoInicial);
  const [tema, setTema] = useState(concurso ? 'OTRO' : 'MANTENIMIENTO');
  const [titulo, setTitulo] = useState('');
  const [texto, setTexto] = useState('');
  const [vehiculoId, setVehiculoId] = useState('');
  const [fotos, setFotos] = useState([]);
  const [subiendo, setSubiendo] = useState(false);
  const [acepta, setAcepta] = useState(false);
  const tieneGarage = useTieneGarage();
  const autos = useQuery({ queryKey: ['comunidad', cuenta, 'mis-autos'], queryFn: listarGarage, staleTime: 60_000, retry: false, enabled: tieneGarage });
  const enviar = useMutation({
    mutationFn: () => publicar({ perfil, tipo, tema, titulo: titulo.trim(), texto: texto.trim(), fotos, vehiculoId: vehiculoId ? Number(vehiculoId) : null, ...(concurso ? { concursoId: concurso.id, aceptaBases: true } : {}) }),
    onSuccess: (nueva) => { cliente.invalidateQueries({ queryKey: ['comunidad', cuenta] }); onPublicada(nueva); },
  });
  const guia = TIPOS.find((t) => t.id === tipo);
  const falta = !titulo.trim() ? 'Escribe un título.' : !texto.trim() ? 'Cuéntalo con tus palabras.' : concurso && !acepta ? 'Acepta las bases para participar.' : '';
  const listo = !falta && !subiendo && !enviar.isPending;

  return (
    <HojaVista
      className="co-publicar" titulo={concurso ? 'Participar en el concurso' : 'Publicar en la Comunidad'} bajada={concurso?.titulo} fijo={enviar.isPending || subiendo} onCerrar={onCerrar}
      icono={concurso && <Trophy size={26} aria-hidden="true" />}
      pie={(
        <>
          {falta && <small className="co-falta">{falta}</small>}
          <button type="button" className="vp-boton" disabled={!listo} onClick={() => enviar.mutate()}>{enviar.isPending ? 'Publicando…' : subiendo ? 'Subiendo fotos…' : concurso ? 'Enviar participación' : 'Publicar'}</button>
        </>
      )}
    >
      {perfiles.length > 1 && (
        <fieldset className="vp-filtro">
          <legend>¿Como quién publicas?</legend>
          {perfiles.map((p) => <button key={p.perfil} type="button" className="vp-chip" aria-pressed={perfil === p.perfil} onClick={() => setPerfil(p.perfil)}>{p.nombre} · {ETIQUETA_PERFIL[p.perfil]}</button>)}
        </fieldset>
      )}
      <div className="co-tipos" role="group" aria-label="Qué quieres publicar">
        {TIPOS.map(({ id, icono: Icono, texto: nombre, ayuda }) => (
          <button key={id} type="button" className={`is-${id.toLowerCase()}`} aria-pressed={tipo === id} onClick={() => setTipo(id)}><Icono size={22} aria-hidden="true" /><b>{nombre}</b><small>{ayuda}</small></button>
        ))}
      </div>
      <label className="vp-campo">{guia.titulo}
        <input value={titulo} maxLength={120} placeholder={guia.ejemplo} onChange={(e) => setTitulo(e.target.value)} />
      </label>
      <label className="vp-campo">Cuéntalo con tus palabras
        <textarea rows={5} value={texto} maxLength={2000} onChange={(e) => setTexto(e.target.value)} />
        <small>{texto.length > 1700 ? `Te quedan ${2000 - texto.length} letras.` : 'No muestres patentes ni caras de otras personas, y no escribas teléfonos ni enlaces.'}</small>
      </label>
      <FotosSubir fotos={fotos} onCambio={setFotos} maximo={4} onSubiendo={setSubiendo} />
      <div className="vp-campos">
        <label className="vp-campo">Tema
          <select value={tema} onChange={(e) => setTema(e.target.value)}>{Object.entries(ETIQUETA_TEMA).map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}</select>
        </label>
        {tieneGarage && autos.data?.length > 0 && (
          <label className="vp-campo">¿De qué auto hablas?
            <select value={vehiculoId} onChange={(e) => setVehiculoId(e.target.value)}>
              <option value="">De ninguno en especial</option>
              {autos.data.map((v) => <option key={v.id} value={v.id}>{[vehiculoTitulo(v), v.anio].filter(Boolean).join(' ')}</option>)}
            </select>
          </label>
        )}
      </div>
      {concurso && (
        <>
          <details className="co-bases"><summary>Leer las bases</summary>{parrafosBases(concurso.bases).map((p) => <p key={p}>{p}</p>)}</details>
          <label className="co-acepta"><input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} /> Leí y acepto las bases del concurso</label>
        </>
      )}
      {enviar.isError && <Aviso tono="rojo">{enviar.error.message}</Aviso>}
    </HojaVista>
  );
}
