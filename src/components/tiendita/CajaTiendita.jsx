import React, { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Lock, Pencil, ShieldCheck } from 'lucide-react';
import { getDatosDocumentoRecargaApi, iniciarCompraTienditaApi } from '../../services/api';
import { apiErrorMessage } from '../../services/walletStorage';
import { formatRut, isValidRut } from '../../services/adapters';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import { PERFIL_API, dinero, eligeDe, esInforme, porId } from './catalogo';
import ElegirUso from './ElegirUso';
import { pasosDe } from './usoCompra';
import { CLAVE_CATALOGO } from './useOfertas';
import './tiendita.css';

/**
 * El último paso de la Tiendita: elegir dónde se usa lo que lo pide, lo que se paga, boleta o factura, y a Flow. La boleta o factura se pregunta antes de cobrar,
 * igual que en la recarga: una factura mal pedida después obliga a devolver la plata. Lo que se cobra lo calcula el backend.
 * `bolsa`: las ofertas con su precio. `enHoja`: ya va dentro de una ventana, sin fondo ni título propios. `onPagando`: justo antes de ir a Flow.
 */
export default function CajaTiendita({ bolsa: items, perfil, onVolver, onRepetidas, onPagando, enHoja = false }) {
  const cache = useQueryClient();
  const total = items.reduce((suma, o) => suma + o.precio, 0);
  const [documento, setDocumento] = useState({ tipo: 'BOLETA', rut: '', razonSocial: '', giro: '' });
  const [rutTocado, setRutTocado] = useState(false);
  const [pagando, setPagando] = useState(false);
  // Lo que va en un repuesto, un encargo o una falla se elige antes de pagar: { 'oferta:TIPO': [lo elegido] }.
  const [elegidos, setElegidos] = useState({});
  const pasos = pasosDe(items, eligeDe);
  // El paso a la vista; null cuando ya eligió todo y va a pagar. Parte por lo que haya que elegir.
  const [eligiendo, setEligiendo] = useState(() => pasos[0]?.clave ?? null);
  const paso = pasos.find((p) => p.clave === eligiendo);
  const leFaltan = (p) => p.cuantos - (elegidos[p.clave]?.length || 0);
  const faltan = pasos.filter((p) => leFaltan(p) > 0);
  const [error, setError] = useState('');

  useEffect(() => {
    const control = new AbortController();
    getDatosDocumentoRecargaApi({ signal: control.signal })
      .then((d) => d && setDocumento({ tipo: d.tipoSugerido || 'BOLETA', rut: d.rut ? formatRut(d.rut) : '', razonSocial: d.razonSocial || '', giro: d.giro || '' }))
      // Sin prellenado igual se puede pagar: queda en boleta y elige.
      .catch(() => {});
    return () => control.abort();
  }, []);

  const factura = documento.tipo === 'FACTURA';
  const rutValido = !factura || isValidRut(documento.rut);
  const faltaFactura = factura && (!documento.razonSocial.trim() || !documento.giro.trim());

  const pagar = async (evento) => {
    evento.preventDefault();
    if (faltan.length) { setEligiendo(faltan[0].clave); return; }
    if (factura && !rutValido) { setRutTocado(true); setError('Revisa el RUT: no es válido.'); return; }
    if (faltaFactura) { setError('Para la factura necesitamos la razón social y el giro.'); return; }
    setPagando(true);
    setError('');
    try {
      const { url } = await iniciarCompraTienditaApi({
        ofertas: items.map((o) => o.id),
        destinos: Object.fromEntries(items.map((o) => [o.id, Object.fromEntries(eligeDe(o).map((t) => [t, elegidos[`${o.id}:${t}`].map((e) => e.id)]))]).filter(([, d]) => Object.keys(d).length)),
        perfil: PERFIL_API[perfil],
        // El informe cuesta distinto según el plan: si el precio cambió, el servidor no cobra y avisa.
        ...(items.some((o) => esInforme(o.id)) && { total }),
        tipoDocumento: documento.tipo,
        facturaRut: factura ? documento.rut : null,
        facturaRazonSocial: factura ? documento.razonSocial : null,
        facturaGiro: factura ? documento.giro : null,
      });
      if (!url) throw new Error('La pasarela no devolvió una URL de pago.');
      // La misma pestaña va a Flow y vuelve a tu perfil, donde Repuestín te muestra lo comprado.
      onPagando?.();
      window.location.href = url;
    } catch (e) {
      setPagando(false);
      if (e?.status === 409 && Array.isArray(e?.data?.repetidas)) {
        onRepetidas(e.data.repetidas);
        return;
      }
      cache.invalidateQueries({ queryKey: CLAVE_CATALOGO });
      setError(apiErrorMessage(e, 'No pudimos iniciar el pago. Intenta nuevamente.'));
    }
  };

  if (paso) {
    const otros = faltan.filter((p) => p.clave !== paso.clave);
    const numero = pasos.indexOf(paso) + 1;
    const eleccion = (
      <div className="tt-pago-caja es-elegir">
        {!enHoja && (
          <header>
            <button type="button" className="tt-pago-volver" onClick={onVolver}><ArrowLeft size={16} aria-hidden="true" /> Seguir mirando</button>
            {pasos.length > 1 && <span>{numero} de {pasos.length}</span>}
          </header>
        )}
        <ElegirUso key={paso.clave} oferta={paso.oferta.id} tipo={paso.tipo} valores={elegidos[paso.clave]} cuantos={paso.cuantos} idTitulo="tt-pago-titulo"
          onElegir={(v) => { setError(''); setElegidos((e) => ({ ...e, [paso.clave]: v })); }}
          resumen={(
            <dl className="eu-total">
              {items.map((o) => <div key={o.id}><dt>{o.titulo}</dt><dd>{items.length > 1 ? dinero(o.precio) : o.periodo}</dd></div>)}
              <div><dt>Total</dt><dd>{dinero(total)}</dd></div>
            </dl>
          )}>
          <button type="button" className="eu-seguir" disabled={leFaltan(paso) > 0} onClick={() => setEligiendo(otros[0]?.clave ?? null)}>
            {paso.cuantos > 1 && leFaltan(paso) > 0 ? `Elige ${leFaltan(paso)} más` : otros.length ? 'Continuar' : 'Continuar al pago'}
          </button>
        </ElegirUso>
      </div>
    );
    if (enHoja) return <div className="tt-local es-suelta">{eleccion}</div>;
    return <div className="tt-pago" role="dialog" aria-modal="true" aria-labelledby="tt-pago-titulo">{eleccion}</div>;
  }

  const caja = (
      <form className="tt-pago-caja" onSubmit={pagar}>
        {!enHoja && (
          <header>
            <button type="button" className="tt-pago-volver" onClick={onVolver} disabled={pagando}><ArrowLeft size={16} aria-hidden="true" /> Seguir mirando</button>
            <h3 id="tt-pago-titulo">Tu compra</h3>
          </header>
        )}
        <div className="tt-pago-dice">
          <RepuestinAvatar size={44} />
          <p>Pagas seguro con Flow. Apenas se confirme el pago, lo comprado se activa y en tu perfil te muestro dónde quedó y cómo usarlo.</p>
        </div>
        <ul className="tt-pago-lista">
          {items.map((o) => (
            <li key={o.id} style={{ '--tono': o.tono }}>
              <span><b>{o.titulo}</b><small>{o.incluye ? o.incluye.map((id) => porId(id)?.titulo).join(' · ') : o.zona}</small></span>
              <strong>{dinero(o.precio)}<small>{o.periodo}</small></strong>
              {pasos.filter((p) => p.oferta === o).map((p) => (
                <button key={p.clave} type="button" className="tt-pago-elegido" disabled={pagando} onClick={() => { setError(''); setEligiendo(p.clave); }}>
                  <span>{elegidos[p.clave]?.map((e) => e.titulo).join(' · ')}</span><b><Pencil size={13} aria-hidden="true" /> Cambiar</b>
                </button>
              ))}
            </li>
          ))}
        </ul>
        <fieldset className="tt-pago-doc">
          <legend>¿Boleta o factura?</legend>
          <div className="tt-pago-tipos">
            {['BOLETA', 'FACTURA'].map((tipo) => (
              <label key={tipo} className={documento.tipo === tipo ? 'is-elegido' : ''}>
                <input type="radio" name="tt-documento" value={tipo} checked={documento.tipo === tipo}
                  onChange={() => setDocumento((d) => ({ ...d, tipo }))} />
                <b>{tipo === 'BOLETA' ? 'Boleta' : 'Factura'}</b>
                <small>{tipo === 'BOLETA' ? 'Para ti' : 'Usa el IVA como crédito fiscal'}</small>
              </label>
            ))}
          </div>
          {factura && (
            <div className="tt-pago-factura">
              <label>RUT
                <input value={documento.rut} onChange={(e) => setDocumento((d) => ({ ...d, rut: formatRut(e.target.value) }))}
                  onBlur={() => setRutTocado(true)} aria-invalid={rutTocado && !rutValido} placeholder="76.123.456-7" />
              </label>
              <label>Razón social
                <input value={documento.razonSocial} maxLength={180} onChange={(e) => setDocumento((d) => ({ ...d, razonSocial: e.target.value }))} />
              </label>
              <label>Giro
                <input value={documento.giro} maxLength={150} onChange={(e) => setDocumento((d) => ({ ...d, giro: e.target.value }))} />
              </label>
            </div>
          )}
        </fieldset>
        {error && <p className="tt-pago-error" role="alert">{error}</p>}
        <footer>
          <span><small>Total con IVA</small><b>{dinero(total)}</b></span>
          <button type="submit" className="tt-pagar" disabled={pagando || !items.length}>
            <Lock size={17} aria-hidden="true" /> {pagando ? 'Te llevamos a Flow…' : `Pagar ${dinero(total)}`}
          </button>
        </footer>
        <p className="tt-pago-seguro"><ShieldCheck size={14} aria-hidden="true" /> No guardamos los datos de tu tarjeta: los ingresas en Flow.</p>
      </form>
  );
  if (enHoja) return <div className="tt-local es-suelta">{caja}</div>;
  return <div className="tt-pago" role="dialog" aria-modal="true" aria-labelledby="tt-pago-titulo">{caja}</div>;
}
