import React, { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { DEFAULT_TALLER_COVER, DEFAULT_TALLER_COVER_TEMPLATE_ID, tallerCoverPosition } from '../../services/adapters';
import { fetchTallerCoverTemplates } from '../../services/talleresStorage';

/** La portada del taller: solo las oficiales de RepuesTop. Al tocar una, queda publicada. */
export default function EditorPortadaTaller({ portada, ocupado, onElegir }) {
  const [plantillas, setPlantillas] = useState(null);
  const [error, setError] = useState('');
  const [elegida, setElegida] = useState(null);

  useEffect(() => {
    let vigente = true;
    fetchTallerCoverTemplates()
      .then((lista) => { if (vigente) setPlantillas(lista); })
      .catch((err) => { if (vigente) { setPlantillas([]); setError(err?.message || 'No pudimos cargar las portadas.'); } });
    return () => { vigente = false; };
  }, []);

  // Sin portada elegida el taller ve la de fábrica: queda marcada como la actual.
  const esActual = ({ id, url }) => url === portada || (portada === DEFAULT_TALLER_COVER && id === DEFAULT_TALLER_COVER_TEMPLATE_ID);

  return (
    <>
      <div className="te-portada ec-portada">
        {portada ? <img src={portada} alt="Portada actual de tu taller" style={{ objectPosition: tallerCoverPosition(portada) }} /> : <p>Aún no tienes portada</p>}
      </div>
      {error && <p className="pt-mensaje error" role="alert">{error}</p>}
      {!plantillas ? <p className="te-cargando"><Loader2 size={18} className="spin" /> Cargando portadas…</p> : (
        <div className="te-banners" role="group" aria-label="Portadas de taller disponibles">
          {plantillas.map((plantilla, i) => {
            const actual = esActual(plantilla);
            const poniendo = ocupado && elegida === plantilla.id;
            return (
              <button key={plantilla.id} type="button" aria-pressed={actual} style={{ '--i': i }} disabled={ocupado}
                onClick={() => { if (!actual) { setElegida(plantilla.id); onElegir(plantilla.id); } }}>
                <img src={plantilla.url} alt="" loading="lazy" />
                {(actual || poniendo) && <i className="te-visto">{poniendo ? <Loader2 size={16} className="spin" /> : <Check size={16} aria-hidden="true" />}</i>}
                <span><strong>{plantilla.name}</strong> {actual && 'La que usas hoy'}</span>
              </button>
            );
          })}
        </div>
      )}
      <p className="te-nota">Son las portadas oficiales de RepuesTop. Tus propias fotos van en «Fotos».</p>
    </>
  );
}
