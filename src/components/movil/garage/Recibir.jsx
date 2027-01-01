import React, { useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GOOGLE_PLAY_URL } from '../../../config/mobileApp';
import { garagePath } from '../../../routes/paths';
import { leerEnlaceTraspaso } from '../../../services/garageApi';
import { useRecibir } from '../../garage/Recibir';
import Contador from '../../planes/Contador';
import { Boton, Campo, Ico, Txt } from '../ui';
import { Ayuda } from './comunes';
import { Pantalla } from './piezasLlave';

const AYUDA = [
  'Si el vendedor tenía el auto en su Garage, puede entregarte la llave digital.',
  'Ingresa la patente y el código que te dio, o escanea su QR con la cámara del teléfono.',
  'El vendedor recibe tu solicitud y la acepta o la rechaza. Si acepta, el auto pasa a tu Garage con sus mantenciones, arreglos verificados, kilometraje y documentos.',
];

function CampoGrande({ etiqueta, icono, ...resto }) {
  const id = useId();
  return <div className="al-campo-grande"><label htmlFor={id}><Txt v="strong" w={700}>{etiqueta}</Txt></label><span><i><Ico n={icono} s={24} /></i><input id={id} autoCapitalize="characters" autoComplete="off" spellCheck="false" {...resto} /></span></div>;
}

/** La cámara la trae el teléfono (el QR es un enlace) o la app: aquí se pega el enlace que mandó el vendedor. */
function PorQr({ onLeido }) {
  const [texto, setTexto] = useState('');
  const [error, setError] = useState('');
  const leer = (e) => { e.preventDefault(); if (leerEnlaceTraspaso(texto)) onLeido(texto); else setError('Ese enlace no es una entrega de RepuesTop.'); };
  return (
    <form className="al-por-qr" onSubmit={leer}>
      <div><Ico n="camera-outline" s={40} c="var(--p)" /><Txt c="muted" as="p" centro>Apunta la cámara de tu teléfono al QR que te mostró el vendedor y abre el enlace. Para escanearlo desde RepuesTop, usa la app.</Txt>{GOOGLE_PLAY_URL && <Boton tipo="borde" icono="logo-google-playstore" href={GOOGLE_PLAY_URL} target="_blank" rel="noopener noreferrer">Abrir Google Play</Boton>}</div>
      <Campo etiqueta="¿Te mandó el enlace? Pégalo aquí" error={error}><input value={texto} onChange={(e) => { setTexto(e.target.value); setError(''); }} inputMode="url" autoCapitalize="none" autoComplete="off" spellCheck="false" placeholder="https://…/garage/recibir?patente=" /></Campo>
      <Boton type="submit" ancho>Usar el enlace</Boton>
    </form>
  );
}

/** El comprador de un auto usado lo pide con el código que le dio el vendedor (`app/garage/recibir.tsx`). */
export default function Recibir() {
  const ir = useNavigate();
  const { esAutomotora, lista, patente, escribirPatente, codigo, escribirCodigo, pedido, llegado, enviar, ocupado, error, setError } = useRecibir();
  const [modo, setModo] = useState('codigo');
  const [aviso, setAviso] = useState('');
  const elegir = (m) => { setModo(m); setError(''); setAviso(''); };
  if (pedido) {
    const nombre = [pedido.marca, pedido.modelo].filter(Boolean).join(' ');
    if (llegado) {
      return (
        <Pantalla titulo="Recibir un auto" lisa volver={lista} className="al-enviada">
          <i><Ico n="checkmark-circle" s={40} c="var(--bien)" /></i>
          <Txt v="h2" centro role="status">Ya está en tu Garage</Txt>
          <Txt c="muted" as="p" centro>{`Te entregaron ${nombre ? `el ${nombre}` : 'el auto'} (${pedido.patente || patente}) con su historial.`}</Txt>
          <Boton ancho alto="lg" onClick={() => ir(garagePath(llegado.id), { replace: true })}>Ver mi auto</Boton>
        </Pantalla>
      );
    }
    return (
      <Pantalla titulo="Recibir un auto" lisa volver={lista} className="al-enviada">
        <i><Ico n="paper-plane" s={40} /></i>
        <Txt v="h2" centro role="status">Solicitud enviada</Txt>
        <Txt c="muted" as="p" centro>{`Le avisamos a quien te entrega ${nombre ? `el ${nombre}` : 'el auto'} (${pedido.patente || patente}). Cuando acepte, el auto llega a tu Garage con su historial y te avisamos.`}</Txt>
        <Boton ancho alto="lg" onClick={() => ir(lista, { replace: true })}>{esAutomotora ? 'Ir a mi flota' : 'Ir a mi Garage'}</Boton>
      </Pantalla>
    );
  }
  return (
    <Pantalla titulo="Recibir un auto" lisa volver={lista} className="al-recibir">
      {modo === 'codigo' && <div className="al-marca" role="img" aria-label="RepuesTop"><img src="/garage/logo-recibir.webp" alt="" /><Txt v="h1" as="span" w={800}>Repues<b>Top</b></Txt></div>}
      <Txt v="h1" as="h2" w={800} className="al-pregunta">¿Compraste un <mark>auto usado?</mark></Txt>
      <Contador clave="flota.max" />
      <div className="al-modos es-recto" role="tablist" aria-label="Cómo recibirlo">{[['codigo', 'keypad-outline', 'Por código'], ['qr', 'qr-code-outline', 'Por QR']].map(([id, icono, texto]) => <button key={id} type="button" role="tab" aria-selected={modo === id} onClick={() => elegir(id)}><Ico n={icono} s={20} /><Txt v="label">{texto}</Txt></button>)}</div>
      {modo === 'qr' ? <PorQr onLeido={(texto) => { escribirCodigo(texto); elegir('codigo'); setAviso('Enlace leído. Revisa los datos y toca "Pedir el vehículo".'); }} /> : (
        <form onSubmit={(e) => { setAviso(''); enviar(e); }} noValidate>
          <Txt as="p" centro className="al-bajada">Pídele al vendedor el código de entrega de su Garage. El auto llega al tuyo con su historial de mantenciones y arreglos verificados.</Txt>
          <CampoGrande etiqueta="Patente del auto" icono="car-outline" value={patente} onChange={(e) => { escribirPatente(e.target.value.toUpperCase()); setAviso(''); }} maxLength={8} placeholder="ABCD12" />
          {/* Sin tope de largo: también se puede pegar el enlace completo. */}
          <CampoGrande etiqueta="Código de entrega" icono="m:key-variant" value={codigo} onChange={(e) => { escribirCodigo(e.target.value); setAviso(''); }} placeholder="ABCDE-23456" />
          {aviso && <Txt v="caption" c="success" as="p" centro role="status">{aviso}</Txt>}
          {error && <Txt v="caption" c="error" as="p" centro role="alert">{error}</Txt>}
          <Boton type="submit" ancho alto="lg" icono="m:tray-arrow-down" cargando={ocupado} className="al-pedir">Pedir el vehículo</Boton>
          <div className="al-info"><Ico n="shield-checkmark" s={24} c="var(--p)" /><hr /><Txt v="caption" as="p">El código vale <b>72 horas</b> y sirve una sola vez. El vendedor recibe tu solicitud y decide si te entrega el auto.</Txt><Ayuda seccion="recibir" titulo="Recibir un auto" parrafos={AYUDA} /></div>
        </form>
      )}
    </Pantalla>
  );
}
