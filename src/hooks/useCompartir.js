import { useState } from 'react';
import { Link2, Mail, MessageCircle, Send, Share2 } from 'lucide-react';

/** Compartir la página de una tienda o de un taller: las opciones del menú y el aviso de «Enlace copiado». */
export function useCompartir({ titulo, texto }) {
  const [aviso, setAviso] = useState('');
  const enlace = typeof window !== 'undefined' ? window.location.href : '';
  const abrir = (url) => window.open(url, '_blank', 'noopener,noreferrer');
  // En el celular: la hoja nativa (WhatsApp, Instagram, correo, lo que tenga la persona).
  const conHojaNativa = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const nativo = () => { navigator.share({ title: titulo, text: texto, url: enlace }).catch(() => {}); };
  const whatsapp = () => abrir(`https://api.whatsapp.com/send?text=${encodeURIComponent(`${texto} ${enlace}`)}`);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(enlace);
      setAviso('Enlace copiado');
    } catch {
      setAviso('No se pudo copiar el enlace');
    }
    setTimeout(() => setAviso(''), 2500);
  };

  const opciones = [
    conHojaNativa && { clave: 'native', texto: 'Compartir con…', Icono: Share2, elegir: nativo },
    { clave: 'whatsapp', texto: 'WhatsApp', Icono: MessageCircle, elegir: whatsapp },
    // Abre la app de Messenger: sin un app_id de Meta no hay un diálogo web que funcione siempre.
    { clave: 'messenger', texto: 'Messenger', Icono: Send, elegir: () => abrir(`fb-messenger://share/?link=${encodeURIComponent(enlace)}`) },
    {
      clave: 'email', texto: 'Email', Icono: Mail,
      elegir: () => { window.location.href = `mailto:?subject=${encodeURIComponent(titulo)}&body=${encodeURIComponent(`${texto}\n${enlace}`)}`; },
    },
    { clave: 'copy', texto: 'Copiar enlace', Icono: Link2, elegir: copiar },
  ].filter(Boolean);

  return { opciones, aviso, copiar, compartir: conHojaNativa ? nativo : whatsapp };
}
