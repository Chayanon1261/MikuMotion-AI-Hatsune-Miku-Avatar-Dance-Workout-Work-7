# Installation Guide (`INSTALL.md`)

This project runs directly in any modern web browser (**Google Chrome**, **Microsoft Edge**, or **Brave** recommended) with **no build step or `npm install` required**. Because it uses ES Modules and the Browser Camera API (`getUserMedia`), you must open it through a **local web server** (`http://localhost`) rather than double-clicking `index.html`.

---

## Prerequisites

- A modern desktop browser with WebGL enabled (Chrome / Edge / Firefox)
- Internet connection on first load (to load Three.js, `@pixiv/three-vrm`, and MediaPipe Pose Landmarker from CDN)
- A webcam (for **Live Camera** mode) or a dance video file `.mp4` / `.webm` (for **Video Clip** mode)
- **One** of the following to run a local server:
  - Python 3, **or**
  - Node.js, **or**
  - VS Code with the **Live Server** extension

---

## Step 1: Clone or Download the Repository

```bash
git clone <YOUR_GITHUB_REPO_URL>
cd "AI dance"
```

---

## Step 2: Start a Local Web Server

Choose **any one** of the 3 options below:

### Option A — Python (Easiest)

```bash
python -m http.server 8000
```

Then open in your browser:
`http://localhost:8000`

### Option B — Node.js (`npx serve`)

```bash
npx serve -l 8000 .
```

Then open in your browser:
`http://localhost:8000`

### Option C — VS Code Live Server

1. Open the project folder in **Visual Studio Code**.
2. Install the **Live Server** extension (`ritwickdey.LiveServer`).
3. Right-click `index.html` → **Open with Live Server**.

---

## Step 3: Using the Application

1. Wait 2–5 seconds for the top-right status indicator to turn green (**AI Pose Ready**).
2. **Live Camera Mode (Real-Time):**
   - Click **Start Camera** and allow camera permission in your browser.
   - Move your arms, shoulders, head, and legs — **Hatsune Miku** will mirror your movements in real time!
3. **Video Clip Mode:**
   - Click **Video Clip** in the top switcher.
   - Click **Upload Dance Video (.mp4 / .webm)** and pick any dance video.
   - Hatsune Miku will track the dancer in the video and dance along in real time.
4. **Demo Dance Mode:**
   - Click **Demo Dance** to test the 3D Hatsune Miku avatar and stage effects without a camera or video.
5. **Workout Timer:**
   - Select **Countdown** (`30s`, `1m`, `3m`, `5m`) or **Stopwatch**, then click **Start**.
6. **(Optional) Custom Hatsune Miku `.VRM` Model:**
   - Click **Load .VRM** in the top bar and select any `.vrm` avatar file (VRM 0.x or VRM 1.0).
   - Click **Default Miku** anytime to switch back to the built-in 3D Hatsune Miku avatar.

---

## Troubleshooting

| Issue | Solution |
|---|---|
| Blank page or module errors | Make sure you opened `http://localhost:8000`, **not** `file:///.../index.html`. |
| Webcam permission denied | Click the camera icon in the browser address bar → **Allow**, then reload. |
| `AI Load Error` in top-right badge | Check your internet connection so the MediaPipe Pose model can download from Google Storage / jsDelivr. |
| Avatar movement feels jittery | Lower the **Avatar Smoothing** slider in the bottom-right **Motion Detection** panel. |
