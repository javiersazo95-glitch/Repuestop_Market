import React, { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Check, CircleCheck, Clock, Flag, KeyRound, Loader2, Lock, MessageCircle, Phone, Plus, Send, ShoppingCart, X } from 'lucide-react';
import { ROUTES } from '../../routes/paths';
import { consultarGarage, pedirAcceso } from '../../services/garageApi';
import { useAnchoMinimo } from '../../hooks/useAnchoMinimo';
import { isAppointmentChangeLocked } from '../../utils/appointmentHistory';
import { formatKm, ordenarPorUrgencia } from '../../utils/garage/garage';
import { colorPorVida, piezaDe, zonasDelVehiculo } from '../../utils/garage/piezas';
import { mapaDe, notaDeCita, plazoDeCita, servicioDeCita } from '../../utils/textosCita';
import { INSTALADA, listasDeTrabajo, piezasParaElAuto, quedaEnDiagnostico, TOPE } from '../../utils/trabajoTaller';
import { confirmWhatsappContact } from '../../utils/whatsappContact';
import AutoConMarcas from '../garage/AutoConMarcas';
import { conPuntos, mensajeDe, Opciones, Placa, useAccion } from '../garage/comun';
import { Registro } from '../garage/Historial';
import FotoAuto from '../garage/FotoAuto';
import { FilaPieza } from '../garage/Pieza';
import { AppointmentResultDetail } from '../talleres/AppointmentResult';
import EstrellasNota from '../talleres/EstrellasNota';
import { Anillo, Aviso, Cargando, ErrorVista, Estado, Vacio } from '../vista';
import { cuandoEs, Dueno, MOMENTO } from './TarjetaTrabajo';

const Auto3D = lazy(() => import('../garage/Auto3D'));
const PIEZA = { PENDIENTE: ['rojo', 'Aún no la compra'], NO_ENCONTRADO: ['ambar', 'No la encontró'], EN_CARRO: ['azul', 'En su carro'], COMPRADO: ['verde', 'Comprada'], LO_TENGO: ['verde', 'Ya la tiene'] };

