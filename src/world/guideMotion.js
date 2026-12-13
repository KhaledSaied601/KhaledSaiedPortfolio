import { MathUtils, Quaternion, Vector3 } from 'three'

// ── Procedural motion for the site guide ─────────────────────────────────────
// Everything here runs AFTER the animation mixer each frame and adds to the pose it produced (usually NeutralIdle).
// Bones are rotated in WORLD space ("swing this thigh about the body's left-right axis", "aim this arm at the tower"),
// so the code does not depend on how each Mixamo bone's local axes happen to be oriented.

const _pq = new Quaternion()
const _bq = new Quaternion()
const _q = new Quaternion()
const _id = new Quaternion()
const _a = new Vector3()
const _b = new Vector3()
const _d = new Vector3()

// Rotate `bone` by the world-space rotation `qWorld`, blended by weight w (0..1). Children follow.
function rotateWorld(bone, qWorld, w = 1) {
  if (!bone || w <= 0.0001) return
  _q.copy(_id).slerp(qWorld, Math.min(w, 1))
  bone.parent.getWorldQuaternion(_pq)
  bone.getWorldQuaternion(_bq)
  _bq.premultiply(_q) // new world orientation
  bone.quaternion.copy(_pq.invert().multiply(_bq)) // back to the parent's space
  bone.updateMatrixWorld(true)
}

// Rotate `bone` about a world axis by `angle` (rad).
function swing(bone, axis, angle, w = 1) {
  if (!bone || Math.abs(angle) < 1e-5) return
  rotateWorld(bone, _q.setFromAxisAngle(axis, angle).clone(), w)
}

// Turn `bone` so the direction bone → child points along `dirWorld` (unit vector), blended by w.
function aim(bone, child, dirWorld, w = 1) {
  if (!bone || !child || w <= 0.0001) return
  bone.getWorldPosition(_a)
  child.getWorldPosition(_b)
  _d.subVectors(_b, _a).normalize()
  rotateWorld(bone, new Quaternion().setFromUnitVectors(_d, dirWorld), w)
}

const ease = (x) => x * x * (3 - 2 * x) // smoothstep 0..1
export const ramp = (t, t0, t1) => ease(MathUtils.clamp((t - t0) / (t1 - t0), 0, 1))

