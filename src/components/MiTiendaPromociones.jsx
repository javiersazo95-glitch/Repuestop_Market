import React, { useEffect, useRef, useState } from 'react';
import { CalendarClock, Check, ChevronLeft, ChevronRight, Loader2, Package, Percent, Plus, Rocket, Sparkles, Tag, Trash2 } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getDestacadosTiendaApi, getProductosPromocionApi, getPromocionesPropiasApi, getPromocionesTiendaApi, guardarPromocionApi, quitarPromocionApi, resolveMediaUrl,
} from '../services/api';
import { adaptProduct } from '../services/adapters';
import { usePermisosTienda } from '../hooks/usePermisosTienda';
import { yaSeAvisoDelPlan } from '../utils/limitePlan';
import { abrirCandado } from '../utils/permisosTienda';
import { fechaLarga } from '../utils/activacionTienda';
import {
  bannerPromocion, elegisteDe, fechaEnDias, GRUPOS_PLANTILLA, grupoPlantilla, plantillasDeLaFecha, porcentajeRebaja, precioConRebaja, REBAJAS, textoTermino,
} from '../utils/promociones';
import ConfirmDialog from './ConfirmDialog';
import Contador from './planes/Contador';
import MiTiendaSelectorDestacado from './MiTiendaSelectorDestacado';
import PrecioOfertaCampo from './PrecioOfertaCampo';

const PASOS = ['Banner', 'Repuestos', 'Duración'];
const DURACIONES = [3, 7, 15, 30];

function ElegirBanner({ plantillas, elegida, onElegir }) {
  const deFecha = plantillasDeLaFecha().map((p) => p.codigo);
  const enGrupo = (id) => (id === 'ahora'
    ? deFecha.map((codigo) => plantillas.find((p) => p.codigo === codigo)).filter(Boolean)
    : plantillas.filter((p) => grupoPlantilla(p.codigo) === id));
  const grupos = GRUPOS_PLANTILLA.filter(({ id }) => enGrupo(id).length > 0);
  const [grupo, setGrupo] = useState(() => {
    if (!elegida || deFecha.includes(elegida)) return grupos[0]?.id;
    return grupoPlantilla(elegida);
  });

  return (
    <>
      <div className="te-chips" role="group" aria-label="Tipo de banner">
        {grupos.map(({ id, titulo }) => (
          <button key={id} type="button" className="te-chip" aria-pressed={grupo === id} onClick={() => setGrupo(id)}>
            {id === 'ahora' && <Sparkles size={15} aria-hidden="true" />} {titulo}
          </button>
        ))}
      </div>
      <div key={grupo} className="te-banners" role="group" aria-label="Banners de promoción">
        {enGrupo(grupo).map((p, i) => (
          <button key={p.codigo} type="button" aria-pressed={p.codigo === elegida} style={{ '--i': i }} onClick={() => onElegir(p.codigo)}>
            <img src={bannerPromocion(p.codigo)} alt="" loading="lazy" />
            <span><strong>{p.nombre}</strong> <b className="pt-etiqueta">{p.etiqueta}</b></span>
            {p.codigo === elegida && <i className="te-visto"><Check size={16} aria-hidden="true" /></i>}
          </button>
        ))}
      </div>
    </>
  );
}

/** Al llegar al tope del plan: lo que permite hoy y, si otro plan permite más, cómo tenerlo. */
function Tope({ clave, children }) {
  const conMas = usePermisosTienda().permiso(clave)?.abreEn?.length > 0;
  return (
    <li className="te-nota">
      {children}{conMas && <> <button type="button" className="vp-enlace" onClick={() => abrirCandado(clave)}>Ver planes con más</button></>}
    </li>
  );
}

