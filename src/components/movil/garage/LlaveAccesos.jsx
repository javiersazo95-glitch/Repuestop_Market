import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { buscarDestinatarios, crearQrGarage, enlaceQrGarage, HORAS_PERMISO, otorgarPermiso } from '../../../services/garageApi';
import { NIVELES_PERMISO, venceEnLabel } from '../../../utils/garage/garage';
import { K, mensajeDe, useAccion, useCopiar } from '../../garage/comun';
import { Boton, Campo, Chip, Estado, Ico, Txt } from '../ui';
import { Rostro } from './piezasLlave';

const TIPO = { TALLER: ['Taller', 'green', 'construct-outline'], TIENDA: ['Tienda', 'blue', 'storefront-outline'], PERSONA: ['Persona', 'neutral', 'person-outline'] };
const dias = (lista) => lista.map(([label, horas]) => ({ label, valor: horas }));
const DURACION_ACCESO = dias([['1 día', HORAS_PERMISO.DIA], ['7 días', HORAS_PERMISO.SEMANA], ['30 días', HORAS_PERMISO.MES]]);
const DURACION_QR = dias([['1 día', HORAS_PERMISO.DIA], ['2 días', HORAS_PERMISO.DOS_DIAS], ['3 días', HORAS_PERMISO.TRES_DIAS]]);
const NIVELES = NIVELES_PERMISO.map((n) => ({ label: n.label, valor: n.nivel }));

const Elegir = ({ titulo, opciones, valor, onCambiar }) => <><Txt v="label" as="h2">{titulo}</Txt><div className="ap-chips" role="group" aria-label={titulo}>{opciones.map((o) => <Chip key={o.valor} activo={o.valor === valor} onClick={() => onCambiar(o.valor)}>{o.label}</Chip>)}</div></>;

function Destinatario({ p }) {
  const [texto, tono, icono] = TIPO[p.tipo] || TIPO.PERSONA;
  return <span className="al-destino">{p.imagenUrl ? <Rostro src={p.imagenUrl} nombre={p.nombre} /> : <i><Ico n={icono} s={20} /></i>}<span><Txt v="strong" l={1}>{p.nombre}</Txt>{p.comuna && <Txt v="caption" c="muted" l={1}>{p.comuna}</Txt>}</span><Estado tono={tono} chico>{texto}</Estado></span>;
}

/** Talleres y tiendas aparecen por nombre; una persona, solo con su correo completo. */
function Buscador({ onElegir }) {
  const [texto, setTexto] = useState('');
  const [buscado, setBuscado] = useState('');
  useEffect(() => { const t = setTimeout(() => setBuscado(texto.trim()), 400); return () => clearTimeout(t); }, [texto]);
  const hay = buscado.length >= 3 && texto.trim().length >= 3;
  const { data, error, isFetching } = useQuery({ queryKey: ['garage', 'destinatarios', buscado], queryFn: () => buscarDestinatarios(buscado), enabled: hay });
  return (
    <>
      <Campo etiqueta="¿Con quién lo compartes?" ayuda="A una persona la encuentras solo con su email completo."><input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nombre del taller o tienda, o email de una persona" autoCapitalize="none" autoComplete="off" spellCheck="false" /></Campo>
      {hay && (
        <div className="al-destinos" aria-live="polite">
          {isFetching ? <Txt v="caption" c="muted" as="p">Buscando…</Txt> : error ? <Txt v="caption" c="error" as="p">{mensajeDe(error)}</Txt> : data?.length === 0 ? <Txt v="caption" c="muted" as="p">No encontramos a nadie. Un taller o tienda se busca por su nombre comercial; una persona, con su email completo.</Txt>
            : data?.map((p) => <button key={p.usuarioId} type="button" aria-label={`Elegir a ${p.nombre}`} onClick={() => onElegir(p)}><Destinatario p={p} /></button>)}
        </div>
      )}
    </>
  );
}

