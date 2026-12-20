interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  trail: { x: number; y: number }[];
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  twinkle: number;
}

interface SkyFlake {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  sway: number;
  alpha: number;
  fg: boolean; // subtle flakes drawn in front near the bottom snowdrift
}

interface NightStar {
  x: number;
  y: number;
  r: number;
  baseAlpha: number;
  speed: number;
  phase: number;
  color: string;
  cross: boolean;
}

const DARK_PALETTE = ['#F8DFAA', '#E8BC6B', '#6AD1A6', '#F09986', '#FAF8F3'];
const STAR_TINTS = ['#FAF8F3', '#FAF8F3', '#DCECF2', '#F8DFAA'];
const DRIFT_CANVAS_H = 92;

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function initKremlinEffects(): void {
  const skyCanvas = document.getElementById('fireworks-canvas') as HTMLCanvasElement | null;
  const skyCtx = skyCanvas?.getContext('2d') ?? null;
  const driftCanvas = document.getElementById('snow-drifts-canvas') as HTMLCanvasElement | null;
  const driftCtx = driftCanvas?.getContext('2d') ?? null;
  if (!skyCanvas || !skyCtx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isDarkMode = (): boolean => document.documentElement.classList.contains('dark');

  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  // Dark-theme starry sky & fireworks state
  let stars: NightStar[] = [];
  let rockets: Rocket[] = [];
  let sparks: Spark[] = [];
  let nextLaunchAt = performance.now() + 700;

  // Light-theme snow & accumulating drift state
  let flakes: SkyFlake[] = [];
  const BINS = 120;
  let heights: Float32Array = new Float32Array(BINS);
  let maxDrift = 46;
  let lastThemeDark = isDarkMode();

  function maxCapForViewport(): number {
    return vw < 640 ? 22 : 40;
  }

  function resetDriftBase(): void {
    maxDrift = maxCapForViewport();
    const base = vw < 640 ? 5 : 9;
    for (let i = 0; i < BINS; i++) {
      const t = i / (BINS - 1);
      // Gentle natural initial snow waving slightly higher near edges/buildings
      const edgeLift = Math.pow(Math.abs(t - 0.5) * 2, 2.2) * (vw < 640 ? 3 : 8);
      const ripple = Math.sin(t * Math.PI * 5 + 0.4) * 1.4 + Math.cos(t * Math.PI * 3) * 1.1;
      heights[i] = Math.max(3, base + edgeLift + ripple);
    }
  }

  function depositSnow(xPx: number, amount: number): void {
    const u = Math.max(0, Math.min(1, xPx / Math.max(1, vw)));
    const center = u * (BINS - 1);
    const radius = 5;
    for (let i = Math.max(0, Math.floor(center - radius)); i <= Math.min(BINS - 1, Math.ceil(center + radius)); i++) {
      const d = (i - center) / radius;
      const weight = Math.exp(-d * d * 2.4);
      // Softly cap at maxDrift with subtle edge variation so drifts stay natural
      const t = i / (BINS - 1);
      const localCap = maxDrift + Math.sin(t * Math.PI * 4.5 + 0.7) * 5 + Math.pow(Math.abs(t - 0.5) * 2, 2) * 10;
      if (heights[i] < localCap) {
        heights[i] = Math.min(localCap, heights[i] + amount * weight);
      }
    }
  }

  function smoothDriftOnce(): void {
    const copy = new Float32Array(BINS);
    for (let i = 0; i < BINS; i++) {
      const prev = heights[Math.max(0, i - 1)];
      const cur = heights[i];
      const next = heights[Math.min(BINS - 1, i + 1)];
      copy[i] = prev * 0.14 + cur * 0.72 + next * 0.14;
    }
    heights = copy;
  }

  function getDriftYAtX(xPx: number): number {
    const u = Math.max(0, Math.min(1, xPx / Math.max(1, vw)));
    const idx = u * (BINS - 1);
    const i0 = Math.floor(idx);
    const i1 = Math.min(BINS - 1, i0 + 1);
    const f = idx - i0;
    const h = heights[i0] * (1 - f) + heights[i1] * f;
    return vh - h;
  }

  function drawDrifts(): void {
    if (!driftCanvas || !driftCtx) return;
    driftCtx.clearRect(0, 0, vw, DRIFT_CANVAS_H);

    // Subtle back ridge (cool pale blue-gray depth behind main white bank)
    driftCtx.beginPath();
    driftCtx.moveTo(0, DRIFT_CANVAS_H);
    for (let i = 0; i < BINS; i++) {
      const x = (i / (BINS - 1)) * vw;
      const backLift = 2.5 + Math.sin((i / BINS) * Math.PI * 6 + 1.2) * 1.6;
      const y = DRIFT_CANVAS_H - (heights[i] + backLift);
      if (i === 0) driftCtx.lineTo(x, y);
      else driftCtx.lineTo(x, y);
    }
    driftCtx.lineTo(vw, DRIFT_CANVAS_H);
    driftCtx.closePath();
    driftCtx.fillStyle = 'rgba(220, 230, 232, 0.58)';
    driftCtx.fill();

    // Main fluffy white snowdrift bank
    driftCtx.beginPath();
    driftCtx.moveTo(0, DRIFT_CANVAS_H);
    for (let i = 0; i < BINS; i++) {
      const x = (i / (BINS - 1)) * vw;
      const y = DRIFT_CANVAS_H - heights[i];
      driftCtx.lineTo(x, y);
    }
    driftCtx.lineTo(vw, DRIFT_CANVAS_H);
    driftCtx.closePath();

    const grad = driftCtx.createLinearGradient(0, 0, 0, DRIFT_CANVAS_H);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
    grad.addColorStop(0.65, 'rgba(246, 249, 250, 0.97)');
    grad.addColorStop(1, 'rgba(232, 239, 240, 0.98)');
    driftCtx.fillStyle = grad;
    driftCtx.fill();

    // Delicate cool-silver crest contour so white snow reads cleanly against cream paper
    driftCtx.beginPath();
    for (let i = 0; i < BINS; i++) {
      const x = (i / (BINS - 1)) * vw;
      const y = DRIFT_CANVAS_H - heights[i];
      if (i === 0) driftCtx.moveTo(x, y);
      else driftCtx.lineTo(x, y);
    }
    driftCtx.strokeStyle = 'rgba(182, 198, 202, 0.55)';
    driftCtx.lineWidth = 1.25;
    driftCtx.stroke();
  }

  function createFlake(randomY: boolean, extraFlurry = false): SkyFlake {
    return {
      x: Math.random() * vw,
      y: randomY ? Math.random() * vh : -6 - Math.random() * 40,
      r: 1.7 + Math.random() * (extraFlurry ? 2.8 : 2.3),
      vx: (Math.random() - 0.5) * 0.45,
      vy: 0.65 + Math.random() * (extraFlurry ? 1.35 : 0.95),
      phase: Math.random() * Math.PI * 2,
      sway: 0.25 + Math.random() * 0.45,
      alpha: 0.55 + Math.random() * 0.4,
      fg: Math.random() < 0.25,
    };
  }

  function initStars(): void {
    const count = Math.max(36, Math.min(76, Math.floor((vw * vh) / 20000)));
    stars = Array.from({ length: count }, (_, idx) => {
      // Cluster stars mostly in upper 70% of sky, leaving horizon calm
      const yFrac = Math.pow(Math.random(), 1.35) * 0.72;
      const cross = idx < 7 && yFrac < 0.48;
      return {
        x: Math.random() * vw,
        y: yFrac * vh,
        r: cross ? 1.55 + Math.random() * 0.8 : 0.65 + Math.random() * 1.15,
        baseAlpha: cross ? 0.55 + Math.random() * 0.25 : 0.28 + Math.random() * 0.48,
        speed: 0.0007 + Math.random() * 0.0014,
        phase: Math.random() * Math.PI * 2,
        color: pick(STAR_TINTS),
        cross,
      };
    });
  }

  function drawNightStars(now: number): void {
    if (!skyCtx) return;
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const twinkle = reducedMotion ? 1 : 0.68 + 0.32 * Math.sin(now * s.speed + s.phase);
      const alpha = s.baseAlpha * twinkle;
      // Fade stars subtly toward lower sky so buildings & horizon stay serene
      const horizonFade = 1 - Math.max(0, (s.y / Math.max(1, vh) - 0.35) / 0.42);
      const finalAlpha = Math.max(0, alpha * Math.max(0.15, Math.min(1, horizonFade)));
      if (finalAlpha < 0.03) continue;

      skyCtx.save();
      skyCtx.globalAlpha = finalAlpha;
      skyCtx.fillStyle = s.color;
      skyCtx.beginPath();
      skyCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      skyCtx.fill();

      if (s.cross) {
        const arm = s.r * 3.1;
        skyCtx.strokeStyle = s.color;
        skyCtx.lineWidth = 0.85;
        skyCtx.globalAlpha = finalAlpha * 0.68;
        skyCtx.beginPath();
        skyCtx.moveTo(s.x - arm, s.y);
        skyCtx.lineTo(s.x + arm, s.y);
        skyCtx.moveTo(s.x, s.y - arm);
        skyCtx.lineTo(s.x, s.y + arm);
        skyCtx.stroke();
      }
      skyCtx.restore();
    }
  }

  function initFlakes(): void {
    const count = Math.max(36, Math.min(82, Math.floor(vw / 20)));
    flakes = Array.from({ length: count }, () => createFlake(true));
  }

  function resizeCanvases(): void {
    vw = window.innerWidth;
    vh = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    maxDrift = maxCapForViewport();

    if (skyCanvas && skyCtx) {
      skyCanvas.width = Math.max(1, Math.floor(vw * dpr));
      skyCanvas.height = Math.max(1, Math.floor(vh * dpr));
      skyCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (driftCanvas && driftCtx) {
      driftCanvas.width = Math.max(1, Math.floor(vw * dpr));
      driftCanvas.height = Math.max(1, Math.floor(DRIFT_CANVAS_H * dpr));
      driftCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    initStars();
    initFlakes();
    drawDrifts();
    if (reducedMotion && isDarkMode() && skyCtx) {
      skyCtx.clearRect(0, 0, vw, vh);
      drawNightStars(0);
    }
  }

  function pickLaunchX(preferredSide?: 'left' | 'right'): number {
    if (vw >= 1120) {
      const side = preferredSide ?? (Math.random() < 0.5 ? 'left' : 'right');
      const marginW = Math.max(110, (vw - 1024) / 2);
      if (side === 'left') {
        return 32 + Math.random() * Math.max(60, marginW - 44);
      }
      return vw - marginW + 12 + Math.random() * Math.max(60, marginW - 44);
    }
    return vw * (0.14 + Math.random() * 0.72);
  }

  function launchRocket(preferredSide?: 'left' | 'right'): void {
    const x = pickLaunchX(preferredSide);
    const startY = vh - 20;
    const targetY = vh * (vw >= 1120 ? 0.12 + Math.random() * 0.24 : 0.08 + Math.random() * 0.14);
    const dist = Math.max(180, startY - targetY);
    const rocketG = 0.11;
    const vy = -Math.sqrt(2 * rocketG * dist);
    rockets.push({
      x,
      y: startY,
      vx: (Math.random() - 0.5) * 0.55,
      vy,
      targetY,
      color: pick(DARK_PALETTE),
      trail: [],
    });
  }

  function explode(x: number, y: number, baseColor: string): void {
    const count = 22 + Math.floor(Math.random() * 14);
    const dualColor = Math.random() < 0.45 ? pick(DARK_PALETTE) : baseColor;

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.18;
      const spd = 1.0 + Math.random() * 2.1;
      sparks.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 0,
        maxLife: 48 + Math.floor(Math.random() * 30),
        size: 1.4 + Math.random() * 1.9,
        color: i % 2 === 0 ? baseColor : dualColor,
        twinkle: Math.random() * Math.PI * 2,
      });
    }

    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 2 * i) / 8 + Math.random() * 0.3;
      sparks.push({
        x,
        y,
        vx: Math.cos(angle) * 0.55,
        vy: Math.sin(angle) * 0.55,
        life: 0,
        maxLife: 34 + Math.floor(Math.random() * 14),
        size: 1.5,
        color: '#FAF8F3',
        twinkle: Math.random() * Math.PI * 2,
      });
    }
  }

  function triggerSalute(): void {
    if (document.hidden || reducedMotion) return;
    if (isDarkMode()) {
      launchRocket('left');
      window.setTimeout(() => launchRocket('right'), 260);
      if (vw >= 1200) {
        window.setTimeout(() => launchRocket('left'), 620);
      }
    } else {
      // On light theme, clicking 🎄 releases a joyful extra flurry of snow!
      const cap = 120;
      for (let i = 0; i < 20 && flakes.length < cap; i++) {
        flakes.push(createFlake(false, true));
      }
    }
  }

  resetDriftBase();
  resizeCanvases();

  // If reduced motion is enabled, render a calm static snowbank in light mode and exit
  if (reducedMotion) {
    window.addEventListener('resize', resizeCanvases);
    return;
  }

  function onThemeChange(): void {
    const dark = isDarkMode();
    if (dark === lastThemeDark) return;
    lastThemeDark = dark;

    if (skyCtx) skyCtx.clearRect(0, 0, vw, vh);
    if (dark) {
      // Dark theme: fireworks take over immediately above the buildings
      rockets = [];
      sparks = [];
      nextLaunchAt = performance.now() + 260;
      if (vw >= 1120) {
        launchRocket('left');
        window.setTimeout(() => {
          if (isDarkMode() && !document.hidden) launchRocket('right');
        }, 380);
      }
    } else {
      // Light theme: clear fireworks, restart gentle snowfall + drifts
      rockets = [];
      sparks = [];
      drawDrifts();
    }
  }

  const themeObserver = new MutationObserver(onThemeChange);
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });

  window.addEventListener('elka:salute', triggerSalute);
  window.addEventListener('resize', resizeCanvases);

  let frameCounter = 0;
  let rafId = 0;

  function renderFireworks(now: number): void {
    if (!skyCtx) return;
    skyCtx.clearRect(0, 0, vw, vh);
    drawNightStars(now);

    if (now >= nextLaunchAt && rockets.length < 2 && sparks.length < 180) {
      launchRocket();
      nextLaunchAt = now + 3000 + Math.random() * 2400;
    }

    skyCtx.save();
    skyCtx.globalCompositeOperation = 'lighter';

    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 9) r.trail.shift();

      r.x += r.vx;
      r.y += r.vy;
      r.vy += 0.11;

      for (let t = 0; t < r.trail.length; t++) {
        const pt = r.trail[t];
        skyCtx.fillStyle = r.color;
        skyCtx.globalAlpha = (t / r.trail.length) * 0.55;
        skyCtx.beginPath();
        skyCtx.arc(pt.x, pt.y, 1.5, 0, Math.PI * 2);
        skyCtx.fill();
      }

      skyCtx.globalAlpha = 0.92;
      skyCtx.fillStyle = r.color;
      skyCtx.beginPath();
      skyCtx.arc(r.x, r.y, 2.4, 0, Math.PI * 2);
      skyCtx.fill();

      if (r.y <= r.targetY || r.vy >= -0.35) {
        explode(r.x, r.y, r.color);
        rockets.splice(i, 1);
      }
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life += 1;
      if (s.life >= s.maxLife) {
        sparks.splice(i, 1);
        continue;
      }

      s.vx *= 0.965;
      s.vy = s.vy * 0.965 + 0.028;
      s.x += s.vx;
      s.y += s.vy;

      const progress = s.life / s.maxLife;
      const fade = (1 - progress) * (1 - progress);
      const twinkle = 0.72 + 0.28 * Math.sin(s.life * 0.38 + s.twinkle);
      skyCtx.globalAlpha = fade * twinkle * 0.85;
      skyCtx.fillStyle = s.color;
      skyCtx.beginPath();
      skyCtx.arc(s.x, s.y, s.size * (0.65 + (1 - progress) * 0.45), 0, Math.PI * 2);
      skyCtx.fill();
    }

    skyCtx.restore();
  }

  function renderSnowfall(): void {
    if (!skyCtx) return;
    skyCtx.clearRect(0, 0, vw, vh);
    frameCounter += 1;

    let driftDirty = false;
    const baseCount = Math.max(36, Math.min(82, Math.floor(vw / 20)));

    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i];
      f.phase += 0.018;
      f.x += f.vx + Math.sin(f.phase) * f.sway;
      f.y += f.vy;

      if (f.x < -8) f.x = vw + 8;
      if (f.x > vw + 8) f.x = -8;

      const groundY = getDriftYAtX(f.x);
      if (f.y >= groundY + 1) {
        depositSnow(f.x, f.r * 0.34);
        driftDirty = true;

        // Trim extra flurry flakes once they land so count stays calm
        if (flakes.length > baseCount) {
          flakes.splice(i, 1);
          continue;
        }
        const respawn = createFlake(false);
        flakes[i] = respawn;
        continue;
      }

      // Slightly cooler silver-blue halo so snowflakes clearly shimmer against warm cream paper
      skyCtx.beginPath();
      skyCtx.arc(f.x, f.y, f.r + 0.9, 0, Math.PI * 2);
      skyCtx.fillStyle = `rgba(148, 174, 188, ${(f.alpha * 0.44).toFixed(2)})`;
      skyCtx.fill();

      skyCtx.beginPath();
      skyCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      skyCtx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.98, f.alpha + 0.1).toFixed(2)})`;
      skyCtx.fill();
    }

    if (driftDirty) {
      if (frameCounter % 6 === 0) smoothDriftOnce();
      drawDrifts();
    }
  }

  function tick(now: number): void {
    rafId = window.requestAnimationFrame(tick);
    if (document.hidden) return;

    if (isDarkMode()) {
      renderFireworks(now);
    } else {
      renderSnowfall();
    }
  }

  if (isDarkMode()) {
    window.setTimeout(() => {
      if (isDarkMode() && !document.hidden && vw >= 1120) {
        launchRocket('left');
        window.setTimeout(() => {
          if (isDarkMode() && !document.hidden) launchRocket('right');
        }, 420);
      }
    }, 450);
  }

  rafId = window.requestAnimationFrame(tick);
  window.addEventListener('beforeunload', () => {
    window.cancelAnimationFrame(rafId);
    themeObserver.disconnect();
  });
}

initKremlinEffects();
