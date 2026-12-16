// niveau = f(xp). Niveau 2 à 50 xp, 3 à 200, 4 à 450, 5 à 800...
export function levelFromXp(xp: number) {
  return Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1;
}

export function xpForLevel(level: number) {
  return 50 * (level - 1) * (level - 1);
}

export function levelProgress(xp: number) {
  const lvl = levelFromXp(xp);
  const start = xpForLevel(lvl);
  const end = xpForLevel(lvl + 1);
  return { level: lvl, current: xp - start, needed: end - start, ratio: (xp - start) / (end - start) };
}
