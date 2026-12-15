export function fmtEur(amount: number): string {
  return `€${amount.toFixed(2)}`;
}

export function fmtSignedEur(amount: number): string {
  if (amount > 0) return `+€${amount.toFixed(2)}`;
  if (amount < 0) return `-€${Math.abs(amount).toFixed(2)}`;
  return '€0.00';
}

export function fmtPct(rate: number | null): string {
  return rate === null ? '—' : `${(rate * 100).toFixed(1)}%`;
}

export function fmtOdds(odds: number | null): string {
  return odds === null ? '—' : odds.toFixed(2);
}

export function fmtMultiplier(value: number | null): string {
  if (value === null) return '—';
  if (value >= 1000) return `${value.toFixed(0)}×`;
  return `${value.toFixed(2)}×`;
}
