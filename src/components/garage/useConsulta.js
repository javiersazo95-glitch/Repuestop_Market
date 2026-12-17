import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import useTieneGarage from '../../hooks/useTieneGarage';
import { garagePath } from '../../routes/paths';
import { abrirDeFlota, abrirGarageConPin, consultarGarage, listarConsultas, listarGarage, listarSolicitudesEnviadas, pedirAcceso } from '../../services/garageApi';
import { agruparPorAuto, unirHistorial } from '../../utils/garage/historial';
import { cargarRecientes, estadoDeConsulta, guardarReciente } from '../../utils/garage/recientes';
import { isValidPlate, normalizePlate } from '../../utils/vehicleLookup';
import { useAccion } from './comun';
import { AVISO_PATENTE } from './Hojas';

/** Lo que miré y lo que pedí ver: `autos`, uno por vehículo; `todo`, cada consulta por separado. */
export const useHistorialConsultas = () => useQuery({
  queryKey: ['garage', 'consultas'], staleTime: 0,
  queryFn: async () => {
    const [consultas, enviadas, recientes] = await Promise.all([listarConsultas().catch(() => []), listarSolicitudesEnviadas().catch(() => []), cargarRecientes()]);
    const todo = unirHistorial(consultas, enviadas, recientes);
    return { autos: agruparPorAuto(todo), todo, locales: recientes.length };
  },
});

/**
 * Consultar el Garage de otro auto, en el computador y en el celular: por patente o de la flota de una persona, con PIN o pidiendo permiso.
 * `conTarjeta`: con acceso, primero se muestra el auto encontrado (`objetivo.consulta`) y se entra desde ahí; sin ella se abre de inmediato.
 * Desde un perfil de la Comunidad (`state` con `directo`) el auto ya se eligió y se abre solo. La patente de la dirección solo se precarga.
 */
export default function useConsulta({ conTarjeta = false } = {}) {
  const ir = useNavigate();
  const cache = useQueryClient();
  const tieneGarage = useTieneGarage();
  const { state } = useLocation();
  const [parametros] = useSearchParams();
  const [patente, setPatente] = useState(normalizePlate(parametros.get('patente') || state?.patente || ''));
  const [objetivo, setObjetivo] = useState(null);
  const [directo] = useState(() => (state?.directo && state.patente ? state : null));
  const [ficha, setFicha] = useState(() => (directo && cache.getQueryData(['garage', 'visita', directo.patente])) || null);
  const yaAbrio = useRef(false);
  const { ocupado, error, correr, setError } = useAccion();

  const recordar = async (consulta, auto, extra = {}) => {
    const f = consulta.ficha;
    await guardarReciente({ clave: auto.vehiculoId != null ? `vehiculo-${auto.vehiculoId}` : `patente-${f?.patente ?? auto.patente}`, patente: f?.patente ?? auto.patente ?? null, vehiculoId: auto.vehiculoId, marca: auto.marca ?? f?.marca ?? null, modelo: auto.modelo ?? f?.modelo ?? null, anio: auto.anio ?? f?.anio ?? null, carroceria: auto.carroceria ?? f?.carroceria ?? null, color: auto.color ?? f?.color ?? null, imagenUrl: auto.imagenUrl ?? f?.imagenUrl ?? null, estado: estadoDeConsulta(consulta), ...extra });
    cache.invalidateQueries({ queryKey: ['garage', 'consultas'] });
  };
  const abierto = (consulta, o) => { if (consulta.ficha) setFicha(consulta.ficha); recordar(consulta, o.auto, o.usuario ? { usuario: o.usuario } : {}); };

  /** `alTiro`: con `conTarjeta`, entrar sin pasar por la tarjeta (desde el historial o un perfil). Devuelve la ficha si se abrió. */
  const porPatente = async (valor = patente, alTiro = !conTarjeta) => {
    const limpia = normalizePlate(valor);
    let abierta = null;
    setObjetivo(null);
    if (!isValidPlate(limpia)) { setError(AVISO_PATENTE); return null; }
    setPatente(limpia);
    await correr(async () => {
      // Si es uno de los míos no hay nada que consultar: se abre mi ficha.
      const mio = tieneGarage && (await cache.ensureQueryData({ queryKey: ['garage', 'lista'], queryFn: listarGarage }).catch(() => [])).find((v) => v.patente === limpia);
      if (mio) { ir(garagePath(mio.id)); return; }
      const c = await consultarGarage(limpia);
      const auto = { patente: limpia, ...c.vehiculo };
      if (c.acceso && c.ficha && alTiro) { abierta = c.ficha; abierto(c, { auto }); return; }
      recordar(c, auto);
      setObjetivo({ auto: c.ficha ? { ...c.ficha, ...auto } : auto, consulta: c.acceso && c.ficha ? c : null, requierePin: c.requierePin, solicitud: c.solicitud, abrir: (pin) => abrirGarageConPin(limpia, pin), pedir: () => pedirAcceso({ patente: limpia }) });
    });
    return abierta;
  };
  useEffect(() => {
    if (!directo || yaAbrio.current) return;
    yaAbrio.current = true;
    if (ficha) recordar({ acceso: true, ficha }, ficha); else porPatente(directo.patente, true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const deFlota = (v, persona, texto) => {
    if (v.via && v.patente) return porPatente(v.patente);
    setError('');
    const ids = { usuarioId: persona.usuarioId, texto, vehiculoId: v.vehiculoId };
    setObjetivo({ auto: v, requierePin: v.requierePin, solicitud: v.solicitud, usuario: { ...ids, nombre: persona.nombre }, abrir: (pin) => abrirDeFlota(persona.usuarioId, texto, v.vehiculoId, pin), pedir: () => pedirAcceso(ids) });
    return null;
  };

  return { patente, setPatente, objetivo, setObjetivo, ficha, setFicha, directo, ocupado, error, setError, correr, recordar, abierto, porPatente, deFlota };
}
