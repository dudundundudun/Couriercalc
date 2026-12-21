type ShellType = 'peony' | 'willow' | 'doubleRing' | 'crackle';

interface TrailPoint {
  x: number;
  y: number;
}

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  accentColor: string;
  shell: ShellType;
  trail: TrailPoint[];
  mini: boolean;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  drag: number;
  gravity: number;
  color: string;
  twinkle: number;
  trailMax: number;
  trail: TrailPoint[];
  hasCrackle: boolean;
  isSub: boolean;
}

interface SkyFlash {
  x: number;
  y: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
  peakAlpha: number;
}

interface Meteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  length: number;
  color: string;
}

interface SkyFlake {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  sway: number;
  swaySpeed: number;
  alpha: number;
  layer: 0 | 1 | 2; // 0: far, 1: mid, 2: foreground bokeh
  fg: boolean;
  windFactor: number;
  burstDamp: boolean;
  tinted: boolean;
}

interface SpindriftGrain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  life: number;
  maxLife: number;
}

interface CrestSparkle {
  u: number;
  offsetY: number;
  size: number;
  speed: number;
  phase: number;
  strength: number;
}

interface NightStar {
  x: number;
  y: number;
  r: number;
  baseAlpha: number;
  speed: number;
  speed2: number;
  phase: number;
  phase2: number;
  color: string;
  cross: boolean;
  haloSize: number;
}

interface SaluteDetail {
  x?: number;
  y?: number;
  color?: string;
  shell?: ShellType;
}

type ElkaWindow = Window & { __elkaWind?: number };

const DARK_PALETTE = ['#F8DFAA', '#E8BC6B', '#6AD1A6', '#F09986', '#FAF8F3'];
const STAR_TINTS = ['#FAF8F3', '#FAF8F3', '#DCECF2', '#F8DFAA', '#E8D5B0'];
const RUBY_ACCENT = '#F0645C';
const GOLD_BRIGHT = '#F8DFAA';
const GOLD_WARM = '#E8BC6B';
const EMERALD_SOFT = '#6AD1A6';
const IVORY = '#FAF8F3';

const DRIFT_CANVAS_H = 92;
const BINS = 120;
const BASE_SNOW_CAP = 0.42;
const MAX_DT_SEC = 0.05;
const THEME_FADE_SEC = 0.55;

