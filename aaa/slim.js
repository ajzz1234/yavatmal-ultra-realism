// A bike is as narrow as a bike. The original's crash physics gave every vehicle the box of a car, two metres across and five long: a motorcycle that passed a car or
// another bike at arm's length crashed into thin air. Here two boxes only touch when the real outlines do, and they are only pushed apart by as much as those overlap.
import { obb } from '../src/crash_phys.js';
export function slim(crash, isTwo) {
  const L = {}, R = {}, o = {}, thin = (b) => b._two || b.m === 320 || (crash.dmMoto && b.dm === crash.dmMoto), box = (b, q) => { const t = thin(b); q.cs = b.s; q.cd = b.d; q.yaw = b.yaw || 0; q.eL = t ? 1.02 : 2.3; q.eW = t ? 0.31 : 0.90; return q; };
  const meet = (A, B) => obb(box(A, L), box(B, R), o), touch = crash.touch, contact = crash.contact, body = crash.bodyOf;
  crash.touch = function (A, B) { if (!thin(A) && !thin(B)) return touch.call(this, A, B); return meet(A, B); };
  crash.contact = function (A, B) {
    if (!thin(A) && !thin(B)) return contact.call(this, A, B); if ((A.upY ?? 1) < 0.5 && (B.upY ?? 1) < 0.5) return contact.call(this, A, B); if (!meet(A, B)) return null; const c = contact.call(this, A, B); if (!c) return null;
    c.nx = o.ny; c.nz = o.nx; c.ny = 0; c.px = o.py; c.pz = o.px; c.depth = Math.min(o.depth, 0.25); return c;
  };
  crash.bodyOf = function (c) { const b = body.call(this, c); if (isTwo(c)) b._two = true; return b; };
  const light = crash.allume; crash.allume = function (X, ...a) { if (!X._kicked) light.call(this, X, ...a); };      // a bike pushed over by hand does not go up in flames
}
