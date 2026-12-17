import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MikuAvatar } from './mikuAvatar.js';
import { VrmAvatarController } from './vrmLoader.js';
import { PoseTracker } from './poseTracker.js';

// ---------- DOM Elements ----------
const el = {
  stageCanvas: document.getElementById('stageCanvas'),
  btnModeCamera: document.getElementById('btnModeCamera'),
  btnModeVideo: document.getElementById('btnModeVideo'),
  btnModeDemo: document.getElementById('btnModeDemo'),
  vrmInput: document.getElementById('vrmInput'),
  btnResetAvatar: document.getElementById('btnResetAvatar'),
  aiStatusPill: document.getElementById('aiStatusPill'),
  aiStatusText: document.getElementById('aiStatusText'),

  motionStateChip: document.getElementById('motionStateChip'),
  motionStateText: document.getElementById('motionStateText'),
  fpsValue: document.getElementById('fpsValue'),
  avatarNameText: document.getElementById('avatarNameText'),
  energyPercent: document.getElementById('energyPercent'),
  energyFill: document.getElementById('energyFill'),
  btnToggleParticles: document.getElementById('btnToggleParticles'),

  stageBanner: document.getElementById('stageBanner'),
  bannerTitle: document.getElementById('bannerTitle'),
  summaryScore: document.getElementById('summaryScore'),
  summaryKcal: document.getElementById('summaryKcal'),
  summaryActive: document.getElementById('summaryActive'),
  btnCloseBanner: document.getElementById('btnCloseBanner'),

  previewTitle: document.getElementById('previewTitle'),
  chkMirror: document.getElementById('chkMirror'),
  chkSkeleton: document.getElementById('chkSkeleton'),
  webcamVideo: document.getElementById('webcamVideo'),
  clipVideo: document.getElementById('clipVideo'),
  overlayCanvas: document.getElementById('overlayCanvas'),
  viewportPlaceholder: document.getElementById('viewportPlaceholder'),
  placeholderText: document.getElementById('placeholderText'),

  cameraControls: document.getElementById('cameraControls'),
  btnStartCamera: document.getElementById('btnStartCamera'),
  btnStopCamera: document.getElementById('btnStopCamera'),

  videoControls: document.getElementById('videoControls'),
  videoClipInput: document.getElementById('videoClipInput'),
  btnPlayPauseClip: document.getElementById('btnPlayPauseClip'),
  btnRestartClip: document.getElementById('btnRestartClip'),
  clipSpeedSelect: document.getElementById('clipSpeedSelect'),

  demoControls: document.getElementById('demoControls'),
  demoRoutineSelect: document.getElementById('demoRoutineSelect'),

  btnTimerCountdown: document.getElementById('btnTimerCountdown'),
  btnTimerStopwatch: document.getElementById('btnTimerStopwatch'),
  timerDisplay: document.getElementById('timerDisplay'),
  timerPresets: document.getElementById('timerPresets'),
  btnTimerStart: document.getElementById('btnTimerStart'),
  btnTimerPause: document.getElementById('btnTimerPause'),
  btnTimerReset: document.getElementById('btnTimerReset'),

  poseConfidenceBadge: document.getElementById('poseConfidenceBadge'),
  scoreVal: document.getElementById('scoreVal'),
  kcalVal: document.getElementById('kcalVal'),
  comboVal: document.getElementById('comboVal'),
  activeTimeVal: document.getElementById('activeTimeVal'),
  smoothingRange: document.getElementById('smoothingRange'),
};

// ---------- App State ----------
const state = {
  mode: 'camera', // 'camera' | 'video' | 'demo'
  cameraActive: false,
  webcamStream: null,
  clipLoaded: false,
  clipUrl: null,
  particlesEnabled: true,

  // Workout metrics
  energy: 0,
  score: 0,
  kcal: 0,
  combo: 0,
  comboTimer: 0,
  activeSeconds: 0,

  // Timer
  timerType: 'countdown', // 'countdown' | 'stopwatch'
  timerRunning: false,
  countdownPreset: 60,
  timerSeconds: 60,
  lastTickMs: 0,
};

