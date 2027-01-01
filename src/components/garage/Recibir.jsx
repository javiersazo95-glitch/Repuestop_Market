import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CircleCheck, ClipboardPaste, Hourglass, KeyRound } from 'lucide-react';
import { useAutomotora } from '../../hooks/useAutomotora';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import Contador from '../planes/Contador';
import { garagePath, profilePath } from '../../routes/paths';
import { leerEnlaceTraspaso, listarGarage, recibirTraspaso } from '../../services/garageApi';
import { formatearCodigoEntrega, LARGO_CODIGO_ENTREGA, nombreVehiculo } from '../../utils/garage/garage';
import { isValidPlate, normalizePlate } from '../../utils/vehicleLookup';
import { Aviso, Confeti, Etapas, VistaPerfil } from '../vista';
import { K, useAccion, Volver } from './comun';
import { AVISO_PATENTE, CampoPatente } from './Hojas';

/** Cada cuánto se revisa si el vendedor ya aceptó, y cuántas veces, con la solicitud a la vista. */
const REVISION_MS = 5000;
const REVISIONES = 120;

/**
 * Pedir un auto con su patente y su código de entrega, que pueden venir en el enlace del vendedor. A la automotora le ocupa un lugar
 * de su flota y se le avisa; al comprador recibirlo no le pide plan.
 */
export function useRecibir() {
  const { esAutomotora } = useAutomotora();
  const [parametros] = useSearchParams();
  const [patente, setPatente] = useState(normalizePlate(parametros.get('patente') || ''));
  const [codigo, setCodigo] = useState(formatearCodigoEntrega(parametros.get('codigo') || ''));
  const [pedido, setPedido] = useState(null);
  const { ocupado, error, correr, setError } = useAccion();
  const { conCupo } = usePermisosCuenta();
  const lista = profilePath(esAutomotora ? 'flota' : 'garage');
  // Apenas el vendedor acepta, el auto aparece en la lista y la página lo dice sola.
  const buscar = (autos) => (pedido ? autos?.find((v) => normalizePlate(v.patente) === normalizePlate(pedido.patente || patente)) : undefined);
  const autos = useQuery({ queryKey: K.lista, queryFn: listarGarage, enabled: Boolean(pedido), refetchInterval: (q) => (buscar(q.state.data) || q.state.dataUpdateCount > REVISIONES ? false : REVISION_MS) });
  const llegado = buscar(autos.data);
  const escribirCodigo = (texto) => {
    const enlace = leerEnlaceTraspaso(texto);
    if (enlace) { setPatente(enlace.patente); setCodigo(formatearCodigoEntrega(enlace.codigo)); } else setCodigo(formatearCodigoEntrega(texto, codigo));
    setError('');
  };
  const enviar = (e) => {
    e?.preventDefault();
    const limpio = codigo.replace(/[^A-Z0-9]/g, '');
    if (!isValidPlate(normalizePlate(patente))) { setError(AVISO_PATENTE); return; }
    if (limpio.length !== LARGO_CODIGO_ENTREGA) { setError('El código de entrega tiene 10 letras y números.'); return; }
    conCupo('flota.max', { titulo: '¿Recibir este vehículo?', boton: 'Pedir el vehículo', nota: 'Ocupa su lugar cuando quien te lo entrega acepta.', seguir: () => correr(async () => setPedido(await recibirTraspaso(normalizePlate(patente), limpio))) });
  };
  return { esAutomotora, lista, patente, escribirPatente: (v) => { setPatente(v); setError(''); }, codigo, escribirCodigo, pedido, llegado, enviar, ocupado, error, setError };
}

/** Recibir en mi Garage un auto que compré: patente y código de entrega (a mano, por enlace o con el QR del vendedor). */
export default function Recibir() {
  const ir = useNavigate();
  const { esAutomotora, lista, patente, escribirPatente, codigo, escribirCodigo, pedido, llegado, enviar, ocupado, error } = useRecibir();
  return (
    <VistaPerfil vista="garage_recibir" perfil="buyer" icono={KeyRound} titulo="Recibir un auto" bajada="¿Compraste un auto que estaba en RepuesTop? Tráelo a tu Garage con toda su historia." className="ga"
      consejo={{ texto: llegado ? 'Listo, ya es tuyo. Revisa sus papeles y qué mantención le toca.' : pedido ? 'Ya le avisé al vendedor. Apenas apruebe, el auto aparece en tu Garage y te llega una notificación.' : 'Pídele al vendedor su código de entrega. Lo crea en su Garage, en «Vender o entregar».' }}>
      <Volver a={lista}>{esAutomotora ? 'Mi flota' : 'Mi Garage'}</Volver>
      <Etapas actual={pedido ? 2 : 1} listo={Boolean(llegado)} pasos={['El vendedor crea el código', 'Tú lo escribes aquí', 'El vendedor aprueba']} />
      {llegado ? (
        <section className="vp-caja ga-centro" role="status">
          <Confeti clave="llegado" />
          <CircleCheck size={40} style={{ color: '#16a34a' }} aria-hidden="true" /><h3>Ya está en tu Garage</h3><p>Te entregaron el {nombreVehiculo(pedido.marca, pedido.modelo, 'auto')} {pedido.anio || ''} con su historial.</p>
          <button type="button" className="vp-boton" onClick={() => ir(garagePath(llegado.id))}>Ver mi auto</button>
        </section>
      ) : pedido ? (
        <section className="vp-caja ga-centro">
          <Confeti clave="pedido" />
          <Hourglass size={40} aria-hidden="true" /><h3>Pediste el {nombreVehiculo(pedido.marca, pedido.modelo, 'auto')} {pedido.anio || ''}</h3><p>Falta que el vendedor lo apruebe. Puedes cerrar esta página: te avisamos.</p>
          <button type="button" className="vp-boton" onClick={() => ir(lista)}>{esAutomotora ? 'Ir a mi flota' : 'Ir a mi Garage'}</button>
        </section>
      ) : (
        <form className="vp-caja ga-recibir" onSubmit={enviar}>
          <Contador clave="flota.max" />
          <CampoPatente valor={patente} onCambiar={escribirPatente} etiqueta="Patente del auto" />
          <label className="vp-campo ga-campo-codigo"><span>Código de entrega</span><input value={codigo} onChange={(e) => escribirCodigo(e.target.value)} placeholder="ABCDE-23456" autoCapitalize="characters" autoComplete="off" spellCheck="false" /><small><ClipboardPaste size={15} aria-hidden="true" /> También puedes pegar el enlace que te mandó.</small></label>
          {error && <Aviso tono="rojo">{error}</Aviso>}
          <button type="submit" className="vp-boton" disabled={ocupado}><KeyRound size={18} aria-hidden="true" /> {ocupado ? 'Enviando…' : 'Pedir el auto'}</button>
        </form>
      )}
    </VistaPerfil>
  );
}
