import React from 'react';
import { formatCLP } from '../../../utils/garage/base';
import { antecedente, juzgarPrecio, leerMonto, PASOS_COMPRA_SEGURA, rangoDePrecio, vistaAntecedente } from '../../../utils/garage/compra';
import { AUTO_SEGURO_URL, fechaCorta } from '../../../utils/garage/documentacion';
import { INFORME_LEGAL_PROXIMAMENTE } from '../../../utils/ventaValor';
import { Boton, Estado, Ico, Txt } from '../ui';
import { ICONO_ESTADO, Pildora, Pista, Sello, Tarjeta } from './InvitadoPiezas';

const MARINO = 'var(--marino)';

function Documento({ d, nombre, icono, ayuda }) {
  const estado = { VENCIDO: 'riesgo', PRONTO: 'ojo', AL_DIA: 'bien' }[d?.estado] || 'sinInfo';
  return (
    <li className={`ai-documento ai-${estado}`}><i><Ico n={icono} s={24} /></i>
      <div><p><Txt v="strong">{d?.nombre ?? nombre}</Txt><Sello estado={estado}>{{ riesgo: 'Vencido', ojo: 'Por vencer', bien: 'Al día' }[estado]}</Sello></p>
        <p><Txt v="caption" c="muted">{estado === 'sinInfo' ? 'El dueño no ha registrado este documento.' : `${d.estado === 'VENCIDO' ? 'Venció' : 'Vence'} el ${fechaCorta(d.vence)}${d.estimado ? ' (fecha estimada)' : ''}`}</Txt><Pista titulo={d?.nombre ?? nombre} parrafos={ayuda} s={18} /></p></div></li>
  );
}

/** Multas, robo: con su semáforo si se consultó. Sin consulta, «Próximamente»: nunca se dice «sin multas» sin que la fuente lo asegure. */
function Antecedente({ ficha, tipo, icono, titulo, sinConsulta, ayuda }) {
  const a = antecedente(ficha, tipo);
  const vista = vistaAntecedente(a, tipo);
  if (!vista) return <div className="ai-pronto"><Ico n={icono} s={24} c="var(--gris)" /><div><Pildora estado="azul">Próximamente</Pildora><Txt v="strong" as="h3">{titulo}</Txt><Txt v="caption" c="muted" as="p">{sinConsulta}</Txt></div><Pista titulo={titulo} parrafos={ayuda} /></div>;
  return (
    <div className="ai-antecedente"><p><Txt v="strong" as="b">{titulo}</Txt><Sello estado={vista.estado}>{vista.etiqueta}</Sello></p><p><Txt v="caption" c="muted">{vista.texto}</Txt><Pista titulo={titulo} parrafos={ayuda} s={18} /></p>
      {(a.items ?? []).slice(0, 5).map((i, n) => <Txt key={`${i.titulo}-${n}`} v="caption" c="muted" as="p">• {[i.titulo, i.detalle, i.monto && formatCLP(i.monto)].filter(Boolean).join(' · ')}</Txt>)}</div>
  );
}

/** El comprador revisa por su cuenta si tiene encargo por robo: el sitio oficial pide captcha, así que solo se enlaza. */
const EnlaceAutoSeguro = ({ patente }) => (
  <>
    <Txt v="caption" c="muted" as="p">Revisa en el sitio oficial si tiene encargo por robo{patente ? `: escribe la patente ${patente}` : ''}.</Txt>
    <Boton tipo="borde" ancho icono="open-outline" href={AUTO_SEGURO_URL} target="_blank" rel="noopener noreferrer">Ir a Auto Seguro</Boton>
  </>
);

