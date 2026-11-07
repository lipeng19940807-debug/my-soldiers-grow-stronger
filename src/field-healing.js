// Finite-army battle only. A short, fixed window limits concentration of many
// spirit medics on one ally without reducing a lone medic's first heal.
export const MEDIC_HEALING_WINDOW = 2;
export const MEDIC_HEALING_FLOOR = .25;
export function spiritHealingAmount(target, time, amount) {
 if (!(amount > 0)) return 0;
 if ((target.medicWindowUntil ?? 0) <= time) {
  target.medicWindowUntil = time + MEDIC_HEALING_WINDOW;
  target.medicHealCount = 0;
 }
 const count = target.medicHealCount ?? 0;
 target.medicHealCount = count + 1;
 return amount * Math.max(MEDIC_HEALING_FLOOR, 1 / (1 + count));
}
