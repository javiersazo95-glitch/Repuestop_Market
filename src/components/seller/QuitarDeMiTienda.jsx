import React, { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import QuitarGuardado from '../planes/QuitarGuardado';
import { updateStoreSpecialistBrandsApi } from '../../services/api';
import { loadAssistantVisibility, saveStoreSpecialties } from '../../services/assistantApi';
import { qk } from '../../services/queryKeys';
import { PART_TYPE_LABELS } from '../../utils/assistantVisibility';

/** Las marcas especialistas que ya tenía, con un plan que hoy no las trae. */
export function QuitarMarcas({ sellerId, storeInfo }) {
  const queryClient = useQueryClient();
  const marcas = storeInfo?.marcasEspecialistas || [];
  const quitar = async ({ id }) => {
    await updateStoreSpecialistBrandsApi(sellerId, marcas.filter((m) => m.id !== id).map((m) => m.id));
    await queryClient.invalidateQueries({ queryKey: qk.sellerStore(sellerId) });
  };
  return <QuitarGuardado titulo="Tus marcas" guardados={marcas} onQuitar={quitar} />;
}

/** Todo lo declarado para Repuestín, cada cosa con cómo queda sin ella. */
const declarado = (e) => [
  ...e.categorias.map((c) => ({ id: `rubro-${c.id}`, nombre: `Todo ${c.nombre}`, sin: { ...e, categorias: e.categorias.filter((x) => x !== c) } })),
  ...e.subcategorias.map((s) => ({ id: `repuesto-${s.id}`, nombre: s.nombre, sin: { ...e, subcategorias: e.subcategorias.filter((x) => x !== s) } })),
  ...e.tiposRepuesto.map((t) => ({ id: t, nombre: PART_TYPE_LABELS[t], sin: { ...e, tiposRepuesto: e.tiposRepuesto.filter((x) => x !== t) } })),
  ...(e.consiguePorEncargo ? [{ id: 'encargo', nombre: 'Consigues por encargo', sin: { ...e, consiguePorEncargo: false, diasEncargo: null } }] : []),
];

/** Lo que ya le había contado a Repuestín, con un plan que hoy no lo trae. */
export function QuitarEspecialidades({ sellerId }) {
  const [especialidades, setEspecialidades] = useState(null);
  useEffect(() => {
    if (sellerId) loadAssistantVisibility(sellerId).then((v) => setEspecialidades(v?.especialidades ?? null)).catch(() => undefined);
  }, [sellerId]);
  if (!especialidades) return null;

  const quitar = async ({ sin }) => {
    const guardado = await saveStoreSpecialties(sellerId, {
      categoriaIds: sin.categorias.map((c) => c.id),
      subcategoriaIds: sin.subcategorias.map((s) => s.id),
      consiguePorEncargo: sin.consiguePorEncargo,
      diasEncargo: sin.diasEncargo ?? null,
      tiposRepuesto: sin.tiposRepuesto,
    });
    setEspecialidades(guardado.especialidades);
  };
  return <QuitarGuardado titulo="Lo que le contaste a Repuestín" guardados={declarado(especialidades)} onQuitar={quitar} />;
}
