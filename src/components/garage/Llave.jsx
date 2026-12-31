import React, { useEffect, useState } from 'react';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Eye, Globe, Hash, KeyRound, Lock, QrCode, Search, Store, Trash2, User, UserPlus, Wrench } from 'lucide-react';
import { resolveMediaUrl } from '../../services/api';
import { buscarDestinatarios, configurarLlave, crearQrGarage, enlaceQrGarage, guardarPreferenciasGarage, HORAS_PERMISO, listarPermisos, listarVistas, obtenerLlave, obtenerPreferenciasGarage, otorgarPermiso, revocarPermiso, VISTAS_POR_PAGINA } from '../../services/garageApi';
import { fechaHoraLabel, NIVELES_PERMISO, origenPermisoLabel, venceEnLabel, viaLabel } from '../../utils/garage/garage';
import ConfirmDialog from '../ConfirmDialog';
import { Aviso, Cargando, ErrorVista, FotoVista, HojaVista } from '../vista';
import { K, MarcoAuto, mensajeDe, Opciones, soloDigitos, useAccion, useCopiar, useRefrescar } from './comun';

const DURACION = [['1 día', HORAS_PERMISO.DIA], ['3 días', HORAS_PERMISO.TRES_DIAS], ['1 semana', HORAS_PERMISO.SEMANA], ['1 mes', HORAS_PERMISO.MES]].map(([label, valor]) => ({ label, valor }));
const NIVELES = NIVELES_PERMISO.map((n) => ({ valor: n.nivel, label: n.label, detalle: n.detalle }));
export const ICONO_TIPO = { TALLER: Wrench, TIENDA: Store, PERSONA: User };
export const TIPO_TEXTO = { TALLER: 'Taller', TIENDA: 'Tienda', PERSONA: 'Persona' };

