import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, Gift } from 'lucide-react';
import {
  daysLeft, getDiagnosticStatus, getReferralsSummary, prizeProgress, referralsInCycle, referralsProgress,
} from '../../services/workshopApi';
import { profilePath } from '../../routes/paths';
import { fechaLarga, montoCLP } from '../../utils/activacionTienda';
import { Aviso } from '../vista';
import Avance from './Avance';
import '../../styles/vista-agenda.css';

/**
 * Las dos misiones del taller. Con el plan, cada premio es un descuento en el próximo cobro, también si ya paga
 * (❌5, 18-dic): 1 al mes y 3 en 12 meses. El monto sale del backend (`premioMonto`); sin planes a la venta, son días.
 * `conDias`: además cuenta los días de citas que le quedan al taller que todavía no tiene plan.
 */
export default function PremiosTaller({ conDias = false }) {
  const [servicio, setServicio] = useState(null);
  const [referidos, setReferidos] = useState(null);

  useEffect(() => {
    let activo = true;
    getDiagnosticStatus().then((d) => { if (activo) setServicio(d); }).catch(() => {});
    getReferralsSummary().then((d) => { if (activo) setReferidos(d); }).catch(() => {});
    return () => { activo = false; };
  }, []);

  const porGratis = Number(servicio?.necesidadesPorGratis || 0);
  const hechas = porGratis - Number(servicio?.necesidadesParaProximoGratis || 0);
  const monto = Number(servicio?.premioMonto ?? referidos?.premioMonto ?? 0);
  const dias = conDias ? daysLeft(servicio) : 0;
  if (!porGratis && !referidos) return null;
  return (
    <>
      {dias > 0 && (
        <Aviso tono="verde" icono={CalendarCheck} titulo={dias === 1 ? 'Te queda 1 día de citas en línea' : `Te quedan ${dias} días de citas en línea`}>
          {servicio.venceEn ? `Los ganaste con tus premios y duran hasta el ${fechaLarga(servicio.venceEn)}. ` : ''}Con un plan las sigues recibiendo.
        </Aviso>
      )}
      <section className="vp-caja" aria-label="Tus premios">
        <h3><Gift size={20} aria-hidden="true" /> Tus premios</h3>
        <p>{monto > 0
          ? `Cada premio te da ${montoCLP(monto)} de descuento en tu próximo cobro. Hasta 1 al mes y 3 al año.`
          : `Cada premio te da ${Number(servicio?.vigenciaDias || 30)} días de citas en línea gratis.`}</p>
        <div className="vg-premios">
          {porGratis > 0 && <Avance valor={hechas} meta={porGratis} parte={prizeProgress(servicio)} que="encargos de repuestos pagados" />}
          {referidos && (
            <Avance valor={referralsInCycle(referidos)} meta={referidos.porPremio} parte={referralsProgress(referidos)} que="compradores invitados">
              <Link className="vp-enlace" to={profilePath('invitar_compradores')}>Ver mi código QR</Link>
            </Avance>
          )}
        </div>
      </section>
    </>
  );
}
