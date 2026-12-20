import React from 'react';
import { Check, Circle, MessageSquareQuote } from 'lucide-react';
import { estadoDelAvance, horaDeAvance, textoCliente } from '../../utils/avanceTrabajo';
import { iconoFase } from '../taller/iconosFases';
import '../../styles/avance-trabajo.css';

/**
 * En qué va el trabajo, como lo lee el dueño del auto: cada fase con su hora, la que está en curso con sus pasos y las notas
 * del taller. Las fases que no aplican no se muestran. `paraTaller`: los nombres de las fases en vez de las frases al cliente.
 */
export default function SeguimientoTrabajo({ avance, ahora = new Date(), paraTaller = false }) {
  const { actual } = estadoDelAvance(avance);
  const fases = (avance?.fases || []).filter((f) => !f.omitida);
  return (
    <ol className="av-linea" aria-label="Fases del trabajo">
      {fases.map((f) => {
        const Icono = iconoFase(f.id);
        const enCurso = actual?.id === f.id;
        const hechos = f.pasos.filter((p) => p.hecho).length;
        const verPasos = (enCurso || f.completada) && f.pasos.length > 0;
        return (
          <li key={f.id} className={f.completada ? 'is-hecha' : enCurso ? 'is-actual' : ''} aria-current={enCurso ? 'step' : undefined}>
            <i aria-hidden="true">{f.completada ? <Check size={16} strokeWidth={3} /> : <Icono size={16} />}</i>
            <div>
              <p className="av-linea-titulo">
                <strong>{paraTaller ? f.nombre : textoCliente(f, enCurso)}</strong>
                <small>{f.completada ? horaDeAvance(f.completadaEn, ahora) : enCurso ? `${hechos} de ${f.pasos.length} pasos` : paraTaller ? 'Pendiente' : f.nombre}</small>
              </p>
              {verPasos && (enCurso || paraTaller) && (
                <ul className="av-linea-pasos">
                  {f.pasos.map((p) => (
                    <li key={p.texto} className={p.hecho ? 'is-hecho' : ''}>
                      {p.hecho ? <Check size={14} strokeWidth={3} aria-label="Hecho" /> : <Circle size={13} aria-label="Pendiente" />}
                      <span>{p.texto}</span>{p.hecho && p.hechoEn && <small>{horaDeAvance(p.hechoEn, ahora)}</small>}
                    </li>
                  ))}
                </ul>
              )}
              {f.nota && <p className="av-linea-nota"><MessageSquareQuote size={15} aria-hidden="true" /> {f.nota}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
