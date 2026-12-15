import React, { useEffect, useRef, useState } from 'react';
import { getComunasApi } from '../../services/api';
import { resolverUbicacionPorNombre } from '../../services/geoLookup';
import AddressAutocompleteInput from '../AddressAutocompleteInput';

/** Región, comuna y calle. La calle se busca dentro de la comuna; con una sugerencia o «mi ubicación», las dos primeras se llenan solas. */
export default function EditorDireccion({ valores, onCampos }) {
  const [regiones, setRegiones] = useState([]);
  const [comunas, setComunas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const inicial = useRef(valores);

  // Sin región guardada igual se pide una, para traer la lista completa.
  const ubicar = ({ comuna, region }) => resolverUbicacionPorNombre({ comuna, region: region || 'sin región' }).then((lugar) => {
    setRegiones(lugar.regiones);
    setComunas(lugar.comunas);
    return lugar;
  });

  useEffect(() => {
    let vigente = true;
    resolverUbicacionPorNombre({ comuna: inicial.current.comuna, region: inicial.current.region || 'sin región' }).then((lugar) => {
      if (!vigente) return;
      setRegiones(lugar.regiones);
      setComunas(lugar.comunas);
      setCargando(false);
    });
    return () => { vigente = false; };
  }, []);

  const elegirRegion = (id) => {
    const region = regiones.find((r) => String(r.id) === id);
    onCampos({ region: region?.nombre || '', comuna: '', comunaId: null });
    setComunas([]);
    if (!region) return;
    setCargando(true);
    getComunasApi(region.id)
      .then((lista) => setComunas(Array.isArray(lista) ? lista : []))
      .catch(() => setComunas([]))
      .finally(() => setCargando(false));
  };

  const elegirLugar = async ({ comuna, region }) => {
    if (!comuna && !region) return;
    const lugar = await ubicar({ comuna, region });
    if (lugar.comunaId) onCampos({ region: lugar.regionNombre, comuna: lugar.comunaNombre, comunaId: lugar.comunaId });
  };

  // Lo guardado puede venir con otra escritura («Ñuble» o «Región de Ñuble»): se compara sin distinguirla.
  const igual = (a, b) => Boolean(a && b) && (a === b || a.toLowerCase().includes(b.toLowerCase()) || b.toLowerCase().includes(a.toLowerCase()));
  const regionId = regiones.find((r) => r.nombre === valores.region)?.id ?? regiones.find((r) => igual(r.nombre, valores.region))?.id ?? '';
  const comunaId = comunas.find((c) => c.nombre === valores.comuna)?.id ?? comunas.find((c) => c.nombre.toLowerCase() === valores.comuna.toLowerCase())?.id ?? '';

  return (
    <>
      <div className="td-fila">
        <label className="pt-campo">
          Región
          <select value={regionId} onChange={(e) => elegirRegion(e.target.value)} disabled={cargando && !regiones.length}>
            <option value="">{cargando && !regiones.length ? 'Cargando…' : 'Elige una región'}</option>
            {regiones.map(({ id, nombre }) => <option key={id} value={id}>{nombre}</option>)}
          </select>
        </label>
        <label className="pt-campo">
          Comuna
          <select value={comunaId} disabled={!regionId || cargando}
            onChange={(e) => { const comuna = comunas.find((c) => String(c.id) === e.target.value); onCampos({ comuna: comuna?.nombre || '', comunaId: comuna?.id ?? null }); }}>
            <option value="">{!regionId ? 'Primero la región' : cargando ? 'Cargando…' : 'Elige una comuna'}</option>
            {comunas.map(({ id, nombre }) => <option key={id} value={id}>{nombre}</option>)}
          </select>
        </label>
      </div>
      <div className="pt-campo">
        <label htmlFor="td-calle">Calle y número</label>
        <AddressAutocompleteInput id="td-calle" value={valores.calle} onChange={(calle) => onCampos({ calle })} onSelectLocation={elegirLugar}
          comuna={valores.comuna} region={valores.region} placeholder="Ej. Av. Libertad 1234" maxLength={180} locatable />
      </div>
    </>
  );
}
