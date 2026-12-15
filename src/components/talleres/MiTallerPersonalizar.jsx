import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  destacarServiciosTallerApi, getTallerPersonalizacion, quitarBannerTallerApi, saveTallerPersonalizacion, subirBannerTallerApi,
} from '../../services/workshopApi';
import MiTiendaBanner from '../MiTiendaBanner';
import { fetchMiTaller } from '../../services/talleresStorage';
import MiTiendaCompartir from '../MiTiendaCompartir';
import { profilePath, tallerPath } from '../../routes/paths';
import '../../styles/tienda-personalizada.css';

/**
 * "Personalizar mi taller": aviso, lo que destaca y compartir. La portada, el logo, las fotos, los servicios y
 * el horario se editan en «Mi taller».
 */
export default function MiTallerPersonalizar() {
  const queryClient = useQueryClient();
  const [datos, setDatos] = useState(null);
  const [aviso, setAviso] = useState('');
  const [atributos, setAtributos] = useState([]);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  // El perfil publico da el nombre y la direccion que se comparte.
  const perfil = useQuery({ queryKey: ['mi-taller-compartir'], queryFn: ({ signal }) => fetchMiTaller({ signal }), staleTime: 60000 });

  const aplicar = (respuesta) => {
    setDatos(respuesta);
    setAviso(respuesta.aviso || '');
    setAtributos(respuesta.atributos || []);
  };

  useEffect(() => {
    getTallerPersonalizacion().then(aplicar)
      .catch((err) => setMensaje({ error: true, texto: err?.message || 'No pudimos cargar tu taller.' }));
  }, []);

  const guardar = async () => {
    setGuardando(true);
    setMensaje(null);
    try {
      aplicar(await saveTallerPersonalizacion({ aviso, atributos }));
      queryClient.invalidateQueries({ queryKey: ['taller'] });
      setMensaje({ texto: 'Guardado. Ya se ve en tu perfil.' });
    } catch (err) {
      setMensaje({ error: true, texto: err?.message || 'No pudimos guardar los cambios.' });
    }
    setGuardando(false);
  };

  if (!datos) {
    return <div className="pt-editor">{mensaje ? <p className="pt-mensaje error" role="alert">{mensaje.texto}</p> : <p><Loader2 size={18} className="spin" /> Cargando…</p>}</div>;
  }

  const lleno = atributos.length >= datos.maximoAtributos;
  const alternar = (valor) => setAtributos((actuales) => (
    actuales.includes(valor) ? actuales.filter((x) => x !== valor) : [...actuales, valor]
  ));
  const taller = perfil.data;

  const destacados = (datos.destacados || []).map(String);
  const destacar = async (id) => {
    const ids = destacados.includes(id) ? destacados.filter((x) => x !== id) : [...destacados, id];
    setMensaje(null);
    try {
      setDatos(await destacarServiciosTallerApi(ids.map(Number)));
      queryClient.invalidateQueries({ queryKey: ['taller'] });
    } catch (err) {
      setMensaje({ error: true, texto: err?.message || 'No pudimos guardar los destacados.' });
    }
  };

  return (
    <div className="pt-editor">
      <section className="pt-bloque">
        <h3>Aviso</h3>
        <p>Pasa como una cinta en movimiento sobre tu perfil, por ejemplo una promoción o vacaciones. Déjalo vacío para quitarlo.</p>
        <textarea rows={2} maxLength={datos.maximoAviso} disabled={datos.avisoPermitido === false} value={aviso} onChange={(e) => setAviso(e.target.value)}
          aria-label="Aviso de tu taller"
          placeholder={datos.avisoPermitido === false ? 'Disponible desde el plan Medio' : 'Este sábado atendemos hasta las 14:00'} />
        <span className="pt-contador">{aviso.length}/{datos.maximoAviso}</span>
      </section>

      <section className="pt-bloque">
        <h3>Destaca hasta {datos.maximoAtributos} ({atributos.length} de {datos.maximoAtributos})</h3>
        <p>Los clientes lo ven en tu perfil: marca solo lo que cumples.</p>
        <div className="pt-colores" role="group" aria-label="Lo que destaca tu taller">
          {datos.atributosDisponibles.map((opcion) => (
            <button key={opcion.valor} type="button" className="pt-color" aria-pressed={atributos.includes(opcion.valor)}
              disabled={lleno && !atributos.includes(opcion.valor)} onClick={() => alternar(opcion.valor)}>
              {opcion.etiqueta}
            </button>
          ))}
        </div>
      </section>

      <section className="pt-bloque">
        <h3>Servicios destacados{datos.maximoDestacados > 0 && ` (${destacados.length} de ${datos.maximoDestacados})`}</h3>
        {datos.maximoDestacados > 0 ? (
          <div className="pt-colores" role="group" aria-label="Servicios destacados">
            {(taller?.services || []).map((servicio) => (
              <button key={servicio.id} type="button" className="pt-color" aria-pressed={destacados.includes(servicio.id)}
                disabled={destacados.length >= datos.maximoDestacados && !destacados.includes(servicio.id)}
                onClick={() => destacar(servicio.id)}>
                {servicio.name}
              </button>
            ))}
          </div>
        ) : <p>Disponible desde el plan Medio.</p>}
      </section>

      <section className="pt-bloque">
        {datos.bannerPermitido ? (
          <MiTiendaBanner titulo="Banner de promociones" url={datos.banner} hasta={datos.bannerHasta}
            subirApi={subirBannerTallerApi} quitarApi={quitarBannerTallerApi}
            onCambio={(respuesta) => { setDatos(respuesta); queryClient.invalidateQueries({ queryKey: ['taller'] }); }} />
        ) : <><h3>Banner de promociones</h3><p>Disponible en el plan Avanzado.</p></>}
      </section>

      {mensaje && <p className={`pt-mensaje ${mensaje.error ? 'error' : ''}`} role={mensaje.error ? 'alert' : 'status'}>{mensaje.texto}</p>}
      <div className="pt-acciones">
        <button type="button" className="pt-boton principal" onClick={guardar} disabled={guardando}>
          {guardando && <Loader2 size={18} className="spin" />} Guardar cambios
        </button>
        {taller && <Link className="pt-boton" to={tallerPath({ id: taller.id, name: taller.name })}>Ver mi perfil</Link>}
        <Link className="pt-boton" to={profilePath('mi_taller')}>Fotos, servicios y horario</Link>
      </div>

      {taller && <MiTiendaCompartir taller={taller} />}
    </div>
  );
}
