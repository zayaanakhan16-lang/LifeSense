export type SpendKind = 'nearby' | 'route' | 'details' | 'geocode' | 'reverse';

export interface CostGuardLimits {
  nearby: number;
  route: number;
  details: number;
  geocode: number;
  reverse: number;
}

export const DEFAULT_LIMITS: CostGuardLimits = {
  nearby: 30,
  route: 80,
  details: 30,
  geocode: 30,
  reverse: 40,
};

export interface BudgetAlert {
  level: 'ok' | 'warning' | 'blocked';
  kind: SpendKind;
  used: number;
  limit: number;
}

export class CostGuard {
  private used: Record<SpendKind, number> = { nearby: 0, route: 0, details: 0, geocode: 0, reverse: 0 };

  constructor(private limits: CostGuardLimits = DEFAULT_LIMITS) {}

  canSpend(kind: SpendKind, amount = 1): boolean {
    return this.used[kind] + amount <= this.limits[kind];
  }

  spend(kind: SpendKind, amount = 1): boolean {
    if (!this.canSpend(kind, amount)) return false;
    this.used[kind] += amount;
    return true;
  }

  refund(kind: SpendKind, amount = 1): void {
    this.used[kind] = Math.max(0, this.used[kind] - amount);
  }

  usedFor(kind: SpendKind): number {
    return this.used[kind];
  }

  limitFor(kind: SpendKind): number {
    return this.limits[kind];
  }

  alert(kind: SpendKind): BudgetAlert {
    const used = this.used[kind];
    const limit = this.limits[kind];
    const ratio = limit > 0 ? used / limit : 1;
    if (ratio >= 1) return { level: 'blocked', kind, used, limit };
    if (ratio >= 0.8) return { level: 'warning', kind, used, limit };
    return { level: 'ok', kind, used, limit };
  }

  snapshot(): Record<SpendKind, { used: number; limit: number; ratio: number }> {
    return Object.fromEntries(
      (Object.keys(this.used) as SpendKind[]).map((kind) => [
        kind,
        {
          used: this.used[kind],
          limit: this.limits[kind],
          ratio: this.limits[kind] ? this.used[kind] / this.limits[kind] : 1,
        },
      ]),
    ) as Record<SpendKind, { used: number; limit: number; ratio: number }>;
  }

  reset(): void {
    this.used = { nearby: 0, route: 0, details: 0, geocode: 0, reverse: 0 };
  }
}

export const sessionCostGuard = new CostGuard();

export function isGoogleBudgetWarning(guard: CostGuard): boolean {
  return guard.alert('nearby').level !== 'ok' || guard.alert('route').level !== 'ok';
}
