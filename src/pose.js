// Hand-made poses for what the motion library lacks: slide, dive, throw-in, keeper's stance, celebrations. Joint angles in radians.
// Body frame: x forward, y up, z to the player's right. Leg and arm swing > 0 is forward, knee > 0 is bent, lean > 0 is forward.
export const J = { y: 0, lean: 1, roll: 2, yaw: 3, sLean: 4, sYaw: 5, sRoll: 6, hYaw: 7, hPitch: 8,
  rHip: 9, rOut: 10, rTwist: 11, rKnee: 12, rAnkle: 13, lHip: 14, lOut: 15, lTwist: 16, lKnee: 17, lAnkle: 18,
  rArm: 19, rArmOut: 20, rElbow: 21, lArm: 22, lArmOut: 23, lElbow: 24 };
export const NJ = 25, HIP = .93, THIGH = .43, SHIN = .41, FOOT = .09;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, ease = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
// how far the lowest point of a foot is below the hip joint
export function reach(p, right) {
  const h = p[right ? J.rHip : J.lHip] - p[J.lean], k = h - p[right ? J.rKnee : J.lKnee], a = k + p[right ? J.rAnkle : J.lAnkle], o = Math.cos(p[right ? J.rOut : J.lOut]);
  const d = (Math.cos(h) * THIGH + Math.cos(k) * SHIN) * o; return d + Math.max(Math.cos(a) * FOOT + Math.sin(a) * .06, Math.cos(a) * FOOT - Math.sin(a) * .17);
}
export function ground(p, hop = 0) { p[J.y] = Math.max(reach(p, true), reach(p, false)) + hop - HIP; return p; }

export const set = (o, y) => { const p = new Float32Array(NJ); for (const k in o) p[J[k]] = o[k]; if (y === undefined) ground(p); else p[J.y] = y - HIP; return p; };
export const SLIDE = set({ lean: -1.02, roll: -.18, sLean: .45, rHip: .72, rKnee: .1, rAnkle: -.25, rOut: .08, lHip: .75, lKnee: 1.75, lOut: .55, rArm: -.5, rArmOut: .75, rElbow: .3, lArm: .5, lArmOut: 1.1, lElbow: .5, hPitch: .25 }, .24);
export const SIT = set({ lean: -.4, sLean: .5, rHip: 1.35, rKnee: .75, lHip: 1.6, lKnee: 1.9, lOut: .4, rArm: -.6, rArmOut: .4, rElbow: .2, lArm: .4, lArmOut: .5, lElbow: .9 }, .25);
export const TRIP = set({ lean: .32, sLean: .3, roll: .12, rHip: 1.0, rKnee: .8, rOut: .22, lHip: -.12, lKnee: .6, lOut: .18, lAnkle: -.3, rArm: .7, rArmOut: 1.0, rElbow: .7, lArm: .9, lArmOut: .9, lElbow: .5, hPitch: .1 });
export const READY = set({ lean: .16, sLean: .3, rHip: .85, rKnee: .95, rOut: .26, lHip: .85, lKnee: .95, lOut: .26, rAnkle: .22, lAnkle: .22, rArm: .55, rArmOut: .5, rElbow: 1.05, lArm: .55, lArmOut: .5, lElbow: 1.05, hPitch: -.3 });
export const HOLD = { rArm: .75, rArmOut: -.12, rElbow: 1.45, lArm: .75, lArmOut: -.12, lElbow: 1.45 };
