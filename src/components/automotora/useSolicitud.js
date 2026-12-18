import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { getComunasApi, getPaisesApi, getRegionesApi, resolveMediaUrl, uploadProfileImageApi } from '../../services/api';
import { isValidRut } from '../../services/adapters';
import { enviarAutomotora, miAutomotora } from '../../services/automotoraApi';
import { FILE_LIMITS, validateUpload } from '../../utils/fileValidation';
import { borrarBorradorAutomotora, leerBorradorAutomotora } from '../../utils/borradorAutomotora';

export const DOCUMENTOS = [
  { id: 'identidad', campo: 'documentoIdentidadNombre', titulo: 'Cédula del representante', detalle: 'Por ambos lados, en PDF o foto.' },
  { id: 'inicioActividades', campo: 'inicioActividadesNombre', titulo: 'Inicio de actividades', detalle: 'El del SII, con el giro de compraventa.' },
  { id: 'patenteMunicipal', campo: 'patenteMunicipalNombre', titulo: 'Patente municipal', detalle: 'Vigente, de la dirección de la automotora.' },
];
const EDITABLES = ['SIN_SOLICITUD', 'POR_CORREGIR', 'RECHAZADO'];
export const soloCelular = (texto) => String(texto || '').replace(/\D/g, '').replace(/^56(?=9\d{8})/, '').slice(0, 9);

/** Lo primero que falta para enviar la solicitud, y en qué campo; null si está completa. */
export function faltaEnSolicitud(d, archivos, automotora) {
  const corto = (valor, minimo) => String(valor || '').trim().length < minimo;
  if (corto(d.nombreFantasia, 2)) return ['nombreFantasia', 'Escribe el nombre de la automotora.'];
  if (corto(d.razonSocial, 2)) return ['razonSocial', 'Escribe la razón social.'];
  if (!isValidRut(d.rutEmpresa || '')) return ['rutEmpresa', 'Revisa el RUT de la empresa.'];
  if (corto(d.giro, 2)) return ['giro', 'Escribe el giro.'];
  if (corto(d.responsable, 2)) return ['responsable', 'Escribe el nombre del responsable.'];
  if (!d.regionId) return ['regionId', 'Elige la región.'];
  if (!d.comunaId) return ['comunaId', 'Elige la comuna.'];
  if (corto(d.direccion, 4)) return ['direccion', 'Escribe la dirección.'];
  if (!/^9\d{8}$/.test(d.telefono || '')) return ['telefono', 'El celular tiene 9 números y parte con 9.'];
  const documento = DOCUMENTOS.find(({ id, campo }) => !archivos[id] && !automotora?.[campo]);
  return documento ? [documento.id, `Adjunta: ${documento.titulo.toLowerCase()}.`] : null;
}

