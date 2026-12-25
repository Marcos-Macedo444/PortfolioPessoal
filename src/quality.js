// Qualidade adaptativa: mede o intervalo real entre quadros e troca nitidez/partículas por fluidez só onde falta fôlego.
// Desce rápido, sobe devagar, e desiste de subir se o aparelho já mostrou que não aguenta (histerese com recuo).
const LEVELS = [[1, 1], [0.86, 0.9], [0.74, 0.72], [0.62, 0.55], [0.52, 0.42], [0.42, 0.32]]; // [nitidez, partículas]
const WINDOW = 45, PRESSA = 650; // quadros por amostra; em aparelho lento decide depois deste tempo (ms), sem esperar 45 quadros

export function createGovernor(quality, floor, onChange) {
  let level = quality.start || 0, sum = 0, n = 0, calm = 0, wait = 8000, raisedAt = -1e9, refresh = 16.7, skip = 30, longos = 0;

  const apply = () => {
    const [d, p] = LEVELS[level];
    quality.dpr = Math.max(Math.min(quality.maxDpr, floor), quality.maxDpr * d);
    quality.fillTarget = p; quality.level = level;
  };
  apply(); quality.fill = quality.fillTarget;

  return {
    apply,
    // Taxa da tela sem o 3D ligado. No Modo Pouca Energia o iPhone limita a 30 quadros: aí não adianta perder qualidade.
    setRefresh(list) {
      if (list.length < 8) return;
      list.sort((a, b) => a - b); refresh = Math.min(40, Math.max(6, list[list.length >> 2]));
    },
    pause(frames = 20) { skip = Math.max(skip, frames); sum = n = 0; },
    frame(ms, now, dt) {
      // as partículas entram e saem aos poucos, nunca em bloco
      const f = quality.fillTarget - quality.fill;
      if (f) quality.fill = Math.abs(f) < 0.002 ? quality.fillTarget : quality.fill + Math.sign(f) * Math.min(Math.abs(f), dt * 0.16);
      if (skip > 0) { skip -= ms > 60 ? 4 : 1; return; } // quadro lento conta mais: a espera é em tempo, não em quadros
      if (ms > 250 && ++longos < 3) return; // um só: aba voltou, diálogo do sistema. Seguidos: o aparelho não aguenta
      if (ms <= 250) longos = 0;
      sum += Math.min(ms, 400); if (++n < WINDOW && (sum < PRESSA || n < 6) && sum < 1200) return;
      const mean = sum / n; sum = n = 0;
      if (mean > Math.max(20.5, refresh * 1.25)) {
        calm = 0;
        if (level < LEVELS.length - 1) {
          if (now - raisedAt < 12000) wait = Math.min(240000, wait * 3);
          level = Math.min(LEVELS.length - 1, level + (mean > 60 ? 3 : mean > 34 ? 2 : 1));
          apply(); onChange(); skip = 12;
        }
      } else if (level > 0 && mean < Math.max(17.8, refresh * 1.08)) {
        calm += mean * WINDOW;
        if (calm > wait) { calm = 0; level--; raisedAt = now; apply(); onChange(); skip = 12; }
      } else calm = 0;
    },
  };
}