function HojaPin({ id, tienePin, onCerrar, onListo }) {
  const [pin, setPin] = useState('');
  const { ocupado, error, correr, setError } = useAccion();
  const guardar = (cambio) => correr(async () => { onListo(await configurarLlave(id, cambio)); onCerrar(); });
  return (
    <HojaVista titulo={tienePin ? 'Cambiar el PIN' : 'Crear un PIN'} bajada="Quien lo tenga entra por 24 horas." fijo={ocupado} onCerrar={onCerrar}
      pie={<><button type="button" className="vp-boton is-suave" onClick={onCerrar} disabled={ocupado}>Cancelar</button><button type="submit" form="ga-pin" className="vp-boton" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar PIN'}</button></>}>
      <form id="ga-pin" className="ga-formulario" onSubmit={(e) => { e.preventDefault(); if (pin.length < 4) setError('El PIN tiene entre 4 y 6 números.'); else guardar({ pin }); }}>
        <label className="vp-campo ga-pin"><span>PIN de 4 a 6 números</span><input inputMode="numeric" autoComplete="off" maxLength={6} value={pin} onChange={(e) => { setPin(soloDigitos(e.target.value)); setError(''); }} aria-invalid={Boolean(error)} /><small>{tienePin ? 'Al cambiarlo, se cierran los accesos que abrieron con el anterior.' : 'No uses tu año de nacimiento ni 1234.'}</small></label>
        {tienePin && <button type="button" className="vp-enlace is-peligro" disabled={ocupado} onClick={() => guardar({ quitarPin: true })}>Quitar el PIN</button>}
        {error && <Aviso tono="rojo">{error}</Aviso>}
      </form>
    </HojaVista>
  );
}

const Alcance = ({ horas, setHoras, nivel, setNivel }) => (
  <>
    <div><p className="ga-rotulo">¿Por cuánto tiempo?</p><Opciones titulo="Por cuánto tiempo" columnas="cuatro" opciones={DURACION} valor={horas} onCambiar={setHoras} /></div>
    <div><p className="ga-rotulo">¿Qué puede ver?</p><Opciones titulo="Qué puede ver" columnas="dos" opciones={NIVELES} valor={nivel} onCambiar={setNivel} /></div>
  </>
);

function HojaAcceso({ id, onCerrar, onListo }) {
  const [texto, setTexto] = useState('');
  const [buscado, setBuscado] = useState('');
  const [elegido, setElegido] = useState(null);
  const [horas, setHoras] = useState(HORAS_PERMISO.TRES_DIAS);
  const [nivel, setNivel] = useState('FICHA_HISTORIAL');
  const { ocupado, error, correr } = useAccion();
  useEffect(() => { const t = setTimeout(() => setBuscado(texto.trim()), 350); return () => clearTimeout(t); }, [texto]);
  const resultados = useQuery({ queryKey: ['garage', 'destinatarios', buscado], queryFn: () => buscarDestinatarios(buscado), enabled: buscado.length >= 3 });
  return (
    <HojaVista titulo="Dar acceso a alguien" bajada="Verá tu auto solo por el tiempo que elijas." fijo={ocupado} onCerrar={onCerrar}
      pie={<><button type="button" className="vp-boton is-suave" onClick={onCerrar} disabled={ocupado}>Cancelar</button><button type="button" className="vp-boton" disabled={ocupado || !elegido} onClick={() => correr(async () => { await otorgarPermiso(id, elegido.usuarioId, horas, nivel); onListo(); onCerrar(); })}>{ocupado ? 'Dando acceso…' : 'Dar acceso'}</button></>}>
      <div className="ga-formulario">
        {elegido ? <div className="ga-persona is-elegida"><Persona p={elegido} /><button type="button" className="vp-enlace" onClick={() => setElegido(null)}>Cambiar</button></div> : (
          <>
            <label className="vp-campo"><span>¿A quién?</span><span className="ga-con-icono"><Search size={19} aria-hidden="true" /><input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nombre del taller o tienda, o correo completo" autoComplete="off" /></span><small>Para una persona, escribe su correo completo.</small></label>
            <div className="ga-personas" aria-live="polite">
              {resultados.isFetching ? <p className="ga-apoyo">Buscando…</p> : resultados.error ? <p className="ga-error">{mensajeDe(resultados.error)}</p> : resultados.data?.length === 0 ? <p className="ga-apoyo">No encontramos a nadie con eso.</p>
                : resultados.data?.map((p) => <button key={p.usuarioId} type="button" className="ga-persona" onClick={() => setElegido(p)}><Persona p={p} /></button>)}
            </div>
          </>
        )}
        <Alcance {...{ horas, setHoras, nivel, setNivel }} />
        {error && <Aviso tono="rojo">{error}</Aviso>}
      </div>
    </HojaVista>
  );
}

export function Persona({ p }) {
  return <><span className="ga-persona-foto"><FotoVista src={resolveMediaUrl(p.imagenUrl)} icono={ICONO_TIPO[p.tipo] || User} /></span><span><strong>{p.nombre}</strong><small>{[TIPO_TEXTO[p.tipo], p.comuna].filter(Boolean).join(' · ')}</small></span></>;
}

function HojaQr({ id, onCerrar, onListo }) {
  const [horas, setHoras] = useState(HORAS_PERMISO.DIA);
  const [nivel, setNivel] = useState('FICHA_HISTORIAL');
  const [qr, setQr] = useState(null);
  const [copiado, copiar] = useCopiar();
  const { ocupado, error, correr } = useAccion();
  const enlace = qr && enlaceQrGarage(qr.token);
  return (
    <HojaVista titulo="Compartir con un código QR" bajada={qr ? `Sirve ${venceEnLabel(qr.expiraAt)}.` : 'Lo escanean con el teléfono y ven tu auto.'} fijo={ocupado} onCerrar={onCerrar}
      pie={qr ? <><button type="button" className="vp-boton is-suave" onClick={onCerrar}>Listo</button><button type="button" className="vp-boton" onClick={() => copiar(enlace)}>{copiado ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />} {copiado ? 'Enlace copiado' : 'Copiar enlace'}</button></>
        : <><button type="button" className="vp-boton is-suave" onClick={onCerrar} disabled={ocupado}>Cancelar</button><button type="button" className="vp-boton" disabled={ocupado} onClick={() => correr(async () => { setQr(await crearQrGarage(id, horas, nivel)); onListo(); })}>{ocupado ? 'Creando…' : 'Crear el código'}</button></>}>
      {qr ? <div className="ga-qr"><QRCodeSVG value={enlace} size={230} marginSize={2} title="Código para ver este auto" /><p>Cualquiera con este código puede ver tu auto hasta que venza. Puedes cortarlo cuando quieras en «Quién tiene acceso».</p></div>
        : <div className="ga-formulario"><Alcance {...{ horas, setHoras, nivel, setNivel }} />{error && <Aviso tono="rojo">{error}</Aviso>}</div>}
    </HojaVista>
  );
}

/** La llave de un auto: su estado, quién tiene acceso, quién lo miró y lo que puede cambiar el dueño. */
export function useLlave(id) {
  const cache = useQueryClient();
  const refrescar = useRefrescar();
  const llave = useQuery({ queryKey: K.de(id, 'llave'), queryFn: () => obtenerLlave(id) });
  const permisos = useQuery({ queryKey: K.de(id, 'permisos'), queryFn: () => listarPermisos(id) });
  const preferencias = useQuery({ queryKey: ['garage', 'preferencias'], queryFn: obtenerPreferenciasGarage });
  const vistas = useInfiniteQuery({ queryKey: K.de(id, 'vistas'), queryFn: ({ pageParam }) => listarVistas(id, pageParam), initialPageParam: 0, getNextPageParam: (u, p) => (u.length === VISTAS_POR_PAGINA ? p.length : undefined) });
  const accion = useAccion();
  const guardado = (nueva) => { cache.setQueryData(K.de(id, 'llave'), nueva); refrescar(id); };
  return {
    llave, permisos, preferencias, vistas, guardado, ...accion,
    miradas: vistas.data?.pages.flat() || [],
    cambiarModo: (modo) => modo !== llave.data.modo && accion.correr(async () => guardado(await configurarLlave(id, { modo }))),
    aparecer: (valor) => accion.correr(async () => cache.setQueryData(['garage', 'preferencias'], await guardarPreferenciasGarage(valor))),
    quitarAcceso: (permisoId) => accion.correr(async () => { await revocarPermiso(id, permisoId); await permisos.refetch(); }),
  };
}

function Control({ id }) {
  const { llave, permisos, preferencias, vistas, miradas, guardado, cambiarModo, aparecer, quitarAcceso, ocupado, error } = useLlave(id);
  const [hoja, setHoja] = useState(null);
  const [quitar, setQuitar] = useState(null);
  if (llave.isPending) return <Cargando />;
  if (!llave.data) return <ErrorVista titulo="No pudimos abrir la llave" onReintentar={llave.refetch}>{mensajeDe(llave.error)}</ErrorVista>;
  const abierto = llave.data.modo === 'ABIERTO';
  return (
    <>
      <section className={`ga-llavero ${abierto ? 'is-abierto' : ''}`}>
        <div className="ga-llavero-estado"><i>{abierto ? <Globe size={34} aria-hidden="true" /> : <Lock size={34} aria-hidden="true" />}</i><div><h3>{abierto ? 'Tu auto está a la vista' : 'Tu auto está cerrado con llave'}</h3><p>{abierto ? 'Cualquier usuario de RepuesTop con sesión ve la patente, el estado y el historial. No ve tu nombre ni tu contacto.' : 'Solo lo ves tú y quien tú dejes entrar: con permiso, código QR o PIN.'}</p></div></div>
        <Opciones titulo="Quién puede verlo" columnas="dos" deshabilitado={ocupado} valor={llave.data.modo} onCambiar={cambiarModo} opciones={[{ valor: 'CERRADO', label: 'Cerrado' }, { valor: 'ABIERTO', label: 'A la vista' }]} />
        {error && !quitar && <Aviso tono="rojo">{error}</Aviso>}
      </section>
      <section className="ga-grupo">
        <h3>Dejar entrar a alguien</h3>
        <div className="ga-caminos">
          <button type="button" onClick={() => setHoja('acceso')}><UserPlus size={26} aria-hidden="true" /><strong>Dar permiso</strong><span>A un taller, una tienda o una persona.</span></button>
          <button type="button" onClick={() => setHoja('qr')}><QrCode size={26} aria-hidden="true" /><strong>Mostrar un QR</strong><span>Lo escanea y entra al tiro.</span></button>
          <button type="button" onClick={() => setHoja('pin')}><Hash size={26} aria-hidden="true" /><strong>{llave.data.tienePin ? 'Cambiar el PIN' : 'Crear un PIN'}</strong><span>{llave.data.tienePin ? 'Ya tienes uno puesto.' : 'Para decirlo por teléfono.'}</span></button>
        </div>
      </section>
      <div className="ga-dos">
      <section className="vp-caja">
        <h3>Quién tiene acceso ahora</h3>
        {permisos.isPending ? <Cargando filas={1} /> : permisos.error ? <p className="ga-error">{mensajeDe(permisos.error)}</p> : permisos.data.length === 0 ? <p className="ga-apoyo">Nadie más que tú.</p> : (
          <ul className="ga-lista">{permisos.data.map((p) => { const Icono = ICONO_TIPO[p.tipo] || QrCode; return <li key={p.id}><i><Icono size={20} aria-hidden="true" /></i><span><strong>{p.nombre || 'Código QR'}</strong><small>{[origenPermisoLabel(p.origen), p.nivel === 'FICHA' ? 'Solo ficha' : 'Ficha e historial', venceEnLabel(p.expiraAt)].join(' · ')}</small></span><button type="button" className="vp-enlace is-peligro" onClick={() => setQuitar(p)}><Trash2 size={17} aria-hidden="true" /> Quitar</button></li>; })}</ul>
        )}
      </section>
      <section className="vp-caja">
        <h3>Quién lo ha mirado</h3>
        {vistas.isPending ? <Cargando filas={1} /> : vistas.error && !vistas.data ? <p className="ga-error">{mensajeDe(vistas.error)}</p> : miradas.length === 0 ? <p className="ga-apoyo">Todavía nadie.</p> : (
          <ul className="ga-lista">{miradas.map((v, i) => { const Icono = ICONO_TIPO[v.tipo] || Eye; return <li key={`${v.fecha}-${i}`}><i><Icono size={20} aria-hidden="true" /></i><span><strong>{v.nombre}</strong><small>{[viaLabel(v.via), fechaHoraLabel(v.fecha)].join(' · ')}</small></span></li>; })}</ul>
        )}
        {vistas.hasNextPage && <button type="button" className="vp-enlace" disabled={vistas.isFetchingNextPage} onClick={() => vistas.fetchNextPage()}>Ver más</button>}
      </section>
      </div>
      {preferencias.data && (
        <label className="vp-caja ga-interruptor">
          <span><strong>Aparecer en búsquedas por nombre</strong><small>Si está apagado, solo te encuentran con la patente. Vale para todos tus autos.</small></span>
          <input type="checkbox" role="switch" checked={preferencias.data.apareceEnBusqueda} disabled={ocupado} onChange={(e) => aparecer(e.target.checked)} />
        </label>
      )}
      {hoja === 'pin' && <HojaPin id={id} tienePin={llave.data.tienePin} onCerrar={() => setHoja(null)} onListo={(n) => { guardado(n); permisos.refetch(); }} />}
      {hoja === 'acceso' && <HojaAcceso id={id} onCerrar={() => setHoja(null)} onListo={permisos.refetch} />}
      {hoja === 'qr' && <HojaQr id={id} onCerrar={() => setHoja(null)} onListo={permisos.refetch} />}
      <ConfirmDialog isOpen={Boolean(quitar)} title="¿Quitar este acceso?" message={`${quitar?.nombre || 'Quien tenga el código QR'} dejará de ver tu auto ahora mismo.`} confirmLabel="Sí, quitar" cancelLabel="Dejarlo" isBusy={ocupado} error={quitar ? error : ''} onCancel={() => setQuitar(null)}
        onConfirm={async () => { if (await quitarAcceso(quitar.id)) setQuitar(null); }} />
    </>
  );
}

export default function Llave({ id }) {
  return (
    <MarcoAuto id={id} deLista vista="llave" icono={KeyRound} titulo="Llave digital" bajada="Tú decides quién ve tu auto y por cuánto tiempo."
      consejo={{ texto: '¿Vas al taller? Dale acceso por un día: así sabe qué le han hecho a tu auto antes de abrir el capó.' }}>
      {() => <Control id={id} />}
    </MarcoAuto>
  );
}