/** Documentos, multas y encargo por robo. */
export function InvitadoLegal({ ficha }) {
  const doc = (tipo) => ficha.compra?.documentos?.find((d) => d.tipo === tipo);
  return (
    <>
      <p className="ai-aviso es-azul"><Ico n="document-text-outline" s={20} c="var(--p)" /><Txt v="caption">Antes de pagar pide el certificado de anotaciones vigentes del Registro Civil: muestra multas, prendas y si el vehículo tiene encargo por robo. Las deudas pasan al nuevo dueño.</Txt></p>
      <Tarjeta icono="m:file-certificate-outline" color={MARINO} titulo="Documentos al día">
        <ul className="ai-documentos">
          <Documento d={doc('PERMISO_CIRCULACION')} nombre="Permiso de circulación" icono="m:car-outline" ayuda={['Se paga cada año (en marzo, en general). Sin él no se puede transferir ni circular.', 'Si dice "estimada", la fecha es la del calendario general y no la registró el dueño.']} />
          <Documento d={doc('SOAP')} nombre="SOAP" icono="m:shield-check-outline" ayuda={['El seguro obligatorio se renueva con el permiso de circulación. Sin SOAP vigente no se puede circular.']} />
        </ul>
      </Tarjeta>
      <Tarjeta icono="m:gavel" color={MARINO} titulo="Multas y deudas" ayuda={['Las multas impagas quedan asociadas a la patente y el comprador puede terminar pagándolas.']}>
        <Antecedente ficha={ficha} tipo="MULTAS_TRANSITO" icono="m:car-emergency" titulo="Multas de tránsito" sinConsulta="Partes empadronados en los juzgados de policía local." ayuda={['Hoy puedes verlas en el certificado de multas del Registro Civil (registrocivil.cl) con la patente.']} />
        <Antecedente ficha={ficha} tipo="MULTAS_TAG" icono="m:highway" titulo="Multas TAG" sinConsulta="Pasadas por autopistas sin TAG o con deuda." ayuda={['Son las multas por circular sin dispositivo; la deuda de peajes no está incluida.', 'Pide al vendedor el certificado de deuda de cada autopista o revisa el registro de infractores del MOP.']} />
        <Antecedente ficha={ficha} tipo="MULTAS_IMPAGAS" icono="m:cash-clock" titulo="Multas pendientes de pago" sinConsulta="El total que habría que pagar antes de transferir." ayuda={['Si hay multas impagas, acuerda con el vendedor que las pague antes de firmar la transferencia.']} />
      </Tarjeta>
      <Tarjeta icono="m:shield-car" color={MARINO} titulo="Encargo por robo">
        <Antecedente ficha={ficha} tipo="ENCARGO_ROBO" icono="m:police-badge-outline" titulo="Historial de encargo por robo" sinConsulta="Si alguna vez fue robado o tiene un encargo vigente." ayuda={['Nunca compres un vehículo con encargo vigente: Carabineros puede requisarlo.', 'El certificado de anotaciones vigentes del Registro Civil es la prueba oficial.']} />
        <EnlaceAutoSeguro patente={ficha.patente} />
      </Tarjeta>
    </>
  );
}

/** Desde un aviso de venta lo legal va en un informe aparte: aquí solo se dice qué traerá. */
export const InvitadoInformeLegal = ({ patente }) => (
  <Tarjeta icono="m:file-lock-outline" color="#8A6112" titulo="Situación legal del vehículo" bajada="Antes de cerrar el trato, revisa que esté limpio." accion={<Estado chico icono="time-outline">Próximamente</Estado>}>
    <ul className="ai-incluye">{INFORME_LEGAL_PROXIMAMENTE.incluye.map((i) => <li key={i}><Ico n="m:lock-outline" s={16} c="var(--gris)" /><Txt v="caption">{i}</Txt></li>)}</ul>
    <Boton tipo="tonal" ancho disabled icono="m:file-lock-outline">Disponible muy pronto</Boton>
    <EnlaceAutoSeguro patente={patente} />
  </Tarjeta>
);

const ICONO_PASO = ['m:tools', 'm:file-document-check-outline', 'm:handshake-outline', 'm:file-sign', 'm:credit-card-outline'];
const Referencia = ({ icono, titulo, valor, children }) => <li className="ai-fila"><Ico n={icono} s={24} c={MARINO} /><span><Txt v="strong">{titulo}</Txt><Txt v="caption" c="muted">{children}</Txt></span><Pildora estado={valor ? 'bien' : 'sinInfo'}>{valor ? formatCLP(valor) : 'Sin dato'}</Pildora></li>;