// ---------- Audio Helper (Web Audio API Beep) ----------
function playTone(freq = 880, duration = 0.14, type = 'sine') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // Ignore audio errors if autoplay policy blocks sound
  }
}

// ---------- Three.js Concert Stage ----------
const renderer = new THREE.WebGLRenderer({ canvas: el.stageCanvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x090f19, 0.085);

const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
camera.position.set(0, 1.38, 3.25);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.0, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 1.4;
controls.maxDistance = 6.5;
controls.maxPolarAngle = Math.PI * 0.52;

// Stage Lighting
const hemiLight = new THREE.HemisphereLight(0xcffef8, 0x161b2a, 1.15);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xffffff, 1.65);
keyLight.position.set(2.2, 4.2, 3.0);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 12;
scene.add(keyLight);

const mikuRimLight = new THREE.PointLight(0x39c5bb, 3.8, 9);
mikuRimLight.position.set(-2.2, 2.2, -1.5);
scene.add(mikuRimLight);

const pinkRimLight = new THREE.PointLight(0xff4d8d, 3.4, 9);
pinkRimLight.position.set(2.2, 2.0, -1.4);
scene.add(pinkRimLight);

// Cyber Stage Floor & Rings
const stageFloor = new THREE.Mesh(
  new THREE.CylinderGeometry(2.1, 2.25, 0.12, 48),
  new THREE.MeshStandardMaterial({ color: 0x101724, roughness: 0.28, metalness: 0.65 })
);
stageFloor.position.y = -0.06;
stageFloor.receiveShadow = true;
scene.add(stageFloor);

const outerRingMat = new THREE.MeshBasicMaterial({ color: 0x39c5bb });
const outerRing = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.02, 12, 72), outerRingMat);
outerRing.rotation.x = Math.PI / 2;
outerRing.position.y = 0.01;
scene.add(outerRing);

const innerRingMat = new THREE.MeshBasicMaterial({ color: 0xff4d8d });
const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.014, 10, 64), innerRingMat);
innerRing.rotation.x = Math.PI / 2;
innerRing.position.y = 0.012;
scene.add(innerRing);

const gridHelper = new THREE.PolarGridHelper(2.0, 12, 6, 48, 0x39c5bb, 0x1a2d3a);
gridHelper.position.y = 0.005;
scene.add(gridHelper);

// Floating Concert Light Particles
const particleCount = 120;
const pPositions = new Float32Array(particleCount * 3);
const pColors = new Float32Array(particleCount * 3);
const cTeal = new THREE.Color(0x39c5bb);
const cPink = new THREE.Color(0xff4d8d);

for (let i = 0; i < particleCount; i++) {
  const angle = Math.random() * Math.PI * 2;
  const radius = 1.2 + Math.random() * 2.6;
  pPositions[i * 3] = Math.cos(angle) * radius;
  pPositions[i * 3 + 1] = 0.2 + Math.random() * 2.8;
  pPositions[i * 3 + 2] = Math.sin(angle) * radius;

  const col = i % 3 === 0 ? cPink : cTeal;
  pColors[i * 3] = col.r;
  pColors[i * 3 + 1] = col.g;
  pColors[i * 3 + 2] = col.b;
}

const particleGeo = new THREE.BufferGeometry();
particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
particleGeo.setAttribute('color', new THREE.BufferAttribute(pColors, 3));
const particles = new THREE.Points(
  particleGeo,
  new THREE.PointsMaterial({ size: 0.05, vertexColors: true, transparent: true, opacity: 0.78 })
);
scene.add(particles);

// ---------- Avatars (Built-in Hatsune Miku + Optional VRM) ----------
const defaultMiku = new MikuAvatar();
scene.add(defaultMiku.group);

let customVrm = null;
let activeAvatar = defaultMiku;

function useDefaultMiku() {
  if (customVrm) {
    scene.remove(customVrm.group);
    customVrm.dispose();
    customVrm = null;
  }
  defaultMiku.group.visible = true;
  activeAvatar = defaultMiku;
  el.avatarNameText.textContent = 'Hatsune Miku (3D)';
}

