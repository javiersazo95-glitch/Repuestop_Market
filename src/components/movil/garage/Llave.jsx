import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { configurarLlave } from '../../../services/garageApi';
import { garagePath } from '../../../routes/paths';
import { fechaHoraLabel, origenPermisoLabel, venceEnLabel, viaLabel } from '../../../utils/garage/garage';
import { mensajeDe, soloDigitos } from '../../garage/comun';
import { useLlave } from '../../garage/Llave';
import { Boton, Cargando, Confirmar, Fallo, Ico, Interruptor, Tocable, Txt } from '../ui';
import { Ayuda } from './comunes';
import { CodigoQr, DarAcceso } from './LlaveAccesos';
import { Banner, Explica, Pantalla } from './piezasLlave';

const AYUDA = [
  'Tu Garage es privado: decides quién ve el estado y el historial de tu vehículo.',
  'Cerrado: solo tú y quien tenga permiso, tu PIN o tu código QR. Abierto: lo ve cualquier usuario de RepuesTop con sesión.',
  'Siempre te avisamos quién lo miró y puedes quitar cualquier acceso al instante. Nunca mostramos tu contacto ni el número de motor o VIN.',
];
const APARECER = [
  'Otros te encuentran con tu nombre, la inicial de tu apellido y tu foto, y ven la foto, marca, modelo y año de tus vehículos.',
  'La patente la ve quien tiene acceso (si el vehículo está abierto, cualquiera).',
  'En la Comunidad, tu vehículo con estrella es tu foto y desde tu perfil pueden pedirte acceso. Vale para toda tu cuenta.',
];

/** PIN en seis casillas: el campo real va invisible encima y recibe el teclado. */
function Pin({ tienePin, ocupado, onGuardar }) {
  const [pin, setPin] = useState('');
  const [ver, setVer] = useState(false);
  const [escribiendo, setEscribiendo] = useState(false);
  const guardar = async (e) => { e.preventDefault(); if (/^\d{4,6}$/.test(pin) && await onGuardar({ pin }, 'PIN guardado. Quienes abrieron con el PIN anterior perdieron el acceso.')) setPin(''); };
  return (
    <form className="al-carta al-pin" onSubmit={guardar}>
      <header>
        <i><Ico n="m:key-variant" s={24} /></i>
        <div><Txt v="h3" as="h2">PIN de acceso</Txt><Txt v="caption" c="muted" as="p">Quien lo tenga entra por 24 horas.</Txt><Txt v="label" c={tienePin ? 'success' : 'muted'} className="al-pin-estado"><Ico n={tienePin ? 'checkmark-circle' : 'ellipse-outline'} s={16} c={tienePin ? 'var(--bien)' : undefined} /> {tienePin ? 'PIN configurado' : 'Sin PIN'}</Txt></div>
      </header>
      <div className="al-pin-fila">
        <div className={`al-casillas ${escribiendo ? 'esta-activa' : ''}`}>
          {Array.from({ length: 6 }, (_, i) => <span key={i} aria-hidden="true" data-actual={i === Math.min(pin.length, 5) || undefined} className={pin ? '' : 'es-vieja'}>{pin[i] ? (ver ? pin[i] : '•') : !pin && tienePin ? '•' : ''}</span>)}
          <input inputMode="numeric" autoComplete="off" maxLength={6} aria-label={tienePin ? 'Nuevo PIN' : 'PIN (4 a 6 dígitos)'} value={pin} onChange={(e) => setPin(soloDigitos(e.target.value))} onFocus={() => setEscribiendo(true)} onBlur={() => setEscribiendo(false)} />
        </div>
        <button type="button" className="al-ojo" aria-pressed={ver} aria-label={ver ? 'Ocultar el PIN' : 'Ver el PIN'} onClick={() => setVer((v) => !v)}><Ico n={ver ? 'eye-outline' : 'eye-off-outline'} s={20} c="var(--marino)" /></button>
      </div>
      {tienePin && <Txt v="caption" c="muted" as="p">Escribe uno nuevo para cambiarlo. Si lo cambias o lo quitas, los accesos abiertos con él se cierran.</Txt>}
      <div className="al-botones"><Boton type="submit" disabled={pin.length < 4 || ocupado}>Guardar PIN</Boton>{tienePin && <Boton tipo="plano" disabled={ocupado} onClick={() => onGuardar({ quitarPin: true }, 'PIN eliminado.')}>Quitar PIN</Boton>}</div>
    </form>
  );
}

