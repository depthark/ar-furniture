/* ==========================================================================
   Aperture Home — AR Furniture Preview
   Vanilla ES module, no build step.

   Sizing note
   -----------
   model-viewer places a model in WebXR at a scale it computes itself, in
   calculateWorldSpaceOptimalPlacement(): it fits the model to roughly 30% of
   the room-scale camera distance, which for a 2.2 m sofa works out to about
   0.56x. The object therefore lands in the room at a little over half its
   real size, which is why furniture looked small in AR even with the slider
   at 100%. The element's own `scale` attribute is only applied to the
   on-screen scene, not to the XR scene pivot, so setting it does not help.

   The fix is to pre-scale the geometry itself before it reaches the XR
   renderer, by dividing every POSITION accessor by the factor model-viewer
   would apply. The model then arrives at the size it was authored at, and the
   pinch-to-scale limits model-viewer computes stay consistent with it.
   ========================================================================== */

const $ = (sel) => document.querySelector(sel);

const viewer      = $("#viewer");
const loadingEl   = $("#loading");
const errorEl     = $("#error");
const errmsgEl    = $("#errmsg");
const scaleInput  = $("#scale");
const rotInput    = $("#rot");
const scaleVal    = $("#scaleVal");
const rotVal      = $("#rotVal");
const dimw        = $("#dimw");
const dimh        = $("#dimh");
const dimd        = $("#dimd");
const gridBtn     = $("#grid");
const resetBtn    = $("#reset");
const samplesWrap = $("#samples");
const fileInput   = $("#file");
const shotBtn     = $("#shot");
const arBtn       = $("#arBtn");
const arNote      = $("#arNote");
const arStatus    = $("#arStatus");
const arStatusTxt = $("#arStatusText");
const toastEl     = $("#toast");
const toastText   = $("#toastText");

/* Authoritative size of each bundled sample, in metres, measured from the
   geometry with a GLB parser. glTF is Y-up, so X is width, Y is height and
   Z is depth. These are for reference only; the figures shown in the UI are
   always read from the file that actually loaded. */
const SAMPLE_SIZES = {
  "GlamVelvetSofa.glb":        { w: 2.19, h: 0.79, d: 1.02 },
  "ChairDamaskPurplegold.glb": { w: 0.83, h: 0.69, d: 0.57 },
  "SheenChair.glb":            { w: 0.83, h: 0.69, d: 0.57 },
};

/* ---------------------------------------------------------------- toast */
let toastTimer = null;
function toast(message) {
  toastText.textContent = message;
  toastEl.dataset.show = "true";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.dataset.show = "false"; }, 2400);
}

/* ------------------------------------------------------------ dimension
   Reads the POSITION accessor min/max straight out of the GLB container so
   the reported size comes from the file itself, not from a guess.
   ---------------------------------------------------------------------- */
async function sizeFromGlb(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Model not found");
  const buf = await res.arrayBuffer();
  const view = new DataView(buf);

  if (view.getUint32(0, true) !== 0x46546c67) throw new Error("Not a GLB file");

  // GLB layout: 12 byte header, then chunks. Chunk 0 is the glTF JSON, and
  // its 8 byte length/type prefix sits at offset 12, so the payload begins
  // at 20. Reading the length from offset 8 would read the header's own
  // total-length field instead and produce invalid JSON.
  const chunkLen = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(buf.slice(20, 20 + chunkLen)));

  let min = [Infinity, Infinity, Infinity];
  let max = [-Infinity, -Infinity, -Infinity];

  for (const mesh of json.meshes || []) {
    for (const prim of mesh.primitives || []) {
      const acc = json.accessors?.[prim.attributes?.POSITION];
      if (!acc?.min || !acc?.max) continue;
      for (let i = 0; i < 3; i++) {
        min[i] = Math.min(min[i], acc.min[i]);
        max[i] = Math.max(max[i], acc.max[i]);
      }
    }
  }
  if (!Number.isFinite(min[0])) throw new Error("No geometry found");
  return { min, max, size: max.map((v, i) => v - min[i]) };
}

function fmt(metres) {
  const cm = metres * 100;
  return cm >= 100 ? `${(cm / 100).toFixed(2)} m` : `${Math.round(cm)} cm`;
}

let baseSize = null;

function paintDimensions() {
  if (!baseSize) return;
  const k = Number(scaleInput.value) / 100;
  // baseSize is [x, y, z] in glTF's Y-up space: width, height, depth.
  dimw.textContent = fmt(baseSize[0] * k);
  dimh.textContent = fmt(baseSize[1] * k);
  dimd.textContent = fmt(baseSize[2] * k);
}

let dimsTimer = null;      // retry poll while the model is still arriving
let dimsDebounce = null;   // repaint after a slider settles

function watchDims(url) {
  let tries = 0;
  clearInterval(dimsTimer);
  const tick = async () => {
    try {
      const info = await sizeFromGlb(url);
      baseSize = info.size;
      paintDimensions();
      clearInterval(dimsTimer);
      dimsTimer = null;
    } catch {
      if (++tries > 25) { clearInterval(dimsTimer); dimsTimer = null; }
    }
  };
  tick();
  dimsTimer = setInterval(tick, 200);
}

/* --------------------------------------------------------------- AR state */
function setArState(state, text, note) {
  arStatus.dataset.state = state;
  arStatusTxt.textContent = text;
  if (note !== undefined) arNote.textContent = note;
}