el.vrmInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    el.avatarNameText.textContent = 'Loading VRM...';
    const vrmCtrl = await VrmAvatarController.loadFromFile(file);
    if (customVrm) {
      scene.remove(customVrm.group);
      customVrm.dispose();
    }
    customVrm = vrmCtrl;
    defaultMiku.group.visible = false;
    scene.add(customVrm.group);
    activeAvatar = customVrm;
    el.avatarNameText.textContent = file.name.replace(/\.vrm$/i, '');
  } catch (err) {
    alert(`Could not load VRM model: ${err.message}`);
    useDefaultMiku();
  } finally {
    el.vrmInput.value = '';
  }
});

el.btnResetAvatar.addEventListener('click', useDefaultMiku);

// ---------- MediaPipe AI Pose Tracker ----------
const poseTracker = new PoseTracker();

(async function initPoseAI() {
  try {
    await poseTracker.init();
    el.aiStatusPill.classList.remove('loading');
    el.aiStatusPill.classList.add('ready');
    el.aiStatusText.textContent = 'AI Pose Ready';
  } catch (err) {
    console.error('PoseTracker init failed:', err);
    el.aiStatusPill.classList.remove('loading');
    el.aiStatusPill.classList.add('error');
    el.aiStatusText.textContent = 'AI Load Error (Check Internet)';
  }
})();

// ---------- Camera & Video Clip Controls ----------
function updateMirrorClass() {
  const shouldMirror = state.mode === 'camera' && el.chkMirror.checked;
  el.webcamVideo.classList.toggle('mirrored', shouldMirror);
  el.overlayCanvas.classList.toggle('mirrored', shouldMirror);
}

el.chkMirror.addEventListener('change', updateMirrorClass);

async function startCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
      audio: false,
    });
    state.webcamStream = stream;
    el.webcamVideo.srcObject = stream;
    await el.webcamVideo.play();
    state.cameraActive = true;

    el.viewportPlaceholder.classList.add('hidden');
    el.btnStartCamera.classList.add('hidden');
    el.btnStopCamera.classList.remove('hidden');
    poseTracker.resetMotion();
    updateMirrorClass();
  } catch (err) {
    alert(`Unable to access webcam: ${err.message}\n\nTip: Make sure you allow camera permissions and run via localhost or HTTPS.`);
  }
}

function stopCamera() {
  if (state.webcamStream) {
    state.webcamStream.getTracks().forEach((t) => t.stop());
    state.webcamStream = null;
  }
  el.webcamVideo.srcObject = null;
  state.cameraActive = false;
  el.btnStartCamera.classList.remove('hidden');
  el.btnStopCamera.classList.add('hidden');
  clearOverlay();
  if (state.mode === 'camera') {
    el.viewportPlaceholder.classList.remove('hidden');
    el.placeholderText.innerHTML = 'Click <strong>Start Camera</strong> to control Hatsune Miku in real time.';
  }
}

function clearOverlay() {
  const ctx = el.overlayCanvas.getContext('2d');
  ctx.clearRect(0, 0, el.overlayCanvas.width, el.overlayCanvas.height);
}

el.btnStartCamera.addEventListener('click', startCamera);
el.btnStopCamera.addEventListener('click', stopCamera);

// Video Clip Upload
el.videoClipInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (state.clipUrl) URL.revokeObjectURL(state.clipUrl);
  state.clipUrl = URL.createObjectURL(file);
  el.clipVideo.src = state.clipUrl;
  el.clipVideo.style.display = 'block';
  el.clipVideo.playbackRate = Number(el.clipSpeedSelect.value);
  state.clipLoaded = true;

  el.viewportPlaceholder.classList.add('hidden');
  el.btnPlayPauseClip.disabled = false;
  el.btnRestartClip.disabled = false;
  poseTracker.resetMotion();

  el.clipVideo.play().then(() => {
    el.btnPlayPauseClip.textContent = 'Pause';
  }).catch(() => {
    el.btnPlayPauseClip.textContent = 'Play';
  });
});