const Accion = ({ icono, tono, children, ...resto }) => <Tocable className={`al-accion es-${tono}`} {...resto}><span><Ico n={icono} s={32} /></span><Txt v="label">{children}</Txt></Tocable>;
const TituloLista = ({ icono, titulo, children }) => <header className="al-titulo"><Ico n={icono} s={32} c="var(--p)" /><div><Txt v="h3" as="h2">{titulo}</Txt><Txt v="caption" c="muted" as="p">{children}</Txt></div></header>;

/** Una lista que carga aparte: si falla, el resto de la llave sigue funcionando. */
function Lista({ consulta, vacia, children }) {
  return (
    <div className="al-carta al-lista">
      {consulta.isPending ? <Txt v="caption" c="muted" as="p" centro>Cargando…</Txt> : !consulta.data ? <Boton tipo="plano" icono="refresh" onClick={() => consulta.refetch()}>No pudimos cargarla. Reintentar</Boton> : vacia ? <Txt v="caption" c="muted" as="p" centro>{vacia}</Txt> : <ul>{children}</ul>}
    </div>
  );
}

function Control({ id }) {
  const { llave, permisos, preferencias, vistas, miradas, guardado, cambiarModo, aparecer, quitarAcceso, ocupado, error, correr } = useLlave(id);
  const [aviso, setAviso] = useState('');
  const [quitar, setQuitar] = useState(null);
  if (!llave.data) return llave.isPending ? <Cargando /> : <Fallo titulo="No pudimos cargar la llave" onReintentar={llave.refetch}>{mensajeDe(llave.error)}</Fallo>;
  const { modo, tienePin } = llave.data;
  const cerrado = modo === 'CERRADO';
  const cambiarPin = async (cambio, texto) => {
    setAviso('');
    const bien = await correr(async () => { guardado(await configurarLlave(id, cambio)); permisos.refetch(); });
    if (bien) setAviso(texto);
    return bien;
  };
  return (
    <>
      <Banner imagen="llave-banner" alt="Llave Digital. Controla el acceso a tu Garage de forma segura y flexible" />
      <div className="al-modos" role="group" aria-label="Quién puede ver tu Garage">
        {[['CERRADO', 'lock-closed', 'Cerrado'], ['ABIERTO', 'lock-open', 'Abierto']].map(([valor, icono, texto]) => <button key={valor} type="button" aria-pressed={modo === valor} disabled={ocupado} onClick={() => { setAviso(''); cambiarModo(valor); }}><Ico n={icono} s={20} /><Txt v="strong">{texto}</Txt></button>)}
      </div>
      <div className="al-estado">
        <div><Txt v="h3" as="h2">{cerrado ? 'Tu Garage está cerrado' : 'Tu Garage está abierto'}</Txt><Ayuda seccion="llave" titulo="La llave digital" parrafos={AYUDA} /></div>
        <Txt v="caption" c="muted" as="p" centro>{cerrado ? 'Solo ves tú y quien le des acceso (por permiso, código QR o PIN).' : 'Cualquier usuario de RepuesTop con sesión ve la patente, el estado y el historial de tu vehículo. Siempre te avisamos quién lo miró.'}</Txt>
      </div>
      {aviso && <Txt v="caption" c="success" as="p" role="status">{aviso}</Txt>}
      {error && !quitar && <Txt v="caption" c="error" as="p" role="alert">{error}</Txt>}
      {/* Abierto lo ve cualquiera: el PIN no tiene nada que abrir. */}
      {cerrado && <Pin tienePin={tienePin} ocupado={ocupado} onGuardar={cambiarPin} />}
      <div className="al-acciones">
        <Accion icono="m:account-multiple-plus" tono="blue" to="?ver=acceso">Dar acceso a alguien</Accion>
        <Accion icono="m:qrcode-scan" tono="purple" to="?ver=qr">Mostrar código QR</Accion>
        {preferencias.data && <div className="al-accion es-green"><Interruptor activo={preferencias.data.apareceEnBusqueda} disabled={ocupado} etiqueta="Aparecer en búsquedas por nombre" onCambiar={aparecer} /><Txt v="label">Aparecer en búsquedas</Txt><Explica titulo="Aparecer en búsquedas por nombre" parrafos={APARECER} /></div>}
      </div>
      <TituloLista icono="people" titulo="Accesos vigentes">Personas con acceso temporal a tu Garage.</TituloLista>
      <Lista consulta={permisos} vacia={permisos.data?.length === 0 && 'Nadie tiene acceso ahora.'}>
        {permisos.data?.map((p) => (
          <li key={p.id}>
            <i><Ico n={p.nombre ? 'person' : 'qr-code-outline'} s={20} /></i>
            <span><Txt v="strong" l={1}>{p.nombre ?? 'Código QR sin abrir'}</Txt><Txt v="caption" c="muted">{`${origenPermisoLabel(p.origen)} · ${p.nivel === 'FICHA' ? 'Solo ficha' : 'Ficha e historial'}`}</Txt><Txt v="label" c="primary" className="al-vence"><Ico n="calendar-outline" s={12} /> {venceEnLabel(p.expiraAt)}</Txt></span>
            <button type="button" className="al-basurero" disabled={ocupado} aria-label={`Quitar acceso a ${p.nombre ?? 'código QR sin abrir'}`} onClick={() => { setAviso(''); setQuitar(p); }}><Ico n="trash-outline" s={20} /></button>
          </li>
        ))}
      </Lista>
      <TituloLista icono="eye" titulo="Quién miró tu Garage">Registro de las últimas visualizaciones.</TituloLista>
      <Lista consulta={vistas} vacia={miradas.length === 0 && 'Nadie lo ha mirado todavía.'}>
        {miradas.map((v, i) => <li key={`${v.fecha}-${i}`}><i><Ico n="eye-outline" s={20} /></i><span><Txt v="strong" l={1}>{v.nombre}</Txt><Txt v="caption" c="muted">{viaLabel(v.via)}</Txt></span><Txt v="caption" c="muted">{fechaHoraLabel(v.fecha)}</Txt></li>)}
      </Lista>
      {vistas.hasNextPage && <Boton tipo="tonal" ancho iconoFin="chevron-down" cargando={vistas.isFetchingNextPage} onClick={() => vistas.fetchNextPage()}>Ver más visitas</Boton>}
      {quitar && <Confirmar peligro icono="trash-outline" titulo="Quitar acceso" texto={quitar.nombre ? `${quitar.nombre} dejará de ver tu Garage.` : 'Este código QR dejará de funcionar.'} confirmar="Quitar" ocupado={ocupado} error={error} onCerrar={() => setQuitar(null)} onConfirmar={async () => { if (await quitarAcceso(quitar.id)) setQuitar(null); }} />}
    </>
  );
}

/** La llave digital (`app/garage/llave.tsx`); dar acceso y el código QR son pantallas aparte (`?ver=`). */
export default function Llave({ id }) {
  const [parametros] = useSearchParams();
  const ver = parametros.get('ver');
  const llave = garagePath(id, 'llave');
  if (ver === 'acceso') return <Pantalla key="acceso" titulo="Dar acceso" volver={llave} className="es-16"><DarAcceso id={id} llave={llave} /></Pantalla>;
  if (ver === 'qr') return <Pantalla key="qr" titulo="Código QR" volver={llave}><CodigoQr id={id} /></Pantalla>;
  return <Pantalla key="llave" titulo="Llave digital" volver={garagePath(id)}><Control id={id} /></Pantalla>;
}
