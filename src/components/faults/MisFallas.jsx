import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, CalendarCheck, Car, CheckCircle2, ClipboardList, Hourglass, Loader2, Lock, MapPin, MessageCircle, Pencil, Plus, Truck, Wrench, XCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getCommentedFaults, getFault, getMyFaults, timeSince } from '../../services/faultApi';
import { fetchMyAppointments } from '../../services/talleresStorage';
import { resolveMediaUrl } from '../../services/api';
import { faultDetailPath, ROUTES } from '../../routes/paths';
import { SERVICE_CATEGORIES } from '../../data/talleresData';
import { useTrackingSeen } from '../../hooks/useTrackingSeen';
import usePagedList from '../../hooks/usePagedList';
import { consejoFallas, plural } from '../../utils/consejosPerfil';
import { citaDayLabel, citasPorFalla, citasSinRespuestaPorFalla, citaTexts } from '../../utils/faultAppointments';
import { MAX_SEARCH_LENGTH } from '../../utils/inputLimits';
import { faultTypeOf, textOf } from '../../utils/tipoFalla';
import { fallaNews, newOffersCount } from '../../utils/trackingNews';
import { FotoRepuesto } from '../CatalogCard';
import Casillas from '../encargos/Casillas';
import { countBy } from '../ListFilters';
import ListPager from '../ListPager';
import { Aviso, BarraBuscar, Cargando, Contadores, Elegir, ErrorVista, Estado, Etapas, Ficha, SinResultados, Vacio, VistaPerfil } from '../vista';
import CreateFaultModal from './CreateFaultModal';
import { diagnosisCountOf, normalizeComuna } from './FaultsList';
import { MiDiagnostico, RespuestasFalla } from './RespuestasFalla';
import '../../styles/vista-repuestos.css';

const PASOS = ['La contaste', 'Los talleres responden', 'Pides hora'];
const ORDENES = [{ id: 'nuevas', texto: 'Las más nuevas' }, { id: 'antiguas', texto: 'Las más antiguas' }];
const SIN_FILTROS = { marca: [], modelo: [], anio: [], categoria: [], region: [], comuna: [] };
const abierta = (falla) => falla.vigente !== false;
const autoDe = (falla) => [falla.marca, falla.modelo].filter(Boolean).join(' ') || falla.vehiculo || 'Tu auto';
const nombreCategoria = (id) => SERVICE_CATEGORIES.find((c) => c.id === id)?.label || id;

