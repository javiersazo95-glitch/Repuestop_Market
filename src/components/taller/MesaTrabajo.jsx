import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CarFront, ClipboardList, Flag, ListChecks, Wrench } from 'lucide-react';
import { COMUNIDAD_ACTIVA } from '../../config/comunidad';
import { profilePath } from '../../routes/paths';
import { listarCatalogoMantenciones } from '../../services/garageApi';
import { registerAppointmentResult } from '../../services/talleresStorage';
import { apiErrorMessage } from '../../services/walletStorage';
import { useAnchoMinimo } from '../../hooks/useAnchoMinimo';
import { describeAppointment } from '../../utils/appointmentHistory';
import { estadoDelAvance } from '../../utils/avanceTrabajo';
import { autoDeCita, borradorNuevo, borrarBorrador, datosDeCierre, guardarBorrador, leerBorrador, listasDeTrabajo, momentoDeCita, pendientesDeCierre, quedaEnDiagnostico } from '../../utils/trabajoTaller';
import FotoAuto from '../garage/FotoAuto';
import { Pestanas } from '../garage/comun';
import AppointmentChatDialog from '../talleres/AppointmentChatDialog';
import AppointmentReasonDialog from '../talleres/AppointmentReasonDialog';
import { Anillo, Aviso, Cargando, Confeti, ErrorVista, Vacio, VistaPerfil } from '../vista';
import { SeccionAuto, SeccionCerrar, SeccionDiagnostico, SeccionGarage, TrabajoCerrado } from './SeccionesMesa';
import SeccionFases from './SeccionFases';
import SeccionTrabajo from './SeccionTrabajo';
import { useAvanceCita } from './useAvanceCita';
import { cuandoEs } from './TarjetaTrabajo';
import { useCitasTaller, useResponderCita } from './useCitasTaller';
import '../../styles/garage.css';
import '../../styles/garage-consultar.css';
import '../../styles/vista-agenda.css';
import '../../styles/mesa-trabajo.css';

const FUNCIONES = [
  { id: 'auto', texto: 'El auto', icono: CarFront, bajada: 'Quién lo trae y a qué viene.' },
  { id: 'fases', texto: 'Fases', icono: ListChecks, bajada: 'Marca cada paso del trabajo: tu cliente ve en su Garage en qué va su auto.' },
  { id: 'trabajo', texto: 'Trabajo', imagen: 'inspeccion', icono: Wrench, bajada: 'Gíralo, toca una zona y marca qué pieza pusiste o cuál falta.' },
  { id: 'diagnostico', texto: 'Diagnóstico', imagen: 'falla', icono: ClipboardList, bajada: 'Lo que encontraste, en palabras que tu cliente entienda.' },
  { id: 'garage', texto: 'Su Garage', imagen: 'garaje', icono: CarFront, bajada: 'Cómo están sus piezas y qué le han hecho antes.' },
  { id: 'cerrar', texto: 'Cerrar', imagen: 'historial', icono: Flag, bajada: 'Revisa, ponle nota a tu cliente y termina.' },
];