/** Dar acceso a un taller, una tienda o una persona, por un tiempo y con un nivel (`llave-acceso.tsx`). */
export function DarAcceso({ id, llave }) {
  const ir = useNavigate();
  const cache = useQueryClient();
  const [elegido, setElegido] = useState(null);
  const [horas, setHoras] = useState(HORAS_PERMISO.SEMANA);
  const [nivel, setNivel] = useState('FICHA_HISTORIAL');
  const [listo, setListo] = useState('');
  const { ocupado, error, correr } = useAccion();
  const dar = () => correr(async () => {
    await otorgarPermiso(id, elegido.usuarioId, horas, nivel);
    cache.invalidateQueries({ queryKey: K.de(id, 'permisos') });
    setListo(`Listo: ${elegido.nombre} ya puede ver tu Garage.`);
    setElegido(null);
  });
  return (
    <>
      <Txt c="muted" as="p">Busca el taller o la tienda por su nombre, o a una persona por su email completo. Ve tu vehículo, nunca tu nombre ni tu contacto, y queda registrado cada vez que lo mira.</Txt>
      {listo && <Txt v="caption" c="success" as="p" role="status">{listo}</Txt>}
      <section className="al-borde">{elegido ? <div className="al-elegido"><Destinatario p={elegido} /><button type="button" className="ap-enlace" aria-label="Elegir a otra persona" onClick={() => setElegido(null)}><Txt v="caption" c="primary">Cambiar</Txt></button></div> : <Buscador key={listo} onElegir={setElegido} />}</section>
      {elegido && (
        <section className="al-borde">
          <Elegir titulo="Por cuánto tiempo" opciones={DURACION_ACCESO} valor={horas} onCambiar={setHoras} />
          <Elegir titulo="Qué puede ver" opciones={NIVELES} valor={nivel} onCambiar={setNivel} />
          <Txt v="caption" c="muted" as="p">{NIVELES_PERMISO.find((n) => n.nivel === nivel)?.detalle}</Txt>
          {error && <Txt v="caption" c="error" as="p" role="alert">{error}</Txt>}
          <Boton ancho cargando={ocupado} onClick={dar}>Dar acceso</Boton>
        </section>
      )}
      {listo && <Boton tipo="borde" ancho onClick={() => (window.history.state?.idx > 0 ? ir(-1) : ir(llave, { replace: true }))}>Volver a la llave</Boton>}
    </>
  );
}

/** Código QR para mostrarlo en persona. No se vuelve a ver: el servidor solo guarda su huella (`llave-qr.tsx`). */
export function CodigoQr({ id }) {
  const cache = useQueryClient();
  const [horas, setHoras] = useState(HORAS_PERMISO.DIA);
  const [nivel, setNivel] = useState('FICHA_HISTORIAL');
  const [qr, setQr] = useState(null);
  const [copiado, copiar] = useCopiar();
  const { ocupado, error, correr } = useAccion();
  const crear = () => correr(async () => { setQr(await crearQrGarage(id, horas, nivel)); cache.invalidateQueries({ queryKey: K.de(id, 'permisos') }); });
  return (
    <>
      <section className="al-marco-qr" aria-live="polite">
        {qr ? (
          <>
            <Estado tono="blue" icono="time-outline">{venceEnLabel(qr.expiraAt)}</Estado>
            <div className="al-qr"><QRCodeSVG value={enlaceQrGarage(qr.token)} size={200} fgColor="#0F172A" level="M" title="Código para ver tu Garage" /></div>
            <Txt c="muted" as="p" centro>Muéstralo ahora: por seguridad no se puede volver a ver.</Txt>
            <Boton tipo="plano" alto="sm" icono={copiado ? 'checkmark' : 'copy-outline'} onClick={() => copiar(enlaceQrGarage(qr.token))}>{copiado ? 'Enlace copiado' : 'Copiar el enlace'}</Boton>
          </>
        ) : <><div className="al-qr es-vacio"><Ico n="qr-code-outline" s={96} c="var(--borde-osc)" /></div><Txt c="muted" as="p" centro>Elige qué puede ver y por cuánto tiempo, y crea el código para que accedan a tu Garage.</Txt></>}
      </section>
      <Elegir titulo="Nivel de acceso" opciones={NIVELES} valor={nivel} onCambiar={setNivel} />
      <Elegir titulo="Duración" opciones={DURACION_QR} valor={horas} onCambiar={setHoras} />
      {error && <Txt v="caption" c="error" as="p" role="alert">{error}</Txt>}
      <Boton ancho tipo={qr ? 'borde' : 'primario'} icono="qr-code" cargando={ocupado} onClick={crear}>{qr ? 'Crear otro código' : 'Crear código QR'}</Boton>
      <div className="al-nota"><Ico n="shield-checkmark-outline" s={20} /><Txt v="caption" as="p">Este código se asocia a la primera persona que lo escanee: nadie más lo puede usar. Puedes quitar el acceso cuando quieras desde la llave.</Txt></div>
    </>
  );
}