/** La solicitud de la automotora: sus datos, los tres documentos, el logo, lo que falta y el envío. La usan el computador y el celular. */
export default function useSolicitud() {
  const { user, updateProfile } = useAuth();
  const queryClient = useQueryClient();
  const formulario = useRef(null);
  const [cambios, setCambios] = useState({});
  const [archivos, setArchivos] = useState({});
  const [mostrarFalta, setMostrarFalta] = useState(false);
  const [error, setError] = useState('');
  const [enviada, setEnviada] = useState(0);

  const consulta = useQuery({ queryKey: ['automotora', 'expediente'], queryFn: miAutomotora });
  const a = consulta.data;
  const regiones = useQuery({
    queryKey: ['geografia', 'regiones', 'chile'],
    queryFn: async () => {
      const paises = await getPaisesApi();
      const chile = paises.find((p) => /chile/i.test(p.nombre)) || paises[0];
      return getRegionesApi(chile.id);
    },
    staleTime: Infinity,
  });
  // Lo que escribió al crear la cuenta (RUT, razón social, dirección) llena lo que el expediente aún no tiene.
  const b = leerBorradorAutomotora(user?.email);
  const datos = {
    nombreFantasia: a?.nombreFantasia || user?.dealerName || b.nombreFantasia || '', razonSocial: a?.razonSocial || b.razonSocial || '',
    rutEmpresa: a?.rutEmpresa || b.rutEmpresa || '', giro: a?.giro || b.giro || '',
    responsable: a?.responsable || user?.userName || b.responsable || '', regionId: a?.regionId || b.regionId || '', comunaId: a?.comunaId || b.comunaId || '',
    direccion: a?.direccion || b.direccion || '', telefono: soloCelular(a?.telefono || user?.phone || b.telefono), ...cambios,
  };
  const comunas = useQuery({ queryKey: ['geografia', 'comunas', String(datos.regionId)], queryFn: () => getComunasApi(datos.regionId), enabled: Boolean(datos.regionId), staleTime: Infinity });

  const estado = a?.estado || 'SIN_SOLICITUD';
  const logoSrc = resolveMediaUrl(a?.logoUrl || user?.userProfileUrl);
  const editable = EDITABLES.includes(estado);
  const falta = editable ? faltaEnSolicitud(datos, archivos, a) : null;
  const poner = (campo) => (event) => { setError(''); setCambios((c) => ({ ...c, [campo]: event.target.value })); };

  const logo = useMutation({
    mutationFn: async (archivo) => {
      const problema = validateUpload(archivo, { maxBytes: 20 * 1024 * 1024, accept: 'image', label: 'La imagen' });
      if (problema) throw new Error(problema);
      return uploadProfileImageApi(archivo);
    },
    onSuccess: async (respuesta) => {
      const url = respuesta?.userProfileUrl || respuesta?.url;
      if (url) await updateProfile({ userProfileUrl: url });
      queryClient.invalidateQueries({ queryKey: ['automotora'] });
    },
    onError: (e) => setError(e.message),
  });
  const envio = useMutation({
    mutationFn: () => enviarAutomotora({
      nombreFantasia: datos.nombreFantasia.trim(), razonSocial: datos.razonSocial.trim(), rutEmpresa: datos.rutEmpresa.trim(), giro: datos.giro.trim(),
      responsable: datos.responsable.trim(), regionId: Number(datos.regionId), comunaId: Number(datos.comunaId), direccion: datos.direccion.trim(),
      telefono: datos.telefono, logoUrl: a?.logoUrl ?? null,
    }, archivos),
    onSuccess: (guardada) => {
      queryClient.setQueryData(['automotora', 'expediente'], guardada);
      queryClient.invalidateQueries({ queryKey: ['automotora'] });
      setCambios({});
      setArchivos({});
      setEnviada(Date.now());
      borrarBorradorAutomotora();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    onError: (e) => setError(e.message),
  });

  useEffect(() => { if (mostrarFalta && falta) formulario.current?.querySelector(`[data-campo="${falta[0]}"]`)?.focus(); }, [mostrarFalta]); // eslint-disable-line react-hooks/exhaustive-deps

  const enviar = (event) => {
    event?.preventDefault();
    if (envio.isPending) return;
    if (falta) {
      setMostrarFalta(true);
      formulario.current.querySelector(`[data-campo="${falta[0]}"]`)?.focus();
      return;
    }
    setError('');
    envio.mutate();
  };
  const elegirArchivo = (id) => (event) => {
    const archivo = event.target.files[0];
    event.target.value = '';
    if (!archivo) return;
    const problema = validateUpload(archivo, { maxBytes: FILE_LIMITS.DOCUMENT, accept: 'image-or-pdf', label: 'El documento' });
    setError(problema || '');
    if (!problema) setArchivos((actuales) => ({ ...actuales, [id]: archivo }));
  };
  return { consulta, a, estado, editable, datos, setCambios, poner, archivos, elegirArchivo, regiones, comunas, falta, mostrarFalta, formulario, enviar, envio, enviada, logo, logoSrc, error };
}