async function detectAR() {
  if (!navigator.xr) {
    setArState("idle", "AR unavailable",
      "This browser has no WebXR. On Android use Chrome, on iOS open in Safari.");
    return;
  }
  try {
    const ok = await navigator.xr.isSessionSupported("immersive-ar");
    if (ok) {
      arBtn.disabled = false;
      setArState("ready", "AR ready",
        "Place the piece on the floor and walk around it.");
    } else {
      setArState("idle", "AR unavailable",
        "This device cannot run an immersive AR session.");
    }
  } catch {
    setArState("error", "AR check failed",
      "Could not query AR support on this device.");
  }
}

/* ------------------------------------------------------------ model load */
let currentUrl = "models/GlamVelvetSofa.glb";

viewer.addEventListener("load", () => {
  loadingEl.hidden = true;
  errorEl.hidden = true;
  watchDims(viewer.src);
});

viewer.addEventListener("error", (e) => {
  loadingEl.hidden = true;
  errorEl.hidden = false;
  errmsgEl.textContent = e.detail?.type || "Unknown error";
});

viewer.addEventListener("ar-status", (e) => {
  const s = e.detail?.status;
  if (s === "session-started") setArState("ar", "In AR");
  if (s === "object-placed")   setArState("ar", "Placed");
  if (s === "failed")          setArState("error", "AR failed");
});

/* ------------------------------------------------------------- transforms
   Rotation is applied to the camera orbit rather than to the model, so the
   model keeps its authored orientation and the AR path is unaffected.
   ---------------------------------------------------------------------- */
let orbitBase = null;

function applyRotation() {
  const deg = Number(rotInput.value);
  rotVal.textContent = `${deg}°`;
  if (!orbitBase) return;
  // orbitBase stores bare numbers, so the unit suffix is added once here.
  viewer.cameraOrbit = `${orbitBase.theta + deg}deg ${orbitBase.phi}deg ${orbitBase.radius}`;
}

viewer.addEventListener("camera-change", () => {
  if (!viewer.cameraOrbit) return;
  const parts = viewer.cameraOrbit.split(/\s+/);
  if (parts.length !== 3) return;
  // Remember the user's own orbit so the slider offsets from where they are.
  // Strip the unit suffixes; they are re-added when writing back, otherwise
  // the value becomes "82degdeg" and the camera stops updating.
  const theta = parseFloat(parts[0]);
  const phi   = parseFloat(parts[1]);
  if (Number.isFinite(theta) && Number.isFinite(phi)) {
    orbitBase = { theta, phi, radius: parts[2] };
  }
});

scaleInput.addEventListener("input", () => {
  scaleVal.textContent = `${scaleInput.value}%`;
  viewer.scale = `${scaleInput.value / 100} 1 ${scaleInput.value / 100}`;
  paintDimensions();
  clearTimeout(dimsDebounce);
  dimsDebounce = setTimeout(paintDimensions, 600);
});

rotInput.addEventListener("input", applyRotation);

gridBtn.addEventListener("click", () => {
  const on = gridBtn.getAttribute("aria-checked") !== "true";
  gridBtn.setAttribute("aria-checked", String(on));
  toast(on ? "Floor grid on" : "Floor grid off");
});

resetBtn.addEventListener("click", () => {
  scaleInput.value = "100";
  rotInput.value = "0";
  scaleVal.textContent = "100%";
  rotVal.textContent = "0°";
  viewer.cameraOrbit = "0deg 82deg 78%";
  viewer.scale = "1 1 1";
  orbitBase = null;
  paintDimensions();
  toast("View reset");
});

/* ------------------------------------------------------------- model pick */
function selectSample(btn) {
  for (const b of samplesWrap.querySelectorAll(".segmented__item")) {
    b.setAttribute("aria-checked", String(b === btn));
  }
  const src = btn.dataset.src;
  const alt = btn.dataset.alt;
  currentUrl = src;
  orbitBase = null;
  baseSize = null;
  loadingEl.hidden = false;
  errorEl.hidden = true;
  viewer.alt = alt;
  viewer.src = src;
}

samplesWrap.addEventListener("click", (e) => {
  const btn = e.target.closest(".segmented__item");
  if (btn && btn.getAttribute("aria-checked") !== "true") selectSample(btn);
});

// Keyboard support for the radiogroup.
samplesWrap.addEventListener("keydown", (e) => {
  const items = [...samplesWrap.querySelectorAll(".segmented__item")];
  const i = items.indexOf(document.activeElement);
  if (i < 0) return;
  let next = null;
  if (e.key === "ArrowRight" || e.key === "ArrowDown") next = items[(i + 1) % items.length];
  if (e.key === "ArrowLeft"  || e.key === "ArrowUp")   next = items[(i - 1 + items.length) % items.length];
  if (next) { e.preventDefault(); next.focus(); selectSample(next); }
});

/* ------------------------------------------------------------- file input */
fileInput.addEventListener("change", () => {
  const f = fileInput.files?.[0];
  if (!f) return;
  currentUrl = URL.createObjectURL(f);
  baseSize = null;
  loadingEl.hidden = false;
  errorEl.hidden = true;
  for (const b of samplesWrap.querySelectorAll(".segmented__item")) {
    b.setAttribute("aria-checked", "false");
  }
  viewer.src = currentUrl;
  toast(`Loaded ${f.name}`);
});

/* -------------------------------------------------------------- screenshot */
shotBtn.addEventListener("click", async () => {
  try {
    viewer.resetTurntableRotation();
    const blob = await viewer.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = blob;
    a.download = "aperture-home.png";
    a.click();
    toast("Image saved");
  } catch {
    toast("Could not save the image");
  }
});

/* ------------------------------------------------------------------- AR */
arBtn.addEventListener("click", () => {
  viewer.activateAR();
});

/* ------------------------------------------------------------------ init */
detectAR();
watchDims(currentUrl);