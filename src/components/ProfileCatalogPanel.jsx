import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Boxes, CheckCircle2, Package, PackageX, Pause, Plus, TriangleAlert, Trophy } from 'lucide-react';
import { usePermisosTienda } from '../hooks/usePermisosTienda';
import CatalogCard from './CatalogCard';
import ConfirmDialog from './ConfirmDialog';
import Candado from './planes/Candado';
import Contador from './planes/Contador';
import PaginationBar from './PaginationBar';
import { consejoRepuestos, plural, POCAS_UNIDADES } from '../utils/consejosPerfil';
import { situacionRepuesto } from '../utils/situacionRepuesto';
import { Aviso, BarraBuscar, Cargando, Contadores, Elegir, ErrorVista, SinResultados, Vacio, VistaPerfil } from './vista';
import '../styles/vista-repuestos.css';

const POR_PAGINA = [12, 24, 48];
const ORDENES = [
  { id: 'default', texto: 'Por categoría' },
  { id: 'name', texto: 'Nombre (A a Z)' },
  { id: 'price-asc', texto: 'Más baratos primero' },
  { id: 'price-desc', texto: 'Más caros primero' },
  { id: 'stock-asc', texto: 'Menos unidades primero' },
];
const conTodas = (texto, valores) => [{ id: '', texto }, ...valores.map((v) => ({ id: String(v), texto: String(v) }))];

/**
 * «Mis repuestos» de la tienda. El estado (página, búsqueda, filtros) y las ventanas viven en ProfileDashboard, porque el
 * Resumen también los abre. `inventario` es la lista completa: de ahí salen las cifras.
 */