el.btnPlayPauseClip.addEventListener('click', () => {
  if (!state.clipLoaded) return;
  if (el.clipVideo.paused) {
    el.clipVideo.play();
    el.btnPlayPauseClip.textContent = 'Pause';
  } else {
    el.clipVideo.pause();
    el.btnPlayPauseClip.textContent = 'Play';
  }
});

el.btnRestartClip.addEventListener('click', () => {
  if (!state.clipLoaded) return;
  el.clipVideo.currentTime = 0;
  el.clipVideo.play();
  el.btnPlayPauseClip.textContent = 'Pause';
  poseTracker.resetMotion();
});

el.clipSpeedSelect.addEventListener('change', () => {
  el.clipVideo.playbackRate = Number(el.clipSpeedSelect.value);
});

// Mode Switching
function setMode(newMode) {
  state.mode = newMode;
  poseTracker.resetMotion();
  clearOverlay();

  [el.btnModeCamera, el.btnModeVideo, el.btnModeDemo].forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === newMode);
  });

  el.cameraControls.classList.toggle('hidden', newMode !== 'camera');
  el.videoControls.classList.toggle('hidden', newMode !== 'video');
  el.demoControls.classList.toggle('hidden', newMode !== 'demo');

  if (newMode === 'camera') {
    el.previewTitle.textContent = 'Camera Input';
    el.clipVideo.pause();
    el.clipVideo.style.display = 'none';
    el.webcamVideo.style.display = 'block';
    el.viewportPlaceholder.classList.toggle('hidden', state.cameraActive);
    el.placeholderText.innerHTML = 'Click <strong>Start Camera</strong> to control Hatsune Miku in real time.';
  } else if (newMode === 'video') {
    el.previewTitle.textContent = 'Video Clip Input';
    stopCamera();
    el.webcamVideo.style.display = 'none';
    el.clipVideo.style.display = state.clipLoaded ? 'block' : 'none';
    el.viewportPlaceholder.classList.toggle('hidden', state.clipLoaded);
    el.placeholderText.innerHTML = 'Upload a <strong>dance video clip</strong> (.mp4 / .webm) to drive Hatsune Miku.';
  } else {
    el.previewTitle.textContent = 'Demo Dance Mode';
    stopCamera();
    el.clipVideo.pause();
    el.webcamVideo.style.display = 'none';
    el.clipVideo.style.display = 'none';
    el.viewportPlaceholder.classList.remove('hidden');
    el.placeholderText.innerHTML = '<strong>Demo Dance Active!</strong> Hatsune Miku is performing a built-in workout routine.';
  }

  updateMirrorClass();
}

el.btnModeCamera.addEventListener('click', () => setMode('camera'));
el.btnModeVideo.addEventListener('click', () => setMode('video'));
el.btnModeDemo.addEventListener('click', () => setMode('demo'));

// ---------- Camera Presets & Stage FX ----------
const camPresets = {
  front: { pos: [0, 1.38, 3.25], target: [0, 1.0, 0] },
  stage: { pos: [1.85, 1.75, 3.3], target: [0, 0.95, 0] },
  closeup: { pos: [0, 1.48, 1.85], target: [0, 1.32, 0] },
};

