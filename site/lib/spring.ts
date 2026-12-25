// Notchfolk's damped spring (gnome-extension/src/spring.js): it can be retargeted mid-flight and keeps its
// velocity, so the island never jolts.

export type SpringConfig = {stiffness: number; damping: number};

/** The island's size spring: ~3.5% overshoot, peaking at ~0.37 s and at rest by ~0.57 s. */
export const ISLAND: SpringConfig = {stiffness: 155, damping: 18};
/** Same speed without overshoot, for corner and shoulder radii. */
export const GENTLE: SpringConfig = {stiffness: 155, damping: 25};

const MAX_STEP = 1 / 240;
const MAX_FRAME = 0.25;
const REST_DISTANCE = 0.25;
const REST_SPEED = 2;

export class Spring {
  value: number;
  target: number;
  velocity = 0;
  config: SpringConfig;

  constructor(value: number, config: SpringConfig = ISLAND) {
    this.value = value;
    this.target = value;
    this.config = config;
  }

  setTarget(target: number) {
    this.target = target;
  }

  reset(value: number) {
    this.value = this.target = value;
    this.velocity = 0;
  }

  get settled() {
    return Math.abs(this.value - this.target) < REST_DISTANCE && Math.abs(this.velocity) < REST_SPEED;
  }

  /** Advances by `dt` seconds; returns whether the spring is at rest. */
  step(dt: number) {
    let remaining = Math.min(Math.max(dt, 0), MAX_FRAME);
    while (remaining > 0 && !this.settled) {
      const h = Math.min(remaining, MAX_STEP);
      const {stiffness, damping} = this.config;
      const acceleration = -stiffness * (this.value - this.target) - damping * this.velocity;
      this.velocity += acceleration * h;
      this.value += this.velocity * h;
      remaining -= h;
    }
    if (this.settled) {
      this.value = this.target;
      this.velocity = 0;
      return true;
    }
    return false;
  }
}
