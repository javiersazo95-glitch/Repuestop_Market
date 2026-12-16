import { findBankByCode } from '../../data/banks';

/** Montos, fechas y cuenta de «Retirar dinero». */
export const ACCOUNT_TYPES = [
  { value: 'corriente', label: 'Cuenta corriente' },
  { value: 'ahorro', label: 'Cuenta de ahorro' },
  { value: 'vista', label: 'Cuenta vista' },
  { value: 'digital', label: 'Cuenta digital / Billetera' },
];

// Los cargos son negativos: "-$549", no "$-549".
export function formatCLP(value) {
  const amount = Number(value || 0);
  const formatted = `$${Math.abs(amount).toLocaleString('es-CL')}`;
  return amount < 0 ? `-${formatted}` : formatted;
}

export function formatDate(value, withTime = false) {
  if (!value || Number.isNaN(new Date(value).getTime())) return 'Fecha no informada';
  return new Intl.DateTimeFormat('es-CL', {
    day: '2-digit', month: withTime ? 'short' : 'long', year: withTime ? undefined : 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
    timeZone: 'America/Santiago',
  }).format(new Date(value));
}

export function formatAccountType(value) {
  return ACCOUNT_TYPES.find((option) => option.value === value)?.label || value || 'No registrado';
}

export function formatAccountNumber(value) {
  const digits = String(value || '').replace(/\D/g, '');
  return digits ? digits.replace(/(.{4})/g, '$1 ').trim() : 'No registrado';
}

export function maskAccountNumber(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (!digits) return 'No registrado';
  return `•••• •••• ${digits.slice(-4)}`;
}

// La lista «Completa tu tienda» del Resumen y Configuración usan esta misma regla.
export function isCompleteBankAccount(account) {
  const bank = findBankByCode(account?.bankCode);
  const basic = account?.bankAccountHolderName?.trim() && account?.bankAccountRut?.trim()
    && account?.bankName?.trim() && account?.bankAccountType?.trim() && account?.bankAccountNumber?.trim();
  return Boolean(basic && (!bank?.requiresAlias || (account?.bankAccountRegistrationType === 'ALIAS' && account?.bankAccountAliasValue?.trim())));
}

export function getNextThursdayFormatted() {
  const now = new Date();
  const day = now.getDay(); // 0 = Domingo, 1 = Lunes, ..., 4 = Jueves
  let daysUntilThursday = (4 - day + 7) % 7;
  if (daysUntilThursday === 0) daysUntilThursday = 7;
  const nextThursday = new Date(now);
  nextThursday.setDate(now.getDate() + daysUntilThursday);
  return new Intl.DateTimeFormat('es-CL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'America/Santiago',
  }).format(nextThursday);
}

export function getRemainingDaysInfo(targetDate) {
  if (!targetDate) return null;
  const target = new Date(targetDate);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();

  // Comparar al inicio del día para evitar diferencias menores por horas
  const targetDay = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  const nowDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const diffMs = targetDay.getTime() - nowDay.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  const formattedDate = new Intl.DateTimeFormat('es-CL', {
    day: 'numeric',
    month: 'short',
    timeZone: 'America/Santiago',
  }).format(target);

  if (diffDays > 1) {
    return {
      label: `Disponible en ${diffDays} días (${formattedDate})`,
      tono: 'azul',
    };
  }
  if (diffDays === 1) {
    return {
      label: `Disponible mañana (${formattedDate})`,
      tono: 'verde',
    };
  }
  if (diffDays === 0) {
    return {
      label: `Disponible hoy al cierre (${formattedDate})`,
      tono: 'verde',
    };
  }
  return {
    label: `Plazo de garantía cumplido · Próximo a liberarse`,
    tono: 'verde',
  };
}