/** Lo que dice Repuestín según dónde está el taller y qué le falta. */
function consejoDe({ ver, momento, cita, auto, instaladas, porComprar, faltan, fases, al }) {
  const dueno = cita.customerName?.split(' ')[0] || 'Tu cliente';
  if (momento === 'cerrada') return { texto: cita.result ? 'Este trabajo ya está cerrado. Aquí queda lo que registraste.' : 'Esta cita ya no está activa. Aquí quedan los datos del auto y de quién lo traía.' };
  if (ver === 'auto') {
    if (momento === 'responder') return { texto: `${dueno} quiere traerte su ${auto.nombre}. Mira a qué viene y confírmale: mientras antes respondas, mejor.`, boton: 'Confirmar la cita', alTocar: al.confirmar };
    if (momento === 'preparar') return { texto: `El ${auto.nombre} llega ${cuandoEs(cita, new Date()).toLowerCase()}. Deja lista desde ya la checklist del trabajo; cuando llegue, ${dueno} seguirá cada fase desde su Garage.`, boton: 'Preparar el trabajo', alTocar: () => al.ir('fases') };
    if (momento === 'cerrar') return { texto: `Ya atendiste este ${auto.nombre}. Anota qué le hiciste y queda en su historial.`, boton: 'Ir al trabajo', alTocar: () => al.ir('trabajo') };
    return { texto: `¡Manos a la obra con el ${auto.nombre}! Ve marcando cada fase: ${dueno} sabe en todo momento en qué va su auto.`, boton: 'Ver las fases', alTocar: () => al.ir('fases') };
  }
  if (momento === 'responder') return { texto: `${dueno} aún espera tu respuesta. Confirma la cita y después sigues anotando aquí.`, boton: 'Confirmar la cita', alTocar: al.confirmar };
  if (ver === 'fases') {
    if (momento === 'preparar') return { texto: `El ${auto.nombre} llega ${cuandoEs(cita, new Date()).toLowerCase()}. Deja lista la checklist; las fases se marcan cuando el auto esté en tu taller.` };
    if (fases.listo) return { texto: `Terminaste todas las fases y ${dueno} ya sabe que su auto está listo. Cierra el trabajo para dejarlo en su historial.`, boton: 'Cerrar el trabajo', alTocar: () => al.ir('cerrar') };
    if (!fases.empezado) return { texto: `Revisa las fases que vas a seguir con el ${auto.nombre}. Cuando marques el primer paso, ${dueno} empieza a verlo en su Garage.` };
    return { texto: `Vas en «${fases.actual.nombre}». Marca cada paso apenas lo termines: ${dueno} lo ve al instante y le aviso cuando termina cada fase.` };
  }
  if (ver === 'trabajo') {
    if (porComprar) return { texto: `${dueno} recibirá la lista con ${porComprar === 1 ? 'la pieza' : `las ${porComprar} piezas`} que falta comprar. Cuéntale por qué la necesita.`, boton: 'Escribir el diagnóstico', alTocar: () => al.ir('diagnostico') };
    if (instaladas) return { texto: `Llevas ${instaladas === 1 ? '1 pieza instalada' : `${instaladas} piezas instaladas`}. Sigue marcando o termina el trabajo.`, boton: 'Terminar el trabajo', alTocar: () => al.ir('cerrar') };
    return { texto: 'Gira el auto y toca la zona donde trabajaste. Después marca si instalaste la pieza o si hay que comprarla.' };
  }
  if (ver === 'diagnostico') return { texto: 'Evita las siglas y los términos de taller: si tu cliente entiende qué pasa, confía más en ti.', boton: 'Seguir', alTocar: () => al.ir('cerrar') };
  if (ver === 'garage') return { texto: 'Mirar su historial te ahorra adivinar. Cuando entras, su dueño lo sabe.' };
  if (momento === 'preparar') return { texto: `Podrás cerrar el trabajo cuando el ${auto.nombre} esté en tu taller. Lo que anotes queda guardado.` };
  return faltan.length ? { texto: faltan.length === 1 ? 'Te falta un solo dato para cerrar.' : `Te faltan ${faltan.length} cosas para cerrar. Te las dejo anotadas abajo.` } : { texto: 'Está todo. Revisa cómo lo verá tu cliente y termina.' };
}