/** Cuánto te piden y cómo se compara, precio estimado, otras referencias, parecidos en la comunidad y los pasos para comprar seguro. */
export function InvitadoValor({ ficha, pedido, onPedido }) {
  const { tasacion, comparables } = ficha.compra ?? {};
  const rango = rangoDePrecio(ficha);
  const juicio = pedido != null && rango ? juzgarPrecio(pedido, rango) : null;
  const modelo = [ficha.marca, ficha.modelo, ficha.carroceria].filter(Boolean).join(' ');
  const hayParecidos = comparables?.cantidad > 0 && comparables.promedio;
  const en = (v) => `${Math.max(0, Math.min(100, ((v - rango.minimo * 0.85) / (rango.maximo * 1.15 - rango.minimo * 0.85)) * 100))}%`;
  return (
    <>
      <Tarjeta icono="m:cash-multiple" color="var(--bien)" titulo="¿Cuánto te piden?" bajada="Ingresa el precio de venta para compararlo con el valor estimado." ayuda={['Escribe el precio que te ofrece el vendedor y lo comparamos con el precio de mercado. No se guarda ni se comparte.']}>
        <label className="ai-monto"><Txt v="strong" c="muted">$</Txt><input inputMode="numeric" autoComplete="off" placeholder="Ej: 12.500.000" aria-label="Precio que te piden por el vehículo" value={pedido != null ? pedido.toLocaleString('es-CL') : ''} onChange={(e) => onPedido(leerMonto(e.target.value))} /></label>
        {juicio && <div className={`ai-juicio ai-${juicio.estado}`} role="status"><Ico n={ICONO_ESTADO[juicio.estado]} s={24} /><p><Txt v="strong">{juicio.titulo}</Txt><Txt v="caption">{juicio.texto}</Txt></p></div>}
        {pedido != null && !rango && <Txt v="caption" c="muted" as="p">Aún no tenemos un precio de referencia para comparar.</Txt>}
      </Tarjeta>
      <Tarjeta icono="m:tag-outline" titulo="Precio estimado" bajada={rango ? (rango.fuente === 'mercado' ? 'Promedio de venta entre particulares.' : 'Promedio de vehículos parecidos en la comunidad.') : 'Aún no tenemos el precio de mercado de este vehículo.'} ayuda={['Es el precio promedio de venta entre particulares para este vehículo, con el rango en que suele venderse.', 'Si aún no hay dato de mercado, usamos el promedio de vehículos parecidos de la comunidad.']}>
        {rango && (
          <><Txt v="display" w="800" c="success" as="p">{formatCLP(rango.referencia)}</Txt>
            <div className="ai-rango"><i aria-hidden="true"><b style={{ left: en(rango.minimo), right: `calc(100% - ${en(rango.maximo)})` }} />{pedido != null && <u style={{ left: en(pedido) }} />}</i><p><Txt v="label" c="muted">Desde {formatCLP(rango.minimo)}</Txt><Txt v="label" c="muted">Hasta {formatCLP(rango.maximo)}</Txt></p></div></>
        )}
      </Tarjeta>
      <Tarjeta icono="m:scale-balance" titulo="Otras referencias de valor" ayuda={['En automotora: lo que una automotora pagaría por tomarlo en parte de pago (retoma). Suele ser menor al precio entre particulares.', 'Tasación fiscal: la del SII. Es la base del permiso de circulación y del impuesto a la transferencia (1,5%). No es el precio de venta.']}>
        <ul className="ai-filas es-anchas">
          <Referencia icono="m:car-outline" titulo="En automotora" valor={tasacion?.precioAutomotora}>Lo que pagarías por tomarlo (retoma)</Referencia>
          <Referencia icono="m:bank-outline" titulo="Tasación fiscal" valor={tasacion?.tasacionFiscal}>{tasacion?.anioFiscal ? `SII, año ${tasacion.anioFiscal}` : 'SII'}</Referencia>
        </ul>
      </Tarjeta>
      <Tarjeta icono="m:account-group-outline" titulo="Parecidos en la comunidad" bajada={hayParecidos ? `${comparables.cantidad} ${comparables.cantidad === 1 ? 'vehículo parecido' : 'vehículos parecidos'}${modelo ? ` (${modelo})` : ''}.` : 'Aún no hay vehículos similares con precio en la comunidad.'} ayuda={[`Vehículos ${modelo || 'del mismo modelo'} que otros usuarios tienen en su Garage, con su precio de mercado.`]}>
        {hayParecidos && <dl className="ai-cifras">{[['Más barato', comparables.minimo], ['Promedio', comparables.promedio], ['Más caro', comparables.maximo]].map(([t, v]) => <div key={t}><Txt v="overline" c="muted" as="dt">{t}</Txt><Txt v="caption" w="800" as="dd">{formatCLP(v ?? comparables.promedio)}</Txt></div>)}</dl>}
      </Tarjeta>
      <Tarjeta icono="m:shield-check-outline" titulo="Pasos para una compra segura" ayuda={['En Chile la transferencia se hace en el Registro Civil (en línea o en una notaría) y paga un impuesto del 1,5% de la tasación fiscal.']}>
        <ol className="ai-pasos">{PASOS_COMPRA_SEGURA.map((p, i) => <li key={p}><b aria-hidden="true">{i + 1}</b><Txt v="caption">{p}</Txt><i><Ico n={ICONO_PASO[i] || 'checkmark'} s={20} c={MARINO} /></i></li>)}</ol>
      </Tarjeta>
    </>
  );
}
