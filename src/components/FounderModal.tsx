import { useState, useEffect } from 'react';
import { Crown, X, Clock, ShieldCheck, CheckCircle2, Sparkles, ArrowRight, Percent, Award, Radar, Rocket } from 'lucide-react';
// Sus reglas `founder-modal-*` estan en esta hoja; se importa aqui para no
// depender de que la vista que lo monta la haya cargado antes.
import '../styles/founder.css';
import { flowRateLabel, founderOfferLabel, founderQuota, standardRateLabel } from '../utils/pricing';
import { useRemoteData } from '../remoteConfig/hooks';

const BENEFITS = [
  { icon: Percent, gradient: 'linear-gradient(135deg, #0066ff, #10c8e8)', get title() { return `Servicio gratis por ${founderOfferLabel()}`; }, get text() { return `Tarifa de servicio RepuesTop 0% durante tu marcha blanca de ${founderOfferLabel()} desde la aprobación: solo pagas Flow (${flowRateLabel()} + IVA). Después: ${standardRateLabel()} + IVA por venta.`; } },
  { icon: Award, gradient: 'linear-gradient(135deg, #071b45, #0066ff)', title: 'Distintivo en publicaciones', text: 'Un sello oficial de "Fundador" que destaca tu tienda y genera mayor confianza con compradores.' },
  { icon: Radar, gradient: 'linear-gradient(135deg, #7257ff, #10c8e8)', title: 'Mayor visibilidad en RepuesTop', text: 'Tus repuestos aparecen destacados en las búsquedas por patente dentro de la plataforma web.' },
  { icon: Rocket, gradient: 'linear-gradient(135deg, #ffb800, #ff8a00)', title: 'Panel de gestión en tiempo real', text: 'Gestiona stock masivo, cotizaciones y pedidos desde tu panel de vendedor, sincronizado al instante con la vitrina pública.' }
];

export default function FounderModal({ isOpen, onClose, onApply }: { isOpen: boolean; onClose: () => void; onApply: () => void }) {
  useRemoteData(); // repinta los textos cuando llegan las tasas vigentes
  const [show, setShow] = useState(false);
  const [render, setRender] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setRender(true);
      requestAnimationFrame(() => setShow(true));
    } else {
      setShow(false);
      const t = setTimeout(() => setRender(false), 300);
      return () => clearTimeout(t);
    }
  }, [isOpen]);

  if (!render) return null;

  return (
    <div
      className="founder-modal-overlay"
      onClick={onClose}
      style={{ opacity: show ? 1 : 0, transition: 'opacity 0.3s ease' }}
      aria-modal="true"
      role="dialog"
    >
      <div
        className="founder-modal"
        onClick={e => e.stopPropagation()}
        style={{
          transform: show ? 'scale(1) translateY(0)' : 'scale(0.95) translateY(20px)',
          opacity: show ? 1 : 0, transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
        }}
      >
        <button className="founder-modal-close" onClick={onClose} aria-label="Cerrar">
          <X size={20} />
        </button>

        <div className="founder-modal-hero">
          <img className="founder-modal-seal" src="/about-assets/repuestop-icon.jpg" alt="" aria-hidden="true" />
          <span className="founder-modal-ribbon"><Sparkles size={13} /> Cupos limitados · Primera etapa</span>
          <div className="founder-modal-icon"><Crown size={30} strokeWidth={2.5} /></div>
          <h2>Sé una Tienda <em>Fundadora</em> RepuesTop</h2>
          <p>Estamos eligiendo a los primeros proveedores de repuestos del país. Súmate ahora y asegura beneficios exclusivos que no volverán a repetirse.</p>
          <div className="founder-modal-stats">
            <div><strong>0%</strong><span>Tarifa de servicio · {founderOfferLabel()}</span></div>
            <div><strong>0$</strong><span>Costo de inscripción</span></div>
            <div><strong>24h</strong><span>Respuesta del equipo</span></div>
          </div>
        </div>

        <div className="founder-modal-body">
          <div className="founder-modal-grid">
            {BENEFITS.map((item, i) => (
              <div key={i} className="founder-modal-card">
                <span className="founder-modal-card-icon" style={{ background: item.gradient }}><item.icon size={22} strokeWidth={2} /></span>
                <div className="founder-modal-card-content">
                  <strong>{item.title}</strong>
                  <span>{item.text}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="founder-modal-cta">
            <div className="founder-modal-cta-urgency"><Clock size={15} /> Solo para las primeras {founderQuota()} tiendas aprobadas · Después: {standardRateLabel()} + IVA por venta</div>
            <button
              className="button"
              onClick={() => { onClose(); onApply(); }}
            >
              Quiero ser tienda fundadora <ArrowRight size={18} />
            </button>
            <div className="founder-modal-guarantees">
              <span><ShieldCheck size={14} /> Postulación gratuita</span>
              <span><CheckCircle2 size={14} /> Sin compromiso</span>
              <span><Clock size={14} /> Respuesta en 24h</span>
            </div>
          </div>

          <button className="founder-modal-skip" onClick={onClose}>Quizás más tarde</button>
        </div>
      </div>
    </div>
  );
}