function Formulario({ sellerId, panel, inicial, plantillaInicial, onBorrador, onGuardada, onCancelar }) {
  const [plantilla, setPlantilla] = useState(inicial?.plantilla || plantillaInicial || '');
  const [paso, setPaso] = useState(inicial ? 2 : 1);
  const [hasta, setHasta] = useState(inicial?.vigente ? inicial.hasta : fechaEnDias(7));
  const [repuestos, setRepuestos] = useState(() => (inicial?.productos || []).map((p) => ({
    id: p.id, nombre: p.nombre, imagen: resolveMediaUrl(p.imagenUrl), precio: Number(p.precio), oferta: Number(p.precioOferta) || null,
  })));
  const [buscando, setBuscando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const raizRef = useRef(null);

  const elegida = panel.plantillas.find((p) => p.codigo === plantilla);
  const rebajas = repuestos.map((r) => porcentajeRebaja(r.precio, r.oferta));
  const listos = repuestos.length > 0 && rebajas.every((r) => r > 0);
  const puede = { 1: true, 2: Boolean(plantilla), 3: Boolean(plantilla) && listos };
  const menor = Math.min(...rebajas);
  const mayor = Math.max(...rebajas);

  // La vista previa y Repuestín siguen lo que se va armando.
  useEffect(() => { onBorrador({ id: inicial?.id, paso, plantilla, repuestos, hasta }); }, [onBorrador, inicial, paso, plantilla, repuestos, hasta]);
  useEffect(() => () => onBorrador(null), [onBorrador]);

  const ir = (nuevo) => {
    setPaso(nuevo);
    raizRef.current?.scrollIntoView({ block: 'nearest' });
  };

  const poner = (id, oferta) => setRepuestos((lista) => lista.map((r) => (r.id === id ? { ...r, oferta } : r)));
  const rebajarTodos = (p) => setRepuestos((lista) => lista.map((r) => ({ ...r, oferta: precioConRebaja(r.precio, p) })));

  const guardar = async () => {
    setGuardando(true);
    setError('');
    try {
      onGuardada(await guardarPromocionApi(sellerId, inicial?.id, {
        plantilla, hasta, productos: repuestos.map((r) => ({ productoId: r.id, precioOferta: r.oferta })),
      }));
    } catch (err) {
      if (!yaSeAvisoDelPlan(err)) setError(err?.message || 'No pudimos guardar la promoción.');
      setGuardando(false);
    }
  };

  return (
    <div className="te-promo" ref={raizRef}>
      <ol className="te-pasos" aria-label="Pasos de la promoción">
        {PASOS.map((nombre, i) => (
          <li key={nombre} className={i + 1 < paso ? 'is-hecho' : ''}>
            <button type="button" aria-current={i + 1 === paso ? 'step' : undefined} disabled={!puede[i + 1]} onClick={() => ir(i + 1)}>
              <i>{i + 1 < paso ? <Check size={15} aria-hidden="true" /> : i + 1}</i> {nombre}
            </button>
          </li>
        ))}
      </ol>

      {paso === 1 && (
        <div className="te-paso">
          <ElegirBanner plantillas={panel.plantillas} elegida={plantilla} onElegir={setPlantilla} />
        </div>
      )}

      {paso === 2 && (
        <div className="te-paso">
          <p className="te-elegidos" role="status">{elegisteDe(repuestos.length, panel.maximoProductos)}</p>
          {repuestos.length > 1 && (
            <div className="te-chips" role="group" aria-label="Mismo descuento para todos">
              <span><Percent size={15} aria-hidden="true" /> Rebajar todos</span>
              {REBAJAS.map((p) => <button key={p} type="button" className="te-chip" onClick={() => rebajarTodos(p)}>−{p}%</button>)}
            </div>
          )}
          <ul className="te-ofertas">
            {repuestos.map((r, i) => (
              <li key={r.id} style={{ '--i': Math.min(i, 8) }}>
                <div className="te-oferta-foto">
                  {r.imagen ? <img src={r.imagen} alt="" loading="lazy" /> : <Package size={24} aria-hidden="true" />}
                  {rebajas[i] > 0 && <b key={rebajas[i]}>−{rebajas[i]}%</b>}
                </div>
                <div className="te-oferta-datos">
                  <small className="pt-etiqueta">{elegida?.etiqueta}</small>
                  <strong className="pt-nombre">{r.nombre}</strong>
                  <PrecioOfertaCampo precio={r.precio} valor={r.oferta} etiqueta={`Precio con oferta de ${r.nombre}`}
                    onCambio={(oferta) => poner(r.id, oferta)} />
                </div>
                <button type="button" className="pt-cerrar" aria-label={`Quitar de la promoción: ${r.nombre}`}
                  onClick={() => setRepuestos((lista) => lista.filter((x) => x.id !== r.id))}><Trash2 size={16} /></button>
              </li>
            ))}
            {repuestos.length < panel.maximoProductos ? (
              <li className="is-libre">
                <button type="button" onClick={() => setBuscando(true)}><i><Plus size={20} aria-hidden="true" /></i> Agregar repuestos</button>
              </li>
            ) : <Tope clave="promociones.productos_max">No caben más repuestos en esta promoción.</Tope>}
          </ul>
        </div>
      )}

      {paso === 3 && (
        <div className="te-paso">
          <div className="te-chips" role="group" aria-label="Duración de la promoción">
            <span><CalendarClock size={15} aria-hidden="true" /> Dura</span>
            {DURACIONES.filter((n) => n <= panel.maximoDias).map((n) => (
              <button key={n} type="button" className="te-chip" aria-pressed={hasta === fechaEnDias(n)} onClick={() => setHasta(fechaEnDias(n))}>{n} días</button>
            ))}
          </div>
          <label className="pt-hasta">
            O elige el último día
            <input type="date" value={hasta} min={fechaEnDias(0)} max={fechaEnDias(panel.maximoDias)} onChange={(e) => setHasta(e.target.value)} />
          </label>
          {hasta && (
            <div className="te-resumen">
              <img src={bannerPromocion(plantilla)} alt={`Banner ${elegida?.nombre || ''}`} />
              <ul>
                <li><Tag size={16} aria-hidden="true" /> {repuestos.length} {repuestos.length === 1 ? 'repuesto' : 'repuestos'} con la etiqueta «{elegida?.etiqueta}»</li>
                <li><Percent size={16} aria-hidden="true" /> {menor === mayor ? `Rebaja de ${mayor}%` : `Rebajas de ${menor}% a ${mayor}%`}</li>
                <li><CalendarClock size={16} aria-hidden="true" /> Hasta el {fechaLarga(hasta)} inclusive; después vuelven solos a su precio normal</li>
              </ul>
            </div>
          )}
        </div>
      )}

      {error && <p className="pt-mensaje error" role="alert">{error}</p>}
      <div className="te-promo-pie">
        <button type="button" className="pt-boton" onClick={paso === 1 || inicial ? onCancelar : () => ir(paso - 1)} disabled={guardando}>
          {paso === 1 || inicial ? 'Cancelar' : <><ChevronLeft size={17} aria-hidden="true" /> Atrás</>}
        </button>
        {paso < 3 ? (
          <button type="button" className="pt-boton principal" onClick={() => ir(paso + 1)} disabled={!puede[paso + 1]}>
            Siguiente <ChevronRight size={17} aria-hidden="true" />
          </button>
        ) : (
          <button type="button" className="pt-boton principal te-publicar" onClick={guardar} disabled={guardando || !hasta || !listos}>
            {guardando ? <Loader2 size={18} className="spin" /> : <Rocket size={18} aria-hidden="true" />} {inicial?.vigente ? 'Guardar promoción' : 'Publicar promoción'}
          </button>
        )}
      </div>

      {buscando && (
        <MiTiendaSelectorDestacado sellerId={sellerId} elegidos={repuestos.map((r) => r.id)} maximo={panel.maximoProductos} conOferta
          onElegir={(dto, oferta) => {
            const p = adaptProduct(dto);
            setRepuestos((lista) => [...lista, { id: dto.id, nombre: p.titulo, imagen: p.imagen, precio: p.precio, oferta }]);
          }}
          onCerrar={() => setBuscando(false)} />
      )}
    </div>
  );
}

/**
 * Las promociones de la tienda: un banner, sus repuestos con precio de oferta y hasta cuándo dura. Se publican con su
 * propio botón, aparte de los demás cambios. `pedido` ({ n, plantilla, promocion }) abre el armado desde Repuestín.
 */
export default function MiTiendaPromociones({ sellerId, pedido, onPanel, onBorrador, onPublicada }) {
  const queryClient = useQueryClient();
  const [panel, setPanel] = useState(null);
  const [editando, setEditando] = useState(null); // null, 'nueva' o la promoción
  const [plantillaPedida, setPlantillaPedida] = useState('');
  const [porQuitar, setPorQuitar] = useState(null);
  const [quitando, setQuitando] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  useEffect(() => { if (panel) onPanel(panel); }, [panel, onPanel]);

  const { conCupo } = usePermisosTienda();
  /** Abre el armado. Corregir una vigente no ocupa otra promoción; crear o volver a publicar, sí. */
  const armar = (cual, plantilla = '') => {
    const abrir = () => { setMensaje(null); setPlantillaPedida(plantilla); setEditando((actual) => actual || cual); };
    if (cual.vigente) abrir();
    else conCupo('promociones.max', { titulo: cual === 'nueva' ? 'Crear una promoción' : 'Volver a publicar la promoción', boton: 'Seguir', seguir: abrir });
  };
  const alPedir = useRef(armar);
  alPedir.current = armar;
  useEffect(() => { if (pedido) alPedir.current(pedido.promocion || 'nueva', pedido.plantilla); }, [pedido]);

  useEffect(() => {
    if (!sellerId) return;
    getPromocionesPropiasApi(sellerId).then(setPanel)
      .catch((err) => setMensaje({ error: true, texto: err?.message || 'No pudimos cargar tus promociones.' }));
  }, [sellerId]);

  const aplicar = (respuesta, texto) => {
    setPanel(respuesta);
    setMensaje(texto ? { texto } : null);
    // Cambian los precios publicados en toda la tienda.
    getPromocionesTiendaApi(sellerId, { fresco: true }).catch(() => undefined);
    getDestacadosTiendaApi(sellerId, { fresco: true }).catch(() => undefined);
    respuesta.promociones.filter((p) => p.vigente).forEach((p) => getProductosPromocionApi(sellerId, p.id, { fresco: true }).catch(() => undefined));
    ['tienda-promociones', 'tienda-promocion', 'tienda-destacados', 'tienda-recomendados']
      .forEach((clave) => queryClient.invalidateQueries({ queryKey: [clave] }));
  };

  const quitar = async () => {
    setQuitando(true);
    try {
      aplicar(await quitarPromocionApi(sellerId, porQuitar.id), 'Promoción quitada. Sus repuestos volvieron al precio normal.');
    } catch (err) {
      setMensaje({ error: true, texto: err?.message || 'No pudimos quitar la promoción.' });
    }
    setPorQuitar(null);
    setQuitando(false);
  };

  const vigentes = panel?.promociones.filter((p) => p.vigente).length || 0;

  return (
    <div className="te-promociones">
      {mensaje && <p className={`pt-mensaje ${mensaje.error ? 'error' : ''}`} role={mensaje.error ? 'alert' : 'status'}>{mensaje.texto}</p>}
      {!panel && !mensaje && <p><Loader2 size={18} className="spin" /> Cargando…</p>}

      {panel && editando && (
        <Formulario key={editando.id || 'nueva'} sellerId={sellerId} panel={panel} inicial={editando === 'nueva' ? null : editando}
          plantillaInicial={plantillaPedida} onBorrador={onBorrador}
          onCancelar={() => setEditando(null)}
          onGuardada={(respuesta) => {
            setEditando(null);
            aplicar(respuesta, null);
            onPublicada('¡Tu promoción ya está publicada! Puede tardar un minuto en verse en tu tienda.');
          }} />
      )}

      {panel && !editando && panel.maximoVigentes > 0 && <Contador clave="promociones.max" />}
      {panel && !editando && (
        <ul className="te-publicadas">
          {panel.promociones.map((p, i) => {
            const sinOferta = p.productos.filter((x) => !x.enOferta).length;
            const plantilla = panel.plantillas.find((x) => x.codigo === p.plantilla);
            return (
              <li key={p.id} className={p.vigente ? '' : 'terminada'} style={{ '--i': i }}>
                <img src={bannerPromocion(p.plantilla)} alt={plantilla?.nombre || 'Promoción'} />
                <div>
                  <span className={`te-estado ${p.vigente ? 'is-viva' : ''}`}>{p.vigente ? textoTermino(p.hasta) : `Terminó el ${fechaLarga(p.hasta)}`}</span>
                  <span className="te-fotos-mini" aria-hidden="true">
                    {p.productos.slice(0, 4).map((x) => (x.imagenUrl
                      ? <img key={x.id} src={resolveMediaUrl(x.imagenUrl)} alt="" loading="lazy" />
                      : <i key={x.id}><Package size={14} /></i>))}
                  </span>
                  <span>{p.productos.length} {p.productos.length === 1 ? 'repuesto' : 'repuestos'}</span>
                  {p.vigente && sinOferta > 0 && <small className="pt-alerta">{sinOferta} sin oferta: revisa su precio</small>}
                  <span className="te-publicada-acciones">
                    <button type="button" className="pt-boton" onClick={() => armar(p)}>{p.vigente ? 'Editar' : 'Volver a publicar'}</button>
                    <button type="button" className="pt-cerrar" aria-label={`Quitar la promoción ${plantilla?.nombre || ''}`} onClick={() => setPorQuitar(p)}><Trash2 size={16} /></button>
                  </span>
                </div>
              </li>
            );
          })}
          {vigentes < panel.maximoVigentes ? (
            <li className="is-nueva">
              <button type="button" onClick={() => armar('nueva')}>
                <i><Plus size={24} aria-hidden="true" /></i>
                <strong>{panel.promociones.length ? 'Crear otra promoción' : 'Crear mi primera promoción'}</strong>
                <small>Elige el banner, rebaja repuestos y publica</small>
              </button>
            </li>
          ) : panel.maximoVigentes > 0 && (
            <Tope clave="promociones.max">
              {panel.maximoVigentes === 1 ? 'Puedes tener 1 promoción a la vez. Quítala para crear otra.' : `Puedes tener hasta ${panel.maximoVigentes} promociones a la vez. Quita una para crear otra.`}
            </Tope>
          )}
        </ul>
      )}

      <ConfirmDialog isOpen={Boolean(porQuitar)} title="Quitar la promoción"
        message="El banner deja de mostrarse y sus repuestos vuelven al precio normal de inmediato."
        confirmLabel="Sí, quitar" cancelLabel="Cancelar" isBusy={quitando} onConfirm={quitar} onCancel={() => setPorQuitar(null)} />
    </div>
  );
}
