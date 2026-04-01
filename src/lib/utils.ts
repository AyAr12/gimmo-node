export function parseDateOnly(dateStr: string): Date {
  // crée une date à midi UTC pour éviter toute bascule de jour
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}
