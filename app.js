import { startCamera, stopCamera, getExtendedGesture } from "./mediapipe.js";
import { GestureGameEngine } from "./game.js";

// ─── Game Engine ───────────────────────────────────────────────
const gameEngine = new GestureGameEngine({
  canvas: document.getElementById("gameCanvas"),
  scoreEl: document.getElementById("scoreValue"),
  livesEl: document.getElementById("livesValue"),
  stateEl: document.getElementById("gameState"),
  levelEl: document.getElementById("levelValue"),
});
window.gameEngine = gameEngine;

// ─── Camera elements ──────────────────────────────────────────
const camera       = document.getElementById("camera");
const overlay      = document.getElementById("overlay");
const gameCamera   = document.getElementById("gameCamera");
const gameOverlay  = document.getElementById("gameOverlay");

// ─── Buttons ─────────────────────────────────────────────────
document.getElementById("startCameraBtn").addEventListener("click", async () => {
  try {
    await enableDetect();
  } catch (e) {
    alert("Камер асаахад алдаа гарлаа. localhost эсвэл https дээр ажиллуулаарай.");
  }
});
document.getElementById("stopCameraBtn").addEventListener("click", disableDetect);
document.getElementById("startGameBtn").addEventListener("click", async () => {
  try {
    await enableGame();
  } catch (e) {
    alert("Тоглоом эхлүүлэхэд алдаа гарлаа.");
  }
});
document.getElementById("stopGameBtn").addEventListener("click", disableGame);
document.getElementById("restartGameBtn").addEventListener("click", () => gameEngine.restart());

// ─── Status elements ─────────────────────────────────────────
const statEls = {
  camera: document.getElementById("cameraStatus"),
  hand:   document.getElementById("handStatus"),
  gesture: document.getElementById("gestureStatus"),
  x:      document.getElementById("xStatus"),
};

// ─── Smart Home gesture handler ──────────────────────────────
const gestureLog = {};

function applySmartHomeGesture(gesture) {
  const now = Date.now();
  if (gestureLog[gesture] && now - gestureLog[gesture] < 1400) return; // debounce
  gestureLog[gesture] = now;

  const sys = document.getElementById("sysStatus");
  const pulse = document.getElementById("sysPulse");
  pulse.classList.add("active");
  setTimeout(() => pulse.classList.remove("active"), 1500);

  switch (gesture) {
    case "One Finger":
      document.getElementById("tog-light").classList.toggle("on");
      sys.textContent = "ГЭРЭЛ: " + (document.getElementById("tog-light").classList.contains("on") ? "ON" : "OFF");
      break;
    case "Two Fingers":
      document.getElementById("tog-temp").classList.toggle("on");
      sys.textContent = "ДУЛААН: ТОХИРУУЛСАН";
      break;
    case "Three Fingers":
      document.getElementById("tog-music").classList.toggle("on");
      sys.textContent = "ХӨГЖИМ: " + (document.getElementById("tog-music").classList.contains("on") ? "ON" : "OFF");
      break;
    case "Open Palm":
      ["tog-light","tog-temp","tog-music"].forEach(id => {
        document.getElementById(id).classList.remove("on");
      });
      sys.textContent = "БҮГД: УНТРААСАН";
      break;
    case "Pinch":
      window.togDoor && window.togDoor();
      sys.textContent = "ХААЛГА: ТОХИРУУЛСАН";
      break;
    default:
      sys.textContent = "STANDBY";
  }
}

// ─── Mode management ─────────────────────────────────────────
let activeMode = null;

async function enableDetect() {
  if (activeMode === "game") disableGame();
  activeMode = "detect";

  await startCamera({
    video: camera, canvas: overlay,
    statusElements: statEls,
    onResults: ({ gesture }) => {
      if (gesture && gesture !== "-" && gesture !== "Tracking") {
        applySmartHomeGesture(gesture);
      }
    },
  });
}

function disableDetect() {
  stopCamera({ video: camera, canvas: overlay, statusElements: statEls });
  if (activeMode === "detect") activeMode = null;
}

async function enableGame() {
  disableDetect();
  activeMode = "game";

  await startCamera({
    video: gameCamera, canvas: gameOverlay,
    statusElements: null,
    onResults: ({ pointerX }) => {
      gameEngine.setPointerX(pointerX);
    },
  });

  gameEngine.start();
}

function disableGame() {
  stopCamera({ video: gameCamera, canvas: gameOverlay, statusElements: null });
  gameEngine.stop();
  if (activeMode === "game") activeMode = null;
}

window.addEventListener("beforeunload", () => {
  disableDetect();
  disableGame();
});