function FichaFalla({ falla, esTaller, cita, sinRespuesta, visto, onAbrir, onCambio }) {
  const navigate = useNavigate();
  const [editando, setEditando] = useState(null);
  const [abriendo, setAbriendo] = useState(false);
  const [aviso, setAviso] = useState('');
  const total = diagnosisCountOf(falla);
  const preguntas = Number(falla.preguntasPendientes) || 0;
  const sePuedeEditar = abierta(falla) && falla.edicion !== 'BLOQUEADA';
  const citaTexto = cita ? citaTexts(cita) : null;
  const novedad = fallaNews({ diagnosticos: total, preguntasPendientes: preguntas }, visto);
  const auto = autoDe(falla);
  const camino = faultDetailPath(falla);
  const fotos = [falla.fotoVehiculo || falla.fotoUrl, ...(falla.fotos || [])].filter(Boolean);
  const cuantasFotos = Math.max(new Set(fotos).size, Number(falla.cantidadFotos) || 0);
  const relato = falla.descripcion || falla.quePaso || falla.descripcionGeneral || falla.antesDelFallo;

  const editar = async () => {
    if (!sePuedeEditar) { setAviso((v) => (v ? '' : falla.motivoEdicion || 'Esta falla está cerrada y ya no se puede editar.')); return; }
    setAbriendo(true);
    setAviso('');
    try {
      // La lista trae un resumen: el formulario necesita la falla completa.
      setEditando(await getFault(falla.id));
    } catch (err) {
      setAviso(err?.message || 'No pudimos abrir la falla para editarla.');
    } finally {
      setAbriendo(false);
    }
  };

  const principal = esTaller ? <button type="button" className="vp-boton" onClick={() => onAbrir()} aria-haspopup="dialog"><Wrench size={17} aria-hidden="true" /> Ver lo que respondí</button>
    : preguntas > 0 && sePuedeEditar ? <button type="button" className="vp-boton" onClick={() => onAbrir('preguntas')} aria-haspopup="dialog"><MessageCircle size={17} aria-hidden="true" /> Responder {plural(preguntas, 'pregunta', 'preguntas')}</button>
      : total > 0 ? <button type="button" className="vp-boton" onClick={() => onAbrir('diagnosticos')} aria-haspopup="dialog"><Wrench size={17} aria-hidden="true" /> Ver {plural(total, 'diagnóstico', 'diagnósticos')}</button> : null;

  return (
    <>
      <Ficha
        foto={fotos[0] ? <FotoRepuesto src={resolveMediaUrl(fotos[0])} icono={Car} /> : undefined}
        icono={Car}
        arriba={[[auto, falla.anio].filter(Boolean).join(' '), falla.motor || falla.combustible].filter(Boolean).join(' · ')}
        titulo={falla.titulo || 'Falla sin título'}
        datos={[
          relato && relato !== falla.titulo && <span key="r" className="vr-relato">{relato}</span>,
          [esTaller && !falla.propia && (falla.clienteNombre || 'Cliente'), [falla.comuna, falla.region].filter(Boolean).join(', '), timeSince(falla.createdAt), cuantasFotos > 0 && plural(cuantasFotos, 'foto', 'fotos')].filter(Boolean).join(' · '),
        ]}
        estado={<Estado tono={!abierta(falla) ? 'gris' : total ? 'verde' : 'azul'}>{!abierta(falla) ? 'Cerrada' : esTaller ? 'Abierta' : total ? 'Con diagnóstico' : 'Esperando talleres'}</Estado>}
        onAbrir={() => navigate(camino)}
        acciones={(
          <>
            {principal}
            <Link className={principal ? 'vp-enlace' : 'vp-boton is-suave'} to={camino} aria-label={`Ver el detalle de la falla de ${auto}`}>Ver detalle <ArrowRight size={16} aria-hidden="true" /></Link>
            {citaTexto && <Link className="vp-enlace" to={citaTexto.to}><CalendarCheck size={16} aria-hidden="true" /> Ver cita</Link>}
            {!esTaller && preguntas > 0 && sePuedeEditar && total > 0 && <button type="button" className="vp-enlace" onClick={() => onAbrir('diagnosticos')}>Ver {plural(total, 'diagnóstico', 'diagnósticos')}</button>}
            {!esTaller && !(preguntas > 0 && sePuedeEditar) && <button type="button" className="vp-enlace" onClick={() => onAbrir('preguntas')}><MessageCircle size={16} aria-hidden="true" /> Preguntas</button>}
            {!esTaller && (
              <button type="button" className={`vp-enlace ${sePuedeEditar ? '' : 'vr-cerrado'}`} onClick={editar} disabled={abriendo} aria-expanded={sePuedeEditar ? undefined : Boolean(aviso)}>
                {abriendo ? <Loader2 size={16} className="spin-icon" /> : sePuedeEditar ? <Pencil size={16} aria-hidden="true" /> : <Lock size={16} aria-hidden="true" />} Editar
              </button>
            )}
          </>
        )}
      >
        <div className="vr-estados">
          <Estado tono="azul" icono={Wrench}>{faultTypeOf(falla).label}</Estado>
          {falla.subcategoria && <Estado>{falla.subcategoria}</Estado>}
          {(falla.sintomas || []).slice(0, 3).map((sintoma) => <Estado key={sintoma}>{sintoma}</Estado>)}
          {falla.seMueve === false && <Estado tono="rojo">No se mueve</Estado>}
          {falla.seMueve === true && <Estado>El auto se mueve</Estado>}
          {falla.requiereRecogida && (falla.modalidadAtencion === 'DOMICILIO'
            ? <Estado tono="ambar" icono={Wrench}>Mecánico a domicilio</Estado>
            : <Estado tono="ambar" icono={Truck}>{esTaller ? 'Hay que ir a buscar el auto' : 'Pides que lo vayan a buscar'}</Estado>)}
        </div>
        {!esTaller && abierta(falla) && <Etapas chica pasos={PASOS} actual={citaTexto ? 2 : 1} listo={Boolean(citaTexto?.confirmed)} tono={citaTexto?.confirmed ? 'verde' : 'azul'} />}
        {citaTexto && <Aviso tono={citaTexto.confirmed ? 'verde' : 'ambar'} icono={CalendarCheck} titulo={`${citaTexto.status}: ${citaTexto.when}`}>{citaTexto.who}</Aviso>}
        {!citaTexto && sinRespuesta && <Aviso tono="ambar" icono={AlertCircle} titulo="El taller no respondió la hora que pediste">{sinRespuesta.tallerName || 'El taller'} · {citaDayLabel(sinRespuesta)}. Elige otra hora desde el diagnóstico.</Aviso>}
        {esTaller && <p className="vr-nota">{total === 1 ? '1 taller ha respondido esta falla' : `${total} talleres han respondido esta falla`}</p>}
        {!esTaller && novedad.hasNews && <p className="vr-novedad" role="status"><i aria-hidden="true" /> {novedad.summary}</p>}
        {aviso && <Aviso tono="gris" icono={Lock}>{aviso}</Aviso>}
      </Ficha>
      {editando && <CreateFaultModal isOpen fault={editando} onClose={() => setEditando(null)} onUpdated={() => { setEditando(null); onCambio(); }} />}
    </>
  );
}

