import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, Check, ImagePlus, Info, ListChecks, Loader2, PackagePlus, Plus, Search, Trash2, X } from 'lucide-react';
import CommissionSummaryCard from './CommissionSummaryCard';
import SearchableDropdown from './SearchableDropdown';
import {
  createSellerInventoryProductApi,
  getPartBrandsApi,
  getPartCategoriesApi,
  getInventoryVehicleCatalogsApi,
  getPartSubcategoriesApi,
  getVehicleBrandsApi,
  getVehicleModelsApi,
  getVehicleMotorsApi,
  getVehicleVersionsApi,
  resolveMediaUrl,
  toMediaPath,
  updateSellerInventoryProductApi,
} from '../services/api';
import { compressImageFile } from '../utils/imageCompression';
import { PRODUCT_WARRANTY_MAX, PRODUCT_WARRANTY_OTHER, resolveWarranty, useWarrantyOptions, warrantyToForm } from '../utils/productWarranty';
import { isPreOwned, SELLER_PRE_OWNED_NOTICE, toProductCondition, usePartConditions } from '../data/productConditions';
import { useParametro } from '../remoteConfig/hooks';
import { usePermisosTienda } from '../hooks/usePermisosTienda';
import { yaSeAvisoDelPlan } from '../utils/limitePlan';
import { situacionRepuesto } from '../utils/situacionRepuesto';
import Candado from './planes/Candado';
import Contador from './planes/Contador';
import { Aviso, HojaVista, Palabra } from './vista';
import '../styles/product-condition.css';
import '../styles/vista-repuestos.css';

// Tope de la pantalla, igual que en la app; el del mantenedor (`inventario.fotos.maximo`) manda si es menor.
const FOTOS_EN_PANTALLA = 8;
const CURRENT_YEAR = new Date().getFullYear() + 2;
const YEARS = Array.from({ length: CURRENT_YEAR - 1990 + 1 }, (_, index) => CURRENT_YEAR - index);

const emptyCompatibility = () => ({ brandId: '', brand: '', model: '', yearFrom: '', yearTo: '', motor: '', oem: '', vehicleCatalogIds: [] });

function parseCompatibilitiesFromProduct(product) {
  if (!product) return [emptyCompatibility()];

  if (product.compatibilityGroupsJson) {
    try {
      const groups = typeof product.compatibilityGroupsJson === 'string'
        ? JSON.parse(product.compatibilityGroupsJson)
        : product.compatibilityGroupsJson;
      if (Array.isArray(groups) && groups.length > 0) {
        return groups.map((g) => ({
          ...emptyCompatibility(),
          brandId: g.brandId ? String(g.brandId) : '',
          brand: g.marca || g.brand || '',
          model: g.modelo || g.model || '',
          yearFrom: g.anioDesde != null ? String(g.anioDesde) : g.yearFrom != null ? String(g.yearFrom) : '',
          yearTo: g.anioHasta != null ? String(g.anioHasta) : g.yearTo != null ? String(g.yearTo) : '',
          motor: g.motor || g.engine || '',
          oem: g.referenciaOem || g.oem || g.oemReference || '',
          vehicleCatalogIds: Array.isArray(g.vehiculoCatalogoIds)
            ? g.vehiculoCatalogoIds.map(String)
            : Array.isArray(g.vehicleCatalogIds)
              ? g.vehicleCatalogIds.map(String)
              : [],
        }));
      }
    } catch {
      // Fallback
    }
  }

  if (Array.isArray(product.compatibilityGroups) && product.compatibilityGroups.length > 0) {
    return product.compatibilityGroups.map((g) => ({
      ...emptyCompatibility(),
      brandId: g.brandId ? String(g.brandId) : '',
      brand: g.marca || g.brand || '',
      model: g.modelo || g.model || '',
      yearFrom: g.anioDesde != null ? String(g.anioDesde) : g.yearFrom != null ? String(g.yearFrom) : '',
      yearTo: g.anioHasta != null ? String(g.anioHasta) : g.yearTo != null ? String(g.yearTo) : '',
      motor: g.motor || g.engine || '',
      oem: g.referenciaOem || g.oem || g.oemReference || '',
      vehicleCatalogIds: Array.isArray(g.vehiculoCatalogoIds)
        ? g.vehiculoCatalogoIds.map(String)
        : Array.isArray(g.vehicleCatalogIds)
          ? g.vehicleCatalogIds.map(String)
          : [],
    }));
  }

  if (Array.isArray(product.compatibilidad) && product.compatibilidad.length > 0) {
    return product.compatibilidad.map((c) => ({
      ...emptyCompatibility(),
      brand: c.marca || c.brand || '',
      model: c.modelo || c.model || '',
      yearFrom: c.anioInicio != null ? String(c.anioInicio) : c.anioDesde != null ? String(c.anioDesde) : '',
      yearTo: c.anioFin != null ? String(c.anioFin) : c.anioHasta != null ? String(c.anioHasta) : '',
      motor: c.motor || '',
      oem: product.referenciaOem || product.oemCode || '',
      vehicleCatalogIds: Array.isArray(c.vehiculoCatalogoIds)
        ? c.vehiculoCatalogoIds.map(String)
        : Array.isArray(c.vehicleCatalogIds)
          ? c.vehicleCatalogIds.map(String)
          : [],
    }));
  }

  if (product.compatibilidadMarca || product.compatibilidadModelo) {
    return [{
      ...emptyCompatibility(),
      brand: product.compatibilidadMarca || '',
      model: product.compatibilidadModelo || '',
      yearFrom: product.anioDesde != null ? String(product.anioDesde) : '',
      yearTo: product.anioHasta != null ? String(product.anioHasta) : '',
      motor: product.motor || '',
      oem: product.referenciaOem || '',
      vehicleCatalogIds: (product.vehiculoCatalogoIds || []).map(String),
    }];
  }

  return [emptyCompatibility()];
}

/**
 * La app guarda cada compatibilidad solo con sus versiones del catalogo (vehiculoCatalogoIds), sin
 * marca, modelo ni años en texto. Sin completarlas, el Market las mostraba como tarjetas vacias:
 * el vendedor las llenaba creyendo agregar otra y, al guardar, pisaba la que existia. Se completan
 * desde las filas del catalogo: la marca y el modelo mas repetidos y el rango de años que cubren.
 */
