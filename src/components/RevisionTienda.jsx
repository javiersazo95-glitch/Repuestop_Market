import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Check, HelpCircle } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { getSellerVerificationStatusApi } from '../services/api';
import { ROUTES } from '../routes/paths';
import { fechaLarga } from '../utils/activacionTienda';
import { PlanMarco } from './MiPlanPartes';
import { Aviso } from './vista';

const DOCUMENTOS = [
  ['representativeDocument', 'Cédula del representante'],
  ['inicioActividadesDoc', 'Inicio de actividades (SII)'],
  ['patenteDoc', 'Patente comercial'],
  ['boletaFacturaDoc', 'Boleta o factura'],
  ['certificadoCumplimientoDoc', 'Certificado de cumplimiento tributario'],
];

/**
 * Tienda postulada y aún sin aprobar: en qué paso va, qué recibimos y qué viene después. Si la
 * verificación no se puede consultar, se muestra el recorrido sin fecha ni lista de documentos. `onGratis`: con un plan pagado
 * elegido, para no esperar a pagarlo.
 */
export default function RevisionTienda({ sellerId, tienda, correo, plan, onGratis, ocupado, error }) {
  const { data } = useQuery({
    queryKey: ['verificacion-tienda', sellerId],
    queryFn: () => getSellerVerificationStatusApi(sellerId),
    enabled: Boolean(sellerId),
    retry: false,
  });
  const documentos = DOCUMENTOS.filter(([campo]) => data?.[campo]);
  const enviado = data?.submittedAt ? fechaLarga(String(data.submittedAt).slice(0, 10)) : null;

  return (
    <PlanMarco
      titulo="Estamos revisando tus documentos"
      bajada="Suele tomar entre 24 y 48 horas."
      consejo={{ texto: 'Ya tenemos tus documentos. Por ahora no tienes que hacer nada.' }}
    >
      <section className="vp-caja">
        {tienda && <p className="vd-tienda">{tienda}</p>}
        <p>Te escribiremos{correo ? <> a <strong className="vd-correo">{correo}</strong></> : ' por correo'} cuando haya una respuesta.</p>
        <ol className="vd-recorrido">
          <li className="is-hecho">
            <i><Check size={14} aria-label="Listo" /></i>
            <h4>Cuenta creada</h4>
          </li>
          <li className="is-hecho">
            <i><Check size={14} aria-label="Listo" /></i>
            <h4>Documentos enviados</h4>
            {enviado && <p>{enviado}</p>}
            {documentos.length > 0 && (
              <details>
                <summary>Ver los {documentos.length} documentos</summary>
                <ul>{documentos.map(([campo, nombre]) => <li key={campo}>{nombre}</li>)}</ul>
              </details>
            )}
          </li>
          <li className="actual" aria-current="step">
            <h4>Revisión de nuestro equipo</h4>
            <p>No tienes que hacer nada. Si falta algo, te lo pedimos por correo.</p>
          </li>
          <li>
            <h4>{onGratis ? `Pagas tu plan ${plan.nombre}` : 'Tu tienda se ve en RepuesTop y puede vender'}</h4>
            <p>{onGratis ? 'Cuando aprobemos tus documentos podrás pagarlo. Te avisaremos por correo.' : 'Partes en el plan Gratis: sin mensualidad ni tarjeta.'}</p>
          </li>
        </ol>
        {onGratis && (
          <>
            <p>Si prefieres no pagar por ahora, parte en el Gratis: tu tienda se verá apenas la aprobemos.</p>
            <button type="button" className="vp-boton is-suave" onClick={onGratis} disabled={ocupado}>Partir en el plan Gratis</button>
          </>
        )}
        {error && <Aviso tono="rojo" icono={AlertCircle}>{error}</Aviso>}
        <Link className="vp-enlace" to={ROUTES.helpContact}><HelpCircle size={17} aria-hidden="true" /> Tengo una duda</Link>
      </section>
    </PlanMarco>
  );
}
