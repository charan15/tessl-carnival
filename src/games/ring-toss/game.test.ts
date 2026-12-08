import { describe, expect, it } from 'vitest';
import {
  FLIGHT_TIME,
  NECK_RADIUS,
  RINGS_PER_ROUND,
  THROWER,
  bottleAt,
  createState,
  step,
  swayAt,
  throwRing,
} from './game';

/** Aims so the ring lands exactly on (x, y), allowing for the current sway. */
function throwAt(state: ReturnType<typeof createState>, x: number, y: number) {
  const sway = swayAt(state.time);
  return throwRing(state, x - sway.x, y - sway.y);
}

describe('ring toss', () => {
  it('starts with a full set of rings, no score and a grid of bottles', () => {
    const state = createState();
    expect(state.rings).toBe(RINGS_PER_ROUND);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.bottles).toHaveLength(15);
    expect(state.bottles.every((b) => !b.ringed)).toBe(true);
  });

  it('uses one ring per throw', () => {
    const state = createState();
    expect(throwRing(state, 400, 200)).toBe(true);
    expect(state.rings).toBe(RINGS_PER_ROUND - 1);
    expect(state.ring).not.toBeNull();
  });

  it('throws one ring at a time', () => {
    const state = createState();
    throwRing(state, 400, 200);
    expect(throwRing(state, 400, 200)).toBe(false);
    expect(state.rings).toBe(RINGS_PER_ROUND - 1);
  });

  it('cannot throw once the rings are gone', () => {
    const state = createState();
    state.rings = 0;
    expect(throwRing(state, 400, 200)).toBe(false);
    expect(state.ring).toBeNull();
  });

  it('shifts the throw by the sway of the hand', () => {
    const state = createState();
    state.time = 0.7;
    const sway = swayAt(state.time);
    throwRing(state, 400, 200);
    expect(state.ring?.toX).toBeCloseTo(400 + sway.x);
    expect(state.ring?.toY).toBeCloseTo(200 + sway.y);
  });

  it('never lands a ring behind the thrower', () => {
    const state = createState();
    throwRing(state, 400, THROWER.y + 200);
    expect(state.ring!.toY).toBeLessThan(THROWER.y);
  });

  it('scores a ring that lands on a bottle neck', () => {
    const state = createState();
    const bottle = state.bottles[0];
    throwAt(state, bottle.x + NECK_RADIUS / 2, bottle.y);
    step(state, FLIGHT_TIME);
    expect(state.score).toBe(bottle.points);
    expect(bottle.ringed).toBe(true);
    expect(state.ring).toBeNull();
  });

  it('scores nothing for a ring that misses every neck', () => {
    const state = createState();
    throwAt(state, 5, 60);
    step(state, FLIGHT_TIME);
    expect(state.score).toBe(0);
    expect(state.bottles.every((b) => !b.ringed)).toBe(true);
  });

  it('scores nothing while the ring is still in the air', () => {
    const state = createState();
    const bottle = state.bottles[0];
    throwAt(state, bottle.x, bottle.y);
    step(state, FLIGHT_TIME / 2);
    expect(state.score).toBe(0);
    expect(state.ring).not.toBeNull();
  });

  it('lets a ringed bottle take no more rings', () => {
    const state = createState();
    const bottle = state.bottles[0];
    bottle.ringed = true;
    expect(bottleAt(state, bottle.x, bottle.y)).toBeUndefined();
  });

  it('scores bottles further back higher', () => {
    const { bottles } = createState();
    const back = bottles.reduce((a, b) => (b.y < a.y ? b : a));
    const front = bottles.reduce((a, b) => (b.y > a.y ? b : a));
    expect(back.points).toBeGreaterThan(front.points);
  });

  it('ends the round when the last ring has landed', () => {
    const state = createState();
    state.rings = 1;
    throwRing(state, 400, 200);
    step(state, FLIGHT_TIME / 2);
    expect(state.phase).toBe('playing');
    step(state, FLIGHT_TIME);
    expect(state.phase).toBe('over');
    expect(throwRing(state, 400, 200)).toBe(false);
  });
});
