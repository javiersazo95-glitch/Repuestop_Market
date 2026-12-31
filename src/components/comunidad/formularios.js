import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useGarageAbierto } from '../../hooks/usePermisosCuenta';
import { comentar, listarMisRepuestos, publicar, subirFotoComunidad } from '../../services/comunidadApi';
import { listarGarage } from '../../services/garageApi';
import { misVentas } from '../../services/ventasApi';
import { perfilPorDefecto } from '../../utils/comunidad';
import { useCuentaId } from './usarComunidad';

/* Lo que hay detrás de escribir en la Comunidad: lo comparten la vista de escritorio y la de celular. */

/** Lo que una tienda o un taller pone si responde sin escribir nada. */
const DE_RESPALDO = { LO_TENGO: 'Lo tengo disponible.', LO_PUEDO_TRAER: 'Lo puedo traer.' };

/** Comentar una publicación o responder un comentario. `conModos`: qué perfiles eligen entre varios tipos de respuesta. */
export function useResponder({ yo, publicacionId, respondeA, conModos, onEnviado }) {
  const [perfil, setPerfil] = useState(() => perfilPorDefecto(yo.perfiles)?.perfil);
  const [elegido, setModo] = useState('COMENTARIO');
  const [texto, setTexto] = useState('');
  const [producto, setProducto] = useState(null);
  const [repuesto, setRepuesto] = useState('');
  const [dias, setDias] = useState('');
  const [auto, setAuto] = useState(null);
  const modos = respondeA ? null : conModos[perfil];
  const modo = modos ? elegido : 'COMENTARIO';
  const enviar = useMutation({
    mutationFn: () => comentar(publicacionId, {
      perfil, tipo: modo, respondeAId: respondeA?.id ?? null,
      texto: texto.trim() || (auto && modo === 'COMENTARIO' ? 'Te ofrezco mi vehículo.' : DE_RESPALDO[modo]) || '',
      ...(modo === 'LO_TENGO' ? { productoId: producto.id } : {}),
      ...(modo === 'LO_PUEDO_TRAER' ? { repuesto: repuesto.trim(), plazoDias: Number(dias) } : {}),
      ...(modo === 'COMENTARIO' && auto ? { ventaId: auto.id } : {}),
    }),
    onSuccess: (nuevo) => { setTexto(''); setProducto(null); setRepuesto(''); setDias(''); setAuto(null); setModo('COMENTARIO'); onEnviado(nuevo); },
  });
  const plazoBien = Number(dias) >= 1 && Number(dias) <= 90;
  const listo = modo === 'LO_TENGO' ? Boolean(producto) : modo === 'LO_PUEDO_TRAER' ? Boolean(repuesto.trim()) && plazoBien : Boolean(texto.trim() || (modo === 'COMENTARIO' && auto));
  return {
    perfil, autor: yo.perfiles.find((p) => p.perfil === perfil), modos, modo, texto, producto, repuesto, dias, auto, plazoBien, listo, enviar,
    setModo, setTexto, setProducto, setRepuesto, setAuto,
    setDias: (valor) => setDias(valor.replace(/\D/g, '')),
    elegirPerfil: (cual) => { setPerfil(cual); setModo('COMENTARIO'); },
  };
}

/** Los repuestos publicados de mi tienda, para responder «Lo tengo». */
export function useMisRepuestos(sellerId) {
  const cuenta = useCuentaId();
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => { const t = setTimeout(() => setQ(texto.trim()), 300); return () => clearTimeout(t); }, [texto]);
  return { texto, setTexto, ...useQuery({ queryKey: ['comunidad', cuenta, 'mis-repuestos', sellerId, q], queryFn: () => listarMisRepuestos(sellerId, q), placeholderData: (antes) => antes }) };
}

/** Mis autos publicados, para ofrecer uno en un comentario. */
export function useMisAvisos() {
  const cuenta = useCuentaId();
  const { data, ...resto } = useQuery({ queryKey: ['comunidad', cuenta, 'mis-avisos'], queryFn: misVentas });
  return { activos: data?.filter((v) => v.estado === 'ACTIVO') || [], ...resto };
}

/** Escribir una publicación. Con `concurso`, es la participación y pide aceptar sus bases. */
export function usePublicar({ yo, tipo: tipoInicial, concurso, onPublicada }) {
  const cuenta = useCuentaId();
  const cliente = useQueryClient();
  const perfiles = concurso?.soloCompradores ? yo.perfiles.filter((p) => p.perfil === 'COMPRADOR') : yo.perfiles;
  const [perfil, setPerfil] = useState(() => perfilPorDefecto(perfiles)?.perfil);
  const [tipo, setTipo] = useState(concurso ? 'EXPERIENCIA' : tipoInicial);
  const [tema, setTema] = useState(concurso ? 'OTRO' : 'MANTENIMIENTO');
  const [titulo, setTitulo] = useState('');
  const [texto, setTexto] = useState('');
  const [vehiculoId, setVehiculoId] = useState('');
  const [fotos, setFotos] = useState([]);
  const [subiendo, setSubiendo] = useState(false);
  const [acepta, setAcepta] = useState(false);
  const tieneGarage = useGarageAbierto();
  const autos = useQuery({ queryKey: ['comunidad', cuenta, 'mis-autos'], queryFn: listarGarage, staleTime: 60_000, retry: false, enabled: tieneGarage });
  const enviar = useMutation({
    mutationFn: () => publicar({ perfil, tipo, tema, titulo: titulo.trim(), texto: texto.trim(), fotos, vehiculoId: vehiculoId ? Number(vehiculoId) : null, ...(concurso ? { concursoId: concurso.id, aceptaBases: true } : {}) }),
    onSuccess: (nueva) => { cliente.invalidateQueries({ queryKey: ['comunidad', cuenta] }); onPublicada(nueva); },
  });
  const falta = !titulo.trim() ? 'Escribe un título.' : !texto.trim() ? 'Cuéntalo con tus palabras.' : concurso && !acepta ? 'Acepta las bases para participar.' : '';
  return {
    perfiles, perfil, setPerfil, tipo, setTipo, tema, setTema, titulo, setTitulo, texto, setTexto, vehiculoId, setVehiculoId, fotos, setFotos, subiendo, setSubiendo, acepta, setAcepta,
    autos: (tieneGarage && autos.data) || [], enviar, falta, listo: !falta && !subiendo && !enviar.isPending,
  };
}

/** Sube cada foto al elegirla. `fotos` son las direcciones ya subidas; `elegir` va en el `onChange` del campo de archivos. */
export function useSubirFotos({ fotos, onCambio, maximo, onSubiendo }) {
  const [subiendo, setSubiendo] = useState(0);
  const [error, setError] = useState('');
  const elegir = async (event) => {
    const archivos = [...event.target.files].filter((f) => f.type.startsWith('image/')).slice(0, maximo - fotos.length);
    event.target.value = '';
    if (!archivos.length) return;
    setError('');
    setSubiendo(archivos.length);
    onSubiendo?.(true);
    let actuales = fotos;
    for (const archivo of archivos) {
      try {
        actuales = [...actuales, await subirFotoComunidad(archivo)];
        onCambio(actuales);
      } catch (e) {
        setError(e.message);
      }
      setSubiendo((n) => n - 1);
    }
    onSubiendo?.(false);
  };
  return { subiendo, error, elegir };
}