const SKY_CLICK_EXCLUDE =
  'button, a, input, select, textarea, label, summary, details, [role="button"], ' +
  '#festive-header, #mobile-sticky-bar, #toast, #day-summary-banner, ' +
  '#view-calc, #view-log, #view-guide, .toast-anim, header, nav, footer, form, table, article, section, main, ' +
  '.rounded-3xl, .rounded-2xl, .rounded-xl, [data-no-sky-click]';

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function swapRemove<T>(arr: T[], index: number): void {
  const last = arr.length - 1;
  if (index < last) arr[index] = arr[last];
  arr.pop();
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function createGlowSprite(hex: string, size = 64): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const [r, g, b] = hexToRgb(hex);
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, `rgba(255, 255, 255, 1)`);
  grad.addColorStop(0.18, `rgba(${r}, ${g}, ${b}, 0.85)`);
  grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, 0.28)`);
  grad.addColorStop(0.75, `rgba(${r}, ${g}, ${b}, 0.06)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createFlashSprite(hex: string, size = 128): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const [r, g, b] = hexToRgb(hex);
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 1)`);
  grad.addColorStop(0.35, `rgba(${r}, ${g}, ${b}, 0.42)`);
  grad.addColorStop(0.7, `rgba(${r}, ${g}, ${b}, 0.1)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createFlakeSprite(coreHex: string, haloRgb: string, size = 32): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const [r, g, b] = hexToRgb(coreHex);
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.98)`);
  grad.addColorStop(0.36, `rgba(${r}, ${g}, ${b}, 0.9)`);
  grad.addColorStop(0.56, `rgba(${r}, ${g}, ${b}, 0.38)`);
  grad.addColorStop(0.74, `rgba(${haloRgb}, 0.14)`);
  grad.addColorStop(0.9, `rgba(${haloRgb}, 0.04)`);
  grad.addColorStop(1, `rgba(${haloRgb}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createBokehSprite(size = 48): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  grad.addColorStop(0.42, 'rgba(252, 254, 255, 0.6)');
  grad.addColorStop(0.7, 'rgba(222, 234, 242, 0.14)');
  grad.addColorStop(0.9, 'rgba(210, 226, 236, 0.04)');
  grad.addColorStop(1, 'rgba(210, 226, 236, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createSparkleSprite(size = 24): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half * 0.72);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(248, 252, 255, 0.55)');
  grad.addColorStop(1, 'rgba(220, 236, 245, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(half, 2);
  ctx.lineTo(half, size - 2);
  ctx.moveTo(2, half);
  ctx.lineTo(size - 2, half);
  ctx.stroke();
  return c;
}

function traceSmoothLine(
  ctx: CanvasRenderingContext2D,
  width: number,
  yAt: (i: number) => number,
  moveStart: boolean,
): void {
  const x0 = 0;
  const y0 = yAt(0);
  if (moveStart) ctx.moveTo(x0, y0);
  else ctx.lineTo(x0, y0);

  for (let i = 1; i < BINS - 1; i++) {
    const xCur = (i / (BINS - 1)) * width;
    const yCur = yAt(i);
    const xNext = ((i + 1) / (BINS - 1)) * width;
    const yNext = yAt(i + 1);
    const midX = (xCur + xNext) * 0.5;
    const midY = (yCur + yNext) * 0.5;
    ctx.quadraticCurveTo(xCur, yCur, midX, midY);
  }
  ctx.lineTo(width, yAt(BINS - 1));
}

function initKremlinEffects(): void {
  const skyCanvas = document.getElementById('fireworks-canvas') as HTMLCanvasElement | null;
  const skyCtx = skyCanvas?.getContext('2d') ?? null;
  const driftCanvas = document.getElementById('snow-drifts-canvas') as HTMLCanvasElement | null;
  const driftCtx = driftCanvas?.getContext('2d') ?? null;
  const fgCanvas = document.getElementById('snow-fg-canvas') as HTMLCanvasElement | null;
  const fgCtx = fgCanvas?.getContext('2d') ?? null;
  const backdropEl = document.querySelector('.kremlin-backdrop') as HTMLElement | null;
  const headerEl = document.getElementById('festive-header');
  const starGroupEl = document.getElementById('troitskaya-star-group') as SVGElement | null;
  const starHitEl = document.getElementById('ruby-star-hit') as HTMLButtonElement | null;

  if (!skyCanvas || !skyCtx) return;

  const win = window as ElkaWindow;
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = motionQuery.matches;
  const isDarkMode = (): boolean => document.documentElement.classList.contains('dark');

  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let headerHeight = headerEl ? Math.max(56, Math.round(headerEl.getBoundingClientRect().height)) : 68;
  let initialized = false;
  let destroyed = false;

  // Offscreen sprite cache (zero blur filters, zero per-frame gradient allocations)
  const glowSprites = new Map<string, HTMLCanvasElement>();
  const flashSprites = new Map<string, HTMLCanvasElement>();
  const allColors = new Set<string>([...DARK_PALETTE, ...STAR_TINTS, RUBY_ACCENT]);
  allColors.forEach((hex) => {
    glowSprites.set(hex, createGlowSprite(hex, 64));
    flashSprites.set(hex, createFlashSprite(hex, 128));
  });
  const flakeSprite = createFlakeSprite('#FFFFFF', '148, 176, 192', 32);
  const rubyFlakeSprite = createFlakeSprite('#FFF4F2', '232, 118, 112', 32);
  const bokehSprite = createBokehSprite(48);
  const sparkleSprite = createSparkleSprite(24);

  // Dark theme state
  let stars: NightStar[] = [];
  let rockets: Rocket[] = [];
  let sparks: Spark[] = [];
  let flashes: SkyFlash[] = [];
  let meteors: Meteor[] = [];
  let nextLaunchAt = performance.now() + 900;
  let nextMeteorAt = performance.now() + 10000 + Math.random() * 8000;
  let cadenceTwinNext = true;

  // Light theme state
  let flakes: SkyFlake[] = [];
  let spindrift: SpindriftGrain[] = [];
  let sparkles: CrestSparkle[] = [];
  let heights = new Float32Array(BINS);
  let smoothBuf = new Float32Array(BINS);
  let maxDrift = 40;
  let snowDeposited = 0;
  let lastSnowCap = BASE_SNOW_CAP;
  let sparkleBoost = 0; // 0..1 temporary festive shimmer boost
  let driftDirty = false;
  let smoothAccum = 0;
  let lastFgCleared = true;

  // Shared wind field (published to window.__elkaWind)
  let simTimeSec = 0;
  let currentWind = 0;
  let gustStartSec = 10 + Math.random() * 8;
  let gustDurationSec = 3.6;
  let gustPeak = 0;
  win.__elkaWind = 0;

  // Theme crossfade state (smooth ~0.55s twilight transition)
  let lastThemeDark = isDarkMode();
  let darkVis = lastThemeDark ? 1 : 0;
  let lightVis = lastThemeDark ? 0 : 1;

  // Managed timers
  const pendingTimers = new Set<number>();
  let starBurstTimer = 0;

  function scheduleTimer(fn: () => void, delayMs: number): number {
    const id = window.setTimeout(() => {
      pendingTimers.delete(id);
      if (destroyed) return;
      fn();
    }, delayMs);
    pendingTimers.add(id);
    return id;
  }

  function clearPendingTimers(): void {
    pendingTimers.forEach((id) => window.clearTimeout(id));
    pendingTimers.clear();
    if (starGroupEl) starGroupEl.classList.remove('is-bursting');
    starBurstTimer = 0;
  }

  function maxCapForViewport(): number {
    return vw < 640 ? 22 : 40;
  }

  function localCapAtT(t: number): number {
    if (vw < 640) {
      const edgeLift = Math.pow(Math.abs(t - 0.5) * 2, 2) * 5;
      return maxDrift + Math.sin(t * Math.PI * 3.6 + 0.7) * 3.2 + edgeLift;
    }
    const leftBank = t < 0.28 && vw >= 1120 ? Math.pow(1 - t / 0.28, 1.55) * 14 : 0;
    const rightBank = t > 0.78 && vw >= 1120 ? Math.pow((t - 0.78) / 0.22, 1.55) * 16 : 0;
    const generalEdge = Math.pow(Math.abs(t - 0.5) * 2, 2.1) * (vw >= 1120 ? 5 : 8);
    return maxDrift + Math.sin(t * Math.PI * 4.5 + 0.7) * 4.2 + generalEdge + leftBank + rightBank;
  }

  function applySnowCapProgress(val: number, force = false): void {
    if (!backdropEl) return;
    const clamped = clamp(val, BASE_SNOW_CAP, 1);
    if (!force && clamped - lastSnowCap < 0.01) return;
    lastSnowCap = clamped;
    backdropEl.style.setProperty('--snow-cap-progress', clamped.toFixed(2));
  }

  function resetDriftBase(): void {
    maxDrift = maxCapForViewport();
    const base = vw < 640 ? 5 : 9;
    for (let i = 0; i < BINS; i++) {
      const t = i / (BINS - 1);
      const edgeLift = Math.pow(Math.abs(t - 0.5) * 2, 2.2) * (vw < 640 ? 3 : 8);
      const ripple = Math.sin(t * Math.PI * 5 + 0.4) * 1.4 + Math.cos(t * Math.PI * 3) * 1.1;
      heights[i] = Math.max(3, base + edgeLift + ripple);
    }
    applySnowCapProgress(reducedMotion ? 0.58 : BASE_SNOW_CAP, true);
  }

  function clampDriftsToCap(): void {
    maxDrift = maxCapForViewport();
    for (let i = 0; i < BINS; i++) {
      const t = i / (BINS - 1);
      const cap = localCapAtT(t);
      if (heights[i] > cap) heights[i] = cap;
    }
  }

  function depositSnow(xPx: number, amount: number): boolean {
    const u = clamp(xPx / Math.max(1, vw), 0, 1);
    const center = u * (BINS - 1);
    const radius = 5;
    let grew = false;
    const iStart = Math.max(0, Math.floor(center - radius));
    const iEnd = Math.min(BINS - 1, Math.ceil(center + radius));
    for (let i = iStart; i <= iEnd; i++) {
      const d = (i - center) / radius;
      const weight = Math.exp(-d * d * 2.4);
      const cap = localCapAtT(i / (BINS - 1));
      const cur = heights[i];
      if (cur < cap) {
        const next = Math.min(cap, cur + amount * weight);
        if (next - cur > 0.005) {
          heights[i] = next;
          grew = true;
        }
      }
    }
    if (grew) {
      snowDeposited += amount;
      const progress = BASE_SNOW_CAP + Math.min(0.58, snowDeposited / 420);
      applySnowCapProgress(progress);
    }
    return grew;
  }

  function smoothDriftOnce(): void {
    for (let i = 0; i < BINS; i++) {
      const prev = heights[i > 0 ? i - 1 : 0];
      const cur = heights[i];
      const next = heights[i < BINS - 1 ? i + 1 : BINS - 1];
      smoothBuf[i] = prev * 0.14 + cur * 0.72 + next * 0.14;
    }
    const tmp = heights;
    heights = smoothBuf;
    smoothBuf = tmp;
  }

  function getDriftYAtX(xPx: number): number {
    const u = clamp(xPx / Math.max(1, vw), 0, 1);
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

    // Subtle cool back ridge giving depth behind the main snowbank
    driftCtx.beginPath();
    driftCtx.moveTo(0, DRIFT_CANVAS_H);
    traceSmoothLine(
      driftCtx,
      vw,
      (i) => {
        const backLift = 2.6 + Math.sin((i / BINS) * Math.PI * 6 + 1.2) * 1.7;
        return DRIFT_CANVAS_H - (heights[i] + backLift);
      },
      false,
    );
    driftCtx.lineTo(vw, DRIFT_CANVAS_H);
    driftCtx.closePath();
    driftCtx.fillStyle = 'rgba(218, 229, 234, 0.56)';
    driftCtx.fill();

    // Main fluffy white bank
    driftCtx.beginPath();
    driftCtx.moveTo(0, DRIFT_CANVAS_H);
    traceSmoothLine(driftCtx, vw, (i) => DRIFT_CANVAS_H - heights[i], false);
    driftCtx.lineTo(vw, DRIFT_CANVAS_H);
    driftCtx.closePath();

    const grad = driftCtx.createLinearGradient(0, 18, 0, DRIFT_CANVAS_H);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.97)');
    grad.addColorStop(0.58, 'rgba(246, 249, 251, 0.97)');
    grad.addColorStop(1, 'rgba(229, 237, 241, 0.98)');
    driftCtx.fillStyle = grad;
    driftCtx.fill();

    // Delicate silver-blue crest contour reading crisply against warm paper
    driftCtx.beginPath();
    traceSmoothLine(driftCtx, vw, (i) => DRIFT_CANVAS_H - heights[i], true);
    driftCtx.strokeStyle = 'rgba(176, 194, 204, 0.52)';
    driftCtx.lineWidth = 1.25;
    driftCtx.stroke();

    // Soft bright inner highlight just below the crest
    driftCtx.beginPath();
    traceSmoothLine(driftCtx, vw, (i) => DRIFT_CANVAS_H - heights[i] + 2.2, true);
    driftCtx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    driftCtx.lineWidth = 1.1;
    driftCtx.stroke();
  }

  function baseFlakeCount(): number {
    if (vw < 640) return Math.round(clamp(vw / 13, 24, 36));
    return Math.round(clamp(vw / 19, 44, 82));
  }

  function extraFlakeCap(): number {
    return vw < 640 ? 58 : 124;
  }

  function createFlake(randomY: boolean, extraFlurry = false): SkyFlake {
    const roll = Math.random();
    const layer: 0 | 1 | 2 = roll < 0.4 ? 0 : roll < 0.86 ? 1 : 2;
    const fg = layer === 2;

    let r: number;
    let vy: number;
    let vx: number;
    let sway: number;
    let swaySpeed: number;
    let alpha: number;
    let windFactor: number;

    if (layer === 0) {
      r = 1.0 + Math.random() * 0.7;
      vy = 0.36 + Math.random() * (extraFlurry ? 0.38 : 0.26);
      vx = (Math.random() - 0.5) * 0.14;
      sway = 0.14 + Math.random() * 0.18;
      swaySpeed = 0.011 + Math.random() * 0.008;
      alpha = 0.30 + Math.random() * 0.18;
      windFactor = 0.55;
    } else if (layer === 1) {
      r = 1.8 + Math.random() * (extraFlurry ? 1.2 : 1.0);
      vy = 0.68 + Math.random() * (extraFlurry ? 0.72 : 0.48);
      vx = (Math.random() - 0.5) * 0.24;
      sway = 0.26 + Math.random() * 0.28;
      swaySpeed = 0.015 + Math.random() * 0.01;
      alpha = 0.56 + Math.random() * 0.28;
      windFactor = 0.88;
    } else {
      // Soft larger foreground bokeh flakes drawn on #snow-fg-canvas
      r = 3.2 + Math.random() * (extraFlurry ? 2.2 : 1.9);
      vy = 1.15 + Math.random() * (extraFlurry ? 0.75 : 0.6);
      vx = (Math.random() - 0.5) * 0.3;
      sway = 0.38 + Math.random() * 0.32;
      swaySpeed = 0.018 + Math.random() * 0.011;
      alpha = 0.36 + Math.random() * 0.24;
      windFactor = 1.18;
    }

    return {
      x: Math.random() * vw,
      y: randomY ? Math.random() * vh : -10 - Math.random() * 44,
      r,
      vx,
      vy,
      phase: Math.random() * Math.PI * 2,
      sway,
      swaySpeed,
      alpha,
      layer,
      fg,
      windFactor,
      burstDamp: false,
      tinted: false,
    };
  }

  function initFlakes(): void {
    const count = baseFlakeCount();
    flakes = Array.from({ length: count }, () => createFlake(true));
  }

  function initSparkles(): void {
    const count = vw < 640 ? 15 : 23;
    sparkles = Array.from({ length: count }, () => ({
      u: 0.02 + Math.random() * 0.96,
      offsetY: 1.5 + Math.random() * 10,
      size: 6 + Math.random() * 6,
      speed: 1.1 + Math.random() * 2.1,
      phase: Math.random() * Math.PI * 2,
      strength: 0.45 + Math.random() * 0.55,
    }));
  }

  function initStars(): void {
    const count = Math.round(clamp((vw * vh) / 18500, 42, 88));
    stars = Array.from({ length: count }, (_, idx) => {
      const yFrac = Math.pow(Math.random(), 1.32) * 0.72;
      const cross = idx < 8 && yFrac < 0.46;
      const tier = Math.random();
      const r = cross
        ? 1.45 + Math.random() * 0.7
        : tier < 0.6
          ? 0.6 + Math.random() * 0.55
          : 1.05 + Math.random() * 0.7;
      return {
        x: Math.random() * vw,
        y: yFrac * vh,
        r,
        baseAlpha: cross ? 0.62 + Math.random() * 0.24 : 0.26 + Math.random() * 0.52,
        speed: 0.0007 + Math.random() * 0.0014,
        speed2: 0.0019 + Math.random() * 0.0023,
        phase: Math.random() * Math.PI * 2,
        phase2: Math.random() * Math.PI * 2,
        color: pick(STAR_TINTS),
        cross,
        haloSize: cross ? r * 8.5 : r * 4.8,
      };
    });
  }

  function safeTopY(): number {
    return clamp(headerHeight + (vw < 640 ? 28 : 22), 72, vh * 0.34);
  }

  function pickTargetY(isMobileOrTablet: boolean): number {
    if (!isMobileOrTablet) {
      return vh * (0.12 + Math.random() * 0.22);
    }
    const minY = Math.min(vh * 0.44, safeTopY() + 18);
    const maxY = Math.min(vh * 0.56, Math.max(minY + 34, minY + 125));
    return minY + Math.random() * Math.max(18, maxY - minY);
  }

  function pickLaunchX(preferredSide?: 'left' | 'right'): number {
    if (vw >= 1120) {
      const side = preferredSide ?? (Math.random() < 0.5 ? 'left' : 'right');
      const marginW = (vw - 1024) / 2;
      if (marginW < 76) {
        // Very narrow desktop margin: keep rockets near outer frame edge so bursts sit cleanly above buildings
        return side === 'left'
          ? 24 + Math.random() * Math.max(24, marginW + 30)
          : vw - 24 - Math.random() * Math.max(24, marginW + 30);
      }
      const usable = Math.max(40, marginW - 36);
      if (side === 'left') {
        return 22 + Math.random() * usable;
      }
      return vw - marginW + 14 + Math.random() * usable;
    }
    return vw * (0.16 + Math.random() * 0.68);
  }

  function chooseShellType(preferred?: ShellType): ShellType {
    if (preferred) return preferred;
    const roll = Math.random();
    if (roll < 0.42) return 'peony';
    if (roll < 0.66) return 'willow';
    if (roll < 0.87) return 'doubleRing';
    return 'crackle';
  }

  function sparkSoftCap(allowHeadroom = false): number {
    const base = vw < 640 ? 220 : 320;
    return allowHeadroom ? base + 80 : base;
  }

  function launchRocket(options?: {
    side?: 'left' | 'right';
    x?: number;
    targetY?: number;
    color?: string;
    accentColor?: string;
    shell?: ShellType;
    mini?: boolean;
  }): void {
    const x = options?.x ?? pickLaunchX(options?.side);
    const startY = vh - 16;
    const mobileOrTablet = vw < 1120;
    const targetY = clamp(options?.targetY ?? pickTargetY(mobileOrTablet), 48, Math.max(120, vh * 0.62));
    const dist = Math.max(140, startY - targetY);
    const rocketG = 0.115;
    const vy = -Math.sqrt(2 * rocketG * dist);
    const shell = chooseShellType(options?.shell);
    const color =
      options?.color ?? (shell === 'willow' ? (Math.random() < 0.6 ? GOLD_BRIGHT : GOLD_WARM) : pick(DARK_PALETTE));
    const accentColor =
      options?.accentColor ?? (color === EMERALD_SOFT ? GOLD_BRIGHT : pick(DARK_PALETTE));

    rockets.push({
      x,
      y: startY,
      vx: options?.x !== undefined ? (Math.random() - 0.5) * 0.3 : (Math.random() - 0.5) * 0.5,
      vy,
      targetY,
      color,
      accentColor,
      shell,
      trail: [],
      mini: Boolean(options?.mini),
    });
  }

  function spawnFlash(x: number, y: number, color: string, radius: number, peakAlpha = 0.09, maxLife = 20): void {
    if (flashes.length >= 6) flashes.shift();
    flashes.push({ x, y, radius, color, life: 0, maxLife, peakAlpha });
  }

  function pushSpark(s: Spark, allowHeadroom: boolean): void {
    if (sparks.length >= sparkSoftCap(allowHeadroom)) return;
    sparks.push(s);
  }

  function explode(
    x: number,
    y: number,
    baseColor: string,
    accentColor: string,
    shell: ShellType,
    mini = false,
  ): void {
    const scale = mini ? 0.68 : vw < 640 ? 0.86 : 1;
    const headroom = mini;
    const flashRadius = (mini ? 120 : shell === 'willow' ? 230 : 195) * (vw < 640 ? 0.78 : 1);
    spawnFlash(x, y, baseColor, flashRadius, mini ? 0.08 : 0.1, shell === 'willow' ? 24 : 19);

    if (shell === 'willow') {
      const count = mini ? 14 : vw < 640 ? 18 : 26;
      for (let i = 0; i < count; i++) {
        const theta = Math.random() * Math.PI * 2;
        const cosPhi = Math.random() * 2 - 1;
        const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
        const spd = (1.1 + Math.random() * 1.15) * scale;
        pushSpark(
          {
            x,
            y,
            vx: Math.cos(theta) * sinPhi * spd,
            vy: cosPhi * spd * 0.82 - 0.25,
            life: 0,
            maxLife: 80 + Math.random() * 34,
            size: 1.5 + Math.random() * 1.1,
            drag: 0.98,
            gravity: 0.042,
            color: i % 3 === 0 ? GOLD_WARM : GOLD_BRIGHT,
            twinkle: Math.random() * Math.PI * 2,
            trailMax: 8,
            trail: [{ x, y }],
            hasCrackle: false,
            isSub: false,
          },
          headroom,
        );
      }
      return;
    }

    if (shell === 'doubleRing') {
      const outerCount = mini ? 16 : vw < 640 ? 18 : 24;
      const innerCount = mini ? 8 : vw < 640 ? 10 : 13;
      const tilt = (Math.random() - 0.5) * 0.45;
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);
      const squash = 0.76 + Math.random() * 0.24;

      for (let i = 0; i < outerCount; i++) {
        const a = (Math.PI * 2 * i) / outerCount + (Math.random() - 0.5) * 0.07;
        const spd = (2.35 + (Math.random() - 0.5) * 0.28) * scale;
        const rx = Math.cos(a) * spd;
        const ry = Math.sin(a) * spd * squash;
        pushSpark(
          {
            x,
            y,
            vx: rx * cosT - ry * sinT,
            vy: rx * sinT + ry * cosT,
            life: 0,
            maxLife: 54 + Math.random() * 14,
            size: 1.8 + Math.random() * 1.0,
            drag: 0.966,
            gravity: 0.029,
            color: baseColor,
            twinkle: Math.random() * Math.PI * 2,
            trailMax: 5,
            trail: [{ x, y }],
            hasCrackle: false,
            isSub: false,
          },
          headroom,
        );
      }

      for (let i = 0; i < innerCount; i++) {
        const a = (Math.PI * 2 * i) / innerCount + 0.14;
        const spd = (1.18 + (Math.random() - 0.5) * 0.18) * scale;
        pushSpark(
          {
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            life: 0,
            maxLife: 42 + Math.random() * 12,
            size: 1.5 + Math.random() * 0.7,
            drag: 0.962,
            gravity: 0.024,
            color: accentColor === baseColor ? IVORY : accentColor,
            twinkle: Math.random() * Math.PI * 2,
            trailMax: 4,
            trail: [{ x, y }],
            hasCrackle: false,
            isSub: false,
          },
          headroom,
        );
      }
      return;
    }

    if (shell === 'crackle') {
      const count = mini ? 14 : vw < 640 ? 16 : 22;
      for (let i = 0; i < count; i++) {
        const theta = Math.random() * Math.PI * 2;
        const cosPhi = Math.random() * 2 - 1;
        const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
        const jitter = 0.85 + Math.random() * 0.3;
        const spd = 2.05 * jitter * scale;
        pushSpark(
          {
            x,
            y,
            vx: Math.cos(theta) * sinPhi * spd,
            vy: cosPhi * spd,
            life: 0,
            maxLife: 44 + Math.random() * 16,
            size: 1.7 + Math.random() * 0.9,
            drag: 0.964,
            gravity: 0.032,
            color: i % 3 === 0 ? IVORY : baseColor,
            twinkle: Math.random() * Math.PI * 2,
            trailMax: 5,
            trail: [{ x, y }],
            hasCrackle: !mini && i % 2 === 0,
            isSub: false,
          },
          headroom,
        );
      }
      return;
    }

    // Classic 3D-projected peony
    const count = mini ? 18 : vw < 640 ? 22 : 30;
    const dual = Math.random() < 0.5 ? accentColor : baseColor;
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const cosPhi = Math.random() * 2 - 1;
      const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
      const spd = (1.55 + Math.random() * 1.15) * scale;
      pushSpark(
        {
          x,
          y,
          vx: Math.cos(theta) * sinPhi * spd,
          vy: cosPhi * spd,
          life: 0,
          maxLife: 50 + Math.random() * 26,
          size: 1.6 + Math.random() * 1.2,
          drag: 0.967,
          gravity: 0.032,
          color: i % 2 === 0 ? baseColor : dual,
          twinkle: Math.random() * Math.PI * 2,
          trailMax: 5,
          trail: [{ x, y }],
          hasCrackle: false,
          isSub: false,
        },
        headroom,
      );
    }

    const coreCount = mini ? 4 : 6;
    for (let i = 0; i < coreCount; i++) {
      const a = (Math.PI * 2 * i) / coreCount + Math.random() * 0.35;
      pushSpark(
        {
          x,
          y,
          vx: Math.cos(a) * 0.58 * scale,
          vy: Math.sin(a) * 0.58 * scale,
          life: 0,
          maxLife: 30 + Math.random() * 12,
          size: 1.5,
          drag: 0.955,
          gravity: 0.018,
          color: IVORY,
          twinkle: Math.random() * Math.PI * 2,
          trailMax: 3,
          trail: [{ x, y }],
          hasCrackle: false,
          isSub: true,
        },
        headroom,
      );
    }
  }

  function spawnSnowPuff(x: number, y: number, count: number, tinted = false, upward = true): void {
    const cap = extraFlakeCap();
    for (let i = 0; i < count && flakes.length < cap; i++) {
      const angle = upward
        ? -Math.PI * 0.9 + Math.random() * Math.PI * 0.8
        : Math.random() * Math.PI * 2;
      const spd = 1.4 + Math.random() * 2.4;
      const fg = i % 5 === 0;
      flakes.push({
        x,
        y,
        r: fg ? 3.0 + Math.random() * 1.4 : 1.7 + Math.random() * 1.2,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd + 0.55,
        phase: Math.random() * Math.PI * 2,
        sway: 0.25 + Math.random() * 0.3,
        swaySpeed: 0.018 + Math.random() * 0.012,
        alpha: fg ? 0.55 : 0.78 + Math.random() * 0.18,
        layer: fg ? 2 : 1,
        fg,
        windFactor: fg ? 1.05 : 0.8,
        burstDamp: true,
        tinted,
      });
    }
    sparkleBoost = Math.min(1, sparkleBoost + 0.45);
  }

  function spawnFlurry(count: number): void {
    const cap = extraFlakeCap();
    for (let i = 0; i < count && flakes.length < cap; i++) {
      flakes.push(createFlake(false, true));
    }
    sparkleBoost = Math.min(1, sparkleBoost + 0.65);
  }

  function spawnMeteor(): void {
    const fromLeft = Math.random() < 0.65;
    const x = fromLeft ? vw * (0.06 + Math.random() * 0.52) : vw * (0.42 + Math.random() * 0.52);
    const y = vh * (0.05 + Math.random() * 0.28);
    const dirX = fromLeft ? 1 : -1;
    const speed = vw < 640 ? 6.5 : 8.8;
    const angle = 0.28 + Math.random() * 0.22;
    meteors.push({
      x,
      y,
      vx: Math.cos(angle) * speed * dirX,
      vy: Math.sin(angle) * speed,
      life: 0,
      maxLife: 44 + Math.random() * 24,
      length: vw < 640 ? 52 : 84,
      color: Math.random() < 0.5 ? IVORY : GOLD_BRIGHT,
    });
  }

  function scheduleWelcomeTwin(delayFirstMs = 260): void {
    scheduleTimer(() => {
      if (!isDarkMode() || document.hidden) return;
      launchRocket({ side: 'left', shell: 'peony' });
      scheduleTimer(() => {
        if (!isDarkMode() || document.hidden) return;
        launchRocket({ side: 'right', shell: 'doubleRing', color: EMERALD_SOFT, accentColor: GOLD_BRIGHT });
      }, 420);
    }, delayFirstMs);
  }

  function drawStaticReducedMotion(): void {
    skyCtx?.clearRect(0, 0, vw, vh);
    if (fgCtx) fgCtx.clearRect(0, 0, vw, vh);
    if (isDarkMode()) {
      drawNightStars(0, 1);
    } else {
      drawDrifts();
      drawCrestSparkles(0.4, 1);
    }
  }

  function resizeCanvases(): void {
    const newVw = window.innerWidth;
    const newVh = window.innerHeight;
    const newDpr = Math.min(window.devicePixelRatio || 1, 2);

    const significant =
      !initialized ||
      Math.abs(newVw - vw) > 4 ||
      Math.abs(newVh - vh) > 140 ||
      Math.abs(newDpr - dpr) > 0.01;

    vw = newVw;
    vh = newVh;
    dpr = newDpr;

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
    if (fgCanvas && fgCtx) {
      fgCanvas.width = Math.max(1, Math.floor(vw * dpr));
      fgCanvas.height = Math.max(1, Math.floor(vh * dpr));
      fgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    if (significant) {
      clampDriftsToCap();
      initStars();
      initFlakes();
      initSparkles();
      initialized = true;
    } else {
      clampDriftsToCap();
      for (let i = 0; i < rockets.length; i++) {
        rockets[i].targetY = clamp(rockets[i].targetY, 44, Math.max(120, vh * 0.62));
      }
    }

    drawDrifts();
    if (reducedMotion) {
      drawStaticReducedMotion();
    }
  }

  function drawNightStars(now: number, vis: number): void {
    if (!skyCtx || vis <= 0.005) return;
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const twinkle = reducedMotion
        ? 1
        : 0.68 +
          0.22 * Math.sin(now * s.speed + s.phase) +
          0.12 * Math.sin(now * s.speed2 + s.phase2);
      const horizonFade = clamp(1 - Math.max(0, (s.y / Math.max(1, vh) - 0.34) / 0.42), 0.14, 1);
      const finalAlpha = s.baseAlpha * twinkle * horizonFade * vis;
      if (finalAlpha < 0.025) continue;

      const sprite = glowSprites.get(s.color);
      if (sprite && (s.cross || s.r > 1.15)) {
        const hs = s.haloSize;
        skyCtx.globalAlpha = finalAlpha * (s.cross ? 0.68 : 0.42);
        skyCtx.drawImage(sprite, s.x - hs * 0.5, s.y - hs * 0.5, hs, hs);
      }

      skyCtx.globalAlpha = finalAlpha;
      skyCtx.fillStyle = s.color;
      skyCtx.beginPath();
      skyCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      skyCtx.fill();

      if (s.cross) {
        const arm = s.r * 3.1;
        skyCtx.strokeStyle = s.color;
        skyCtx.lineWidth = 0.85;
        skyCtx.globalAlpha = finalAlpha * 0.62;
        skyCtx.beginPath();
        skyCtx.moveTo(s.x - arm, s.y);
        skyCtx.lineTo(s.x + arm, s.y);
        skyCtx.moveTo(s.x, s.y - arm);
        skyCtx.lineTo(s.x, s.y + arm);
        skyCtx.stroke();
      }
    }
    skyCtx.globalAlpha = 1;
  }

  function updateAndDrawFireworks(now: number, step: number, vis: number): void {
    if (!skyCtx) return;
    drawNightStars(now, vis);

    if (isDarkMode() && !reducedMotion) {
      if (now >= nextLaunchAt && rockets.length < 2 && sparks.length < sparkSoftCap(false)) {
        if (cadenceTwinNext) {
          const firstSide: 'left' | 'right' = Math.random() < 0.5 ? 'left' : 'right';
          const secondSide: 'left' | 'right' = firstSide === 'left' ? 'right' : 'left';
          launchRocket({ side: firstSide });
          const gap = 420 + Math.random() * 260;
          scheduleTimer(() => {
            if (isDarkMode() && !document.hidden) launchRocket({ side: secondSide });
          }, gap);
          nextLaunchAt = now + 4600 + Math.random() * 2400;
          cadenceTwinNext = Math.random() < 0.45;
        } else {
          launchRocket();
          nextLaunchAt = now + 3200 + Math.random() * 2100;
          cadenceTwinNext = Math.random() < 0.6;
        }
      }

      if (now >= nextMeteorAt && meteors.length === 0) {
        spawnMeteor();
        nextMeteorAt = now + 12000 + Math.random() * 10000;
      }
    }

    skyCtx.globalCompositeOperation = 'lighter';

    // Gentle radial sky flashes behind buildings
    for (let i = flashes.length - 1; i >= 0; i--) {
      const fl = flashes[i];
      fl.life += step;
      if (fl.life >= fl.maxLife) {
        swapRemove(flashes, i);
        continue;
      }
      const p = fl.life / fl.maxLife;
      const env = p < 0.2 ? p / 0.2 : Math.pow(1 - (p - 0.2) / 0.8, 1.8);
      const sprite = flashSprites.get(fl.color);
      if (sprite) {
        const size = fl.radius * (1 + p * 0.25) * 2;
        skyCtx.globalAlpha = env * fl.peakAlpha * vis;
        skyCtx.drawImage(sprite, fl.x - size * 0.5, fl.y - size * 0.5, size, size);
      }
    }

    // Rare upper-sky shooting star
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      m.life += step;
      if (m.life >= m.maxLife) {
        swapRemove(meteors, i);
        continue;
      }
      m.x += m.vx * step;
      m.y += m.vy * step;
      const p = m.life / m.maxLife;
      const alpha = (p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85) * 0.72 * vis;
      const norm = Math.hypot(m.vx, m.vy) || 1;
      const tx = m.x - (m.vx / norm) * m.length;
      const ty = m.y - (m.vy / norm) * m.length;

      const grad = skyCtx.createLinearGradient(tx, ty, m.x, m.y);
      grad.addColorStop(0, 'rgba(250, 248, 243, 0)');
      grad.addColorStop(1, 'rgba(250, 248, 243, 0.95)');
      skyCtx.strokeStyle = grad;
      skyCtx.lineWidth = 1.6;
      skyCtx.lineCap = 'round';
      skyCtx.globalAlpha = alpha;
      skyCtx.beginPath();
      skyCtx.moveTo(tx, ty);
      skyCtx.lineTo(m.x, m.y);
      skyCtx.stroke();

      const headSprite = glowSprites.get(m.color);
      if (headSprite) {
        skyCtx.globalAlpha = alpha;
        skyCtx.drawImage(headSprite, m.x - 9, m.y - 9, 18, 18);
      }
    }

    // Ascending rockets
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 9) r.trail.shift();

      r.x += r.vx * step;
      r.y += r.vy * step;
      r.vy += 0.115 * step;

      if (r.trail.length >= 2) {
        skyCtx.lineCap = 'round';
        skyCtx.lineJoin = 'round';
        skyCtx.strokeStyle = r.color;
        skyCtx.lineWidth = r.mini ? 1.5 : 2.1;
        skyCtx.globalAlpha = 0.42 * vis;
        skyCtx.beginPath();
        skyCtx.moveTo(r.trail[0].x, r.trail[0].y);
        for (let t = 1; t < r.trail.length; t++) {
          skyCtx.lineTo(r.trail[t].x, r.trail[t].y);
        }
        skyCtx.lineTo(r.x, r.y);
        skyCtx.stroke();
      }

      const headSprite = glowSprites.get(r.color);
      if (headSprite) {
        const hs = r.mini ? 14 : 18;
        skyCtx.globalAlpha = 0.9 * vis;
        skyCtx.drawImage(headSprite, r.x - hs * 0.5, r.y - hs * 0.5, hs, hs);
      }

      if (r.y <= r.targetY || r.vy >= -0.35) {
        explode(r.x, r.y, r.color, r.accentColor, r.shell, r.mini);
        swapRemove(rockets, i);
      }
    }

    // Sparks with tapered ribbon trails
    skyCtx.lineCap = 'round';
    skyCtx.lineJoin = 'round';
    const subCap = sparkSoftCap(true);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life += step;
      if (s.life >= s.maxLife) {
        swapRemove(sparks, i);
        continue;
      }

      if (s.trail.length === 0 || Math.hypot(s.x - s.trail[s.trail.length - 1].x, s.y - s.trail[s.trail.length - 1].y) >= 1.2) {
        s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > s.trailMax) s.trail.shift();
      }

      const dragFactor = Math.pow(s.drag, step);
      s.vx *= dragFactor;
      s.vy = s.vy * dragFactor + s.gravity * step;
      s.x += s.vx * step;
      s.y += s.vy * step;

      const progress = s.life / s.maxLife;
      if (s.hasCrackle && progress >= 0.78) {
        s.hasCrackle = false;
        const pops = Math.random() < 0.5 ? 2 : 3;
        for (let k = 0; k < pops && sparks.length < subCap; k++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 0.9 + Math.random() * 1.1;
          sparks.push({
            x: s.x,
            y: s.y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            life: 0,
            maxLife: 16 + Math.random() * 8,
            size: 1.15 + Math.random() * 0.45,
            drag: 0.92,
            gravity: 0.025,
            color: IVORY,
            twinkle: Math.random() * Math.PI * 2,
            trailMax: 2,
            trail: [{ x: s.x, y: s.y }],
            hasCrackle: false,
            isSub: true,
          });
        }
      }

      const fade = (1 - progress) * (1 - progress);
      const twinkle = s.isSub
        ? 0.5 + 0.5 * Math.sin(s.life * 0.95 + s.twinkle)
        : 0.74 + 0.26 * Math.sin(s.life * 0.36 + s.twinkle);
      const alpha = fade * twinkle * vis;
      if (alpha < 0.02) continue;

      const tLen = s.trail.length;
      if (tLen >= 2) {
        const mid = Math.floor(tLen * 0.5);
        skyCtx.strokeStyle = s.color;
        if (mid >= 1) {
          skyCtx.lineWidth = s.size * 0.62;
          skyCtx.globalAlpha = alpha * 0.28;
          skyCtx.beginPath();
          skyCtx.moveTo(s.trail[0].x, s.trail[0].y);
          for (let k = 1; k <= mid; k++) skyCtx.lineTo(s.trail[k].x, s.trail[k].y);
          skyCtx.stroke();
        }
        skyCtx.lineWidth = s.size * 0.95;
        skyCtx.globalAlpha = alpha * 0.62;
        skyCtx.beginPath();
        skyCtx.moveTo(s.trail[mid].x, s.trail[mid].y);
        for (let k = mid + 1; k < tLen; k++) skyCtx.lineTo(s.trail[k].x, s.trail[k].y);
        skyCtx.lineTo(s.x, s.y);
        skyCtx.stroke();
      }

      const sprite = glowSprites.get(s.color);
      if (sprite) {
        const gs = s.size * (s.isSub ? 5.2 : 6.0) * (0.72 + (1 - progress) * 0.36);
        skyCtx.globalAlpha = alpha * 0.92;
        skyCtx.drawImage(sprite, s.x - gs * 0.5, s.y - gs * 0.5, gs, gs);
      }
    }

    skyCtx.globalCompositeOperation = 'source-over';
    skyCtx.globalAlpha = 1;
  }

  function updateWind(dtSec: number): void {
    simTimeSec += dtSec;
    const base =
      Math.sin(simTimeSec * 0.23) * 0.28 + Math.sin(simTimeSec * 0.51 + 1.3) * 0.14;

    let gust = 0;
    if (simTimeSec >= gustStartSec) {
      if (gustPeak === 0) {
        gustPeak = (Math.random() < 0.5 ? -1 : 1) * (1.0 + Math.random() * 0.85);
        gustDurationSec = 3.0 + Math.random() * 1.4;
      }
      const u = (simTimeSec - gustStartSec) / gustDurationSec;
      if (u >= 1) {
        gustPeak = 0;
        gustStartSec = simTimeSec + 13 + Math.random() * 11;
      } else {
        gust = Math.sin(u * Math.PI) * gustPeak;
      }
    }

    currentWind = base + gust;
    win.__elkaWind = currentWind;
  }

  function drawCrestSparkles(vis: number, staticAlpha?: number): void {
    if (!fgCtx || vis <= 0.005) return;
    const boost = 1 + sparkleBoost * 0.7;
    for (let i = 0; i < sparkles.length; i++) {
      const sp = sparkles[i];
      const wave =
        staticAlpha !== undefined
          ? staticAlpha
          : Math.max(0, Math.sin(simTimeSec * sp.speed + sp.phase));
      const twinkle = Math.pow(wave, 5);
      const alpha = twinkle * sp.strength * 0.85 * vis * boost;
      if (alpha < 0.06) continue;

      const x = sp.u * vw;
      const y = getDriftYAtX(x) + sp.offsetY;
      const sz = sp.size * (0.75 + twinkle * 0.45);
      fgCtx.globalAlpha = Math.min(1, alpha);
      fgCtx.drawImage(sparkleSprite, x - sz * 0.5, y - sz * 0.5, sz, sz);
    }
    fgCtx.globalAlpha = 1;
  }

  function updateAndDrawSnowfall(dtSec: number, step: number, vis: number): void {
    if (!skyCtx) return;
    const baseCount = baseFlakeCount();
    const useFgCanvas = Boolean(fgCtx);

    if (sparkleBoost > 0) {
      sparkleBoost = Math.max(0, sparkleBoost - dtSec * 0.35);
    }

    if (isDarkMode() && vis <= 0.005) return;

    // Gentle spindrift skimming across drift crest during wind gusts
    if (isDarkMode() === false && Math.abs(currentWind) > 0.75 && spindrift.length < 12 && Math.random() < 0.25 * step) {
      const fromLeft = currentWind > 0;
      const startX = fromLeft ? Math.random() * vw * 0.45 : vw * (0.55 + Math.random() * 0.45);
      spindrift.push({
        x: startX,
        y: getDriftYAtX(startX) - 1 - Math.random() * 4,
        vx: currentWind * (1.8 + Math.random() * 1.2),
        vy: -0.25 - Math.random() * 0.25,
        r: 1.0 + Math.random() * 0.9,
        alpha: 0.32 + Math.random() * 0.24,
        life: 0,
        maxLife: 24 + Math.random() * 20,
      });
    }

    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i];
      if (f.burstDamp) {
        const d = Math.pow(0.955, step);
        f.vx *= d;
        f.vy = f.vy * d + 0.025 * step;
        if (Math.abs(f.vx) < 0.35 && f.vy > 0.55) {
          f.burstDamp = false;
        }
      }

      f.phase += f.swaySpeed * step;
      f.x += (f.vx + Math.sin(f.phase) * f.sway + currentWind * f.windFactor) * step;
      f.y += f.vy * step;

      if (f.x < -14) f.x = vw + 14;
      if (f.x > vw + 14) f.x = -14;

      if (f.fg) {
        if (f.y > vh + f.r * 3) {
          if (flakes.length > baseCount) {
            swapRemove(flakes, i);
            continue;
          }
          flakes[i] = createFlake(false);
          continue;
        }
      } else {
        const groundY = getDriftYAtX(f.x);
        if (f.y >= groundY + 1) {
          if (!isDarkMode() && depositSnow(f.x, f.r * 0.32)) {
            driftDirty = true;
          }
          if (flakes.length > baseCount) {
            swapRemove(flakes, i);
            continue;
          }
          flakes[i] = createFlake(false);
          continue;
        }
      }

      const drawAlpha = f.alpha * vis;
      if (drawAlpha < 0.02) continue;

      if (f.fg && useFgCanvas && fgCtx) {
        const sz = f.r * 5.2;
        fgCtx.globalAlpha = drawAlpha;
        fgCtx.drawImage(bokehSprite, f.x - sz * 0.5, f.y - sz * 0.5, sz, sz);
      } else {
        const sprite = f.tinted ? rubyFlakeSprite : flakeSprite;
        const sz = f.r * 3.8;
        skyCtx.globalAlpha = drawAlpha;
        skyCtx.drawImage(sprite, f.x - sz * 0.5, f.y - sz * 0.5, sz, sz);
      }
    }

    // Spindrift grains on foreground canvas
    if (useFgCanvas && fgCtx && spindrift.length > 0) {
      fgCtx.fillStyle = '#FFFFFF';
      for (let i = spindrift.length - 1; i >= 0; i--) {
        const g = spindrift[i];
        g.life += step;
        if (g.life >= g.maxLife) {
          swapRemove(spindrift, i);
          continue;
        }
        g.x += g.vx * step;
        g.y += g.vy * step;
        g.vy += 0.015 * step;
        const p = g.life / g.maxLife;
        fgCtx.globalAlpha = g.alpha * Math.sin(p * Math.PI) * vis;
        fgCtx.beginPath();
        fgCtx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
        fgCtx.fill();
      }
    }

    if (useFgCanvas) {
      drawCrestSparkles(vis);
    }

    skyCtx.globalAlpha = 1;
    if (fgCtx) fgCtx.globalAlpha = 1;

    if (driftDirty) {
      smoothAccum += step;
      if (smoothAccum >= 6) {
        smoothAccum = 0;
        smoothDriftOnce();
      }
      drawDrifts();
      driftDirty = false;
    }
  }

  function handleThemeChange(): void {
    const dark = isDarkMode();
    if (dark === lastThemeDark) return;
    lastThemeDark = dark;

    clearPendingTimers();

    if (reducedMotion) {
      darkVis = dark ? 1 : 0;
      lightVis = dark ? 0 : 1;
      rockets = [];
      sparks = [];
      flashes = [];
      meteors = [];
      spindrift = [];
      drawStaticReducedMotion();
      return;
    }

    if (dark) {
      nextLaunchAt = performance.now() + 2600;
      scheduleWelcomeTwin(260);
    } else {
      // Gentle transition back to snowfall: keep old sparks fading smoothly via darkVis
      spindrift = [];
      drawDrifts();
    }
  }

  function handleSalute(e: Event): void {
    if (document.hidden || reducedMotion) return;
    const detail = (e as CustomEvent<SaluteDetail | undefined>).detail;
    if (isDarkMode()) {
      if (detail?.x !== undefined || detail?.y !== undefined) {
        launchRocket({
          x: detail.x,
          targetY: detail.y,
          color: detail.color,
          shell: detail.shell,
        });
        return;
      }
      launchRocket({ side: 'left', shell: 'peony' });
      scheduleTimer(() => {
        if (isDarkMode() && !document.hidden) {
          launchRocket({ side: 'right', shell: 'willow' });
        }
      }, 260);
      if (vw >= 1200) {
        scheduleTimer(() => {
          if (isDarkMode() && !document.hidden) {
            launchRocket({ side: 'left', shell: 'doubleRing', color: EMERALD_SOFT, accentColor: GOLD_BRIGHT });
          }
        }, 640);
      }
    } else {
      spawnFlurry(vw < 640 ? 12 : 20);
    }
  }

  function handleTripSaved(): void {
    if (document.hidden || reducedMotion) return;
    if (isDarkMode()) {
      launchRocket({
        color: EMERALD_SOFT,
        accentColor: GOLD_BRIGHT,
        shell: Math.random() < 0.6 ? 'doubleRing' : 'peony',
        mini: true,
      });
    } else {
      const cx = vw * (0.28 + Math.random() * 0.44);
      const cy = Math.max(vh * 0.68, vh - 160);
      spawnSnowPuff(cx, cy, vw < 640 ? 10 : 16, false, true);
    }
  }

  function handleMilestone(): void {
    if (document.hidden || reducedMotion) return;
    if (isDarkMode()) {
      launchRocket({ side: 'left', shell: 'willow', color: GOLD_BRIGHT });
      scheduleTimer(() => {
        if (isDarkMode() && !document.hidden) {
          launchRocket({ side: 'right', shell: 'doubleRing', color: EMERALD_SOFT, accentColor: GOLD_BRIGHT });
        }
      }, 360);
      if (vw >= 1120) {
        scheduleTimer(() => {
          if (isDarkMode() && !document.hidden) {
            launchRocket({ side: 'left', shell: 'crackle', color: GOLD_WARM, accentColor: IVORY });
          }
        }, 760);
      }
    } else {
      spawnFlurry(vw < 640 ? 16 : 26);
    }
  }

  function handleStarClick(e: MouseEvent): void {
    e.stopPropagation();
    if (document.hidden) return;

    if (starGroupEl) {
      starGroupEl.classList.remove('is-bursting');
      starGroupEl.getBoundingClientRect();
      starGroupEl.classList.add('is-bursting');
      if (starBurstTimer) {
        window.clearTimeout(starBurstTimer);
        pendingTimers.delete(starBurstTimer);
      }
      starBurstTimer = scheduleTimer(() => {
        starGroupEl.classList.remove('is-bursting');
        starBurstTimer = 0;
      }, 700);
    }

    if (reducedMotion) return;

    const rect = starHitEl?.getBoundingClientRect();
    const cx = rect && rect.width > 0 ? rect.left + rect.width * 0.5 : vw - 100;
    const cy = rect && rect.height > 0 ? rect.top + rect.height * 0.5 : Math.max(120, vh * 0.42);

    if (isDarkMode()) {
      explode(cx, cy, RUBY_ACCENT, GOLD_BRIGHT, 'peony', true);
      spawnFlash(cx, cy, RUBY_ACCENT, 130, 0.14, 22);
    } else {
      spawnSnowPuff(cx, cy, vw < 640 ? 11 : 17, true, false);
    }
  }

  function handleDocumentClick(e: MouseEvent): void {
    if (document.hidden || reducedMotion || e.button !== 0) return;
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (target.closest(SKY_CLICK_EXCLUDE)) return;

    const x = clamp(e.clientX, 20, Math.max(20, vw - 20));
    const y = clamp(e.clientY, 24, Math.max(24, vh - 40));

    if (isDarkMode()) {
      const shells: readonly ShellType[] = ['peony', 'doubleRing', 'crackle'];
      const color = pick(DARK_PALETTE);
      const accent = color === EMERALD_SOFT ? GOLD_BRIGHT : pick(DARK_PALETTE);
      explode(x, y, color, accent, pick(shells), true);
    } else {
      spawnSnowPuff(x, y, vw < 640 ? 10 : 14, false, false);
    }
  }

  function handleMotionChange(e: MediaQueryListEvent): void {
    reducedMotion = e.matches;
    if (reducedMotion) {
      clearPendingTimers();
      window.cancelAnimationFrame(rafId);
      rafId = 0;
      rockets = [];
      sparks = [];
      flashes = [];
      meteors = [];
      spindrift = [];
      darkVis = isDarkMode() ? 1 : 0;
      lightVis = isDarkMode() ? 0 : 1;
      drawStaticReducedMotion();
    } else if (!rafId && !destroyed) {
      lastTickAt = performance.now();
      rafId = window.requestAnimationFrame(tick);
    }
  }

  resetDriftBase();
  resizeCanvases();

  const headerObserver =
    headerEl && typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver((entries) => {
          const h = entries[0]?.contentRect.height;
          if (h && h > 0) headerHeight = Math.round(h);
        })
      : null;
  if (headerObserver && headerEl) headerObserver.observe(headerEl);

  const themeObserver = new MutationObserver(handleThemeChange);
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });

  window.addEventListener('elka:salute', handleSalute);
  window.addEventListener('elka:trip-saved', handleTripSaved);
  window.addEventListener('elka:milestone', handleMilestone);
  window.addEventListener('resize', resizeCanvases);
  document.addEventListener('click', handleDocumentClick);
  starHitEl?.addEventListener('click', handleStarClick);
  if (typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', handleMotionChange);
  }

  let rafId = 0;
  let lastTickAt = performance.now();

  function tick(now: number): void {
    if (destroyed) return;
    rafId = window.requestAnimationFrame(tick);

    const rawDt = (now - lastTickAt) / 1000;
    lastTickAt = now;
    if (document.hidden || reducedMotion) return;

    const dtSec = clamp(rawDt, 0, MAX_DT_SEC);
    const step = dtSec * 60;
    const dark = isDarkMode();

    // Smooth ~0.55s twilight crossfade envelopes
    const fadeRate = dtSec / THEME_FADE_SEC;
    darkVis = dark ? Math.min(1, darkVis + fadeRate) : Math.max(0, darkVis - fadeRate);
    lightVis = dark ? Math.max(0, lightVis - fadeRate) : Math.min(1, lightVis + fadeRate);

    if (lightVis > 0.005 || !dark) {
      updateWind(dtSec);
    } else if (Math.abs(currentWind) > 0.01) {
      currentWind *= Math.pow(0.92, step);
      win.__elkaWind = Math.abs(currentWind) <= 0.01 ? 0 : currentWind;
    }

    skyCtx?.clearRect(0, 0, vw, vh);

    if (fgCtx) {
      if (lightVis > 0.005) {
        fgCtx.clearRect(0, 0, vw, vh);
        lastFgCleared = false;
      } else if (!lastFgCleared) {
        fgCtx.clearRect(0, 0, vw, vh);
        lastFgCleared = true;
      }
    }

    if (darkVis > 0.005) {
      updateAndDrawFireworks(now, step, darkVis);
    } else if (rockets.length || sparks.length || flashes.length || meteors.length) {
      rockets = [];
      sparks = [];
      flashes = [];
      meteors = [];
    }

    if (lightVis > 0.005) {
      updateAndDrawSnowfall(dtSec, step, lightVis);
    }
  }

  function cleanup(): void {
    if (destroyed) return;
    destroyed = true;
    clearPendingTimers();
    if (rafId) window.cancelAnimationFrame(rafId);
    themeObserver.disconnect();
    headerObserver?.disconnect();
    window.removeEventListener('elka:salute', handleSalute);
    window.removeEventListener('elka:trip-saved', handleTripSaved);
    window.removeEventListener('elka:milestone', handleMilestone);
    window.removeEventListener('resize', resizeCanvases);
    document.removeEventListener('click', handleDocumentClick);
    starHitEl?.removeEventListener('click', handleStarClick);
    if (typeof motionQuery.removeEventListener === 'function') {
      motionQuery.removeEventListener('change', handleMotionChange);
    }
    window.removeEventListener('pagehide', cleanup);
    window.removeEventListener('beforeunload', cleanup);
  }

  window.addEventListener('pagehide', cleanup);
  window.addEventListener('beforeunload', cleanup);

  if (reducedMotion) {
    drawStaticReducedMotion();
    return;
  }

  if (isDarkMode()) {
    scheduleWelcomeTwin(450);
  }

  rafId = window.requestAnimationFrame(tick);
}

initKremlinEffects();