function Mesa({ cita, ahora, yo }) {
  const navigate = useNavigate();
  const [parametros, setParametros] = useSearchParams();
  const escritorio = useAnchoMinimo(1100);
  const catalogoQ = useQuery({ queryKey: ['garage', 'catalogo-mantenciones'], queryFn: listarCatalogoMantenciones, staleTime: 60 * 60_000 });
  const catalogo = useMemo(() => catalogoQ.data || [], [catalogoQ.data]);
  const [borrador, setBorrador] = useState(() => leerBorrador(cita));
  const [cerrado, setCerrado] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [chat, setChat] = useState(false);
  const { ocupada, error: errorRespuesta, motivo, setMotivo, confirmar, cerrarCon } = useResponderCita();
  const fasesCita = useAvanceCita(cita);
  const fases = estadoDelAvance(fasesCita.avance);
  const arriba = useRef(null);

  const momento = momentoDeCita(cita, ahora);
  const auto = autoDeCita(cita);
  const cerrada = momento === 'cerrada';
  const cambiar = (nuevo) => { setBorrador(nuevo); guardarBorrador(cita.id, nuevo); setError(''); };
  useEffect(() => { if (cerrada) borrarBorrador(cita.id); }, [cerrada, cita.id]);

  // Las fases se anotan desde que la cita está confirmada; cerrada, quedan a la vista si el taller las usó.
  const funciones = FUNCIONES.filter((f) => (cerrada ? f.id === 'auto' || (f.id === 'fases' && Boolean(cita.progress))
    : f.id === 'fases' ? momento !== 'responder' : f.id !== 'garage' || COMUNIDAD_ACTIVA));
  const actual = funciones.find((f) => f.id === parametros.get('ver')) || funciones[0];
  const ir = (ver, extra = {}) => {
    setParametros(() => new URLSearchParams({ ...(ver !== 'auto' && { ver }), ...extra }), { replace: true });
    arriba.current?.scrollIntoView({ block: 'start' });
  };
  const salir = () => navigate(profilePath('espacio_trabajo'));
  const { instaladas, porComprar } = listasDeTrabajo(borrador, catalogo);
  const faltan = pendientesDeCierre(borrador, cita, catalogo);
  const conDiagnostico = borrador.diagnostico.trim().length >= 10;
  const pasos = [instaladas.length + porComprar.length > 0 || borrador.detalle.trim().length >= 10, conDiagnostico, Boolean(borrador.km), faltan.length === 0];
  const avance = Math.round((pasos.filter(Boolean).length / pasos.length) * 100);
  const insignia = { fases: fases.empezado ? `${fases.hechas}/${fases.total}` : 0, trabajo: instaladas.length + porComprar.length, diagnostico: conDiagnostico ? '✓' : 0, cerrar: faltan.length === 0 ? '✓' : 0 };

  const cerrar = async () => {
    if (guardando || faltan.length) return;
    setGuardando(true);
    setError('');
    const diagnostico = quedaEnDiagnostico(borrador, cita);
    try {
      await registerAppointmentResult(cita.id, datosDeCierre(borrador, cita, catalogo));
      borrarBorrador(cita.id);
      setCerrado({ clave: Date.now(), tipo: borrador.resultado !== 'REALIZADA' ? 'cita' : diagnostico ? 'diagnostico' : 'trabajo', piezas: borrador.resultado !== 'REALIZADA' ? [] : diagnostico ? porComprar : instaladas });
      setBorrador(borradorNuevo(cita));
      ir('auto');
    } catch (e) {
      setError(apiErrorMessage(e, 'No pudimos registrar el trabajo. Lo que anotaste sigue guardado aquí.'));
    } finally {
      setGuardando(false);
    }
  };
  const al = { ir, salir, cerrar, confirmar: () => confirmar(cita), motivo: (kind) => setMotivo({ kind, cita }), mensaje: () => setChat(true) };
  const enAuto = actual.id === 'auto';
  const cuando = `${cita.customerName || 'Tu cliente'} · ${cuandoEs(cita, ahora)}`;

  return (
    <div className="ga-marco es-visita mt-mesa" ref={arriba}>
      <aside className="ga-panel-auto" aria-label="El auto y su trabajo">
        <button type="button" className="ga-panel-volver" onClick={salir}><ArrowLeft size={17} aria-hidden="true" /> Espacio de trabajo</button>
        <button type="button" className="ga-panel-foto" onClick={() => ir('auto')} aria-label={`Ver el ${auto.nombre}`}><FotoAuto auto={auto} alt="" perezosa={false} /></button>
        <div className="ga-panel-datos"><span><strong>{auto.nombre} {auto.anio}</strong><small>{cita.customerName || 'Tu cliente'}</small></span>{!cerrada && <Anillo valor={avance} tamano={62} etiqueta={`Trabajo anotado: ${avance}%`} />}</div>
        <nav aria-label="Qué anotar de este auto"><ul>{funciones.map((f) => <li key={f.id}><button type="button" aria-current={f.id === actual.id ? 'page' : undefined} onClick={() => ir(f.id)}>{f.imagen ? <img src={`/garage/funciones/${f.imagen}.png`} alt="" /> : <f.icono size={21} aria-hidden="true" />}<span>{f.texto}</span>{Boolean(insignia[f.id]) && <em className="mt-insignia">{insignia[f.id]}</em>}</button></li>)}</ul></nav>
        {!cerrada && <div className="mt-panel-pie"><span><b>{instaladas.length}</b> {instaladas.length === 1 ? 'instalada' : 'instaladas'}</span><span><b>{porComprar.length}</b> por comprar</span></div>}
      </aside>

      <div className="ga-marco-vista">
        <VistaPerfil vista="mesa_trabajo" perfil="workshop" className="ga gc vg" icono={actual.icono} titulo={enAuto ? `${auto.nombre} ${auto.anio || ''}`.trim() : actual.texto} bajada={enAuto ? cuando : actual.bajada}
          consejo={consejoDe({ ver: actual.id, momento, cita, auto, instaladas: instaladas.length, porComprar: porComprar.length, faltan, fases, al })}
          accion={!cerrada && momento !== 'responder' && actual.id !== 'cerrar' && <button type="button" className="vp-boton" onClick={() => ir('cerrar')}><Flag size={18} aria-hidden="true" /> {momento === 'preparar' ? 'Ver el cierre' : 'Terminar'}</button>}>
          {!escritorio && <button type="button" className="ga-volver" onClick={salir}><ArrowLeft size={18} aria-hidden="true" /> Espacio de trabajo</button>}
          {!escritorio && funciones.length > 1 && <Pestanas etiqueta="Qué anotar de este auto" activa={actual.id} onElegir={(id) => ir(id)} items={funciones.map((f) => ({ id: f.id, texto: f.texto, cuantos: f.id === 'trabajo' ? insignia.trabajo : 0 }))} />}
          {errorRespuesta && <Aviso tono="rojo">{errorRespuesta}</Aviso>}
          {cerrado && <TrabajoCerrado cerrado={cerrado} auto={auto} cita={cita} al={al} />}
          {cerrada && !cerrado && !cita.result && <Aviso tono="gris">{describeAppointment(cita, 'provider', ahora).longLabel}.</Aviso>}
          {enAuto && <SeccionAuto cita={cita} auto={auto} momento={momento} ahora={ahora} catalogo={catalogo} borrador={borrador} ocupada={ocupada === cita.id} al={al} />}
          {actual.id === 'fases' && <SeccionFases cita={cita} auto={auto} avance={fasesCita.avance} estado={fasesCita.estado} error={fasesCita.error} cambiar={fasesCita.cambiar} reintentar={fasesCita.reintentar} soloLectura={cerrada} puedeMarcar={momento !== 'preparar'} al={al} ahora={ahora} />}
          {actual.id === 'trabajo' && <SeccionTrabajo cita={cita} auto={auto} catalogo={catalogo} borrador={borrador} cambiar={cambiar} cargando={catalogoQ.isPending} />}
          {actual.id === 'diagnostico' && <SeccionDiagnostico catalogo={catalogo} borrador={borrador} cambiar={cambiar} />}
          {actual.id === 'garage' && <SeccionGarage cita={cita} auto={auto} />}
          {actual.id === 'cerrar' && <SeccionCerrar cita={cita} auto={auto} catalogo={catalogo} borrador={borrador} cambiar={cambiar} faltan={faltan} momento={momento} ahora={ahora} guardando={guardando} error={error} al={al} />}
        </VistaPerfil>
      </div>
      <Confeti clave={cerrado?.tipo !== 'cita' ? cerrado?.clave : null} />
      {motivo && <AppointmentReasonDialog kind={motivo.kind} message={`Le avisaremos a ${cita.customerName || 'tu cliente'} que no podrás atender su auto a esa hora.`} onConfirm={cerrarCon} onClose={() => setMotivo(null)} />}
      {chat && <AppointmentChatDialog appointment={cita} sessionUserId={yo} onClose={() => setChat(false)} />}
    </div>
  );
}

/**
 * La mesa de trabajo del taller sobre el auto de una cita: se ve como su Garage, pero aquí se trabaja. Se marca qué pieza se
 * instaló o falta, se escribe el diagnóstico y al cerrar aparece en el Garage del dueño.
 */
export default function MesaTrabajo({ id }) {
  const navigate = useNavigate();
  const { citas, ahora, yo, cargando, error, reintentar } = useCitasTaller();
  const cita = citas.find((c) => c.id === String(id));
  if (cita) return <Mesa key={cita.id} cita={cita} ahora={ahora} yo={yo} />;
  if (cargando) return <div className="vp"><Cargando texto="Trayendo el auto…" /></div>;
  if (error) return <div className="vp"><ErrorVista titulo="No pudimos abrir este auto" onReintentar={reintentar} /></div>;
  return <div className="vp"><Vacio icono={CarFront} titulo="No encontramos esta cita en tu taller" accion={<button type="button" className="vp-boton" onClick={() => navigate(profilePath('resumen'))}>Ir a mi cuenta</button>}>Puede que sea de otra cuenta o que ya no esté disponible.</Vacio></div>;
}
