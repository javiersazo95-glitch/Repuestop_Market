import React, { useId, useState } from 'react';
import { CalendarPlus, Loader2, Lock } from 'lucide-react';
import { createOwnHoursApi, updateOwnHourApi } from '../../services/api';
import { apiErrorMessage } from '../../services/walletStorage';
import { diaLargo } from '../../utils/calendarioCuenta';
import { Aviso, HojaVista } from '../vista';

const VACIO = { nombre: '', telefono: '', patente: '', vehiculo: '', nota: '' };

/**
 * Anotar a un cliente que llamó o llegó en persona, bloquear horas, o corregir lo anotado.
 * `modo`: 'anotar' (desde una hora libre; `bloques` son las libres seguidas), 'bloquear' (todas las de `bloques`) o 'editar' (`hora`).
 */
export default function HojaHoraPropia({ modo, dia, bloques = [], hora, onListo, onCerrar }) {
  const id = useId();
  const [datos, setDatos] = useState(() => (hora ? Object.fromEntries(Object.keys(VACIO).map((k) => [k, hora[k] || ''])) : VACIO));
  const [cuantos, setCuantos] = useState(1);
  const [tocado, setTocado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const esBloqueo = modo === 'bloquear' || hora?.tipo === 'BLOQUEO';
  const sinNombre = !esBloqueo && !datos.nombre.trim();
  const poner = (campo) => (event) => setDatos((d) => ({ ...d, [campo]: event.target.value }));
  const elegidos = modo === 'anotar' ? bloques.slice(0, cuantos) : bloques;
  const desde = hora?.hora || elegidos[0]?.inicio;
  const hasta = hora?.termino || elegidos[elegidos.length - 1]?.termino;

  const guardar = async (event) => {
    event.preventDefault();
    setTocado(true);
    if (sinNombre || guardando) return;
    setGuardando(true);
    setError('');
    try {
      if (hora) await Promise.all(hora.ids.map((uno) => updateOwnHourApi(uno, datos)));
      else await createOwnHoursApi({ ...datos, tipo: esBloqueo ? 'BLOQUEO' : 'CLIENTE', fecha: dia, horas: elegidos.map((b) => b.inicio) });
      onListo();
    } catch (e) {
      setError(apiErrorMessage(e, 'No pudimos guardar. Inténtalo otra vez.'));
      // Si alguien tomó la hora recién, el día se actualiza detrás para mostrar qué quedó libre.
      onListo({ sigue: true });
      setGuardando(false);
    }
  };

  const titulo = hora ? (esBloqueo ? 'Nota del bloqueo' : 'Corregir lo anotado') : esBloqueo ? 'Bloquear estas horas' : 'Anotar a un cliente';
  return (
    <HojaVista titulo={titulo} bajada={`${diaLargo(dia)}, ${modo === 'bloquear' ? 'entre las' : 'de'} ${desde} ${modo === 'bloquear' ? 'y las' : 'a'} ${hasta}`} icono={<span className="ca-hoja-icono">{esBloqueo ? <Lock size={22} aria-hidden="true" /> : <CalendarPlus size={22} aria-hidden="true" />}</span>}
      fijo={guardando} onCerrar={onCerrar}
      pie={(
        <>
          <button type="button" className="vp-boton is-suave" onClick={onCerrar} disabled={guardando}>Volver</button>
          <button type="submit" form={id} className="vp-boton" disabled={guardando}>{guardando && <Loader2 size={17} className="spin-icon" aria-hidden="true" />}{hora ? 'Guardar' : esBloqueo ? `Bloquear ${bloques.length} ${bloques.length === 1 ? 'hora' : 'horas'}` : 'Anotar'}</button>
        </>
      )}>
      <form id={id} className="ca-form" onSubmit={guardar} noValidate>
        {error && <Aviso tono="rojo">{error}</Aviso>}
        {esBloqueo ? !hora && <p>Nadie podrá pedirte esas horas en línea. Las citas que ya tienes no cambian, y puedes liberarlas cuando quieras.</p> : (
          <>
            <label className="vp-campo">Nombre del cliente
              <input value={datos.nombre} onChange={poner('nombre')} maxLength={160} autoComplete="off" aria-invalid={tocado && sinNombre} aria-describedby={`${id}-nombre`} />
              {tocado && sinNombre && <small id={`${id}-nombre`} className="is-mal" role="alert">Escribe el nombre del cliente.</small>}
            </label>
            {modo === 'anotar' && bloques.length > 1 && (
              <label className="vp-campo">¿Hasta qué hora?
                <select value={cuantos} onChange={(event) => setCuantos(Number(event.target.value))}>{bloques.map((b, i) => <option key={b.inicio} value={i + 1}>{`Hasta las ${b.termino}`}</option>)}</select>
              </label>
            )}
            <div className="vp-campos">
              <label className="vp-campo">Teléfono (opcional)<input type="tel" value={datos.telefono} onChange={poner('telefono')} maxLength={40} autoComplete="off" /></label>
              <label className="vp-campo">Patente (opcional)<input value={datos.patente} onChange={poner('patente')} maxLength={20} autoComplete="off" autoCapitalize="characters" /></label>
            </div>
            <label className="vp-campo">Auto (opcional)<input value={datos.vehiculo} onChange={poner('vehiculo')} maxLength={160} autoComplete="off" placeholder="Toyota Yaris 2020" /></label>
          </>
        )}
        <label className="vp-campo">{esBloqueo ? 'Motivo (opcional, solo lo ves tú)' : 'Qué necesita (opcional)'}
          <textarea value={datos.nota} onChange={poner('nota')} maxLength={300} rows={3} />
        </label>
        {!esBloqueo && !hora && <p className="ca-chico">Como no tiene cuenta en RepuesTop, no recibirá avisos: confírmale la hora tú.</p>}
      </form>
    </HojaVista>
  );
}
