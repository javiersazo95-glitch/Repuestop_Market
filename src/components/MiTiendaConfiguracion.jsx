import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, LayoutGrid } from 'lucide-react';
import { avanceConfiguracion, consejoConfiguracion, FUNCIONES, funcionesQueFaltan } from '../utils/configuracionTienda';
import { desplazamiento } from '../utils/estudioTienda';
import { PERMISO_DE_VISTA } from '../utils/permisosTienda';
import OfertaPermiso from './planes/OfertaPermiso';
import { QuitarEspecialidades, QuitarMarcas } from './seller/QuitarDeMiTienda';
import SellerSettingsScreen from './seller/SellerSettingsScreen';
import EstudioRepuestin from './tienda-estudio/EstudioRepuestin';
import EstudioSecciones from './tienda-estudio/EstudioSecciones';
// Antes que la de estudio, que la ajusta.
import '../styles/tienda-personalizada.css';
import '../styles/tienda-estudio.css';
import '../styles/tienda-configuracion.css';

/** Lo que ya había guardado en una función que su plan de hoy no trae: se puede quitar. */
const QUITAR = { tienda_marcas: QuitarMarcas, tienda_asistente: QuitarEspecialidades };
const DURA_FIESTA = 5000;
/** Siguen montadas al cambiar de función: no se pierde lo que se escribía ni el código pedido. */
const SE_CONSERVAN = ['tienda_envios', 'tienda_marcas', 'cambiar_clave'];

/**
 * «Configuración» de la tienda en una sola vista. Sin función abierta es un tablero con el estado de cada una; al tocar una,
 * el tablero se encoge a una fila y la función se configura debajo. `propias`: { id: elemento } de las que traen su cabecera.
 */
export default function MiTiendaConfiguracion({ abierta, visibles, estados, guiar, propias, onAbrir, user, storeInfo, sellerId }) {
  const raizRef = useRef(null);
  const antes = useRef(null);
  const llegada = useRef(abierta);
  const [fiesta, setFiesta] = useState(null);
  const [visitadas, setVisitadas] = useState([]);

  useEffect(() => {
    if (SE_CONSERVAN.includes(abierta)) setVisitadas((lista) => (lista.includes(abierta) ? lista : [...lista, abierta]));
    // Al cambiar de función se vuelve arriba: lo que se va a configurar queda a la vista.
    if (llegada.current === abierta) return;
    llegada.current = abierta;
    raizRef.current?.scrollIntoView({ behavior: desplazamiento(), block: 'start' });
  }, [abierta]);

  // Celebra cuando algo que faltaba queda listo.
  useEffect(() => {
    const lista = antes.current && FUNCIONES.find(({ id }) => ['falta', 'opcional'].includes(antes.current[id].estado) && estados[id].estado === 'listo');
    antes.current = estados;
    if (lista) setFiesta({ n: Date.now(), texto: `¡Listo! «${lista.titulo}» quedó configurado.` });
  }, [estados]);
  useEffect(() => {
    if (!fiesta) return undefined;
    const reloj = setTimeout(() => setFiesta(null), DURA_FIESTA);
    return () => clearTimeout(reloj);
  }, [fiesta]);

  const funciones = FUNCIONES.filter(({ id }) => visibles.includes(id));
  const actual = funciones.find(({ id }) => id === abierta);
  // La que el plan no trae muestra qué hace y con cuál se tiene, también al llegar por un enlace.
  const cerrada = actual && estados[actual.id].estado === 'bloqueada';
  const propia = actual && !cerrada && propias[actual.id];
  const Quitar = cerrada && QUITAR[actual.id];
  const faltan = funcionesQueFaltan(estados).filter((id) => visibles.includes(id));
  const siguiente = funciones.find(({ id }) => id === faltan.find((falta) => falta !== abierta));
  // Ya está en la función que Repuestín propone: el botón no llevaría a ninguna parte.
  const consejo = consejoConfiguracion(estados);
  const aqui = consejo.ir === abierta;
  const ajustes = [...visitadas.filter((id) => id !== abierta && estados[id].estado !== 'bloqueada'), ...(actual && !propia && !cerrada ? [actual.id] : [])].sort();

  return (
    <div className={`te-estudio tc ${actual ? 'is-abierta' : ''}`} ref={raizRef}>
      {guiar && abierta !== 'tienda_asistente' && (
        <EstudioRepuestin avance={avanceConfiguracion(estados)} consejo={aqui ? { texto: consejo.texto } : consejo} fiesta={fiesta} onAccion={({ ir }) => onAbrir(ir)}
          medida="Configuración" textos={['de lo importante listo', '¡Todo listo!']} />
      )}

      <EstudioSecciones secciones={funciones} abierta={abierta} onAbrir={onAbrir} etiqueta="Funciones de Configuración"
        estados={Object.fromEntries(funciones.map(({ id }) => [id, estados[id].estado]))}
        textos={Object.fromEntries(funciones.map(({ id }) => [id, estados[id].dato]))}
        inicio={actual && <button type="button" className="tc-todo" style={{ '--tono': '#0F4EC2' }} onClick={() => onAbrir(null)}><i><LayoutGrid size={21} aria-hidden="true" /></i><span><strong>Ver todo</strong></span></button>} />

      {propia && <div key={actual.id} className="te-contenido">{propia}</div>}

      <section className="te-panel" hidden={!actual || Boolean(propia)} style={{ '--tono': actual?.tono }} aria-labelledby="tc-titulo">
        {actual && !propia && (
          <header key={actual.id}>
            <i><actual.Icono size={24} aria-hidden="true" /></i>
            <div>
              <h3 id="tc-titulo">{actual.titulo}</h3>
              <p>{actual.detalle}</p>
            </div>
            {guiar && siguiente && (
              <button type="button" className="tc-siguiente" onClick={() => onAbrir(siguiente.id)}>
                <span>Siguiente: {siguiente.titulo}</span> <ArrowRight size={16} aria-hidden="true" />
              </button>
            )}
          </header>
        )}
        {cerrada && <div className="te-contenido"><OfertaPermiso clave={PERMISO_DE_VISTA[actual.id]}>{Quitar && <Quitar sellerId={sellerId} storeInfo={storeInfo} />}</OfertaPermiso></div>}
        {ajustes.map((id) => (
          <div key={id} hidden={id !== abierta} className="te-contenido">
            <SellerSettingsScreen section={id} user={user} storeInfo={storeInfo} sellerId={sellerId} sinCabecera />
          </div>
        ))}
      </section>
    </div>
  );
}
