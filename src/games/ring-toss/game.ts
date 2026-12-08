import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const RINGS_PER_ROUND = 10;
/** Seconds a ring spends in the air. */
export const FLIGHT_TIME = 0.6;
/** How close to a bottle neck a ring must land to score, in pixels. */
export const NECK_RADIUS = 12;
/** How far the player's hand sways from the aim, in pixels. */
export const SWAY = 24;
export const THROWER = { x: WIDTH / 2, y: HEIGHT - 30 } as const;
const ROWS = [
  { y: 130, points: 30 },
  { y: 210, points: 20 },
  { y: 290, points: 10 },
];
const BOTTLES_PER_ROW = 5;

export interface Bottle {
  x: number;
  /** Where the neck is; a ring landing near here scores. */
  y: number;
  points: number;
  ringed: boolean;
}

export interface Ring {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  age: number;
}

export interface Landing {
  x: number;
  y: number;
  scored: boolean;
  age: number;
}

export interface RingTossState {
  bottles: Bottle[];
  ring: Ring | null;
  landings: Landing[];
  rings: number;
  score: number;
  /** Seconds since the round started; drives the sway. */
  time: number;
  phase: 'playing' | 'over';
}

export function createState(): RingTossState {
  const spacing = WIDTH / BOTTLES_PER_ROW;
  const bottles = ROWS.flatMap((row) =>
    Array.from({ length: BOTTLES_PER_ROW }, (_, i) => ({
      x: spacing * i + spacing / 2,
      y: row.y,
      points: row.points,
      ringed: false,
    })),
  );
  return {
    bottles,
    ring: null,
    landings: [],
    rings: RINGS_PER_ROUND,
    score: 0,
    time: 0,
    phase: 'playing',
  };
}

/** How far the hand has drifted from the aim at `time` seconds. */
export function swayAt(time: number): { x: number; y: number } {
  return { x: Math.sin(time * 2.3) * SWAY, y: Math.cos(time * 1.7) * SWAY * 0.5 };
}

/** The bottle a ring landing at (x, y) goes over, if any. A ringed bottle takes no more. */
export function bottleAt(state: RingTossState, x: number, y: number): Bottle | undefined {
  return state.bottles.find((b) => !b.ringed && Math.hypot(x - b.x, y - b.y) <= NECK_RADIUS);
}

/**
 * Throws one ring towards the aim point, shifted by the current sway. Returns
 * false if nothing was thrown: the round is over, the rings are gone, or a
 * ring is still in the air.
 */
export function throwRing(state: RingTossState, aimX: number, aimY: number): boolean {
  if (state.phase !== 'playing' || state.rings === 0 || state.ring) return false;
  const sway = swayAt(state.time);
  state.ring = {
    fromX: THROWER.x,
    fromY: THROWER.y,
    toX: aimX + sway.x,
    toY: Math.min(aimY + sway.y, THROWER.y - 1),
    age: 0,
  };
  state.rings -= 1;
  return true;
}

/** Where a ring is in the air: along the line, lifted into an arc. */
export function ringPosition(ring: Ring): { x: number; y: number } {
  const t = Math.min(ring.age / FLIGHT_TIME, 1);
  return {
    x: ring.fromX + (ring.toX - ring.fromX) * t,
    y: ring.fromY + (ring.toY - ring.fromY) * t - Math.sin(t * Math.PI) * 120,
  };
}

/** Advances the game by `dt` seconds. */
export function step(state: RingTossState, dt: number): void {
  state.time += dt;

  if (state.ring) {
    state.ring.age += dt;
    if (state.ring.age >= FLIGHT_TIME) {
      const { toX, toY } = state.ring;
      const bottle = bottleAt(state, toX, toY);
      if (bottle) {
        bottle.ringed = true;
        state.score += bottle.points;
      }
      state.landings.push({ x: toX, y: toY, scored: Boolean(bottle), age: 0 });
      state.ring = null;
    }
  }

  for (const landing of state.landings) landing.age += dt;
  state.landings = state.landings.filter((l) => l.age < 0.5);

  if (state.rings === 0 && !state.ring) state.phase = 'over';
}

function drawRing(ctx: CanvasRenderingContext2D, x: number, y: number, scale = 1) {
  ctx.strokeStyle = theme.colors.accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(x, y, 16 * scale, 7 * scale, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function draw(ctx: CanvasRenderingContext2D, state: RingTossState, aim: { x: number; y: number }) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  for (const row of ROWS) {
    ctx.fillStyle = colors.wood;
    ctx.fillRect(0, row.y + 34, WIDTH, 6);
    ctx.fillStyle = colors.muted;
    ctx.font = canvasFont('small');
    ctx.textAlign = 'left';
    ctx.fillText(`${row.points}`, 8, row.y + 30);
  }

  for (const bottle of state.bottles) {
    // Body, shoulders and neck.
    ctx.fillStyle = colors.water;
    ctx.fillRect(bottle.x - 12, bottle.y + 10, 24, 24);
    ctx.beginPath();
    ctx.moveTo(bottle.x - 12, bottle.y + 10);
    ctx.lineTo(bottle.x - 4, bottle.y + 2);
    ctx.lineTo(bottle.x + 4, bottle.y + 2);
    ctx.lineTo(bottle.x + 12, bottle.y + 10);
    ctx.fill();
    ctx.fillRect(bottle.x - 4, bottle.y - 10, 8, 14);
    ctx.fillStyle = colors.surface;
    ctx.fillRect(bottle.x - 4, bottle.y - 12, 8, 3);
    if (bottle.ringed) drawRing(ctx, bottle.x, bottle.y + 4, 0.8);
  }

  for (const landing of state.landings) {
    if (landing.scored) continue;
    ctx.globalAlpha = 1 - landing.age / 0.5;
    drawRing(ctx, landing.x, landing.y);
  }
  ctx.globalAlpha = 1;

  if (state.ring) {
    const { x, y } = ringPosition(state.ring);
    drawRing(ctx, x, y);
  }

  // Where the ring will land if thrown now.
  if (state.phase === 'playing' && !state.ring && state.rings > 0) {
    const sway = swayAt(state.time);
    const x = aim.x + sway.x;
    const y = Math.min(aim.y + sway.y, THROWER.y - 1);
    ctx.strokeStyle = colors.text;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 8, y);
    ctx.lineTo(x + 8, y);
    ctx.moveTo(x, y - 8);
    ctx.lineTo(x, y + 8);
    ctx.stroke();
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Rings ${state.rings}/${RINGS_PER_ROUND}`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Out of rings! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const ringToss: CarnivalGame = {
  id: 'ring-toss',
  name: 'Ring Toss',
  description:
    'Land rings on the bottle necks before you run out. Bottles further back score more.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    const aim = { x: WIDTH / 2, y: HEIGHT / 2 };

    const toCanvas = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    };
    const onMove = (event: PointerEvent) => Object.assign(aim, toCanvas(event));
    const onDown = (event: PointerEvent) => {
      Object.assign(aim, toCanvas(event));
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        throwRing(state, aim.x, aim.y);
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(ringToss.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, aim);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default ringToss;
