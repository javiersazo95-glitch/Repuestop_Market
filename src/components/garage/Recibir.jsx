import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ClipboardPaste, Hourglass, KeyRound } from 'lucide-react';
import { useAutomotora } from '../../hooks/useAutomotora';
import { profilePath } from '../../routes/paths';
import { leerEnlaceTraspaso, recibirTraspaso } from '../../services/garageApi';
import { formatearCodigoEntrega, LARGO_CODIGO_ENTREGA, nombreVehiculo } from '../../utils/garage/garage';
import { isValidPlate, normalizePlate } from '../../utils/vehicleLookup';
import { Aviso, Confeti, Etapas, VistaPerfil } from '../vista';
import { useAccion, Volver } from './comun';
import { AVISO_PATENTE, CampoPatente } from './Hojas';

/** Pedir un auto con su patente y su código de entrega, que pueden venir en el enlace del vendedor. */
export function useRecibir() {
  const { esAutomotora } = useAutomotora();
  const [parametros] = useSearchParams();
  const [patente, setPatente] = useState(normalizePlate(parametros.get('patente') || ''));
  const [codigo, setCodigo] = useState(formatearCodigoEntrega(parametros.get('codigo') || ''));
  const [pedido, setPedido] = useState(null);
  const { ocupado, error, correr, setError } = useAccion();
  const lista = profilePath(esAutomotora ? 'flota' : 'garage');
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
    correr(async () => setPedido(await recibirTraspaso(normalizePlate(patente), limpio)));
  };
  return { esAutomotora, lista, patente, escribirPatente: (v) => { setPatente(v); setError(''); }, codigo, escribirCodigo, pedido, enviar, ocupado, error, setError };
}

/** Recibir en mi Garage un auto que compré: patente y código de entrega (a mano, por enlace o con el QR del vendedor). */
export default function Recibir() {
  const ir = useNavigate();
  const { esAutomotora, lista, patente, escribirPatente, codigo, escribirCodigo, pedido, enviar, ocupado, error } = useRecibir();
  return (
    <VistaPerfil vista="garage_recibir" perfil="buyer" icono={KeyRound} titulo="Recibir un auto" bajada="¿Compraste un auto que estaba en RepuesTop? Tráelo a tu Garage con toda su historia." className="ga"
      consejo={{ texto: pedido ? 'Ya le avisé al vendedor. Apenas apruebe, el auto aparece en tu Garage y te llega una notificación.' : 'Pídele al vendedor su código de entrega. Lo crea en su Garage, en «Vender o entregar».' }}>
      <Volver a={lista}>{esAutomotora ? 'Mi flota' : 'Mi Garage'}</Volver>
      <Etapas actual={pedido ? 2 : 1} pasos={['El vendedor crea el código', 'Tú lo escribes aquí', 'El vendedor aprueba']} />
      {pedido ? (
        <section className="vp-caja ga-centro">
          <Confeti clave="pedido" />
          <Hourglass size={40} aria-hidden="true" /><h3>Pediste el {nombreVehiculo(pedido.marca, pedido.modelo, 'auto')} {pedido.anio || ''}</h3><p>Falta que el vendedor lo apruebe. Puedes cerrar esta página: te avisamos.</p>
          <button type="button" className="vp-boton" onClick={() => ir(lista)}>{esAutomotora ? 'Ir a mi flota' : 'Ir a mi Garage'}</button>
        </section>
      ) : (
        <form className="vp-caja ga-recibir" onSubmit={enviar}>
          <CampoPatente valor={patente} onCambiar={escribirPatente} etiqueta="Patente del auto" />
          <label className="vp-campo ga-campo-codigo"><span>Código de entrega</span><input value={codigo} onChange={(e) => escribirCodigo(e.target.value)} placeholder="ABCDE-23456" autoCapitalize="characters" autoComplete="off" spellCheck="false" /><small><ClipboardPaste size={15} aria-hidden="true" /> También puedes pegar el enlace que te mandó.</small></label>
          {error && <Aviso tono="rojo">{error}</Aviso>}
          <button type="submit" className="vp-boton" disabled={ocupado}><KeyRound size={18} aria-hidden="true" /> {ocupado ? 'Enviando…' : 'Pedir el auto'}</button>
        </form>
      )}
    </VistaPerfil>
  );
}