document.querySelectorAll('.cam-preset[data-view]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const preset = camPresets[btn.dataset.view];
    if (!preset) return;
    camera.position.set(...preset.pos);
    controls.target.set(...preset.target);
    controls.update();
    document.querySelectorAll('.cam-preset[data-view]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

el.btnToggleParticles.addEventListener('click', () => {
  state.particlesEnabled = !state.particlesEnabled;
  particles.visible = state.particlesEnabled;
  el.btnToggleParticles.classList.toggle('active', state.particlesEnabled);
});

// ---------- Workout Timer ----------
function formatTime(totalSec) {
  const clamped = Math.max(0, Math.ceil(totalSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function renderTimer() {
  el.timerDisplay.textContent = formatTime(state.timerSeconds);
}

function setTimerType(type) {
  state.timerType = type;
  state.timerRunning = false;
  el.btnTimerStart.disabled = false;
  el.btnTimerPause.disabled = true;
  el.btnTimerCountdown.classList.toggle('active', type === 'countdown');
  el.btnTimerStopwatch.classList.toggle('active', type === 'stopwatch');
  el.timerPresets.classList.toggle('hidden', type !== 'countdown');
  state.timerSeconds = type === 'countdown' ? state.countdownPreset : 0;
  renderTimer();
}

el.btnTimerCountdown.addEventListener('click', () => setTimerType('countdown'));
el.btnTimerStopwatch.addEventListener('click', () => setTimerType('stopwatch'));

document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.countdownPreset = Number(btn.dataset.sec);
    state.timerRunning = false;
    state.timerSeconds = state.countdownPreset;
    el.btnTimerStart.disabled = false;
    el.btnTimerPause.disabled = true;
    document.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    renderTimer();
  });
});

el.btnTimerStart.addEventListener('click', () => {
  if (state.timerType === 'countdown' && state.timerSeconds <= 0) {
    state.timerSeconds = state.countdownPreset;
  }
  state.timerRunning = true;
  state.lastTickMs = performance.now();
  el.btnTimerStart.disabled = true;
  el.btnTimerPause.disabled = false;
  playTone(660, 0.12);
});

el.btnTimerPause.addEventListener('click', () => {
  state.timerRunning = false;
  el.btnTimerStart.disabled = false;
  el.btnTimerPause.disabled = true;
});

el.btnTimerReset.addEventListener('click', () => {
  state.timerRunning = false;
  state.timerSeconds = state.timerType === 'countdown' ? state.countdownPreset : 0;
  state.score = 0;
  state.kcal = 0;
  state.combo = 0;
  state.activeSeconds = 0;
  el.btnTimerStart.disabled = false;
  el.btnTimerPause.disabled = true;
  renderTimer();
  updateMetricsUI('READY', false);
});

el.btnCloseBanner.addEventListener('click', () => {
  el.stageBanner.classList.add('hidden');
});

function showWorkoutSummary() {
  el.summaryScore.textContent = Math.floor(state.score).toLocaleString();
  el.summaryKcal.textContent = state.kcal.toFixed(1);
  el.summaryActive.textContent = `${Math.floor(state.activeSeconds)}s`;
  el.stageBanner.classList.remove('hidden');
  playTone(523.25, 0.14);
  setTimeout(() => playTone(659.25, 0.14), 140);
  setTimeout(() => playTone(783.99, 0.25), 280);
}

// ---------- Metrics UI ----------
function updateMetricsUI(motionState, bodyDetected) {
  const pct = Math.round(state.energy * 100);
  el.energyPercent.textContent = `${pct}%`;
  el.energyFill.style.width = `${pct}%`;

  el.motionStateText.textContent = motionState;
  el.motionStateChip.classList.toggle('active-dance', pct >= 30);

  el.poseConfidenceBadge.textContent = bodyDetected ? 'Body Tracked' : 'No Body';
  el.poseConfidenceBadge.classList.toggle('detected', bodyDetected);

  el.scoreVal.textContent = Math.floor(state.score).toLocaleString();
  el.kcalVal.textContent = state.kcal.toFixed(1);
  el.comboVal.textContent = `x${state.combo}`;
  el.activeTimeVal.textContent = `${Math.floor(state.activeSeconds)}s`;
}

// ---------- Resize Handling ----------
function handleResize() {
  const rect = el.stageCanvas.parentElement.getBoundingClientRect();
  const w = Math.max(1, Math.floor(rect.width));
  const h = Math.max(1, Math.floor(rect.height));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

window.addEventListener('resize', handleResize);
handleResize();
renderTimer();

// ---------- Main Real-Time Animation Loop ----------
let lastFrameMs = performance.now();
let fpsFrames = 0;
let fpsClock = performance.now();

function animate(now) {
  requestAnimationFrame(animate);

  const dt = Math.min(0.05, (now - lastFrameMs) / 1000);
  lastFrameMs = now;
  const elapsed = now / 1000;

  // FPS counter
  fpsFrames++;
  if (now - fpsClock >= 500) {
    el.fpsValue.textContent = Math.round((fpsFrames * 1000) / (now - fpsClock));
    fpsFrames = 0;
    fpsClock = now;
  }

  // Timer update
  if (state.timerRunning) {
    const prevSec = Math.ceil(state.timerSeconds);
    if (state.timerType === 'countdown') {
      state.timerSeconds = Math.max(0, state.timerSeconds - dt);
      const currSec = Math.ceil(state.timerSeconds);
      if (currSec !== prevSec && currSec <= 3 && currSec > 0) {
        playTone(880, 0.08);
      }
      if (state.timerSeconds <= 0) {
        state.timerRunning = false;
        el.btnTimerStart.disabled = false;
        el.btnTimerPause.disabled = true;
        showWorkoutSummary();
      }
    } else {
      state.timerSeconds += dt;
    }
    renderTimer();
  }

  // Pose Detection / Demo Dance
  const smoothing = Number(el.smoothingRange.value);
  let motionState = 'READY';
  let bodyDetected = false;

  if (state.mode === 'demo') {
    const routine = el.demoRoutineSelect.value;
    state.energy = activeAvatar.applyDemoDance(elapsed, routine);
    motionState = 'DEMO DANCE';
    bodyDetected = true;
  } else {
    const activeVideo = state.mode === 'camera' ? (state.cameraActive ? el.webcamVideo : null) : (state.clipLoaded && !el.clipVideo.paused ? el.clipVideo : null);
    if (activeVideo && poseTracker.isReady) {
      if (el.overlayCanvas.width !== activeVideo.videoWidth || el.overlayCanvas.height !== activeVideo.videoHeight) {
        el.overlayCanvas.width = activeVideo.videoWidth || 640;
        el.overlayCanvas.height = activeVideo.videoHeight || 480;
      }

      const result = poseTracker.detect(activeVideo, now);
      if (result) {
        state.energy = result.energy;
        motionState = result.state;
        bodyDetected = result.detected;

        if (result.detected) {
          const mirror = state.mode === 'camera' && el.chkMirror.checked;
          activeAvatar.applyPose(result.worldLandmarks, {
            mirror,
            smoothing,
            normalizedLandmarks: result.landmarks,
          });
        }

        if (el.chkSkeleton.checked) {
          poseTracker.drawSkeleton(el.overlayCanvas, result.landmarks);
        } else {
          clearOverlay();
        }
      }
    } else {
      state.energy *= 0.92;
      motionState = state.mode === 'camera' ? 'CAMERA OFF' : 'PAUSED';
    }
  }

  // Accumulate Workout Score, Calories & Combo when moving
  if (state.energy > 0.14) {
    const multiplier = state.timerRunning ? 1.5 : 1.0;
    state.score += state.energy * 48 * dt * multiplier;
    state.kcal += state.energy * 0.14 * dt; // ~8.4 kcal/min at peak dance
    state.activeSeconds += dt;
    state.comboTimer += dt;
    if (state.comboTimer >= 1.2) {
      state.combo++;
      state.comboTimer = 0;
    }
  } else {
    state.comboTimer = 0;
  }

  updateMetricsUI(motionState, bodyDetected);

  // Secondary Avatar Physics (Miku's Twin-Tails, Tie, Blink) or VRM SpringBones
  if (activeAvatar === defaultMiku) {
    defaultMiku.updateSecondaryMotion(dt, elapsed, state.energy);
  } else if (customVrm) {
    customVrm.update(dt);
  }

  // Stage Lighting & Particles Pulse with Dance Energy
  const pulse = 1 + state.energy * 0.45;
  outerRing.scale.setScalar(1 + Math.sin(elapsed * 4) * 0.015 * pulse);
  innerRing.rotation.z = elapsed * 0.8;
  mikuRimLight.intensity = 3.2 + state.energy * 2.5;
  pinkRimLight.intensity = 2.8 + state.energy * 2.5;

  if (state.particlesEnabled) {
    particles.rotation.y = elapsed * (0.12 + state.energy * 0.25);
  }

  controls.update();
  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
