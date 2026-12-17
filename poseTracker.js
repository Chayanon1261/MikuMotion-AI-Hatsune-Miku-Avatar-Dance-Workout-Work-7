const MEDIAPIPE_ESM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm';
const MEDIAPIPE_WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const POSE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

// Key skeleton connections for crisp neon overlay
const POSE_CONNECTIONS = [
  [11, 12], // shoulders
  [11, 23], [12, 24], [23, 24], // torso
  [11, 13], [13, 15], // left arm
  [12, 14], [14, 16], // right arm
  [23, 25], [25, 27], // left leg
  [24, 26], [26, 28], // right leg
  [0, 11], [0, 12], // head reference
];

// Key joints used for motion energy calculation
const MOTION_JOINTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];

export class PoseTracker {
  constructor() {
    this.landmarker = null;
    this.isReady = false;
    this.lastVideoTime = -1;
    this.prevJoints = null;
    this.smoothedEnergy = 0;
  }

  async init() {
    const vision = await import(MEDIAPIPE_ESM);
    const { FilesetResolver, PoseLandmarker } = vision;
    const fileset = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM);

    try {
      this.landmarker = await PoseLandmarker.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath: POSE_MODEL_URL,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.45,
        minPosePresenceConfidence: 0.45,
        minTrackingConfidence: 0.45,
      });
    } catch {
      // Fallback to CPU if WebGL GPU delegate is unavailable
      this.landmarker = await PoseLandmarker.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath: POSE_MODEL_URL,
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.45,
        minPosePresenceConfidence: 0.45,
        minTrackingConfidence: 0.45,
      });
    }

    this.isReady = true;
  }

  resetMotion() {
    this.prevJoints = null;
    this.smoothedEnergy = 0;
    this.lastVideoTime = -1;
  }

  detect(videoEl, timestampMs) {
    if (!this.isReady || !this.landmarker || !videoEl) return null;
    if (videoEl.readyState < 2 || videoEl.videoWidth === 0) return null;

    if (videoEl.currentTime === this.lastVideoTime) {
      return null;
    }
    this.lastVideoTime = videoEl.currentTime;

    const result = this.landmarker.detectForVideo(videoEl, timestampMs);
    const landmarks = result?.landmarks?.[0] || null;
    const worldLandmarks = result?.worldLandmarks?.[0] || null;

    if (!landmarks || !worldLandmarks) {
      this.smoothedEnergy *= 0.85;
      return {
        detected: false,
        landmarks: null,
        worldLandmarks: null,
        energy: this.smoothedEnergy,
        state: 'NO BODY',
      };
    }

    const energy = this._computeMotionEnergy(landmarks);
    let state = 'IDLE';
    if (energy >= 0.62) state = 'SUPER GROOVE!';
    else if (energy >= 0.30) state = 'DANCING!';
    else if (energy >= 0.12) state = 'MOVING';

    return {
      detected: true,
      landmarks,
      worldLandmarks,
      energy,
      state,
    };
  }

  _computeMotionEnergy(landmarks) {
    if (!this.prevJoints) {
      this.prevJoints = MOTION_JOINTS.map((i) => ({ x: landmarks[i].x, y: landmarks[i].y }));
      return 0;
    }

    let totalDisp = 0;
    let count = 0;

    MOTION_JOINTS.forEach((jointIdx, arrIdx) => {
      const lm = landmarks[jointIdx];
      const prev = this.prevJoints[arrIdx];
      if ((lm.visibility ?? 1) > 0.35) {
        const dx = lm.x - prev.x;
        const dy = lm.y - prev.y;
        // Weight wrists & elbows slightly more for dance responsiveness
        const weight = jointIdx >= 13 && jointIdx <= 16 ? 1.5 : 1.0;
        totalDisp += Math.hypot(dx, dy) * weight;
        count++;
      }
      prev.x = lm.x;
      prev.y = lm.y;
    });

    const avgDisp = count > 0 ? totalDisp / count : 0;
    // Normalize displacement to 0..1 dance energy
    const instantEnergy = Math.min(1, Math.max(0, (avgDisp - 0.004) * 26));
    this.smoothedEnergy = this.smoothedEnergy * 0.78 + instantEnergy * 0.22;
    return this.smoothedEnergy;
  }

  drawSkeleton(canvas, landmarks) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!landmarks) return;

    const w = canvas.width;
    const h = canvas.height;

    // Draw bones
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const [a, b] of POSE_CONNECTIONS) {
      const lmA = landmarks[a];
      const lmB = landmarks[b];
      if (!lmA || !lmB) continue;
      if ((lmA.visibility ?? 1) < 0.35 || (lmB.visibility ?? 1) < 0.35) continue;

      const grad = ctx.createLinearGradient(lmA.x * w, lmA.y * h, lmB.x * w, lmB.y * h);
      grad.addColorStop(0, '#39c5bb');
      grad.addColorStop(1, '#ff4d8d');
      ctx.strokeStyle = grad;

      ctx.beginPath();
      ctx.moveTo(lmA.x * w, lmA.y * h);
      ctx.lineTo(lmB.x * w, lmB.y * h);
      ctx.stroke();
    }

    // Draw joints
    for (const idx of MOTION_JOINTS) {
      const lm = landmarks[idx];
      if (!lm || (lm.visibility ?? 1) < 0.35) continue;
      ctx.fillStyle = idx === 0 ? '#ff4d8d' : '#67fff4';
      ctx.beginPath();
      ctx.arc(lm.x * w, lm.y * h, idx === 0 ? 5.5 : 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
