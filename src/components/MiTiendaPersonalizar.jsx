import React, { useEffect, useRef, useState } from 'react';
import { ImageUp, Loader2, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  getPersonalizacionTiendaApi, getSellerInventoryApi, guardarPersonalizacionTiendaApi, resolveMediaUrl, subirPortadaTiendaApi,
} from '../services/api';
import { COLORES_TIENDA, COLOR_REPUESTOP } from '../utils/tiendaColores';
import { storePath } from '../routes/paths';
import '../styles/tienda-personalizada.css';

const MAX_DESCRIPCION = 500;
const MAX_AVISO = 160;

/**
 * "Personalizar mi tienda": portada propia, descripcion, aviso, color y destacados. Lo guardado se
 * publica de inmediato; RepuesTop revisa las portadas y los textos no admiten datos de contacto.
 */
export default function MiTiendaPersonalizar({ sellerId, storeName, portadaPerfil, onCambiarPlantilla, onPortadaSubida }) {
  const queryClient = useQueryClient();
  const archivoRef = useRef(null);
  const [datos, setDatos] = useState(null);
  const [descripcion, setDescripcion] = useState('');
  const [aviso, setAviso] = useState('');
  const [color, setColor] = useState('');
  const [destacados, setDestacados] = useState([]);
  const [nombres, setNombres] = useState({});
  const [busqueda, setBusqueda] = useState('');
  const [productos, setProductos] = useState([]);
  const [ocupado, setOcupado] = useState('');
  const [mensaje, setMensaje] = useState(null);

  const aplicar = (respuesta) => {
    setDatos(respuesta);
    setDescripcion(respuesta.descripcion || '');
    setAviso(respuesta.aviso || '');
    setColor(respuesta.color || '');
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

  useEffect(() => {
    if (!sellerId) return undefined;
    const control = new AbortController();
    const espera = setTimeout(() => {
      getSellerInventoryApi(sellerId, { size: 20, texto: busqueda.trim() || undefined, signal: control.signal })
        .then((pagina) => {
          const lista = (pagina?.content || []).filter((p) => p.activo !== false);
          setProductos(lista);
          setNombres((actual) => ({ ...actual, ...Object.fromEntries(lista.map((p) => [p.id, p.nombrePublicado || p.repuestoNombre])) }));
        })
        .catch(() => undefined);
    }, 300);
    return () => { clearTimeout(espera); control.abort(); };
  }, [sellerId, busqueda]);

  const refrescarPublica = () => {
    queryClient.invalidateQueries({ queryKey: ['tienda-destacados'] });
    queryClient.invalidateQueries({ queryKey: ['stores'] });
  };

  const guardar = async () => {
    setOcupado('guardar');
    setMensaje(null);
    try {
      aplicar(await guardarPersonalizacionTiendaApi(sellerId, { descripcion, aviso, color, destacados }));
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

  const alternar = (id) => {
    setDestacados((actual) => (actual.includes(id) ? actual.filter((x) => x !== id)
      : actual.length >= datos.maximoDestacados ? actual : [...actual, id]));
  };

  if (!datos) {
    return <div className="pt-editor">{mensaje ? <p className="pt-mensaje error" role="alert">{mensaje.texto}</p> : <p><Loader2 size={18} className="spin" /> Cargando…</p>}</div>;
  }
  const lleno = destacados.length >= datos.maximoDestacados;

  return (
    <div className="pt-editor">
      <section className="pt-bloque">
        <h3>Portada</h3>
        {datos.portadaUrl && <img className="pt-portada" src={resolveMediaUrl(datos.portadaUrl)} alt="Portada actual de tu tienda" />}
        <p>Sube una foto horizontal de tu local o tu marca (JPG, PNG o WEBP, hasta 5 MB), sin teléfonos, correos ni direcciones web: RepuesTop la revisa y puede retirarla.</p>
        <div className="pt-acciones">
          <input ref={archivoRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={subir} />
          <button type="button" className="pt-boton principal" onClick={() => archivoRef.current?.click()} disabled={Boolean(ocupado)}>
            {ocupado === 'portada' ? <Loader2 size={18} className="spin" /> : <ImageUp size={18} />} Subir mi portada
          </button>
          {onCambiarPlantilla && <button type="button" className="pt-boton" onClick={onCambiarPlantilla}>Elegir una plantilla</button>}
        </div>
      </section>

      <section className="pt-bloque">
        <h3>Descripción</h3>
        <textarea rows={4} maxLength={MAX_DESCRIPCION} value={descripcion} onChange={(e) => setDescripcion(e.target.value)}
          aria-label="Descripción de tu tienda" placeholder="Qué vendes, para qué vehículos y qué te distingue" />
        <span className="pt-contador">{descripcion.length}/{MAX_DESCRIPCION}</span>
      </section>

      <section className="pt-bloque">
        <h3>Aviso</h3>
        <p>Un mensaje corto arriba de tu tienda, por ejemplo vacaciones o una promoción. Déjalo vacío para quitarlo.</p>
        <textarea rows={2} maxLength={MAX_AVISO} value={aviso} onChange={(e) => setAviso(e.target.value)}
          aria-label="Aviso de tu tienda" placeholder="Este viernes atendemos hasta las 14:00" />
        <span className="pt-contador">{aviso.length}/{MAX_AVISO}</span>
      </section>

      <section className="pt-bloque">
        <h3>Color</h3>
        <div className="pt-colores" role="group" aria-label="Color de tu tienda">
          <button type="button" className="pt-color" aria-pressed={!color} onClick={() => setColor('')}>
            <span style={{ background: COLOR_REPUESTOP }} /> RepuesTop
          </button>
          {datos.coloresDisponibles.map((codigo) => (
            <button key={codigo} type="button" className="pt-color" aria-pressed={color === codigo} onClick={() => setColor(codigo)}>
              <span style={{ background: COLORES_TIENDA[codigo]?.valor }} /> {COLORES_TIENDA[codigo]?.nombre || codigo}
            </button>
          ))}
        </div>
      </section>

      <section className="pt-bloque">
        <h3>Repuestos destacados ({destacados.length}/{datos.maximoDestacados})</h3>
        <p>Aparecen primero en tu tienda. Es distinto del Producto TOP, que te destaca en las búsquedas de RepuesTop.</p>
        {destacados.length > 0 && (
          <div className="pt-elegidos">
            {destacados.map((id) => (
              <button key={id} type="button" onClick={() => alternar(id)} aria-label={`Quitar ${nombres[id] || 'repuesto'}`}>
                {nombres[id] || `Repuesto ${id}`} <X size={13} />
              </button>
            ))}
          </div>
        )}
        <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar en tu inventario" placeholder="Busca en tu inventario" />
        {productos.length === 0 ? <p>No hay repuestos publicados que coincidan.</p> : (
          <ul className="pt-productos">
            {productos.map((p) => (
              <li key={p.id}>
                <label>
                  <input type="checkbox" checked={destacados.includes(p.id)} disabled={lleno && !destacados.includes(p.id)} onChange={() => alternar(p.id)} />
                  {nombres[p.id]}
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>

      {mensaje && <p className={`pt-mensaje ${mensaje.error ? 'error' : ''}`} role={mensaje.error ? 'alert' : 'status'}>{mensaje.texto}</p>}
      <div className="pt-acciones">
        <button type="button" className="pt-boton principal" onClick={guardar} disabled={Boolean(ocupado)}>
          {ocupado === 'guardar' && <Loader2 size={18} className="spin" />} Guardar cambios
        </button>
        <Link className="pt-boton" to={storePath({ id: sellerId, nombre: storeName })}>Ver mi tienda</Link>
      </div>
    </div>
  );
}
