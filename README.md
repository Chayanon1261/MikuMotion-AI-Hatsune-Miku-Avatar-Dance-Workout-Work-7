# MikuMotion AI — Hatsune Miku Avatar Dance Workout

> **Work 7: AI (Avatar Dance Workout)**
> Real-time AI full-body motion capture & dance workout web application that turns your body movements (or a dance video clip) into a **3D Hatsune Miku** avatar on a cyber-concert stage.

---

## Features (All 5 Core Requirements)

| # | Requirement | Implementation |
|---|---|---|
| 1 | **Human-like Avatar** | Built-in articulated **3D Hatsune Miku** avatar (Three.js) with anime face & eye-blinking, Vocaloid 01 outfit, headphones, dynamic swaying twin-tails, and optional **custom `.vrm` model loader** (`@pixiv/three-vrm`). |
| 2 | **Camera** | Live webcam capture (`getUserMedia`) with **Mirror Mode** and real-time **AI Pose Skeleton Overlay**. |
| 3 | **Motion Detection** | **MediaPipe Pose Landmarker** (33 full-body 3D landmarks) calculating real-time dance energy (0–100%), motion state (`IDLE`, `MOVING`, `DANCING!`, `SUPER GROOVE!`), dance score, combo streak, and estimated calories burned. |
| 4 | **Timer** | Built-in **Workout Timer** supporting **Countdown** (`30s`, `1m`, `3m`, `5m`) and **Stopwatch** modes, audio cues, and an automatic **Workout Complete Summary** popup. |
| 5 | **Real Time & Video Clip Option** | Switch seamlessly between **Live Camera Mode**, **Video Clip Mode** (upload `.mp4` / `.webm` dance videos with playback speed `0.5x–1.25x`), and **Demo Dance Mode** (3 built-in workout routines). |

---

## Tech Stack

- **3D Rendering & Avatar:** [Three.js](https://threejs.org/) (`r169`) + [`@pixiv/three-vrm`](https://github.com/pixiv/three-vrm)
- **AI Pose & Motion Detection:** [Google MediaPipe Tasks Vision (`PoseLandmarker`)](https://developers.google.com/mediapipe/solutions/vision/pose_landmarker)
- **Frontend:** Vanilla HTML5, CSS3, ES Modules (zero build step required)

---

## Project Structure

```text
AI dance/
├── index.html          # Main application layout & UI
├── styles.css          # Cyber-concert Miku UI theme
├── js/
│   ├── app.js          # 3D stage, camera/video modes, timer & workout loop
│   ├── mikuAvatar.js   # Procedural 3D Hatsune Miku human-like avatar & physics
│   ├── vrmLoader.js    # Optional custom .VRM avatar loader & pose retargeting
│   └── poseTracker.js  # MediaPipe Pose Landmarker & motion energy analytics
├── INSTALL.md          # Step-by-step installation & running guide
└── README.md           # Project overview & documentation
```

---

## Quick Start

See **[INSTALL.md](INSTALL.md)** for full instructions.

1. Start a local web server inside the project folder (required for ES Modules & webcam access):
   ```bash
   # Using Python 3
   python -m http.server 8000
   ```
   *(or `npx serve .` or VS Code **Live Server**)*
2. Open `http://localhost:8000` in Chrome or Edge.
3. Wait until the top-right status badge shows **AI Pose Ready**, then:
   - Click **Start Camera** to dance in real time as Hatsune Miku, or
   - Switch to **Video Clip** and upload a dance video (`.mp4`/`.webm`), or
   - Switch to **Demo Dance** to preview Hatsune Miku dancing immediately.
4. Click **Start** on the **Workout Timer** to track your session!

---

## Tips for Best Motion Tracking

- Stand **1.5–2.5 meters** from your webcam so your upper body (or full body) is clearly visible.
- Use good front lighting and avoid strong backlighting.
- Adjust the **Avatar Smoothing** slider in the Motion Detection panel to balance snappy responsiveness vs. smooth movement.
- Want to use a custom Hatsune Miku `.vrm` model? Click **Load .VRM** in the top bar and select any VRM 0.x or VRM 1.0 file.