function completarDesdeCatalogo(compatibility, filasPorId) {
  const filas = (compatibility.vehicleCatalogIds || []).map((id) => filasPorId.get(String(id))).filter(Boolean);
  if (!filas.length) return compatibility;
  const masRepetido = (valores) => {
    const conteo = new Map();
    valores.filter(Boolean).forEach((valor) => conteo.set(valor, (conteo.get(valor) || 0) + 1));
    return [...conteo.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '';
  };
  const brand = masRepetido(filas.map((fila) => fila.marca));
  const delaMarca = filas.filter((fila) => fila.marca === brand);
  const desde = delaMarca.map((fila) => fila.anioDesde).filter(Number.isFinite);
  const hasta = delaMarca.map((fila) => fila.anioHasta).filter(Number.isFinite);
  return {
    ...compatibility,
    brand,
    model: masRepetido(delaMarca.map((fila) => fila.modelo)),
    yearFrom: compatibility.yearFrom || (desde.length ? String(Math.min(...desde)) : ''),
    yearTo: compatibility.yearTo || (hasta.length ? String(Math.min(Math.max(...hasta), CURRENT_YEAR)) : ''),
  };
}

const baseForm = (product = null) => ({
  name: product?.nombrePublicado || product?.repuestoNombre || product?.nombre || '',
  sku: product?.skuProveedor || product?.sku || product?.codigoSKU || '',
  category: product?.categoria || product?.categoriaNombre || product?.category || '',
  subcategory: product?.subcategoria || '',
  partBrand: product?.marcaRepuesto || product?.marca || product?.productBrand || '',
  pricingMode: product?.pricingMode || 'SHOW_PRICE',
  price: product?.precio ?? '',
  stock: product?.stock ?? '1',
  requiresChassis: Boolean(product?.requiereChasis),
  isUniversal: Boolean(product?.esUniversal),
  // Al crear nace sin responder: es la primera pregunta del formulario.
  condition: product ? (toProductCondition(product.condicion) || 'ORIGINAL') : '',
  ...warrantyToForm(product?.garantia),
  description: product?.descripcion || '',
  compatibilities: parseCompatibilitiesFromProduct(product),
});

/**
 * `prefill` (solo al crear): datos que ya se conocen, por ejemplo el vehículo y la categoría de una subasta,
 * para que la tienda no los repita.
 */
const initialForm = (product = null, prefill = null) => {
  const form = baseForm(product);
  if (product || !prefill) return form;
  if (prefill.name) form.name = prefill.name;
  if (prefill.category) form.category = prefill.category;
  if (prefill.brand) {
    form.compatibilities = [{
      ...emptyCompatibility(),
      brand: prefill.brand,
      model: prefill.model || '',
      yearFrom: prefill.year ? String(prefill.year) : '',
      yearTo: prefill.year ? String(prefill.year) : '',
    }];
  }
  return form;
};

/** Obligatorios en el orden del formulario: al registrar con algo pendiente se lleva al primero que falta. */
const REQUIRED_FIELD_ORDER = ['condition', 'name', 'sku', 'category', 'partBrand', 'price', 'stock', 'warranty'];
const FIELD_LABELS = { condition: 'condición', name: 'nombre', sku: 'código', category: 'categoría', partBrand: 'marca', price: 'precio', stock: 'cuántos tienes', warranty: 'garantía' };
const FIELD_MESSAGES = {
  condition: 'Elige si es nuevo o usado.',
  name: 'Escribe el nombre del repuesto.',
  sku: 'Escribe un código para reconocerlo.',
  category: 'Selecciona una categoría.',
  partBrand: 'Selecciona o escribe la marca del repuesto.',
  price: 'Escribe el precio o elige «Que me pidan el precio».',
  stock: 'Dinos cuántos tienes.',
  warranty: 'Selecciona la garantía.',
};

function missingProductFields(form, { isEditing = false } = {}) {
  const quoteOnly = form.pricingMode === 'QUOTE_ONLY';
  const solved = {
    condition: Boolean(form.condition),
    name: Boolean(form.name.trim()),
    sku: Boolean(form.sku.trim()),
    category: Boolean(form.category.trim()),
    partBrand: Boolean(form.partBrand.trim()),
    price: quoteOnly || form.price !== '',
    stock: form.stock !== '',
    warranty: isEditing || Boolean(resolveWarranty(form.warranty, form.warrantyOther)),
  };
  return REQUIRED_FIELD_ORDER.filter((key) => !solved[key]);
}

/** Los pasos del formulario y los campos obligatorios de cada uno. */
const PASOS = [
  { id: 'que', corto: 'Qué es', titulo: '¿Qué repuesto es?', campos: ['condition', 'name', 'sku', 'category', 'partBrand'] },
  { id: 'venta', corto: 'Precio', titulo: '¿A cuánto lo vendes y cuántos tienes?', campos: ['price', 'stock', 'warranty'] },
  { id: 'fotos', corto: 'Fotos', titulo: 'Fotos y descripción', campos: [] },
  { id: 'autos', corto: 'Autos', titulo: '¿Para qué autos sirve?', campos: [] },
];
const pasoDe = (campo) => PASOS.findIndex((paso) => paso.campos.includes(campo));

function Campo({ label, opcional, children, field, error, nota }) {
  return (
    <label className={`vp-campo vr-campo${error ? ' is-mal' : ''}`} data-field={field}>
      <span>{label}{opcional && <em>Opcional</em>}</span>
      {children}
      {nota && <small>{nota}</small>}
      {error && <small className="is-mal" role="alert">{error}</small>}
    </label>
  );
}

/** Dos o más opciones grandes, con su explicación. `opciones`: { valor, texto, nota }. */
/** `alTocar` de una opción: el plan de la tienda no trae `clave` y se abre su ventana en vez de elegirla. */
function Opciones({ etiqueta, valor, opciones, onElegir, error, field }) {
  return (
    <div className="vr-opcion-grupo" data-field={field}>
      <div className={`vr-elige ${error ? 'is-mal' : ''}`} role="radiogroup" aria-label={etiqueta}>
        {opciones.map((o) => (
          <button key={String(o.valor)} type="button" role="radio" aria-checked={valor === o.valor} onClick={o.alTocar || (() => onElegir(o.valor))}>
            <i aria-hidden="true">{valor === o.valor && <Check size={13} strokeWidth={3.5} />}</i>
            <span><strong>{o.texto} {o.alTocar && <Candado clave={o.clave} />}</strong>{o.nota && <small>{o.nota}</small>}</span>
          </button>
        ))}
      </div>
      {error && <small className="vr-mal" role="alert">{error}</small>}
    </div>
  );
}

export default function NewCatalogProductModal({ sellerId, product = null, prefill = null, onClose, onCreated, isFounder = false }) {
  // Garantias de la lista `GARANTIA_PRODUCTO` del mantenedor (o las de siempre sin bootstrap).
  const warrantyOptions = useWarrantyOptions();
  // Publicar sin precio o exigir el chasis obliga a cotizar: las dos necesitan el mismo permiso.
  const { conCandado, conCupo } = usePermisosTienda();
  const cotizar = conCandado('cotizaciones.usar');
  const cerradaDe = (yaEsta) => (cotizar.candado && !yaEsta ? { alTocar: cotizar.onClick, clave: 'cotizaciones.usar' } : null);
  const [form, setForm] = useState(() => initialForm(product, prefill));
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [partBrands, setPartBrands] = useState([]);
  const [vehicleBrands, setVehicleBrands] = useState([]);
  const [modelOptions, setModelOptions] = useState({});
  const [versionOptions, setVersionOptions] = useState({});
  const [motorOptions, setMotorOptions] = useState({});
  const [versionsModalIndex, setVersionsModalIndex] = useState(null);
  const [versionSearch, setVersionSearch] = useState('');
  const [versionModalError, setVersionModalError] = useState(null);
  const [isCustomPartBrand, setIsCustomPartBrand] = useState(false);
  const isEditing = Boolean(product?.id);
  const [existingPhotos, setExistingPhotos] = useState([]);
  const [files, setFiles] = useState([]);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [paso, setPaso] = useState(() => Math.max(0, PASOS.findIndex((item) => item.id === product?.pasoInicial)));
  const formId = useId();

  useEffect(() => {
    Promise.all([getPartCategoriesApi(), getPartBrandsApi(), getVehicleBrandsApi()])
      .then(async ([categoryData, partBrandData, vehicleBrandData]) => {
        const categoryItems = Array.isArray(categoryData) ? categoryData : [];
        const brandItems = Array.isArray(partBrandData) ? partBrandData : [];
        const vehicleBrandItems = Array.isArray(vehicleBrandData) ? vehicleBrandData : [];
        setCategories(categoryItems);
        setPartBrands(brandItems);
        setVehicleBrands(vehicleBrandItems);
        const categoryName = product?.categoria || prefill?.category;
        if (categoryName) {
          const selectedCategory = categoryItems.find((item) => item.nombre === categoryName);
          if (selectedCategory?.id) {
            const [subcategoryItems, filteredBrands] = await Promise.all([getPartSubcategoriesApi(selectedCategory.id), getPartBrandsApi(categoryName)]);
            setSubcategories(Array.isArray(subcategoryItems) ? subcategoryItems : []);
            if (Array.isArray(filteredBrands)) setPartBrands(filteredBrands);
          }
        }
      })
      .catch(() => setError('No se pudieron cargar todos los catálogos. Puedes completar los datos manualmente.'));
  }, []);

  // El formulario se arma UNA vez por repuesto. Antes este efecto tambien dependia de las marcas
  // de vehiculo y, al llegar el catalogo, reiniciaba el formulario: se perdia lo que el vendedor
  // ya hubiera agregado o editado.
  useEffect(() => {
    setForm(initialForm(product, prefill));
    setFiles([]);
    const existing = [];
    if (product?.imageUrls && Array.isArray(product.imageUrls)) {
      product.imageUrls.forEach((url) => { if (url) existing.push(url); });
    } else if (product?.imagenUrl || product?.imageUrl) {
      existing.push(product.imagenUrl || product.imageUrl);
    }
    setExistingPhotos(existing);
    setIsCustomPartBrand(false);

    // Compatibilidades guardadas desde la app (solo versiones): se completan con el catalogo.
    const sinTexto = parseCompatibilitiesFromProduct(product)
      .filter((item) => !item.brand && (item.vehicleCatalogIds || []).length);
    const ids = [...new Set(sinTexto.flatMap((item) => item.vehicleCatalogIds))];
    if (!ids.length) return undefined;
    let vigente = true;
    getInventoryVehicleCatalogsApi(ids)
      .then((filas) => {
        if (!vigente || !Array.isArray(filas)) return;
        const filasPorId = new Map(filas.map((fila) => [String(fila.id), fila]));
        setForm((previous) => ({
          ...previous,
          compatibilities: previous.compatibilities.map((item) => (item.brand ? item : completarDesdeCatalogo(item, filasPorId))),
        }));
      })
      .catch(() => undefined);
    return () => { vigente = false; };
  }, [product]);

  // Con el catalogo de marcas a mano, cada compatibilidad conocida por nombre recibe su id (para
  // el selector y los modelos) sin tocar nada mas del formulario.
  useEffect(() => {
    if (!vehicleBrands.length) return;
    setForm((previous) => {
      let cambio = false;
      const compatibilities = previous.compatibilities.map((item) => {
        if (item.brandId || !item.brand) return item;
        const matched = vehicleBrands.find((brand) => brand.nombre?.trim().toLowerCase() === item.brand.trim().toLowerCase());
        if (!matched) return item;
        cambio = true;
        return { ...item, brandId: String(matched.id), brand: matched.nombre };
      });
      return cambio ? { ...previous, compatibilities } : previous;
    });
  }, [vehicleBrands, form.compatibilities]);

  // Modelos de cada marca elegida, una vez por marca.
  useEffect(() => {
    const marcas = [...new Set(form.compatibilities.map((item) => item.brandId).filter(Boolean))];
    marcas.filter((brandId) => !modelOptions[brandId]).forEach((brandId) => {
      setModelOptions((previous) => ({ ...previous, [brandId]: previous[brandId] || [] }));
      getVehicleModelsApi(brandId)
        .then((models) => setModelOptions((previous) => ({ ...previous, [brandId]: Array.isArray(models) ? models : [] })))
        .catch(() => undefined);
    });
  }, [form.compatibilities]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => files.forEach(({ preview }) => URL.revokeObjectURL(preview)), [files]);

  const hasQuoteOnly = form.pricingMode === 'QUOTE_ONLY';
  const resolvedWarranty = resolveWarranty(form.warranty, form.warrantyOther);
  // La garantia es obligatoria al crear; un producto antiguo se puede editar sin ella.
  const partConditions = usePartConditions();
  const missingFields = useMemo(() => missingProductFields(form, { isEditing }), [form, isEditing]);
  const canSave = missingFields.length === 0;
  // Campos marcados en rojo tras tocar "Registrar" con algo pendiente. Se apagan solos al completarlos.
  const [fieldErrors, setFieldErrors] = useState({});
  const formRef = useRef(null);
  useEffect(() => {
    setFieldErrors((current) => {
      const keys = Object.keys(current);
      if (!keys.length) return current;
      const still = keys.filter((key) => missingFields.includes(key));
      return still.length === keys.length ? current : Object.fromEntries(still.map((key) => [key, current[key]]));
    });
    // Con todo completo, el aviso "Falta completar…" de arriba también se va.
    if (missingFields.length === 0) setError((current) => (current?.startsWith('Falta completar') ? null : current));
  }, [missingFields]);

  const update = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));
  const changeCategory = async (category) => {
    const categoryName = String(category);
    const selectedCategory = categories.find((item) => item.nombre === categoryName);
    setForm((previous) => ({ ...previous, category: categoryName, subcategory: '', partBrand: '' }));
    setIsCustomPartBrand(false);
    setSubcategories([]);
    if (!selectedCategory?.id) return;
    try {
      const [items, brands] = await Promise.all([
        getPartSubcategoriesApi(selectedCategory.id),
        getPartBrandsApi(categoryName),
      ]);
      setSubcategories(Array.isArray(items) ? items : []);
      if (Array.isArray(brands)) setPartBrands(brands);
    } catch {
      setSubcategories([]);
    }
  };
  // "+ Agregar" suma una tarjeta al final y lleva la vista a ella, como en la app: sin el
  // desplazamiento la nueva quedaba fuera de pantalla y parecia que no habia pasado nada.
  const compatibilityRefs = useRef([]);
  const scrollToCompatibilityRef = useRef(null);
  const addCompatibility = () => {
    setForm((previous) => {
      scrollToCompatibilityRef.current = previous.compatibilities.length;
      return { ...previous, compatibilities: [...previous.compatibilities, emptyCompatibility()] };
    });
  };
  useEffect(() => {
    const index = scrollToCompatibilityRef.current;
    if (index === null) return;
    const card = compatibilityRefs.current[index];
    if (!card) return;
    scrollToCompatibilityRef.current = null;
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    card.querySelector('input, button:not([aria-label="Eliminar compatibilidad"])')?.focus({ preventScroll: true });
  }, [form.compatibilities.length]);

  const updateCompatibility = (index, patch) => {
    setForm((previous) => ({
      ...previous,
      compatibilities: previous.compatibilities.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item),
    }));
  };

  const changeVehicleBrand = async (index, brandId) => {
    const selected = vehicleBrands.find((brand) => String(brand.id) === brandId);
    updateCompatibility(index, { brandId, brand: selected?.nombre || '', model: '', vehicleCatalogIds: [] });
    if (!brandId || modelOptions[brandId]) return;
    try {
      const models = await getVehicleModelsApi(brandId);
      setModelOptions((previous) => ({ ...previous, [brandId]: Array.isArray(models) ? models : [] }));
    } catch {
      setModelOptions((previous) => ({ ...previous, [brandId]: [] }));
    }
  };

  const openVersions = async (index) => {
    const compatibility = form.compatibilities[index];
    if (!compatibility.brand || !compatibility.model) {
      setError('Primero selecciona la marca y el modelo del vehículo para ver las versiones disponibles.');
      return;
    }
    setError(null);
    setVersionModalError(null);
    setVersionSearch('');
    setVersionsModalIndex(index);
    const key = `${compatibility.brand}|${compatibility.model}|${compatibility.yearFrom}|${compatibility.yearTo}`;
    if (versionOptions[key]) return;
    try {
      const versions = await getVehicleVersionsApi({ marca: compatibility.brand, modelo: compatibility.model, anioDesde: compatibility.yearFrom, anioHasta: compatibility.yearTo });
      setVersionOptions((previous) => ({ ...previous, [key]: Array.isArray(versions) ? versions : [] }));
    } catch {
      setVersionModalError('No pudimos cargar las versiones disponibles. Inténtalo nuevamente.');
    }
  };

  const loadMotorsForCompatibility = async (brand, model, yearFrom, yearTo) => {
    if (!brand || !model) return;
    const key = `${brand}|${model}|${yearFrom || ''}|${yearTo || ''}`;
    if (motorOptions[key]) return;
    try {
      const motors = await getVehicleMotorsApi({ marca: brand, modelo: model, anioDesde: yearFrom, anioHasta: yearTo });
      setMotorOptions((prev) => ({ ...prev, [key]: Array.isArray(motors) ? motors : [] }));
    } catch {
      setMotorOptions((prev) => ({ ...prev, [key]: [] }));
    }
  };

  useEffect(() => {
    form.compatibilities.forEach((c) => {
      if (c.brand && c.model) {
        loadMotorsForCompatibility(c.brand, c.model, c.yearFrom, c.yearTo);
      }
    });
  }, [form.compatibilities]);

  const maximoFotos = Math.min(FOTOS_EN_PANTALLA, Number(useParametro('inventario.fotos.maximo', FOTOS_EN_PANTALLA)) || FOTOS_EN_PANTALLA);
  const totalPhotosCount = existingPhotos.length + files.length;

  const handleFiles = (event) => {
    const incoming = Array.from(event.target.files || []).filter((file) => file.type.startsWith('image/'));
    const allowed = incoming.slice(0, maximoFotos - totalPhotosCount).map((file) => ({ file, preview: URL.createObjectURL(file) }));
    setFiles((previous) => [...previous, ...allowed]);
    event.target.value = '';
  };

  const removeFile = (index) => setFiles((previous) => {
    URL.revokeObjectURL(previous[index].preview);
    return previous.filter((_, itemIndex) => itemIndex !== index);
  });

  const removeExistingPhoto = (index) => {
    setExistingPhotos((previous) => previous.filter((_, itemIndex) => itemIndex !== index));
  };

  // Va al paso del primer campo que falta, lo muestra y lo deja listo para escribir.
  const enfocarRef = useRef(null);
  const marcarFaltantes = (faltan) => {
    setFieldErrors(Object.fromEntries(faltan.map((key) => [key, FIELD_MESSAGES[key]])));
    setError(`Falta completar: ${faltan.map((key) => FIELD_LABELS[key]).join(', ')}.`);
    enfocarRef.current = faltan[0];
    setPaso(pasoDe(faltan[0]));
  };
  useEffect(() => {
    const campo = enfocarRef.current && formRef.current?.querySelector(`[data-field="${enfocarRef.current}"]`);
    enfocarRef.current = null;
    if (!campo) return;
    campo.scrollIntoView({ behavior: 'smooth', block: 'center' });
    campo.querySelector('input:not([disabled]), textarea, button')?.focus({ preventScroll: true });
  }, [paso, fieldErrors]);

  const irAPaso = (indice) => {
    setPaso(indice);
    formRef.current?.parentElement?.scrollTo({ top: 0 });
  };
  const ultimo = paso === PASOS.length - 1;
  const siguiente = () => {
    const faltan = missingFields.filter((key) => PASOS[paso].campos.includes(key));
    if (faltan.length) { marcarFaltantes(faltan); return; }
    setError(null);
    irAPaso(paso + 1);
  };

  const submit = (event) => {
    event.preventDefault();
    // Al crear, Enter avanza de paso; publica solo desde el último.
    if (!isEditing && !ultimo) { siguiente(); return; }
    if (!canSave) {
      // El botón no se bloquea: marca en rojo lo que falta y lleva al primer campo, así no hay que buscarlo.
      marcarFaltantes(missingFields);
      return;
    }
    // Ocupa un cupo el que se empieza a vender, o el agotado que vuelve a tener unidades; en pausa, no.
    const antes = product && isEditing ? situacionRepuesto(product) : 'out';
    if (antes !== 'out' || !(Number(form.stock) > 0)) { guardar(); return; }
    conCupo('productos.max', { titulo: isEditing ? 'Volver a tener stock' : 'Publicar este repuesto', boton: isEditing ? 'Guardar' : 'Publicar', seguir: guardar });
  };

  const guardar = async () => {
    setSaving(true);
    setError(null);
    // Un repuesto universal no declara vehiculos: la Specification del backend lo rescata
    // con su `OR esUniversal`, y dejarle compatibilidad cargada lo haria aparecer DOS veces
    // en la busqueda por patente (por universal y por el cruce relacional).
    const primary = form.isUniversal ? emptyCompatibility() : (form.compatibilities[0] || emptyCompatibility());
    // Una tarjeta sin versiones elegidas cubre TODAS las versiones de ese modelo en esos anios,
    // igual que en la app (useCreateProductScreen). Antes se mandaba vacia: el backend solo
    // traduce a versiones el texto de la PRIMERA tarjeta (y solo si ninguna trae versiones), asi
    // que las demas se perdian sin aviso y el producto no aparecia al buscar por patente.
    const resolvedVersionIds = {};
    if (!form.isUniversal) {
      for (const item of form.compatibilities) {
        if ((item.vehicleCatalogIds || []).length || !item.brand || !item.model || !item.yearFrom) continue;
        const key = `${item.brand}|${item.model}|${item.yearFrom}|${item.yearTo}`;
        let list = versionOptions[key];
        if (!list) {
          list = await getVehicleVersionsApi({ marca: item.brand, modelo: item.model, anioDesde: item.yearFrom, anioHasta: item.yearTo })
            .catch(() => []);
          if (Array.isArray(list)) setVersionOptions((previous) => ({ ...previous, [key]: list }));
        }
        const ids = (Array.isArray(list) ? list : []).map((version) => Number(version.id)).filter(Number.isFinite);
        if (!ids.length) {
          setSaving(false);
          setError(`No encontramos versiones de ${item.brand} ${item.model} para ${item.yearFrom}${item.yearTo ? `–${item.yearTo}` : ''} en el catálogo. Revisa los años o elige las versiones a mano.`);
          return;
        }
        resolvedVersionIds[key] = ids;
      }
    }
    const compatibilityGroups = form.isUniversal ? [] : form.compatibilities
      // Una tarjeta con versiones pero sin texto tambien es una compatibilidad: descartarla borraba
      // al guardar las que se cargaron desde la app.
      .filter((item) => item.brand || item.model || item.yearFrom || item.yearTo || item.motor || item.oem || (item.vehicleCatalogIds || []).length)
      .map((item) => {
        const key = `${item.brand}|${item.model}|${item.yearFrom}|${item.yearTo}`;
        const available = versionOptions[key] || [];
        const selectedNames = (item.vehicleCatalogIds || [])
          .map((id) => available.find((v) => String(v.id) === String(id))?.nombre)
          .filter(Boolean);
        const versionLabel = selectedNames.length > 0
          ? selectedNames.join(', ')
          : (item.version || (item.vehicleCatalogIds?.length ? `${item.vehicleCatalogIds.length} versiones` : ''));

        return {
          marca: item.brand,
          modelo: item.model,
          anioDesde: item.yearFrom ? Number(item.yearFrom) : null,
          anioHasta: item.yearTo ? Number(item.yearTo) : null,
          motor: item.motor,
          referenciaOem: item.oem,
          version: versionLabel,
          versionLabels: selectedNames,
          vehiculoCatalogoIds: ((item.vehicleCatalogIds?.length ? item.vehicleCatalogIds : resolvedVersionIds[key]) || [])
            .map(Number).filter(Number.isFinite),
        };
      });
    const payload = new FormData();
    const append = (key, value) => payload.append(key, String(value ?? ''));
    append('skuProveedor', form.sku.trim().toUpperCase());
    append('nombrePublicado', form.name.trim());
    append('categoria', form.category.trim());
    append('subcategoria', form.subcategory.trim());
    const selectedSubcategory = subcategories.find((item) => item.nombre === form.subcategory);
    if (selectedSubcategory?.id) append('subcategoriaId', selectedSubcategory.id);
    append('marcaRepuesto', form.partBrand.trim());
    append('referenciaOem', primary.oem);
    append('compatibilidadMarca', primary.brand);
    append('compatibilidadModelo', primary.model);
    append('anioDesde', primary.yearFrom);
    append('anioHasta', primary.yearTo || primary.yearFrom);
    append('motor', primary.motor);
    append('compatibilityGroupsJson', JSON.stringify(compatibilityGroups));
    append('pricingMode', form.pricingMode);
    append('precio', hasQuoteOnly ? 0 : form.price);
    append('stock', form.stock);
    append('descripcion', form.description.trim());
    append('condicion', form.condition);
    if (resolvedWarranty) append('garantia', resolvedWarranty);
    append('requiereChasis', form.requiresChassis);
    append('esUniversal', form.isUniversal);
    append('activo', true);
    compatibilityGroups.flatMap((group) => group.vehiculoCatalogoIds).forEach((id) => payload.append('vehiculoCatalogoIds', id));
    // `existingPhotos` le dice al backend cuales de las fotos ya guardadas sobreviven.
    // Sin este campo `reemplazarImagenes()` cae al modo antiguo (todo-o-nada) y basta
    // con subir una foto nueva para que borre de R2 las anteriores. Por eso al editar se
    // manda SIEMPRE, y con la lista vacia se manda una cadena vacia como marca explicita
    // de "no conservar ninguna": un campo ausente y un campo vacio significan cosas
    // distintas y el backend las distingue.
    //
    // Van como ruta relativa (`toMediaPath`) porque asi las arma el backend: si se
    // reenvia la URL absoluta que se ve en pantalla, la comparacion no calza y la foto
    // se borra igual.
    if (isEditing) {
      const keptPaths = existingPhotos.map(toMediaPath).filter(Boolean);
      if (keptPaths.length > 0) {
        keptPaths.forEach((url) => payload.append('existingPhotos', url));
      } else {
        payload.append('existingPhotos', '');
      }
    }
    const fotosComprimidas = await Promise.all(files.map(({ file }) => compressImageFile(file)));
    fotosComprimidas.forEach((file) => payload.append('imagenes', file));

    try {
      const savedProduct = isEditing
        ? await updateSellerInventoryProductApi(sellerId, product.id, payload)
        : await createSellerInventoryProductApi(sellerId, payload);
      onCreated(savedProduct);
      onClose();
    } catch (requestError) {
      if (!yaSeAvisoDelPlan(requestError)) setError(requestError.message || 'No se pudo guardar el repuesto.');
    } finally {
      setSaving(false);
    }
  };

  const versionesDe = versionsModalIndex === null ? null : form.compatibilities[versionsModalIndex];
  const versiones = versionesDe ? versionOptions[`${versionesDe.brand}|${versionesDe.model}|${versionesDe.yearFrom}|${versionesDe.yearTo}`] || [] : [];
  const buscada = versionSearch.trim().toLocaleLowerCase('es');
  const versionesVisibles = versiones.filter((version) => version.nombre.toLocaleLowerCase('es').includes(buscada));
  const elegidas = versionesDe?.vehicleCatalogIds || [];

  return (
    <>
      <HojaVista
        ancha
        fijo={saving}
        className="vr-repuesto-hoja"
        titulo={isEditing ? 'Editar repuesto' : 'Publicar un repuesto'}
        bajada={isEditing ? form.name || 'Cambia lo que necesites' : `Paso ${paso + 1} de ${PASOS.length}`}
        icono={<span className="vr-hoja-icono"><PackagePlus size={22} aria-hidden="true" /></span>}
        onCerrar={onClose}
        pie={(
          <>
            {paso > 0 && !isEditing
              ? <button type="button" className="vp-boton is-suave" onClick={() => irAPaso(paso - 1)} disabled={saving}><ArrowLeft size={17} aria-hidden="true" /> Atrás</button>
              : <button type="button" className="vp-boton is-suave" onClick={onClose} disabled={saving}>Cancelar</button>}
            <button type="submit" form={formId} className="vp-boton" disabled={saving}>
              {saving ? <><Loader2 size={17} className="spin-icon" /> Guardando…</>
                : isEditing ? <><Check size={17} aria-hidden="true" /> Guardar cambios</>
                  : ultimo ? <><Plus size={17} aria-hidden="true" /> Publicar repuesto</>
                    : <>Siguiente <ArrowRight size={17} aria-hidden="true" /></>}
            </button>
          </>
        )}
      >
        <form ref={formRef} id={formId} onSubmit={submit} className="vr-form" noValidate>
          {(isEditing || paso === 0) && <Contador clave="productos.max" chico />}
          <nav className="vr-pasos" aria-label="Pasos del formulario">
            {PASOS.map((item, i) => {
              const conError = item.campos.some((campo) => fieldErrors[campo]);
              const listo = item.campos.length > 0 && !item.campos.some((campo) => missingFields.includes(campo));
              return (
                <button key={item.id} type="button" className={conError ? 'is-mal' : listo ? 'is-listo' : ''} aria-current={paso === i ? 'step' : undefined} onClick={() => irAPaso(i)}>
                  <i aria-hidden="true">{listo && paso !== i ? <Check size={14} strokeWidth={3.5} /> : i + 1}</i> {item.corto}
                </button>
              );
            })}
          </nav>
          {error && <Aviso tono="rojo" icono={AlertTriangle}>{error}</Aviso>}
          <h4>{PASOS[paso].titulo}</h4>

          <section hidden={PASOS[paso].id !== 'que'}>
            <Opciones
              etiqueta="¿Es nuevo o usado?"
              field="condition"
              error={fieldErrors.condition}
              valor={form.condition}
              onElegir={(valor) => update('condition', valor)}
              opciones={partConditions.filter((option) => toProductCondition(option.value)).map((option) => ({ valor: option.value, texto: option.label, nota: option.hint }))}
            />
            {isPreOwned(form.condition) && <Aviso icono={Info}>{SELLER_PRE_OWNED_NOTICE}</Aviso>}
            <Campo label="Nombre del repuesto" field="name" error={fieldErrors.name}>
              <input value={form.name} onChange={(e) => update('name', e.target.value)} maxLength="120" placeholder="Ej. Pastillas de freno delanteras" required />
            </Campo>
            <div className="vp-campos">
              <Campo label="Categoría" field="category" error={fieldErrors.category}>
                <SearchableDropdown value={form.category} options={categories.map((item) => ({ value: item.nombre, label: item.nombre }))} placeholder="Elige o busca" onChange={changeCategory} allowCustom emptyText="No encontramos esa categoría." />
              </Campo>
              <Campo label="Subcategoría" opcional>
                <SearchableDropdown value={form.subcategory} options={subcategories.map((item) => ({ value: item.nombre, label: item.nombre }))} placeholder={!form.category ? 'Primero elige la categoría' : subcategories.length ? 'Elige una' : 'Esta categoría no tiene'} onChange={(subcategory) => update('subcategory', String(subcategory))} disabled={!form.category || !subcategories.length} emptyText="No hay subcategorías." />
              </Campo>
              <Campo label="Marca del repuesto" field="partBrand" error={fieldErrors.partBrand}>
                {isCustomPartBrand ? (
                  <div className="vr-junto">
                    <input autoFocus value={form.partBrand} maxLength="80" onChange={(event) => update('partBrand', event.target.value)} placeholder="Escribe la marca" required />
                    <button type="button" className="vp-boton is-suave" onClick={() => { setIsCustomPartBrand(false); update('partBrand', ''); }}>Ver marcas</button>
                  </div>
                ) : (
                  <SearchableDropdown value={form.partBrand} options={partBrands.map((item) => ({ value: item.nombre, label: item.nombre }))} placeholder="Elige o busca" onChange={(partBrand) => update('partBrand', String(partBrand))} emptyText="No encontramos esa marca." customOptionLabel="Otra: escribir la marca" onCustomOption={() => { setIsCustomPartBrand(true); update('partBrand', ''); }} />
                )}
              </Campo>
              <Campo label={<Palabra id="sku">Tu código</Palabra>} field="sku" error={fieldErrors.sku} nota="El que usas en tu tienda para reconocerlo.">
                <input value={form.sku} onChange={(e) => update('sku', e.target.value.replace(/\s+/g, '').toUpperCase().slice(0, 30))} maxLength="30" placeholder="Ej. PFD1234" required />
              </Campo>
            </div>
          </section>

          <section hidden={PASOS[paso].id !== 'venta'}>
            <Opciones
              etiqueta="Cómo se muestra el precio"
              valor={form.pricingMode}
              onElegir={(valor) => update('pricingMode', valor)}
              opciones={[
                { valor: 'SHOW_PRICE', texto: 'Mostrar el precio', nota: 'Pueden comprarlo de inmediato.' },
                { valor: 'QUOTE_ONLY', texto: 'Que me pidan el precio', nota: 'Te escriben y tú respondes.', ...cerradaDe(form.pricingMode === 'QUOTE_ONLY') },
              ]}
            />
            <div className="vp-campos">
              {!hasQuoteOnly && (
                <Campo label="Precio de venta" field="price" error={fieldErrors.price}>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    max="99999999"
                    value={form.price}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 8);
                      update('price', digits === '' ? '' : String(Math.min(Number(digits), 99999999)));
                    }}
                    placeholder="Ej. 25000"
                    required
                  />
                </Campo>
              )}
              <Campo label="¿Cuántos tienes?" field="stock" error={fieldErrors.stock}>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max="99999"
                  value={form.stock}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 5);
                    update('stock', digits === '' ? '' : String(Math.min(Number(digits), 99999)));
                  }}
                  required
                />
              </Campo>
            </div>
            {form.pricingMode === 'SHOW_PRICE' && (
              <CommissionSummaryCard
                basePrice={Number(form.price) || 0}
                isFounder={isFounder}
                onApplySuggested={(suggestedPrice) => update('price', String(Math.min(suggestedPrice, 99999999)))}
              />
            )}
            <p className="vr-pregunta"><Palabra id="chasis">¿Necesitas el número de chasis para saber si sirve?</Palabra></p>
            <Opciones
              etiqueta="¿Necesitas el número de chasis?"
              valor={form.requiresChassis}
              onElegir={(requiresChassis) => setForm((previous) => ({ ...previous, requiresChassis, pricingMode: requiresChassis ? 'QUOTE_ONLY' : previous.pricingMode }))}
              opciones={[{ valor: false, texto: 'No' }, { valor: true, texto: 'Sí', nota: 'El cliente te lo manda y te pide el precio.', ...cerradaDe(form.requiresChassis) }]}
            />
            <div className="vp-campos">
              <Campo label="Garantía" opcional={isEditing} field="warranty" error={form.warranty === PRODUCT_WARRANTY_OTHER ? undefined : fieldErrors.warranty}>
                <SearchableDropdown value={form.warranty} options={warrantyOptions} placeholder="Elige cuánto dura" onChange={(value) => setForm((previous) => ({ ...previous, warranty: value, warrantyOther: value === PRODUCT_WARRANTY_OTHER ? previous.warrantyOther : '' }))} />
              </Campo>
              {form.warranty === PRODUCT_WARRANTY_OTHER && (
                <Campo label="¿Cuál garantía?" field="warranty" error={fieldErrors.warranty}>
                  <input value={form.warrantyOther} maxLength={PRODUCT_WARRANTY_MAX} onChange={(e) => update('warrantyOther', e.target.value)} placeholder="Ej. 18 meses o 50.000 km" required={!isEditing} autoFocus />
                </Campo>
              )}
            </div>
          </section>

          <section hidden={PASOS[paso].id !== 'fotos'}>
            <p className="vr-nota">Hasta {maximoFotos} fotos. {totalPhotosCount === 0 && 'Si no agregas ninguna, se muestra la imagen genérica de RepuesTop.'}</p>
            <div className="vr-fotos">
              {existingPhotos.map((photoUrl, index) => (
                <div key={`existing-${photoUrl}-${index}`}>
                  <img src={resolveMediaUrl(photoUrl)} alt={`Foto ${index + 1}`} />
                  <button type="button" onClick={() => removeExistingPhoto(index)} aria-label={`Quitar la foto ${index + 1}`}><X size={16} /></button>
                </div>
              ))}
              {files.map(({ preview }, index) => (
                <div key={preview}>
                  <img src={preview} alt={`Foto nueva ${index + 1}`} />
                  <button type="button" onClick={() => removeFile(index)} aria-label={`Quitar la foto nueva ${index + 1}`}><X size={16} /></button>
                </div>
              ))}
              {totalPhotosCount < maximoFotos && (
                <label>
                  <ImagePlus size={26} aria-hidden="true" />
                  <span>Agregar fotos</span>
                  <small>{totalPhotosCount} de {maximoFotos}</small>
                  <input type="file" accept="image/*" multiple onChange={handleFiles} />
                </label>
              )}
            </div>
            <Campo label="Descripción" opcional nota={`${form.description.length} de 1000 letras`}>
              <textarea rows="4" maxLength="1000" value={form.description} onChange={(e) => update('description', e.target.value)} placeholder="Medidas, en qué estado está, qué incluye…" />
            </Campo>
          </section>

          <section hidden={PASOS[paso].id !== 'autos'}>
            <Opciones
              etiqueta="¿Sirve para cualquier auto?"
              valor={form.isUniversal}
              onElegir={(valor) => update('isUniversal', valor)}
              opciones={[
                { valor: false, texto: 'Solo para algunos autos', nota: 'Dinos cuáles y te encuentran por la patente.' },
                { valor: true, texto: 'Sirve para cualquiera', nota: 'Aceites, lubricantes, accesorios y parecidos.' },
              ]}
            />
            {form.isUniversal
              ? <Aviso icono={Info}>Saldrá en las búsquedas de todos los autos. Úsalo solo si de verdad le sirve a cualquiera.</Aviso>
              : form.compatibilities.map((compatibility, index) => (
                <div className="vr-auto" key={index} ref={(node) => { compatibilityRefs.current[index] = node; }}>
                  <header>
                    <strong>{[compatibility.brand, compatibility.model].filter(Boolean).join(' ') || `Auto ${index + 1}`}</strong>
                    {index > 0 && <button type="button" className="vp-enlace is-peligro" onClick={() => update('compatibilities', form.compatibilities.filter((_, itemIndex) => itemIndex !== index))} aria-label="Eliminar compatibilidad"><Trash2 size={16} aria-hidden="true" /> Quitar</button>}
                  </header>
                  <div className="vp-campos">
                    <Campo label="Marca del auto"><SearchableDropdown value={compatibility.brandId} options={vehicleBrands.map((brand) => ({ value: brand.id, label: brand.nombre }))} placeholder="Elige la marca" onChange={(brandId) => changeVehicleBrand(index, String(brandId))} emptyText="No encontramos esa marca." /></Campo>
                    <Campo label="Modelo"><SearchableDropdown value={compatibility.model} options={(modelOptions[compatibility.brandId] || []).map((model) => ({ value: model.nombre, label: model.nombre }))} placeholder={compatibility.brand ? 'Elige el modelo' : 'Primero elige la marca'} disabled={!compatibility.brand} onChange={(model) => updateCompatibility(index, { model: String(model), motor: '', vehicleCatalogIds: [] })} emptyText="No encontramos ese modelo." /></Campo>
                    <Campo label="Desde el año"><SearchableDropdown value={compatibility.yearFrom} options={YEARS.map((year) => ({ value: String(year), label: String(year) }))} placeholder="Elige el año" onChange={(yearFrom) => updateCompatibility(index, { yearFrom: String(yearFrom), yearTo: compatibility.yearTo && Number(compatibility.yearTo) < Number(yearFrom) ? '' : compatibility.yearTo, vehicleCatalogIds: [] })} /></Campo>
                    <Campo label="Hasta el año"><SearchableDropdown value={compatibility.yearTo} options={YEARS.filter((year) => !compatibility.yearFrom || year >= Number(compatibility.yearFrom)).map((year) => ({ value: String(year), label: String(year) }))} placeholder="Elige el año" onChange={(yearTo) => updateCompatibility(index, { yearTo: String(yearTo), vehicleCatalogIds: [] })} /></Campo>
                    <Campo label="Motor" opcional><SearchableDropdown value={compatibility.motor} options={[{ value: '', label: 'Cualquier motor' }, ...(motorOptions[`${compatibility.brand}|${compatibility.model}|${compatibility.yearFrom || ''}|${compatibility.yearTo || ''}`] || []).map((m) => ({ value: m.valor, label: m.etiqueta }))]} placeholder={compatibility.model ? 'Elige o escribe' : 'Primero elige el modelo'} disabled={!compatibility.brand || !compatibility.model} allowCustom onChange={(motor) => updateCompatibility(index, { motor: String(motor).slice(0, 40) })} emptyText="Escribe el motor si no aparece en la lista." /></Campo>
                    <Campo label={<Palabra id="oem">Código del fabricante</Palabra>} opcional><input value={compatibility.oem} maxLength="40" onChange={(e) => updateCompatibility(index, { oem: e.target.value.toUpperCase().slice(0, 40) })} placeholder="Ej. 04465-0K090" /></Campo>
                  </div>
                  <button type="button" className="vp-boton is-suave" onClick={() => openVersions(index)} disabled={!compatibility.brand || !compatibility.model}>
                    <ListChecks size={17} aria-hidden="true" /> {compatibility.vehicleCatalogIds.length ? `${compatibility.vehicleCatalogIds.length} ${compatibility.vehicleCatalogIds.length === 1 ? 'versión elegida' : 'versiones elegidas'}` : 'Elegir versiones'}
                  </button>
                  {!compatibility.vehicleCatalogIds.length && <small className="vr-nota">Si no eliges versiones, sirve para todas las de esos años.</small>}
                </div>
              ))}
            {!form.isUniversal && <button type="button" className="vp-boton is-suave vr-otro" onClick={addCompatibility}><Plus size={17} aria-hidden="true" /> Agregar otro auto</button>}
          </section>
        </form>
      </HojaVista>

      {versionesDe && (
        <HojaVista
          className="vr-repuesto-hoja"
          titulo="Versiones que sirven"
          bajada={`${versionesDe.brand} ${versionesDe.model}${versionesDe.yearFrom ? ` · desde ${versionesDe.yearFrom}` : ''}${versionesDe.yearTo ? ` hasta ${versionesDe.yearTo}` : ''}`}
          onCerrar={() => setVersionsModalIndex(null)}
          pie={(
            <>
              <button type="button" className="vp-boton is-suave" disabled={!elegidas.length} onClick={() => updateCompatibility(versionsModalIndex, { vehicleCatalogIds: [] })}>Quitar todas</button>
              <button type="button" className="vp-boton" onClick={() => setVersionsModalIndex(null)}><Check size={17} aria-hidden="true" /> Listo{elegidas.length > 0 && ` (${elegidas.length})`}</button>
            </>
          )}
        >
          <label className="vp-buscar-campo">
            <Search size={18} aria-hidden="true" />
            <input type="search" value={versionSearch} maxLength={80} onChange={(event) => setVersionSearch(event.target.value)} placeholder="Busca por versión o motor" aria-label="Buscar versión" />
          </label>
          {versionModalError ? <Aviso tono="rojo" icono={AlertTriangle}>{versionModalError}</Aviso> : versionesVisibles.length ? (
            <div className="vr-versiones" role="group" aria-label="Versiones">
              {versionesVisibles.map((version) => {
                const puesta = elegidas.includes(String(version.id));
                return (
                  <button type="button" key={version.id} aria-pressed={puesta} onClick={() => updateCompatibility(versionsModalIndex, { vehicleCatalogIds: puesta ? elegidas.filter((id) => id !== String(version.id)) : [...elegidas, String(version.id)] })}>
                    <i aria-hidden="true">{puesta && <Check size={14} strokeWidth={3} />}</i>{version.nombre}
                  </button>
                );
              })}
            </div>
          ) : <p className="vr-nota">No hay versiones para lo que elegiste.</p>}
        </HojaVista>
      )}
    </>
  );
}
