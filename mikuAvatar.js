import * as THREE from 'three';

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _parentQuat = new THREE.Quaternion();
const _targetWorldQuat = new THREE.Quaternion();
const _localQuat = new THREE.Quaternion();
const _restQuat = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);
const _down = new THREE.Vector3(0, -1, 0);

function createAnimeFaceTexture(blink = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Skin base
  ctx.fillStyle = '#ffe5d8';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle cheek blush
  const drawBlush = (cx, cy) => {
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
    grad.addColorStop(0, 'rgba(255, 130, 165, 0.42)');
    grad.addColorStop(1, 'rgba(255, 130, 165, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();
  };
  drawBlush(188, 294);
  drawBlush(324, 294);

  // Eyes (centered around u=0.5 -> x=256)
  const drawEye = (cx, cy, isLeft) => {
    if (blink) {
      ctx.strokeStyle = '#1d2733';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy + 6, 26, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      return;
    }

    // Sclera
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 29, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    // Iris gradient (Miku teal)
    const irisGrad = ctx.createLinearGradient(cx, cy - 28, cx, cy + 28);
    irisGrad.addColorStop(0, '#0f5c63');
    irisGrad.addColorStop(0.55, '#39c5bb');
    irisGrad.addColorStop(1, '#8efdf4');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, 21, 27, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pupil
    ctx.fillStyle = '#0d2630';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, 9, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Specular highlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 8, cy - 10, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 8, cy + 10, 4, 0, Math.PI * 2);
    ctx.fill();

    // Upper eyelash
    ctx.strokeStyle = '#18212b';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 31, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();

    // Eyebrow
    ctx.strokeStyle = '#1c8c85';
    ctx.lineWidth = 4;
    ctx.beginPath();
    const dir = isLeft ? -1 : 1;
    ctx.moveTo(cx - 22 * dir, cy - 42);
    ctx.quadraticCurveTo(cx, cy - 49, cx + 22 * dir, cy - 40);
    ctx.stroke();
  };

  drawEye(204, 246, true);
  drawEye(308, 246, false);

  // Cute tiny nose dot
  ctx.fillStyle = 'rgba(205, 135, 120, 0.55)';
  ctx.beginPath();
  ctx.arc(256, 286, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Happy anime smile
  ctx.strokeStyle = '#c86074';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(256, 308, 17, Math.PI * 0.14, Math.PI * 0.86);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class MikuAvatar {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'HatsuneMikuAvatar';

    this.bones = {};
    this.twintailChains = { left: [], right: [] };
    this.tiePivot = null;
    this.skirtPivot = null;

    this.prevHeadPos = new THREE.Vector3();
    this.headVelocity = new THREE.Vector3();
    this.blinkTimer = 0;
    this.isBlinking = false;

    this.faceTexOpen = createAnimeFaceTexture(false);
    this.faceTexBlink = createAnimeFaceTexture(true);

    this._buildMaterials();
    this._buildAvatar();
  }

  _buildMaterials() {
    this.mat = {
      skin: new THREE.MeshStandardMaterial({ color: 0xffe5d8, roughness: 0.55, metalness: 0.02 }),
      face: new THREE.MeshStandardMaterial({ map: this.faceTexOpen, roughness: 0.5, metalness: 0.02 }),
      hair: new THREE.MeshStandardMaterial({
        color: 0x39c5bb,
        roughness: 0.35,
        metalness: 0.12,
        emissive: 0x0a2e2c,
        emissiveIntensity: 0.25,
      }),
      hairDark: new THREE.MeshStandardMaterial({ color: 0x249d95, roughness: 0.4, metalness: 0.1 }),
      blouse: new THREE.MeshStandardMaterial({ color: 0xd9dfe7, roughness: 0.45, metalness: 0.15 }),
      darkSuit: new THREE.MeshStandardMaterial({ color: 0x1b202a, roughness: 0.32, metalness: 0.35 }),
      mikuGlow: new THREE.MeshStandardMaterial({
        color: 0x39c5bb,
        emissive: 0x39c5bb,
        emissiveIntensity: 0.75,
        roughness: 0.25,
      }),
      pinkGlow: new THREE.MeshStandardMaterial({
        color: 0xff4d8d,
        emissive: 0xff4d8d,
        emissiveIntensity: 0.8,
        roughness: 0.25,
      }),
      tie: new THREE.MeshStandardMaterial({ color: 0x2cb7ae, roughness: 0.35, metalness: 0.15 }),
    };
  }

  _addMesh(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    mesh.scale.set(...scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  _buildAvatar() {
    // Root at floor center
    this.root = new THREE.Group();
    this.group.add(this.root);

    // Hips (pelvis center around y = 0.88)
    const hips = new THREE.Group();
    hips.position.set(0, 0.88, 0);
    this.root.add(hips);
    this.bones.hips = hips;

    // Pelvis core
    this._addMesh(hips, new THREE.CylinderGeometry(0.11, 0.125, 0.12, 18), this.mat.darkSuit, [0, 0, 0]);

    // Pleated Skirt attached to hips
    const skirtPivot = new THREE.Group();
    skirtPivot.position.set(0, 0.02, 0);
    hips.add(skirtPivot);
    this.skirtPivot = skirtPivot;

    this._addMesh(skirtPivot, new THREE.CylinderGeometry(0.115, 0.23, 0.24, 24, 1, true), this.mat.darkSuit, [0, -0.11, 0]);
    this.mat.darkSuit.side = THREE.DoubleSide;
    // Teal hem ring
    this._addMesh(skirtPivot, new THREE.TorusGeometry(0.228, 0.009, 10, 32), this.mat.mikuGlow, [0, -0.225, 0], [Math.PI / 2, 0, 0]);
    // Waist belt + pink accent strap
    this._addMesh(skirtPivot, new THREE.CylinderGeometry(0.122, 0.125, 0.032, 20), this.mat.darkSuit, [0, 0.01, 0]);
    this._addMesh(skirtPivot, new THREE.BoxGeometry(0.015, 0.16, 0.015), this.mat.mikuGlow, [-0.14, -0.1, 0.08], [0, 0, 0.28]);

    // Spine -> Chest
    const spine = new THREE.Group();
    spine.position.set(0, 0.06, 0);
    hips.add(spine);
    this.bones.spine = spine;

    // Waist + sleeveless silver blouse
    this._addMesh(spine, new THREE.CylinderGeometry(0.115, 0.095, 0.2, 18), this.mat.blouse, [0, 0.1, 0]);
    this._addMesh(spine, new THREE.CylinderGeometry(0.132, 0.112, 0.22, 18), this.mat.blouse, [0, 0.28, 0]);
    // Subtle anime chest contour
    this._addMesh(spine, new THREE.SphereGeometry(0.068, 16, 16), this.mat.blouse, [-0.048, 0.27, 0.062], [0, 0, 0], [1, 0.85, 0.85]);
    this._addMesh(spine, new THREE.SphereGeometry(0.068, 16, 16), this.mat.blouse, [0.048, 0.27, 0.062], [0, 0, 0], [1, 0.85, 0.85]);
    // Collar + teal trim
    this._addMesh(spine, new THREE.TorusGeometry(0.075, 0.014, 10, 22), this.mat.mikuGlow, [0, 0.39, 0.01], [Math.PI / 2 + 0.15, 0, 0]);
    // Armhole teal trims
    this._addMesh(spine, new THREE.TorusGeometry(0.06, 0.008, 8, 16), this.mat.mikuGlow, [-0.135, 0.34, 0], [0, Math.PI / 2, 0]);
    this._addMesh(spine, new THREE.TorusGeometry(0.06, 0.008, 8, 16), this.mat.mikuGlow, [0.135, 0.34, 0], [0, Math.PI / 2, 0]);

    // Iconic Teal Tie (animated sway)
    const tiePivot = new THREE.Group();
    tiePivot.position.set(0, 0.365, 0.105);
    spine.add(tiePivot);
    this.tiePivot = tiePivot;
    this._addMesh(tiePivot, new THREE.BoxGeometry(0.036, 0.03, 0.02), this.mat.tie, [0, 0, 0]);
    this._addMesh(tiePivot, new THREE.ConeGeometry(0.036, 0.25, 4), this.mat.tie, [0, -0.14, 0.01], [Math.PI, Math.PI / 4, 0], [1, 1, 0.25]);
    this._addMesh(tiePivot, new THREE.BoxGeometry(0.034, 0.008, 0.014), this.mat.darkSuit, [0, -0.09, 0.014]);

    // Neck & Head
    const neck = new THREE.Group();
    neck.position.set(0, 0.4, 0);
    spine.add(neck);
    this.bones.neck = neck;
    this._addMesh(neck, new THREE.CylinderGeometry(0.042, 0.048, 0.09, 14), this.mat.skin, [0, 0.035, 0]);

    const head = new THREE.Group();
    head.position.set(0, 0.08, 0);
    neck.add(head);
    this.bones.head = head;

    // Anime head sphere (rotated so texture center u=0.5 faces +Z)
    this.headMesh = this._addMesh(head, new THREE.SphereGeometry(0.132, 28, 24), this.mat.face, [0, 0.11, 0], [0, -Math.PI / 2, 0], [0.96, 1.04, 0.96]);

    // Hair Cap
    this._addMesh(head, new THREE.SphereGeometry(0.14, 24, 20, 0, Math.PI * 2, 0, Math.PI * 0.62), this.mat.hair, [0, 0.12, -0.008], [-0.15, 0, 0]);
    // Back hair volume
    this._addMesh(head, new THREE.SphereGeometry(0.135, 18, 16), this.mat.hairDark, [0, 0.08, -0.045], [0, 0, 0], [0.98, 1.05, 0.85]);

    // Front Bangs (styled locks)
    const bangOffsets = [-0.075, -0.04, 0, 0.04, 0.075];
    bangOffsets.forEach((bx, idx) => {
      const h = idx === 2 ? 0.11 : 0.125;
      this._addMesh(
        head,
        new THREE.ConeGeometry(0.028, h, 8),
        this.mat.hair,
        [bx, 0.165, 0.118 - Math.abs(bx) * 0.28],
        [Math.PI + 0.18, 0, bx * 1.4],
        [1.05, 1, 0.48]
      );
    });

    // Side Hair Locks framing face
    [-1, 1].forEach((side) => {
      this._addMesh(
        head,
        new THREE.ConeGeometry(0.032, 0.24, 8),
        this.mat.hair,
        [side * 0.118, 0.05, 0.055],
        [Math.PI - 0.08, 0, -side * 0.14],
        [0.85, 1, 0.65]
      );
    });

    // Signature Headphones
    this._addMesh(head, new THREE.TorusGeometry(0.145, 0.012, 10, 28, Math.PI), this.mat.darkSuit, [0, 0.125, 0], [0, 0, 0]);
    [-1, 1].forEach((side) => {
      this._addMesh(head, new THREE.CylinderGeometry(0.042, 0.042, 0.026, 18), this.mat.darkSuit, [side * 0.142, 0.11, 0], [0, 0, Math.PI / 2]);
      this._addMesh(head, new THREE.TorusGeometry(0.03, 0.005, 8, 20), this.mat.pinkGlow, [side * 0.156, 0.11, 0], [0, Math.PI / 2, 0]);
    });
    // Tiny vocal mic on left headphone
    this._addMesh(head, new THREE.CylinderGeometry(0.004, 0.004, 0.09, 8), this.mat.darkSuit, [-0.11, 0.045, 0.075], [0.5, 0, -0.7]);
    this._addMesh(head, new THREE.SphereGeometry(0.009, 10, 10), this.mat.mikuGlow, [-0.065, 0.025, 0.11]);

    // Iconic Long Twin-Tails with 3-segment dynamic sway chains!
    [-1, 1].forEach((side) => {
      const key = side < 0 ? 'left' : 'right';
      const anchor = new THREE.Group();
      anchor.position.set(side * 0.145, 0.17, -0.045);
      head.add(anchor);

      // Black + Neon Pink Square Hair Tie
      this._addMesh(anchor, new THREE.BoxGeometry(0.046, 0.046, 0.046), this.mat.darkSuit, [0, 0, 0], [0.2, 0, side * 0.35]);
      this._addMesh(anchor, new THREE.TorusGeometry(0.032, 0.0055, 6, 4), this.mat.pinkGlow, [side * 0.006, 0, 0], [0.2, Math.PI / 2, Math.PI / 4]);

      let parentSeg = anchor;
      const lengths = [0.28, 0.32, 0.34];
      const radiiTop = [0.046, 0.056, 0.046];
      const radiiBot = [0.056, 0.046, 0.012];

      lengths.forEach((len, idx) => {
        const seg = new THREE.Group();
        seg.position.set(idx === 0 ? side * 0.035 : 0, idx === 0 ? -0.01 : -lengths[idx - 1], 0);
        if (idx === 0) {
          seg.rotation.z = side * 0.32;
          seg.rotation.x = 0.14;
        }
        parentSeg.add(seg);

        this._addMesh(
          seg,
          new THREE.CylinderGeometry(radiiTop[idx], radiiBot[idx], len, 12),
          idx === 2 ? this.mat.hairDark : this.mat.hair,
          [0, -len / 2, 0],
          [0, 0, 0],
          [1, 1, 0.78]
        );

        this.twintailChains[key].push({
          group: seg,
          baseRotZ: seg.rotation.z,
          baseRotX: seg.rotation.x,
          side,
          index: idx,
        });
        parentSeg = seg;
      });
    });

    // Arms (attached to spine at shoulder height y = 0.35)
    this._buildArm(spine, -1, 'left');
    this._buildArm(spine, 1, 'right');

    // Legs (attached to hips)
    this._buildLeg(hips, -1, 'left');
    this._buildLeg(hips, 1, 'right');
  }

  _buildArm(parent, side, prefix) {
    const upperArm = new THREE.Group();
    upperArm.position.set(side * 0.165, 0.35, 0);
    parent.add(upperArm);
    this.bones[`${prefix}UpperArm`] = upperArm;

    // Shoulder + bare upper arm
    this._addMesh(upperArm, new THREE.SphereGeometry(0.044, 14, 14), this.mat.skin, [0, 0, 0]);
    this._addMesh(upperArm, new THREE.CylinderGeometry(0.037, 0.033, 0.24, 14), this.mat.skin, [0, -0.12, 0]);

    // Forearm (with iconic black + teal arm warmer)
    const lowerArm = new THREE.Group();
    lowerArm.position.set(0, -0.24, 0);
    upperArm.add(lowerArm);
    this.bones[`${prefix}LowerArm`] = lowerArm;

    this._addMesh(lowerArm, new THREE.SphereGeometry(0.034, 12, 12), this.mat.darkSuit, [0, 0, 0]);
    this._addMesh(lowerArm, new THREE.CylinderGeometry(0.036, 0.046, 0.24, 14), this.mat.darkSuit, [0, -0.12, 0]);
    // Neon teal cuff rings
    this._addMesh(lowerArm, new THREE.TorusGeometry(0.037, 0.005, 8, 18), this.mat.mikuGlow, [0, -0.015, 0], [Math.PI / 2, 0, 0]);
    this._addMesh(lowerArm, new THREE.TorusGeometry(0.046, 0.0055, 8, 18), this.mat.mikuGlow, [0, -0.23, 0], [Math.PI / 2, 0, 0]);
    // Pink glowing LED panel on left arm warmer
    if (prefix === 'left') {
      this._addMesh(lowerArm, new THREE.BoxGeometry(0.022, 0.055, 0.008), this.mat.pinkGlow, [-0.038, -0.12, 0.018]);
    }

    // Hand
    const hand = new THREE.Group();
    hand.position.set(0, -0.25, 0);
    lowerArm.add(hand);
    this.bones[`${prefix}Hand`] = hand;
    this._addMesh(hand, new THREE.SphereGeometry(0.034, 12, 12), this.mat.skin, [0, -0.025, 0], [0, 0, 0], [0.85, 1.15, 0.6]);
  }

  _buildLeg(parent, side, prefix) {
    const upperLeg = new THREE.Group();
    upperLeg.position.set(side * 0.088, -0.04, 0);
    parent.add(upperLeg);
    this.bones[`${prefix}UpperLeg`] = upperLeg;

    // Thigh (skin top + black thigh-high sock)
    this._addMesh(upperLeg, new THREE.CylinderGeometry(0.062, 0.054, 0.16, 16), this.mat.skin, [0, -0.08, 0]);
    this._addMesh(upperLeg, new THREE.CylinderGeometry(0.055, 0.046, 0.24, 16), this.mat.darkSuit, [0, -0.28, 0]);
    // Teal top band of thigh-highs
    this._addMesh(upperLeg, new THREE.TorusGeometry(0.055, 0.006, 8, 20), this.mat.mikuGlow, [0, -0.162, 0], [Math.PI / 2, 0, 0]);

    // Lower Leg (shin + futuristic boots)
    const lowerLeg = new THREE.Group();
    lowerLeg.position.set(0, -0.4, 0);
    upperLeg.add(lowerLeg);
    this.bones[`${prefix}LowerLeg`] = lowerLeg;

    this._addMesh(lowerLeg, new THREE.SphereGeometry(0.045, 12, 12), this.mat.darkSuit, [0, 0, 0]);
    this._addMesh(lowerLeg, new THREE.CylinderGeometry(0.046, 0.038, 0.39, 16), this.mat.darkSuit, [0, -0.195, 0]);
    this._addMesh(lowerLeg, new THREE.TorusGeometry(0.04, 0.006, 8, 18), this.mat.mikuGlow, [0, -0.35, 0], [Math.PI / 2, 0, 0]);

    // Foot / Boot
    const foot = new THREE.Group();
    foot.position.set(0, -0.4, 0);
    lowerLeg.add(foot);
    this.bones[`${prefix}Foot`] = foot;
    this._addMesh(foot, new THREE.BoxGeometry(0.075, 0.06, 0.155), this.mat.darkSuit, [0, -0.02, 0.035]);
    this._addMesh(foot, new THREE.BoxGeometry(0.078, 0.015, 0.16), this.mat.mikuGlow, [0, -0.048, 0.035]);
  }

  _lmToVec(lm, mirror) {
    // MediaPipe worldLandmarks: +x right, +y down, +z away from camera
    // Three.js stage: +x right, +y up, +z toward camera
    return new THREE.Vector3(
      mirror ? -lm.x : lm.x,
      -lm.y,
      -lm.z
    );
  }

  _alignBone(bone, fromVec, toVec, restAxis, smoothing) {
    if (!bone || !bone.parent) return;
    _dir.subVectors(toVec, fromVec);
    if (_dir.lengthSq() < 1e-5) return;
    _dir.normalize();

    bone.parent.updateWorldMatrix(true, false);
    bone.parent.getWorldQuaternion(_parentQuat);

    _targetWorldQuat.setFromUnitVectors(restAxis, _dir);
    _localQuat.copy(_parentQuat).invert().multiply(_targetWorldQuat);

    bone.quaternion.slerp(_localQuat, smoothing);
  }

  applyPose(worldLandmarks, { mirror = true, smoothing = 0.45, normalizedLandmarks = null } = {}) {
    if (!worldLandmarks || worldLandmarks.length < 33) return;

    const get = (idx) => this._lmToVec(worldLandmarks[idx], mirror);

    // MediaPipe indices:
    // leftUpperArm/Leg are at -X (viewer's left), rightUpperArm/Leg are at +X (viewer's right).
    // When mirror=true, _lmToVec flips X so landmark 11 (user's left) is at -X and 12 (user's right) is at +X.
    const L_SHOULDER = mirror ? 11 : 12;
    const R_SHOULDER = mirror ? 12 : 11;
    const L_ELBOW = mirror ? 13 : 14;
    const R_ELBOW = mirror ? 14 : 13;
    const L_WRIST = mirror ? 15 : 16;
    const R_WRIST = mirror ? 16 : 15;
    const L_HIP = mirror ? 23 : 24;
    const R_HIP = mirror ? 24 : 23;
    const L_KNEE = mirror ? 25 : 26;
    const R_KNEE = mirror ? 26 : 25;
    const L_ANKLE = mirror ? 27 : 28;
    const R_ANKLE = mirror ? 28 : 27;
    const NOSE = 0;

    const lHip = get(L_HIP);
    const rHip = get(R_HIP);
    const hipCenter = _vA.addVectors(lHip, rHip).multiplyScalar(0.5).clone();

    const lSh = get(L_SHOULDER);
    const rSh = get(R_SHOULDER);
    const shCenter = _vB.addVectors(lSh, rSh).multiplyScalar(0.5).clone();

    // Subtle horizontal & vertical root tracking from normalized landmarks (so jumping & stepping moves Miku!)
    if (normalizedLandmarks && normalizedLandmarks[23] && normalizedLandmarks[24]) {
      const nx = (normalizedLandmarks[23].x + normalizedLandmarks[24].x) * 0.5;
      const ny = (normalizedLandmarks[23].y + normalizedLandmarks[24].y) * 0.5;
      const targetX = (mirror ? (0.5 - nx) : (nx - 0.5)) * 1.4;
      const targetY = THREE.MathUtils.clamp((0.58 - ny) * 0.55, -0.18, 0.35);
      this.root.position.x = THREE.MathUtils.lerp(this.root.position.x, targetX, smoothing * 0.6);
      this.root.position.y = THREE.MathUtils.lerp(this.root.position.y, targetY, smoothing * 0.6);
    }

    // Hips yaw from hip vector
    const hipRight = new THREE.Vector3().subVectors(rHip, lHip);
    hipRight.y = 0;
    if (hipRight.lengthSq() > 1e-4) {
      hipRight.normalize();
      const yaw = Math.atan2(-hipRight.z, hipRight.x);
      const clampedYaw = THREE.MathUtils.clamp(yaw, -1.1, 1.1);
      _restQuat.setFromEuler(new THREE.Euler(0, clampedYaw, 0));
      this.bones.hips.quaternion.slerp(_restQuat, smoothing * 0.7);
    }

    // Spine tilt & lean
    this._alignBone(this.bones.spine, hipCenter, shCenter, _up, smoothing);

    // Head direction
    const nose = get(NOSE);
    const headTarget = nose.clone().sub(shCenter);
    if (headTarget.lengthSq() > 1e-4) {
      const pitch = THREE.MathUtils.clamp(-headTarget.y * 0.4 + 0.1, -0.45, 0.45);
      const yaw = THREE.MathUtils.clamp(headTarget.x * 1.3, -0.65, 0.65);
      _restQuat.setFromEuler(new THREE.Euler(pitch, yaw, 0));
      this.bones.head.quaternion.slerp(_restQuat, smoothing);
    }

    // Arms
    const lElb = get(L_ELBOW);
    const rElb = get(R_ELBOW);
    const lWri = get(L_WRIST);
    const rWri = get(R_WRIST);

    this._alignBone(this.bones.leftUpperArm, lSh, lElb, _down, smoothing);
    this._alignBone(this.bones.leftLowerArm, lElb, lWri, _down, smoothing);
    this._alignBone(this.bones.rightUpperArm, rSh, rElb, _down, smoothing);
    this._alignBone(this.bones.rightLowerArm, rElb, rWri, _down, smoothing);

    // Legs (only if visible enough)
    const lLegVis = (worldLandmarks[L_KNEE].visibility ?? 1) > 0.35;
    const rLegVis = (worldLandmarks[R_KNEE].visibility ?? 1) > 0.35;

    if (lLegVis) {
      const lKnee = get(L_KNEE);
      const lAnk = get(L_ANKLE);
      this._alignBone(this.bones.leftUpperLeg, lHip, lKnee, _down, smoothing * 0.85);
      this._alignBone(this.bones.leftLowerLeg, lKnee, lAnk, _down, smoothing * 0.85);
    } else {
      this.bones.leftUpperLeg.quaternion.slerp(_restQuat.identity(), 0.1);
      this.bones.leftLowerLeg.quaternion.slerp(_restQuat.identity(), 0.1);
    }

    if (rLegVis) {
      const rKnee = get(R_KNEE);
      const rAnk = get(R_ANKLE);
      this._alignBone(this.bones.rightUpperLeg, rHip, rKnee, _down, smoothing * 0.85);
      this._alignBone(this.bones.rightLowerLeg, rKnee, rAnk, _down, smoothing * 0.85);
    } else {
      this.bones.rightUpperLeg.quaternion.slerp(_restQuat.identity(), 0.1);
      this.bones.rightLowerLeg.quaternion.slerp(_restQuat.identity(), 0.1);
    }
  }

  applyDemoDance(time, routine = 'idol') {
    const t = time * 3.8;
    if (routine === 'cardio') {
      const jump = Math.abs(Math.sin(t * 1.1));
      this.root.position.set(0, jump * 0.18, 0);
      this.bones.hips.rotation.set(0, Math.sin(t * 0.55) * 0.18, 0);
      this.bones.spine.rotation.set(0.06, 0, Math.sin(t * 1.1) * 0.08);
      this.bones.head.rotation.set(-0.05, Math.sin(t * 0.55) * 0.2, 0);

      const armRaise = jump * 2.55 + 0.25;
      this.bones.leftUpperArm.rotation.set(0, 0, -armRaise);
      this.bones.rightUpperArm.rotation.set(0, 0, armRaise);
      this.bones.leftLowerArm.rotation.set(-0.25, 0, -0.2);
      this.bones.rightLowerArm.rotation.set(-0.25, 0, 0.2);

      const legSpread = jump * 0.36;
      this.bones.leftUpperLeg.rotation.set(0, 0, -legSpread);
      this.bones.rightUpperLeg.rotation.set(0, 0, legSpread);
      this.bones.leftLowerLeg.rotation.set(jump * 0.15, 0, 0);
      this.bones.rightLowerLeg.rotation.set(jump * 0.15, 0, 0);
      return 0.82;
    }

    if (routine === 'wave') {
      this.root.position.set(Math.sin(t * 0.6) * 0.22, Math.abs(Math.sin(t)) * 0.06, 0);
      this.bones.hips.rotation.set(0, Math.sin(t * 0.6) * 0.32, Math.sin(t * 0.6) * 0.08);
      this.bones.spine.rotation.set(0.04, Math.sin(t * 0.6) * 0.2, Math.cos(t * 0.6) * 0.14);
      this.bones.head.rotation.set(0.05, -Math.sin(t * 0.6) * 0.22, Math.sin(t * 0.6) * 0.12);

      this.bones.leftUpperArm.rotation.set(-0.3, 0, -1.5 + Math.sin(t) * 0.55);
      this.bones.leftLowerArm.rotation.set(-0.4, 0, Math.sin(t - 0.7) * 0.65);
      this.bones.rightUpperArm.rotation.set(-0.3, 0, 1.5 + Math.sin(t - 1.4) * 0.55);
      this.bones.rightLowerArm.rotation.set(-0.4, 0, Math.sin(t - 2.1) * 0.65);

      this.bones.leftUpperLeg.rotation.set(Math.sin(t * 0.6) * 0.2, 0, -0.08);
      this.bones.rightUpperLeg.rotation.set(-Math.sin(t * 0.6) * 0.2, 0, 0.08);
      this.bones.leftLowerLeg.rotation.set(Math.max(0, -Math.sin(t * 0.6)) * 0.35, 0, 0);
      this.bones.rightLowerLeg.rotation.set(Math.max(0, Math.sin(t * 0.6)) * 0.35, 0, 0);
      return 0.68;
    }

    // Default: Miku Pop Idol Groove
    const bounce = Math.abs(Math.sin(t)) * 0.08;
    this.root.position.set(Math.sin(t * 0.5) * 0.2, bounce, 0);
    this.bones.hips.rotation.set(0, Math.sin(t * 0.5) * 0.25, Math.sin(t * 0.5) * 0.08);
    this.bones.spine.rotation.set(0.05, Math.sin(t * 0.5) * 0.15, -Math.sin(t * 0.5) * 0.1);
    this.bones.head.rotation.set(Math.sin(t) * 0.08, Math.sin(t * 0.5) * 0.24, Math.sin(t * 0.5) * 0.12);

    this.bones.leftUpperArm.rotation.set(-0.6 + Math.sin(t) * 0.4, 0, -1.1 - Math.sin(t * 0.5) * 0.7);
    this.bones.leftLowerArm.rotation.set(-0.85, 0, -0.35 + Math.cos(t) * 0.4);
    this.bones.rightUpperArm.rotation.set(-0.6 - Math.sin(t) * 0.4, 0, 1.1 - Math.sin(t * 0.5) * 0.7);
    this.bones.rightLowerArm.rotation.set(-0.85, 0, 0.35 + Math.cos(t) * 0.4);

    this.bones.leftUpperLeg.rotation.set(Math.sin(t) * 0.28, 0, -0.1);
    this.bones.rightUpperLeg.rotation.set(-Math.sin(t) * 0.28, 0, 0.1);
    this.bones.leftLowerLeg.rotation.set(Math.max(0, Math.sin(t)) * 0.45, 0, 0);
    this.bones.rightLowerLeg.rotation.set(Math.max(0, -Math.sin(t)) * 0.45, 0, 0);
    return 0.74;
  }

  updateSecondaryMotion(dt, elapsed, energy = 0) {
    // Track head velocity for twin-tail physics
    const headWorld = new THREE.Vector3();
    this.bones.head.getWorldPosition(headWorld);
    if (dt > 0.0001) {
      const instantVel = headWorld.clone().sub(this.prevHeadPos).divideScalar(Math.max(dt, 0.016));
      this.headVelocity.lerp(instantVel, 0.22);
    }
    this.prevHeadPos.copy(headWorld);

    // Animate Miku's twin-tails dynamically!
    ['left', 'right'].forEach((sideKey) => {
      this.twintailChains[sideKey].forEach((seg) => {
        const lag = seg.index * 0.65;
        const swayZ =
          Math.sin(elapsed * 3.1 - lag) * (0.06 + energy * 0.14) -
          THREE.MathUtils.clamp(this.headVelocity.x * 0.28, -0.55, 0.55);
        const swayX =
          Math.cos(elapsed * 2.4 - lag) * (0.04 + energy * 0.08) +
          THREE.MathUtils.clamp(-this.headVelocity.y * 0.18, -0.35, 0.45);

        seg.group.rotation.z = THREE.MathUtils.lerp(
          seg.group.rotation.z,
          seg.baseRotZ + swayZ * (1 + seg.index * 0.35),
          0.18
        );
        seg.group.rotation.x = THREE.MathUtils.lerp(
          seg.group.rotation.x,
          seg.baseRotX + swayX * (1 + seg.index * 0.3),
          0.18
        );
      });
    });

    // Subtle tie & skirt sway
    if (this.tiePivot) {
      this.tiePivot.rotation.z = THREE.MathUtils.lerp(
        this.tiePivot.rotation.z,
        -THREE.MathUtils.clamp(this.headVelocity.x * 0.35, -0.45, 0.45) + Math.sin(elapsed * 3.4) * 0.05,
        0.15
      );
      this.tiePivot.rotation.x = THREE.MathUtils.lerp(
        this.tiePivot.rotation.x,
        0.06 + Math.abs(this.headVelocity.y) * 0.12,
        0.15
      );
    }

    // Periodic cute eye blink
    this.blinkTimer += dt;
    if (!this.isBlinking && this.blinkTimer > 3.2) {
      this.isBlinking = true;
      this.blinkTimer = 0;
      this.mat.face.map = this.faceTexBlink;
      this.mat.face.needsUpdate = true;
    } else if (this.isBlinking && this.blinkTimer > 0.14) {
      this.isBlinking = false;
      this.blinkTimer = 0;
      this.mat.face.map = this.faceTexOpen;
      this.mat.face.needsUpdate = true;
    }
  }
}