/** El auto, su dueño y a qué viene. Si es una solicitud, aquí se confirma. */
export function SeccionAuto({ cita, auto, momento, ahora, catalogo, borrador, ocupada, al }) {
  const escritorio = useAnchoMinimo(1100);
  const [tono, estado] = MOMENTO[momento];
  // Cerrada ya no se marca nada: el auto se puede girar, sin puntos.
  const zonas = momento === 'cerrada' ? [] : zonasDelVehiculo(piezasParaElAuto(borrador, catalogo));
  const { instaladas, porComprar } = listasDeTrabajo(borrador, catalogo);
  const nota = notaDeCita(cita);
  const abierta = momento !== 'cerrada';
  const telefono = abierta && cita.customerPhone;
  const pedidas = cita.diagnosis?.items || [];
  const plazo = ['responder', 'preparar'].includes(momento) ? plazoDeCita(cita, true, ahora) : null;
  return (
    <>
      <section className="ga-ficha">
        {escritorio ? <Suspense fallback={<div className="ga-3d" />}><Auto3D auto={auto} zonas={zonas} onZona={abierta ? (z) => al.ir('trabajo', { zona: z }) : () => undefined} rotulos={{ OK: 'instalada', TOCA: 'hay que comprarla', SIN_DATO: 'sin marcar' }} /></Suspense>
          : <AutoConMarcas auto={auto} marcas={abierta ? marcasDe([...instaladas, ...porComprar]) : []} />}
        <div className="ga-ficha-datos">
          <header>{auto.patente ? <Placa patente={auto.patente} grande /> : <span />}<Estado tono={tono}>{estado}</Estado></header>
          <h3>{auto.nombre} {auto.anio}</h3>
          <p>{[auto.version, auto.combustible, auto.color, auto.kmActual != null && formatKm(auto.kmActual)].filter(Boolean).join(' · ') || 'Solo tenemos lo que escribió su dueño.'}</p>
          <Dueno cita={cita} />
          <p className="mt-cuando"><Clock size={18} aria-hidden="true" /> <strong>{cuandoEs(cita, ahora)}</strong> {cita.homeService ? <a href={mapaDe(cita.homeAddress || '')} target="_blank" rel="noopener noreferrer">A domicilio{cita.homeAddress ? `: ${cita.homeAddress}` : ''}</a> : 'en tu taller'}</p>
          <div className="ga-botones">
            {momento === 'responder' && <><button type="button" className="vp-boton is-verde" disabled={ocupada} onClick={al.confirmar}>{ocupada ? <Loader2 size={18} className="spin-icon" aria-hidden="true" /> : <Check size={18} aria-hidden="true" />} Confirmar la cita</button><button type="button" className="vp-boton is-peligro" disabled={ocupada} onClick={() => al.motivo('reject')}><X size={18} aria-hidden="true" /> No puedo</button></>}
            {abierta && cita.chatAvailable !== false && <button type="button" className={`vp-boton is-suave ${cita.unreadMessages > 0 ? 'is-puesto' : ''}`} onClick={al.mensaje}><MessageCircle size={18} aria-hidden="true" /> Mensaje{cita.unreadMessages > 0 && <b>{cita.unreadMessages > 9 ? '9+' : cita.unreadMessages}</b>}</button>}
            {telefono && <a className="vp-boton is-suave" href={`tel:${telefono.replace(/\s+/g, '')}`}><Phone size={18} aria-hidden="true" /> Llamar</a>}
            {telefono && <a className="vp-boton is-suave" href={`https://wa.me/${telefono.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" onClick={(e) => { if (!confirmWhatsappContact(cita.customerName || 'tu cliente', telefono)) e.preventDefault(); }}><MessageCircle size={18} aria-hidden="true" /> WhatsApp</a>}
          </div>
        </div>
      </section>

      {plazo && <Aviso tono="gris" icono={isAppointmentChangeLocked(cita, ahora) ? Lock : Clock} accion={momento === 'preparar' && !isAppointmentChangeLocked(cita, ahora) && <button type="button" className="vp-enlace is-peligro" onClick={() => al.motivo('provider-cancel')}>Cancelar la cita</button>}>{plazo}</Aviso>}

      <div className="mt-dos">
        <section className="vp-caja">
          <h3>A qué viene</h3>
          <p><strong>{servicioDeCita(cita)}</strong></p>
          {cita.fallaTitle && <div className="mt-falla"><img src="/garage/funciones/falla.png" alt="" /><span><strong>{cita.fallaTitle}</strong>{cita.fallaDescription && <p>{cita.fallaDescription}</p>}</span></div>}
          {nota && <blockquote>«{nota}»</blockquote>}
          {!cita.fallaTitle && !nota && <p className="ga-apoyo">No dejó comentarios. Si tienes dudas, escríbele.</p>}
        </section>
        {pedidas.length > 0 ? (
          <section className="vp-caja">
            <h3>{cita.stage === 'ARREGLO' ? 'Lo que le pediste comprar' : 'Los repuestos que pediste'}</h3>
            {cita.diagnosis.diagnostico && <p>{cita.diagnosis.diagnostico}</p>}
            <ul className="mt-lista">{pedidas.map((i) => <li key={i.id}><span>{i.cantidad > 1 && `${i.cantidad} × `}{i.nombre}</span><Estado tono={PIEZA[i.estado]?.[0] || 'gris'}>{PIEZA[i.estado]?.[1] || 'Pendiente'}</Estado></li>)}</ul>
          </section>
        ) : (
          <section className="vp-caja">
            <h3>Repuestos que trae</h3>
            {cita.parts?.length > 0 ? <ul className="mt-lista">{cita.parts.map((p, i) => <li key={i}><span>{(p.quantity ?? 1) > 1 && `${p.quantity} × `}{p.name}</span>{p.store && <small>{p.store}</small>}</li>)}</ul> : <p className="ga-apoyo">No trae repuestos. Lo que falte lo puedes pedir al marcar las piezas.</p>}
          </section>
        )}
      </div>
      {cita.result && <section className="vp-caja"><h3>Lo que registraste</h3><AppointmentResultDetail result={cita.result} /></section>}
    </>
  );
}

const RECOMENDAR = ['Volver a revisar en 5.000 km.', 'Revisar los niveles una vez al mes.', 'Hacer alineación y balanceo.', 'Evitar viajes largos hasta cambiarla.'];
const sumar = (texto, frase) => (texto.includes(frase) ? texto : [texto.trim(), frase].filter(Boolean).join(' '));

/** Qué encontró el taller y qué recomienda. Las señales de las piezas marcadas se agregan con un toque. */
export function SeccionDiagnostico({ catalogo, borrador, cambiar }) {
  const { instaladas, porComprar } = listasDeTrabajo(borrador, catalogo);
  const marcadas = [...porComprar, ...instaladas].filter((p) => p.codigo);
  const senales = marcadas.flatMap((p) => piezaDe(p.codigo).senales.map((s) => `${p.nombre}: ${s.charAt(0).toLowerCase()}${s.slice(1)}.`)).slice(0, 9);
  return (
    <div className="mt-dos es-ancho">
      <section className="vp-caja">
        <h3>¿Qué encontraste?</h3>
        <label className="vp-campo"><span className="vp-solo-lector">Qué encontraste</span><textarea rows={6} maxLength={TOPE.texto} value={borrador.diagnostico} placeholder="Escríbelo como se lo explicarías a tu cliente." onChange={(e) => cambiar({ ...borrador, diagnostico: e.target.value })} /><small>{borrador.diagnostico.length} de {TOPE.texto}</small></label>
        {senales.length > 0 && <div className="mt-frases"><p>Toca lo que notaste y se agrega:</p>{senales.map((s) => <button key={s} type="button" aria-pressed={borrador.diagnostico.includes(s)} onClick={() => cambiar({ ...borrador, diagnostico: sumar(borrador.diagnostico, s).slice(0, TOPE.texto) })}><Plus size={15} aria-hidden="true" /> {s}</button>)}</div>}
      </section>
      <section className="vp-caja">
        <h3>¿Qué le recomiendas?</h3>
        <label className="vp-campo"><span className="vp-solo-lector">Qué le recomiendas</span><textarea rows={4} maxLength={TOPE.observaciones} value={borrador.recomendaciones} placeholder="Opcional" onChange={(e) => cambiar({ ...borrador, recomendaciones: e.target.value })} /><small>{borrador.recomendaciones.length} de {TOPE.observaciones}</small></label>
        <div className="mt-frases">{RECOMENDAR.map((r) => <button key={r} type="button" aria-pressed={borrador.recomendaciones.includes(r)} onClick={() => cambiar({ ...borrador, recomendaciones: sumar(borrador.recomendaciones, r).slice(0, TOPE.observaciones) })}><Plus size={15} aria-hidden="true" /> {r}</button>)}</div>
      </section>
    </div>
  );
}

/** El Garage del cliente, si lo comparte. Se consulta solo al abrir esta sección: su dueño se entera de la visita. */
export function SeccionGarage({ cita, auto }) {
  const cache = useQueryClient();
  const llave = ['garage', 'visita-taller', auto.patente];
  const { data, error, isPending, refetch } = useQuery({ queryKey: llave, queryFn: () => consultarGarage(auto.patente), enabled: Boolean(auto.patente), staleTime: 10 * 60_000, retry: false });
  const { ocupado, error: fallo, correr } = useAccion();
  const dueno = cita.customerName || 'tu cliente';
  if (!auto.patente) return <Vacio icono={Lock} titulo="Ya no puedes abrir su Garage">La patente es un dato de tu cliente: la ves solo mientras la cita está vigente.</Vacio>;
  if (isPending) return <Cargando texto="Abriendo su Garage…" />;
  if (error) return error.status === 404 ? <Vacio icono={KeyRound} titulo="Este auto no está en un Garage">Cuando {dueno} lo agregue al suyo, lo que le hagas quedará en su historial.</Vacio> : <ErrorVista titulo="No pudimos abrir su Garage" onReintentar={refetch}>{mensajeDe(error)}</ErrorVista>;
  if (!data.acceso || !data.ficha) {
    const pedir = () => correr(async () => { await pedirAcceso({ patente: auto.patente }); cache.setQueryData(llave, { ...data, solicitud: 'EN_REVISION' }); });
    return (
      <section className="ga-cerrado">
        <FotoAuto auto={auto} alt="" />
        <div>
          <Estado tono="gris" icono={Lock}>Cerrado por su dueño</Estado>
          <h3>Mira cómo están sus piezas antes de trabajar</h3>
          <p className="ga-apoyo">Con el permiso de {dueno} ves cuánta vida le queda a cada pieza y qué le han hecho antes.</p>
          {data.solicitud === 'EN_REVISION' ? <Aviso tono="ambar" icono={Clock} titulo="Ya le pediste permiso">Te avisamos apenas responda.</Aviso> : <button type="button" className="vp-boton" disabled={ocupado} onClick={pedir}><Send size={18} aria-hidden="true" /> {ocupado ? 'Enviando…' : 'Pedirle permiso'}</button>}
          {data.solicitud === 'RECHAZADA' && <Aviso tono="rojo">No aceptó tu solicitud anterior.</Aviso>}
          {data.requierePin && <Link className="vp-enlace" to={`${ROUTES.garageConsult}?patente=${encodeURIComponent(auto.patente)}`}>Tengo su PIN</Link>}
          {fallo && <Aviso tono="rojo">{fallo}</Aviso>}
        </div>
      </section>
    );
  }
  const { mantenciones, registros, saludPuntaje } = data.ficha;
  const nombres = new Map(mantenciones.map((m) => [m.codigo, m.nombre]));
  return (
    <>
      <section className="vp-caja mt-salud"><Anillo valor={saludPuntaje} color={colorPorVida(saludPuntaje)} tamano={84} etiqueta={saludPuntaje == null ? 'Salud: falta información' : `Salud ${saludPuntaje} de 100`} /><div><h3>{saludPuntaje == null ? 'Su dueño aún no completa la información' : saludPuntaje >= 70 ? 'El auto está bien cuidado' : saludPuntaje >= 40 ? 'Tiene piezas por atender' : 'Necesita varias piezas'}</h3><p className="ga-apoyo">Las que están en rojo son buenas candidatas para revisar hoy.</p></div></section>
      <section className="ga-grupo"><h3>Cómo van sus piezas</h3>{mantenciones.length ? <div className="ga-piezas">{ordenarPorUrgencia(mantenciones).map((m) => <FilaPieza key={m.codigo} pieza={m} />)}</div> : <Vacio titulo="Sin piezas registradas">Su dueño aún no las anota.</Vacio>}</section>
      <section className="ga-grupo"><h3>Lo que se le ha hecho</h3>{registros.length ? <ol className="ga-una">{registros.slice(0, 12).map((r) => <Registro key={r.id} registro={r} nombres={nombres} invitado />)}</ol> : <Vacio titulo="Sin registros todavía">Tu trabajo puede ser el primero.</Vacio>}</section>
    </>
  );
}

const QUE_PASO = [{ valor: 'REALIZADA', label: 'Atendí el auto', detalle: 'Lo revisé o lo arreglé' }, { valor: 'NO_ASISTIO', label: 'No vino', detalle: 'No llegó a la hora' }, { valor: 'NO_REALIZADA', label: 'No se pudo hacer', detalle: 'Algo lo impidió' }];
const FALTO = { NO_ASISTIO: ['El cliente no llegó a la hora.', 'Avisó que no podía venir.'], NO_REALIZADA: ['Faltó un repuesto para hacer el trabajo.', 'El auto necesita otro tipo de taller.', 'El cliente decidió no hacer el trabajo.'] };

/** Las zonas del auto que se trabajaron, para marcarlas sobre su foto. */
const marcasDe = (piezas) => [...new Map(piezas.filter((p) => p.codigo).map((p) => [piezaDe(p.codigo).zona, { zona: piezaDe(p.codigo).zona, tono: p.hecho === INSTALADA ? 'verde' : 'rojo' }])).values()];

/** Lo último antes de cerrar: kilometraje, nota al cliente y cómo lo verá en su Garage. */
export function SeccionCerrar({ cita, auto, catalogo, borrador, cambiar, faltan, momento, ahora, guardando, error, al }) {
  const { instaladas, porComprar } = listasDeTrabajo(borrador, catalogo);
  const poner = (cambio) => cambiar({ ...borrador, ...cambio });
  const hecho = borrador.resultado === 'REALIZADA';
  const diagnostico = quedaEnDiagnostico(borrador, cita);
  const aTiempo = momento === 'trabajar' || momento === 'cerrar';
  const mostradas = diagnostico ? porComprar : instaladas;
  return (
    <div className="mt-dos es-ancho">
      <section className="vp-caja mt-cierre">
        <h3>¿Qué pasó con el auto?</h3>
        <Opciones titulo="Qué pasó con el auto" opciones={QUE_PASO} valor={borrador.resultado} onCambiar={(resultado) => poner({ resultado })} columnas="tres" />
        {hecho ? (
          <>
            <label className="vp-campo"><span>Kilometraje del tablero <small>(opcional)</small></span><span className="ga-odometro"><input inputMode="numeric" value={borrador.km} placeholder={auto.kmActual ? Math.round(auto.kmActual).toLocaleString('es-CL') : '45.000'} onChange={(e) => poner({ km: conPuntos(e.target.value) })} /><b>km</b></span></label>
            {!diagnostico && <label className="vp-campo"><span>Cuéntale qué hiciste{instaladas.length > 0 && <small> (opcional: ya van las piezas que marcaste)</small>}</span><textarea rows={3} maxLength={TOPE.texto} value={borrador.detalle} placeholder="Ej. cambiamos las pastillas delanteras y probamos el freno en ruta" onChange={(e) => poner({ detalle: e.target.value })} /></label>}
            {!diagnostico && <div className="mt-nota"><h4>¿Cómo fue {cita.customerName ? cita.customerName.split(' ')[0] : 'tu cliente'} como cliente?</h4><EstrellasNota valor={borrador.nota} etiqueta="Nota para tu cliente" onElegir={(nota) => poner({ nota })} conTexto /></div>}
          </>
        ) : (
          <>
            <label className="vp-campo"><span>Cuéntalo en una frase</span><textarea rows={3} maxLength={TOPE.texto} value={borrador.detalle} onChange={(e) => poner({ detalle: e.target.value })} /></label>
            <div className="mt-frases">{FALTO[borrador.resultado].map((f) => <button key={f} type="button" aria-pressed={borrador.detalle === f} onClick={() => poner({ detalle: f })}>{f}</button>)}</div>
          </>
        )}
        {faltan.length > 0 && <ul className="mt-faltan" aria-label="Lo que falta">{faltan.map((f) => <li key={f.texto}><span>{f.texto}</span>{f.ver !== 'cerrar' && <button type="button" className="vp-enlace" onClick={() => al.ir(f.ver)}>Ir ahí <ArrowRight size={16} aria-hidden="true" /></button>}</li>)}</ul>}
        {!aTiempo && <Aviso tono="azul" icono={Clock} titulo={momento === 'responder' ? 'Falta confirmar la cita' : 'Todavía no es la hora'}>{momento === 'responder' ? 'Cuando la confirmes y llegue la hora podrás cerrar el trabajo.' : `Podrás cerrar el trabajo cuando empiece la cita: ${cuandoEs(cita, ahora)}. Lo que anotes queda guardado en este navegador.`}</Aviso>}
        {error && <Aviso tono="rojo">{error}</Aviso>}
        <button type="button" className="vp-boton mt-cerrar" disabled={!aTiempo || faltan.length > 0 || guardando} onClick={al.cerrar}>{guardando ? <Loader2 size={19} className="spin-icon" aria-hidden="true" /> : <Flag size={19} aria-hidden="true" />} {guardando ? 'Guardando…' : !hecho ? 'Cerrar la cita' : diagnostico ? 'Enviar el diagnóstico' : 'Terminar el trabajo'}</button>
        <small className="ga-apoyo">Después de cerrarlo no se puede cambiar.</small>
      </section>

      {hecho && (
        <section className="mt-previa" aria-label="Así lo verá tu cliente">
          <h3>Así lo verá {cita.customerName ? cita.customerName.split(' ')[0] : 'tu cliente'}</h3>
          <AutoConMarcas auto={auto} marcas={marcasDe(mostradas)} />
          <strong>{diagnostico ? `Le ${porComprar.length === 1 ? 'falta 1 repuesto' : `faltan ${porComprar.length} repuestos`} a tu ${auto.nombre}` : instaladas.length ? `${cita.tallerName || 'Tu taller'} trabajó en tu ${auto.nombre}` : `${cita.tallerName || 'Tu taller'} revisó tu ${auto.nombre}`}</strong>
          {mostradas.length > 0 ? <ul>{mostradas.map((p) => <li key={p.codigo || p.id}>{diagnostico ? <ShoppingCart size={17} aria-hidden="true" /> : <CircleCheck size={17} aria-hidden="true" />} {p.nombre}</li>)}</ul> : <p>{borrador.detalle.trim() || 'Aún no marcas ninguna pieza.'}</p>}
          {!diagnostico && instaladas.some((p) => p.codigo) && <small>Si el auto está en su Garage, la vida de estas piezas vuelve a empezar.</small>}
        </section>
      )}
    </div>
  );
}

/** Recién cerrado: qué quedó y a dónde seguir. */
export function TrabajoCerrado({ cerrado, auto, cita, al }) {
  return (
    <section className="mt-listo" role="status">
      <AutoConMarcas auto={auto} marcas={marcasDe(cerrado.piezas)} />
      <div>
        {cerrado.tipo !== 'cita' && <Anillo valor={100} tamano={76} etiqueta="Trabajo completo" />}
        <h3>{cerrado.tipo === 'diagnostico' ? 'Diagnóstico enviado' : cerrado.tipo === 'trabajo' ? 'Trabajo terminado' : 'Cita cerrada'}</h3>
        <p>{cerrado.tipo === 'diagnostico' ? `${cita.customerName || 'Tu cliente'} ya tiene la lista de repuestos. Cuando los consiga, te pedirá hora para instalarlos.` : cerrado.tipo === 'trabajo' ? `Le avisamos a ${cita.customerName || 'tu cliente'}. Si tiene este auto en su Garage, ya aparece en su historial.` : 'Quedó registrada en tu historial de citas.'}</p>
        <button type="button" className="vp-boton" onClick={al.salir}>Volver a mis citas <ArrowRight size={18} aria-hidden="true" /></button>
      </div>
    </section>
  );
}
