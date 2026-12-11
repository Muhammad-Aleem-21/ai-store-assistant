// Set VITE_CURRENCY (e.g. PKR, USD, EUR) in client/.env to change how prices are shown.
const currency = import.meta.env.VITE_CURRENCY || 'USD';

export const money = (n) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(Number(n) || 0);

export const count = (n) => new Intl.NumberFormat().format(Number(n) || 0);

export const when = (d) => new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

export const TYPE_LABELS = {
  description: 'Description & SEO',
  recommendation: 'Recommendations',
  inventory: 'Inventory',
  faq: 'Customer Q&A',
  insights: 'Store insights',
};