/**
 * «Fallas de mi auto» del comprador y «Mis diagnósticos» del taller. El mural de todas las fallas está en la página pública. `embebida`:
 * dentro de otra vista que ya tiene título y a Repuestín (Fallas del Garage); ahí `onNueva` lleva al formulario.
 */
export default function MisFallas({ embebida = false, onNueva }) {
  const navigate = useNavigate();
  const { role, user } = useAuth();
  const esTaller = role === 'WORKSHOP';
  const puedeContar = role === 'BUYER';
  const miId = user?.userId ?? user?.id;
  const { seen, markSeen } = useTrackingSeen(miId);
  const [fallas, setFallas] = useState(null);
  const [citas, setCitas] = useState({});
  const [sinRespuesta, setSinRespuesta] = useState({});
  const [error, setError] = useState('');
  const [filtro, setFiltro] = useState('todas');
  const [texto, setTexto] = useState('');
  const [orden, setOrden] = useState('nuevas');
  const [elegidos, setElegidos] = useState(SIN_FILTROS);
  const [creando, setCreando] = useState(false);
  const [viendo, setViendo] = useState(null); // { falla, vista, nuevos }

  const cargar = useCallback(async () => {
    try {
      const datos = await (esTaller ? getCommentedFaults() : getMyFaults());
      setFallas(Array.isArray(datos) ? datos : []);
      setError('');
    } catch (err) {
      setError(err?.message || 'No pudimos cargar las fallas.');
    }
  }, [esTaller]);
  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => {
    let vivo = true;
    fetchMyAppointments().then((lista) => {
      if (!vivo) return;
      setCitas(citasPorFalla(lista, miId, esTaller));
      if (!esTaller) setSinRespuesta(citasSinRespuestaPorFalla(lista, miId));
    }).catch(() => {});
    return () => { vivo = false; };
  }, [esTaller, miId]);

  const todas = fallas || [];
  const pasa = {
    todas: () => true,
    abiertas: abierta,
    sinDiagnostico: (f) => diagnosisCountOf(f) === 0,
    conDiagnostico: (f) => diagnosisCountOf(f) > 0,
    conCita: (f) => Boolean(citas[String(f.id)]),
    cerradas: (f) => !abierta(f),
  };
  const contador = (id, nombre, icono, tono) => ({ id, valor: todas.filter(pasa[id]).length, texto: nombre, icono, tono });
  const busca = texto.trim().toLocaleLowerCase('es');
  const visibles = todas
    .filter((f) => pasa[filtro](f) && (!busca || textOf(f).toLocaleLowerCase('es').includes(busca))
      && Object.entries(elegidos).every(([campo, valores]) => !valores.length || valores.includes(String(f[campo] ?? ''))))
    .sort((a, b) => (orden === 'nuevas' ? 1 : -1) * (new Date(b.createdAt) - new Date(a.createdAt)));
  const { pageItems, pagerProps } = usePagedList(visibles, `${filtro}|${busca}|${orden}|${JSON.stringify(elegidos)}`, 10);

  const activos = Object.values(elegidos).flat().length;
  const casillas = (campo, titulo, etiqueta) => (
    <Casillas titulo={titulo} valores={countBy(todas, (f) => (f[campo] ? String(f[campo]) : '')).map((v) => (etiqueta ? { ...v, label: etiqueta(v.value) } : v))} elegidas={elegidos[campo]} onCambio={(v) => setElegidos((antes) => ({ ...antes, [campo]: v }))} />
  );
  const filtros = <>{casillas('marca', 'Marca del auto')}{casillas('modelo', 'Modelo')}{casillas('anio', 'Año')}{casillas('categoria', 'Tipo de falla', nombreCategoria)}{casillas('region', 'Región')}{casillas('comuna', 'Comuna')}</>;
  // El taller ve de un toque solo las de su comuna, escrita como venga en la falla (sin tildes ni mayúsculas).
  const deMiComuna = esTaller && user?.comuna ? [...new Set(todas.map((f) => f.comuna).filter((c) => c && normalizeComuna(c) === normalizeComuna(user.comuna)))] : [];
  const soloMiComuna = deMiComuna.length > 0 && elegidos.comuna.length === deMiComuna.length && deMiComuna.every((c) => elegidos.comuna.includes(c));

  const abrir = (falla, vista) => {
    const clave = `falla:${falla.id}`;
    const total = diagnosisCountOf(falla);
    setViendo({ falla, vista, nuevos: newOffersCount(total, seen[clave]) });
    if (!esTaller) markSeen(clave, fallaNews({ diagnosticos: total }, undefined).signature);
  };
  const consejo = fallas && consejoFallas({ total: todas.length, respuestas: todas.reduce((n, f) => n + diagnosisCountOf(f), 0) }, esTaller);
  const verFallas = () => navigate(ROUTES.faults);
  const accion = puedeContar ? <button type="button" className="vp-boton" onClick={onNueva || (() => setCreando(true))}><Plus size={18} aria-hidden="true" /> Contar una falla</button>
    : esTaller ? <button type="button" className="vp-boton" onClick={verFallas}><Wrench size={17} aria-hidden="true" /> Ver fallas por responder</button> : null;

  const contenido = (
    <>
      {!fallas ? (error ? <ErrorVista onReintentar={cargar}>{error}</ErrorVista> : <Cargando texto="Cargando fallas" />)
        : !todas.length ? <Vacio icono={Wrench} titulo={esTaller ? 'Aún no respondes fallas' : 'Aún no cuentas ninguna falla'} accion={accion}>{esTaller ? 'Responde una falla abierta para que el cliente conozca tu taller.' : 'Cuéntanos qué le pasó a tu auto y los talleres te dirán qué puede ser.'}</Vacio>
          : (
            <>
              <Contadores
                etiqueta="Filtrar fallas"
                activo={filtro}
                onElegir={setFiltro}
                items={[
                  contador('todas', 'Todas', ClipboardList),
                  contador('abiertas', 'Abiertas', Wrench),
                  ...(esTaller ? [contador('conCita', 'Con cita', CalendarCheck, 'verde')] : [contador('sinDiagnostico', 'Sin respuesta', Hourglass, 'ambar'), contador('conDiagnostico', 'Con diagnóstico', CheckCircle2, 'verde')]),
                  contador('cerradas', 'Cerradas', XCircle, 'gris'),
                ]}
              />
              <BarraBuscar valor={texto} onCambio={(v) => setTexto(v.slice(0, MAX_SEARCH_LENGTH))} placeholder="Busca por falla, auto o comuna" filtros={filtros} activos={activos} onLimpiar={() => setElegidos(SIN_FILTROS)}>
                <Elegir etiqueta="Ordenar" valor={orden} opciones={ORDENES} onCambio={setOrden} />
              </BarraBuscar>
              {deMiComuna.length > 0 && <div className="vp-etiquetas"><button type="button" className="vp-chip" aria-pressed={soloMiComuna} onClick={() => setElegidos((v) => ({ ...v, comuna: soloMiComuna ? [] : deMiComuna }))}><MapPin size={15} aria-hidden="true" /> Solo mi comuna ({user.comuna})</button></div>}
              {!visibles.length ? <SinResultados que="fallas" onLimpiar={() => { setFiltro('todas'); setTexto(''); setElegidos(SIN_FILTROS); }} /> : (
                <div className="vp-lista">
                  {pageItems.map((falla) => (
                    <FichaFalla key={falla.id} falla={falla} esTaller={esTaller} cita={citas[String(falla.id)]} sinRespuesta={sinRespuesta[String(falla.id)]} visto={seen[`falla:${falla.id}`]} onAbrir={(vista) => abrir(falla, vista)} onCambio={cargar} />
                  ))}
                </div>
              )}
              <ListPager pagerProps={pagerProps} itemLabel="fallas" />
            </>
          )}

      {viendo && (esTaller
        ? <MiDiagnostico falla={viendo.falla} auto={autoDe(viendo.falla)} usuarioId={miId} onCerrar={() => setViendo(null)} />
        : <RespuestasFalla falla={viendo.falla} auto={autoDe(viendo.falla)} puedeActuar={abierta(viendo.falla) && viendo.falla.edicion !== 'BLOQUEADA'} nuevos={viendo.nuevos} vistaInicial={viendo.vista} onCambio={cargar} onCerrar={() => setViendo(null)} />)}
      {puedeContar && <CreateFaultModal isOpen={creando} onClose={() => setCreando(false)} onCreated={(falla) => { setCreando(false); navigate(faultDetailPath(falla)); }} />}
    </>
  );
  if (embebida) return <div className="vr vg-embebida">{contenido}</div>;
  return <VistaPerfil className="vr" vista={esTaller ? 'fallas_taller' : 'mis_fallas'} icono={Wrench} consejo={consejo && { ...consejo, alTocar: consejo.accion === 'nuevo' ? () => setCreando(true) : verFallas }} accion={todas.length ? accion : null}>{contenido}</VistaPerfil>;
}
