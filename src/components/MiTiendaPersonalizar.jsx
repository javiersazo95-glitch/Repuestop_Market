import React, { useEffect, useRef, useState } from 'react';
import { ImageUp, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  getPersonalizacionTiendaApi, guardarPersonalizacionTiendaApi, resolveMediaUrl, subirPortadaTiendaApi,
} from '../services/api';
import MiTiendaDestacados from './MiTiendaDestacados';
import MiTiendaSobre from './MiTiendaSobre';
import MiTiendaBanner from './MiTiendaBanner';
import MiTiendaFotos from './MiTiendaFotos';
import MiTiendaCompartir from './MiTiendaCompartir';
import DesdePlanMedio from './DesdePlanMedio';
import { storePath } from '../routes/paths';
import '../styles/tienda-personalizada.css';

const MAX_AVISO = 160;

/**
 * "Personalizar mi tienda": imágenes (portada y fotos), aviso, «Sobre la tienda» y destacados. Lo guardado se
 * publica de inmediato; RepuesTop revisa las portadas y los textos no admiten datos de contacto.
 */
export default function MiTiendaPersonalizar({ sellerId, storeName, portadaPerfil, onCambiarPlantilla, onPortadaSubida }) {
  const queryClient = useQueryClient();
  const archivoRef = useRef(null);
  const [datos, setDatos] = useState(null);
  // Los campos de «Sobre la tienda», que se guardan junto con el resto.
  const [sobre, setSobre] = useState({ descripcion: '', anioInicio: '', horario: '', atributos: [] });
  const [aviso, setAviso] = useState('');
  const [destacados, setDestacados] = useState([]);
  const [ocupado, setOcupado] = useState('');
  const [mensaje, setMensaje] = useState(null);

  const aplicar = (respuesta) => {
    setDatos(respuesta);
    setSobre({
      descripcion: respuesta.descripcion || '',
      anioInicio: respuesta.anioInicio ? String(respuesta.anioInicio) : '',
      horario: respuesta.horario || '',
      atributos: respuesta.atributos || [],
    });
    setAviso(respuesta.aviso || '');
    setDestacados(respuesta.destacados || []);
  };

  useEffect(() => {
    if (!sellerId) return;
    getPersonalizacionTiendaApi(sellerId).then(aplicar)
      .catch((err) => setMensaje({ error: true, texto: err?.message || 'No pudimos cargar tu tienda.' }));
  }, [sellerId]);

  // Una plantilla se elige fuera de este editor: se trae solo la portada, sin pisar lo escrito.
  const portadaVista = useRef(portadaPerfil);
  useEffect(() => {
    if (!sellerId || portadaVista.current === portadaPerfil) return;
    portadaVista.current = portadaPerfil;
    getPersonalizacionTiendaApi(sellerId).then((respuesta) => {
      setDatos(respuesta);
      queryClient.invalidateQueries({ queryKey: ['stores'] });
    }).catch(() => undefined);
  }, [sellerId, portadaPerfil, queryClient]);

  const refrescarPublica = () => {
    queryClient.invalidateQueries({ queryKey: ['tienda-destacados'] });
    queryClient.invalidateQueries({ queryKey: ['tienda-sobre'] });
    queryClient.invalidateQueries({ queryKey: ['stores'] });
  };

  const guardar = async () => {
    setOcupado('guardar');
    setMensaje(null);
    try {
      // El horario viaja solo si se cambió: así no se pisa el del registro.
      const horario = sobre.horario && sobre.horario !== datos.horario ? sobre.horario : undefined;
      aplicar(await guardarPersonalizacionTiendaApi(sellerId, { ...sobre, horario, aviso, destacados }));
      refrescarPublica();
      setMensaje({ texto: 'Guardado. Puede tardar unos minutos en verse en tu tienda.' });
    } catch (err) {
      setMensaje({ error: true, texto: err?.message || 'No pudimos guardar los cambios.' });
    }
    setOcupado('');
  };

  const subir = async (evento) => {
    const archivo = evento.target.files?.[0];
    evento.target.value = '';
    if (!archivo) return;
    setOcupado('portada');
    setMensaje(null);
    try {
      const respuesta = await subirPortadaTiendaApi(sellerId, archivo);
      // Solo la portada: lo que se este escribiendo no se pisa.
      setDatos(respuesta);
      refrescarPublica();
      setMensaje({ texto: 'Portada publicada. Puede tardar unos minutos en verse en tu tienda.' });
      // El encabezado del perfil usa la portada guardada en la sesion.
      await onPortadaSubida?.(respuesta.portadaUrl)?.catch(() => undefined);
    } catch (err) {
      setMensaje({ error: true, texto: err?.message || 'No pudimos subir la imagen.' });
    }
    setOcupado('');
  };

  if (!datos) {
    return <div className="pt-editor">{mensaje ? <p className="pt-mensaje error" role="alert">{mensaje.texto}</p> : <p><Loader2 size={18} className="spin" /> Cargando…</p>}</div>;
  }

  return (
    <div className="pt-editor pt-tienda">
      <div className="pt-columnas">
        {/* A la izquierda lo que se ve (imágenes y repuestos); a la derecha los textos. */}
        <div className="pt-columna">
          <section className="pt-bloque">
            <h3>Portada</h3>
            <p>JPG, PNG o WEBP, hasta 5 MB, sin teléfonos, correos ni direcciones web. Las imágenes se publican al subirlas; RepuesTop las revisa y puede retirarlas.</p>
            {datos.portadaUrl && <img className="pt-portada" src={resolveMediaUrl(datos.portadaUrl)} alt="Portada actual de tu tienda" />}
            <div className="pt-acciones">
              <input ref={archivoRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={subir} />
              <button type="button" className="pt-boton principal" onClick={() => archivoRef.current?.click()} disabled={Boolean(ocupado)}>
                {ocupado === 'portada' ? <Loader2 size={18} className="spin" /> : <ImageUp size={18} />} Subir mi portada
              </button>
              {onCambiarPlantilla && <button type="button" className="pt-boton" onClick={onCambiarPlantilla}>Elegir una plantilla</button>}
            </div>
          </section>

          <MiTiendaDestacados sellerId={sellerId} elegidos={destacados} maximo={datos.maximoDestacados} onChange={setDestacados} />

          {datos.bannerPermitido && (
            <section className="pt-bloque">
              <MiTiendaBanner sellerId={sellerId} url={datos.bannerUrl} hasta={datos.bannerHasta}
                onCambio={(respuesta) => { setDatos(respuesta); refrescarPublica(); }} />
            </section>
          )}

          <section className="pt-bloque">
            <MiTiendaFotos sellerId={sellerId} fotos={datos.fotos} maximo={datos.maximoFotos}
              onFotos={(respuesta) => {
                // Solo las fotos: lo que se este escribiendo no se pisa.
                setDatos(respuesta);
                refrescarPublica();
              }} />
          </section>
        </div>

        <div className="pt-columna">
          <section className="pt-bloque">
            <h3>Aviso</h3>
            {datos.avisoPermitido === false ? <DesdePlanMedio /> : (
              <>
                <p>Pasa como una cinta en movimiento sobre tu portada, por ejemplo una promoción o vacaciones. Déjalo vacío para quitarlo.</p>
                <textarea rows={2} maxLength={MAX_AVISO} value={aviso} onChange={(e) => setAviso(e.target.value)}
                  aria-label="Aviso de tu tienda" placeholder="Este viernes atendemos hasta las 14:00" />
                <span className="pt-contador">{aviso.length}/{MAX_AVISO}</span>
              </>
            )}
          </section>

          <MiTiendaSobre datos={datos} campos={sobre}
            onCampo={(campo, valor) => setSobre((actual) => ({ ...actual, [campo]: valor }))} />

          <MiTiendaCompartir sellerId={sellerId} storeName={storeName} />
        </div>
      </div>

      <div className="pt-barra">
        {mensaje && <p className={`pt-mensaje ${mensaje.error ? 'error' : ''}`} role={mensaje.error ? 'alert' : 'status'}>{mensaje.texto}</p>}
        <div className="pt-acciones">
          <Link className="pt-boton" to={storePath({ id: sellerId, nombre: storeName })}>Ver mi tienda</Link>
          <button type="button" className="pt-boton principal" onClick={guardar} disabled={Boolean(ocupado)}>
            {ocupado === 'guardar' && <Loader2 size={18} className="spin" />} Guardar cambios
          </button>
        </div>
      </div>
    </div>
  );
}