export function createMotion(scene) {
  const b = (n) => scene.getObjectByName(`mixamorig${n}`) || scene.getObjectByName(`mixamorig:${n}`)
  const B = {
    hips: b('Hips'), spine: b('Spine'), spine2: b('Spine2'), neck: b('Neck'), head: b('Head'),
    rArm: b('RightArm'), rFore: b('RightForeArm'), rHand: b('RightHand'), rMid: b('RightHandMiddle1'),
    lArm: b('LeftArm'), lFore: b('LeftForeArm'), lHand: b('LeftHand'), lMid: b('LeftHandMiddle1'),
    rUp: b('RightUpLeg'), rLeg: b('RightLeg'), lUp: b('LeftUpLeg'), lLeg: b('LeftLeg'),
  }
  const right = new Vector3()
  const up = new Vector3(0, 1, 0)
  const fwd = new Vector3()
  const tmp = new Vector3()

  return {
    bones: B,

    // root = the guide group (its +Z is the way the avatar faces)
    frame(root) {
      root.updateMatrixWorld(true)
      root.getWorldDirection(fwd) // the avatar's facing direction (its +Z) in world space
      // horizontal hinge axis perpendicular to the facing direction, used for forward/back swings of the limbs.
      // For a body facing +Z this is +X: rotating a downward limb about it by a NEGATIVE angle moves it forward.
      right.set(fwd.z, 0, -fwd.x).normalize()
    },

    // Walk cycle. phase in radians, w = how much of it to apply (fades in/out).
    // Thigh swing ±0.5 rad, knee bend up to 0.9 rad on the back-swing, arms ±0.35 rad opposite to the legs.
    walk(phase, w) {
      if (w <= 0) return
      const s = Math.sin(phase)
      // rotating about `right` by −a moves a downward-pointing limb forward (towards +fwd)
      swing(B.lUp, right, -0.5 * s, w)
      swing(B.rUp, right, 0.5 * s, w)
      swing(B.lLeg, right, 0.9 * Math.max(0, Math.sin(phase - 1.2)), w) // knee bends while the leg passes under the body
      swing(B.rLeg, right, 0.9 * Math.max(0, Math.sin(phase + Math.PI - 1.2)), w)
      swing(B.lArm, right, 0.35 * s, w)
      swing(B.rArm, right, -0.35 * s, w)
      // body bob: scale the hip height the mixer just set by up to 1.2 % (≈ 1–2 cm), whatever units the rig uses
      if (B.hips) B.hips.position.y *= 1 + 0.012 * Math.abs(Math.cos(phase)) * w
    },

    // Arm gesture towards a world point. kind: 'present' (open hand, arm low) or 'point' (arm straight out).
    // side: 'right' or 'left' arm.
    // screenSide (optional): unit vector pointing to the subject's side of the screen. The work is usually behind
    // the guide, so like a presenter on a stage he points mostly sideways towards where it APPEARS, not truly backwards
    // (an arm pointing away from the camera is foreshortened and reads as a raised hand).
    gesture(kind, targetWorld, w, t = 0, side = 'right', screenSide = null) {
      const sh = side === 'left' ? B.lArm : B.rArm
      const el = side === 'left' ? B.lFore : B.rFore
      const wr = side === 'left' ? B.lHand : B.rHand
      const mid = side === 'left' ? B.lMid : B.rMid // first joint of the middle finger: wrist → mid = the hand's direction
      if (w <= 0 || !sh) return
      sh.getWorldPosition(tmp)
      const full = new Vector3().subVectors(targetWorld, tmp)
      // elevation of the real target seen from the shoulder (rad), kept between 10° and 55° so it stays a natural point
      const elev = MathUtils.clamp(Math.atan2(full.y, Math.hypot(full.x, full.z)), 0.17, 0.96)
      const dir = full.clone()
      dir.y = 0
      dir.normalize()
      if (screenSide) dir.multiplyScalar(0.45).addScaledVector(screenSide, 0.9).normalize() // 2 parts sideways : 1 part towards the work
      if (kind === 'point') {
        // straight arm raised to the height of the work, with a gentle "look there" bob
        const e = elev + 0.04 * Math.sin(t * 3)
        const d = dir.clone().multiplyScalar(Math.cos(e)).addScaledVector(up, Math.sin(e)).normalize()
        aim(sh, el, d, w)
        aim(el, wr, d, w)
        // straighten the wrist: the idle pose keeps a slight bend that folds the hand backwards once the arm is raised
        aim(wr, mid, d, w)
      } else {
        // presenting: upper arm down and out towards the subject, forearm and open palm level towards it
        const upper = dir.clone().multiplyScalar(0.55).addScaledVector(up, -0.85).normalize()
        const fore = dir.clone().addScaledVector(up, 0.05 + 0.06 * Math.sin(t * 2.4)).normalize()
        aim(sh, el, upper, w)
        aim(el, wr, fore, w)
        aim(wr, mid, fore, w) // open hand in line with the forearm
      }
    },

    // Head, neck and upper spine turn towards a world point, limited to natural ranges.
    // Yaw ±0.9 rad, pitch ±0.35 rad in total, shared 25 % spine / 30 % neck / 45 % head.
    look(targetWorld, w) {
      if (w <= 0 || !B.head) return
      B.head.getWorldPosition(tmp)
      const to = new Vector3().subVectors(targetWorld, tmp).normalize()
      // limit the turn relative to the body's facing direction
      const yaw = MathUtils.clamp(Math.atan2(to.x * fwd.z - to.z * fwd.x, to.x * fwd.x + to.z * fwd.z), -0.9, 0.9)
      const pitch = MathUtils.clamp(Math.asin(MathUtils.clamp(to.y, -1, 1)), -0.35, 0.35)
      // yaw is the signed angle from `fwd` to the target about +Y, so rotating by +yaw turns the face towards it.
      // About cross(fwd, up) (pointing to the body's side), a positive angle tips the face upwards.
      const yawQ = new Quaternion().setFromAxisAngle(up, yaw)
      const pitchAxis = new Vector3().crossVectors(fwd, up).normalize()
      const q = new Quaternion().setFromAxisAngle(pitchAxis, pitch).multiply(yawQ)
      rotateWorld(B.spine2, q, 0.25 * w)
      rotateWorld(B.neck, q, 0.3 * w)
      rotateWorld(B.head, q, 0.45 * w)
    },

    // small "talking" sway of the upper body while the bubble types out
    talk(t, w) {
      if (w <= 0) return
      swing(B.spine2, up, 0.05 * Math.sin(t * 2.1), w)
      swing(B.head, right, 0.04 * Math.sin(t * 5.3), w)
    },
  }
}