export default function ProfileCatalogPanel({
  inventario, sellerProducts, catalogTotalElements, catalogTotalPages, isCatalogLoading, catalogError, onReintentar, catalogTopFeedback,
  catalogSearchInput, setCatalogSearchInput, catalogSearchTerm, onClearSearch, catalogCategories, catalogTotalInventory, catalogCategoryId, onCategoryChange,
  onSearchSubmit, catalogPage, setCatalogPage, catalogPageSize, onPageSizeChange, inventoryPanelUrl, questionCountForProduct, onSelectProduct,
  onOpenQuestionsForProduct, onAddProduct, onToggleTop, updatingTopProductId, onTogglePause, updatingPauseProductId, onDeleteProduct, deletingProductId,
  catalogStatusFilter = 'all', onStatusFilterChange, catalogSort = 'default', onSortChange, catalogPartBrand = '', onPartBrandChange, catalogPartBrands = [],
  catalogVehicleBrand = '', onVehicleBrandChange, catalogVehicleBrands = [], catalogYear = '', onYearChange, catalogYears = [], onClearFilters,
}) {
  const [porEliminar, setPorEliminar] = useState(null);
  const { permiso, conCandado } = usePermisosTienda();
  const panel = conCandado('panel.acceso');
  const promocionados = permiso('promocionados.max')?.maximo ?? 10;
  const categorias = Array.isArray(catalogCategories) ? catalogCategories : [];
  const productos = sellerProducts || [];

  const cuenta = useMemo(() => {
    if (!inventario) return null;
    const n = { all: inventario.length, active: 0, low: 0, out: 0, paused: 0 };
    inventario.forEach((p) => { n[situacionRepuesto(p)] += 1; });
    // «A la venta» son todos los que se pueden comprar; los que se acaban también.
    n.active += n.low;
    return n;
  }, [inventario]);

  const consejo = useMemo(() => {
    if (!cuenta) return null;
    const { filtro, accion, ...resto } = consejoRepuestos({ total: cuenta.all, agotados: cuenta.out, pocas: cuenta.low, pausados: cuenta.paused });
    return { ...resto, alTocar: accion === 'publicar' ? onAddProduct : () => onStatusFilterChange?.(filtro) };
  }, [cuenta, onAddProduct, onStatusFilterChange]);

  const filtrosPuestos = [catalogCategoryId, catalogPartBrand, catalogVehicleBrand, catalogYear].filter(Boolean).length;
  const hayFiltros = Boolean(catalogSearchTerm || filtrosPuestos || catalogStatusFilter !== 'all');
  const quitarFiltros = () => { onCategoryChange(null); onPartBrandChange?.(''); onVehicleBrandChange?.(''); onYearChange?.(''); };

  // El servidor los manda ordenados por categoría. Con otro orden van seguidos: agruparlos lo desarmaría.
  const grupos = useMemo(() => {
    if (catalogSort !== 'default') return [{ id: 'todos', productos: sellerProducts || [] }];
    const porCategoria = new Map();
    (sellerProducts || []).forEach((p) => {
      const id = String(p.categoriaId ?? 'sin');
      if (!porCategoria.has(id)) porCategoria.set(id, { id, nombre: p.categoria || 'Sin categoría', productos: [] });
      porCategoria.get(id).productos.push(p);
    });
    return [...porCategoria.values()];
  }, [sellerProducts, catalogSort]);

  return (
    <VistaPerfil className="vr" vista="productos" perfil="seller" icono={Package} consejo={consejo} accion={<button type="button" className="vp-boton" onClick={onAddProduct}><Plus size={18} aria-hidden="true" /> Publicar repuesto</button>}>
      <Contador clave="productos.max" chico />
      <Contador clave="promocionados.max" chico />

      <Contadores
        etiqueta="Filtrar mis repuestos"
        activo={catalogStatusFilter}
        onElegir={(id) => onStatusFilterChange?.(id)}
        items={[
          { id: 'all', valor: cuenta?.all ?? catalogTotalInventory ?? '—', texto: 'Todos', icono: Package },
          { id: 'active', valor: cuenta?.active ?? '—', texto: 'A la venta', icono: CheckCircle2, tono: 'verde' },
          { id: 'low', valor: cuenta?.low ?? '—', texto: 'Por acabarse', icono: TriangleAlert, tono: 'ambar', detalle: `Quedan ${POCAS_UNIDADES} o menos` },
          { id: 'out', valor: cuenta?.out ?? '—', texto: 'Agotados', icono: PackageX, tono: 'rojo' },
          { id: 'paused', valor: cuenta?.paused ?? '—', texto: 'En pausa', icono: Pause, tono: 'gris' },
        ]}
      />

      <BarraBuscar
        valor={catalogSearchInput}
        onCambio={(valor) => { setCatalogSearchInput(valor); if (!valor && catalogSearchTerm) onClearSearch?.(); }}
        onBuscar={onSearchSubmit}
        placeholder="Busca por nombre o código"
        activos={filtrosPuestos}
        onLimpiar={quitarFiltros}
        filtros={(
          <div className="vp-campos">
            <Elegir
              etiqueta="Categoría"
              valor={String(catalogCategoryId ?? '')}
              onCambio={(id) => onCategoryChange(id || null)}
              opciones={[
                { id: '', texto: `Todas (${catalogTotalInventory ?? categorias.reduce((n, c) => n + Number(c.total || 0), 0)})` },
                ...categorias.map((c) => ({ id: String(c.categoriaId), texto: `${c.categoriaNombre} (${c.total})` })),
              ]}
            />
            <Elegir etiqueta="Marca" valor={catalogPartBrand} onCambio={(v) => onPartBrandChange?.(v)} opciones={conTodas('Todas', catalogPartBrands)} />
            <Elegir etiqueta="Para autos" valor={catalogVehicleBrand} onCambio={(v) => onVehicleBrandChange?.(v)} opciones={conTodas('Todos', catalogVehicleBrands)} />
            <Elegir etiqueta="Año" valor={String(catalogYear)} onCambio={(v) => onYearChange?.(v)} opciones={conTodas('Todos', catalogYears)} />
          </div>
        )}
      >
        <Elegir etiqueta="Orden" valor={catalogSort} onCambio={(v) => onSortChange?.(v)} opciones={ORDENES} />
      </BarraBuscar>

      {catalogTopFeedback && <div role="status"><Aviso tono="verde" icono={CheckCircle2}>{catalogTopFeedback}</Aviso></div>}
      {catalogError && productos.length > 0 && <Aviso tono="rojo" icono={TriangleAlert}>{catalogError}</Aviso>}

      {isCatalogLoading ? <Cargando texto="Cargando tus repuestos" />
        : catalogError && !productos.length ? <ErrorVista onReintentar={onReintentar}>{catalogError}</ErrorVista>
          : !productos.length && hayFiltros ? <SinResultados que="repuestos" onLimpiar={onClearFilters} />
            : !productos.length ? (
              <Vacio icono={Package} titulo="Aún no publicas repuestos" accion={<button type="button" className="vp-boton" onClick={onAddProduct}><Plus size={18} aria-hidden="true" /> Publicar el primero</button>}>
                Con una foto, el precio y cuántos tienes ya puedes vender.
              </Vacio>
            ) : (
              <>
                {grupos.map((grupo) => (
                  <section className="vr-grupo" key={grupo.id} aria-label={grupo.nombre}>
                    {grupo.nombre && <header className="vp-subtitulo"><h3>{grupo.nombre}</h3><small>{plural(grupo.productos.length, 'repuesto', 'repuestos')}</small></header>}
                    <div className="vp-lista is-doble">
                      {grupo.productos.map((p) => (
                        <CatalogCard
                          key={p.id}
                          product={p}
                          questionCount={questionCountForProduct(p)}
                          onSelectProduct={onSelectProduct}
                          onOpenQuestions={(item) => onOpenQuestionsForProduct(item.id)}
                          onToggleTop={onToggleTop}
                          isUpdatingTop={updatingTopProductId === p.id}
                          onTogglePause={onTogglePause}
                          isUpdatingPause={updatingPauseProductId === p.id}
                          onDelete={setPorEliminar}
                          isDeleting={deletingProductId === p.id}
                        />
                      ))}
                    </div>
                  </section>
                ))}
                {catalogTotalElements > POR_PAGINA[0] && (
                  <PaginationBar
                    currentPage={catalogPage + 1}
                    totalPages={catalogTotalPages}
                    onPageChange={(pagina) => { setCatalogPage(pagina - 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                    rangeStart={catalogPage * catalogPageSize + 1}
                    rangeEnd={Math.min((catalogPage + 1) * catalogPageSize, catalogTotalElements)}
                    totalItems={catalogTotalElements}
                    itemLabel="repuestos"
                    itemsPerPage={catalogPageSize}
                    onItemsPerPageChange={onPageSizeChange}
                    perPageOptions={POR_PAGINA}
                  />
                )}
              </>
            )}

      <div className="vr-atajos">
        <Aviso icono={Boxes} titulo="¿Tienes muchos repuestos?" accion={panel.candado
          ? <button type="button" className="vp-enlace" onClick={panel.onClick}>Ir al panel <Candado clave="panel.acceso" /></button>
          : <a className="vp-enlace" href={inventoryPanelUrl} target="_blank" rel="noreferrer">Ir al panel <ArrowUpRight size={16} aria-hidden="true" /></a>}>
          Súbelos o cámbialos todos juntos en el Panel de inventario.
        </Aviso>
        <Aviso tono="ambar" icono={Trophy} titulo="Destaca los que más vendes">
          Aparecen primero durante 30 días. {promocionados > 0 ? `Tu tienda puede tener hasta ${promocionados} a la vez. ` : ''}Está en «Más opciones» de cada repuesto.
        </Aviso>
      </div>

      <ConfirmDialog
        isOpen={Boolean(porEliminar)}
        title="¿Eliminar este repuesto?"
        message={`«${porEliminar?.nombrePublicado || porEliminar?.repuestoNombre || porEliminar?.nombre || 'Este repuesto'}» dejará de aparecer en tu catálogo y en las búsquedas. Los pedidos y cotizaciones anteriores se conservan. Si solo quieres esconderlo un tiempo, páusalo.`}
        confirmLabel="Sí, eliminar"
        onConfirm={() => { onDeleteProduct(porEliminar); setPorEliminar(null); }}
        onCancel={() => setPorEliminar(null)}
      />
    </VistaPerfil>
  );
}
