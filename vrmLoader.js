import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

const _dir = new THREE.Vector3();
const _parentQuat = new THREE.Quaternion();
const _targetWorldQuat = new THREE.Quaternion();
const _localQuat = new THREE.Quaternion();
const _tmpQuat = new THREE.Quaternion();

export class VrmAvatarController {
  constructor(vrm) {
    this.vrm = vrm;
    this.group = vrm.scene;
    this.restDirs = {};
    this._cacheRestDirections();
  }

  static async loadFromFile(file) {
    const url = URL.createObjectURL(file);
    try {
      const loader = new GLTFLoader();
      loader.register((parser) => new VRMLoaderPlugin(parser));
      const gltf = await loader.loadAsync(url);
      const vrm = gltf.userData.vrm;
      if (!vrm) throw new Error('The selected file is not a valid VRM model.');

      VRMUtils.removeUnnecessaryVertices(gltf.scene);
      VRMUtils.removeUnnecessaryJoints(gltf.scene);

      // Rotate VRM 0.x models to face +Z (camera)
      VRMUtils.rotateVRM0(vrm);

      vrm.scene.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.frustumCulled = false;
        }
      });

      return new VrmAvatarController(vrm);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  _getBone(name) {
    return this.vrm.humanoid?.getNormalizedBoneNode(name) || null;
  }

  _cacheRestDirections() {
    this.group.updateMatrixWorld(true);
    const pairs = [
      ['leftUpperArm', 'leftLowerArm', new THREE.Vector3(1, 0, 0)],
      ['leftLowerArm', 'leftHand', new THREE.Vector3(1, 0, 0)],
      ['rightUpperArm', 'rightLowerArm', new THREE.Vector3(-1, 0, 0)],
      ['rightLowerArm', 'rightHand', new THREE.Vector3(-1, 0, 0)],
      ['leftUpperLeg', 'leftLowerLeg', new THREE.Vector3(0, -1, 0)],
      ['leftLowerLeg', 'leftFoot', new THREE.Vector3(0, -1, 0)],
      ['rightUpperLeg', 'rightLowerLeg', new THREE.Vector3(0, -1, 0)],
      ['rightLowerLeg', 'rightFoot', new THREE.Vector3(0, -1, 0)],
      ['spine', 'neck', new THREE.Vector3(0, 1, 0)],
    ];

    const pA = new THREE.Vector3();
    const pB = new THREE.Vector3();

    for (const [fromName, toName, fallback] of pairs) {
      const a = this._getBone(fromName);
      const b = this._getBone(toName);
      if (a && b) {
        a.getWorldPosition(pA);
        b.getWorldPosition(pB);
        const d = pB.sub(pA);
        this.restDirs[fromName] = d.lengthSq() > 1e-5 ? d.normalize() : fallback.clone();
      } else {
        this.restDirs[fromName] = fallback.clone();
      }
    }
  }

  _lmToVec(lm, mirror) {
    return new THREE.Vector3(mirror ? -lm.x : lm.x, -lm.y, -lm.z);
  }

  _alignBone(boneName, fromVec, toVec, smoothing) {
    const bone = this._getBone(boneName);
    if (!bone || !bone.parent) return;
    const restAxis = this.restDirs[boneName];
    if (!restAxis) return;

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

    // Note: VRM humanoid left/right is anatomical (left arm is on +X when facing +Z)
    const L_SH = mirror ? 11 : 12;
    const R_SH = mirror ? 12 : 11;
    const L_EL = mirror ? 13 : 14;
    const R_EL = mirror ? 14 : 13;
    const L_WR = mirror ? 15 : 16;
    const R_WR = mirror ? 16 : 15;
    const L_HP = mirror ? 23 : 24;
    const R_HP = mirror ? 24 : 23;
    const L_KN = mirror ? 25 : 26;
    const R_KN = mirror ? 26 : 25;
    const L_AN = mirror ? 27 : 28;
    const R_AN = mirror ? 28 : 27;

    const lHip = get(L_HP);
    const rHip = get(R_HP);
    const hipCenter = lHip.clone().add(rHip).multiplyScalar(0.5);

    const lSh = get(L_SH);
    const rSh = get(R_SH);
    const shCenter = lSh.clone().add(rSh).multiplyScalar(0.5);

    if (normalizedLandmarks && normalizedLandmarks[23] && normalizedLandmarks[24]) {
      const nx = (normalizedLandmarks[23].x + normalizedLandmarks[24].x) * 0.5;
      const ny = (normalizedLandmarks[23].y + normalizedLandmarks[24].y) * 0.5;
      const targetX = (mirror ? (0.5 - nx) : (nx - 0.5)) * 1.4;
      const targetY = THREE.MathUtils.clamp((0.58 - ny) * 0.55, -0.18, 0.35);
      this.group.position.x = THREE.MathUtils.lerp(this.group.position.x, targetX, smoothing * 0.6);
      this.group.position.y = THREE.MathUtils.lerp(this.group.position.y, targetY, smoothing * 0.6);
    }

    const hips = this._getBone('hips');
    if (hips) {
      const hipVec = new THREE.Vector3().subVectors(lHip, rHip);
      hipVec.y = 0;
      if (hipVec.lengthSq() > 1e-4) {
        hipVec.normalize();
        const yaw = THREE.MathUtils.clamp(Math.atan2(-hipVec.z, hipVec.x), -1.0, 1.0);
        _tmpQuat.setFromEuler(new THREE.Euler(0, yaw, 0));
        hips.quaternion.slerp(_tmpQuat, smoothing * 0.7);
      }
    }

    this._alignBone('spine', hipCenter, shCenter, smoothing);

    const head = this._getBone('head');
    if (head) {
      const nose = get(0).sub(shCenter);
      _tmpQuat.setFromEuler(
        new THREE.Euler(
          THREE.MathUtils.clamp(-nose.y * 0.35 + 0.08, -0.4, 0.4),
          THREE.MathUtils.clamp(nose.x * 1.2, -0.6, 0.6),
          0
        )
      );
      head.quaternion.slerp(_tmpQuat, smoothing);
    }

    this._alignBone('leftUpperArm', lSh, get(L_EL), smoothing);
    this._alignBone('leftLowerArm', get(L_EL), get(L_WR), smoothing);
    this._alignBone('rightUpperArm', rSh, get(R_EL), smoothing);
    this._alignBone('rightLowerArm', get(R_EL), get(R_WR), smoothing);

    if ((worldLandmarks[L_KN].visibility ?? 1) > 0.35) {
      this._alignBone('leftUpperLeg', lHip, get(L_KN), smoothing * 0.85);
      this._alignBone('leftLowerLeg', get(L_KN), get(L_AN), smoothing * 0.85);
    }
    if ((worldLandmarks[R_KN].visibility ?? 1) > 0.35) {
      this._alignBone('rightUpperLeg', rHip, get(R_KN), smoothing * 0.85);
      this._alignBone('rightLowerLeg', get(R_KN), get(R_AN), smoothing * 0.85);
    }
  }

  applyDemoDance(time) {
    const t = time * 3.8;
    const lArm = this._getBone('leftUpperArm');
    const rArm = this._getBone('rightUpperArm');
    const spine = this._getBone('spine');
    if (lArm) lArm.rotation.z = -0.8 + Math.sin(t) * 0.6;
    if (rArm) rArm.rotation.z = 0.8 + Math.sin(t) * 0.6;
    if (spine) spine.rotation.z = Math.sin(t * 0.5) * 0.14;
    this.group.position.y = Math.abs(Math.sin(t)) * 0.08;
    return 0.72;
  }

  update(dt) {
    this.vrm.update(dt);
  }

  dispose() {
    VRMUtils.deepDispose(this.group);
  }
}
