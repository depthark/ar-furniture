/* Aperture Home · AR furniture preview — local module, no build step. */

const mv = document.getElementById('mv');
const arButton = document.getElementById('arButton');
const arStatus = document.getElementById('arStatus');
const arDot = document.getElementById('arDot');
const arHint = document.getElementById('arHint');
const dimsNote = document.getElementById('dimsNote');
const scaleRange = document.getElementById('scaleRange');
const scaleVal = document.getElementById('scaleVal');
const rotRange = document.getElementById('rotRange');
const rotVal = document.getElementById('rotVal');
const fileInput = document.getElementById('fileInput');
const gridChk = document.getElementById('gridChk');

const SAMPLES = [
  { id: 'sample1', name: 'Velvet Sofa', src: 'models/GlamVelvetSofa.glb' },
  { id: 'sample2', name: 'Damask Chair', src: 'models/ChairDamaskPurplegold.glb' },
  { id: 'sample3', name: 'Sheen Chair', src: 'models/SheenChair.glb' },
  { id: 'sample4', name: 'Iridescent Lamp', src: 'models/Lamp.glb' },
];

let objectURL = null;
let dimsTimer = null;

/* ---------- AR capability detection ---------- */
async function detectAR() {
  let canAR = false;
  let why = '';

  if (mv.canActivateAR) {
    canAR = true;
  } else if (mv.canActivateAR === undefined || mv.canActivateAR === null) {
    // Property may not exist on older builds.
    canAR = false;
    why = 'AR support could not be determined.';
  } else {
    const ua = navigator.userAgent;
    const isIOS = /iPad|iPhone|iPod/.test(ua);
    const isAndroid = /Android/.test(ua);
    if (isIOS) why = 'Quick Look (USDZ) is only offered for .usdz files on iOS.';
    else if (isAndroid) why = 'This browser does not expose WebXR AR. Try Chrome on Android.';
    else why = 'AR needs a phone or tablet (iOS Safari / Android Chrome). Desktop only previews.';
  }

  arDot.classList.toggle('ar', canAR);
  arStatus.textContent = canAR ? 'AR ready — tap the button' : 'AR unavailable here';
  arButton.style.display = canAR ? 'block' : 'none';
  if (!canAR && why) arHint.textContent = why;
}

/* ---------- Model loading / errors ---------- */
// Size readout, in metres. model-viewer exposes dimensions, but not every
// build populates it, so fetch the .glb header and read POSITION min/max here.
const dimCache = new Map();

function sizeFromGlb(url) {
  if (dimCache.has(url)) return dimCache.get(url);
  dimCache.set(url, null); // mark in-flight so we do not fetch twice
  fetch(url)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('HTTP ' + r.status))))
    .then((buf) => {
      if (buf.byteLength < 20) return;
      const view = new DataView(buf);
      // glTF binary: 'glTF' magic, version, total length, then the JSON chunk.
      if (view.getUint32(0, true) !== 0x46546c67) return;
      const jsonLen = view.getUint32(12, true);
      const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen)));
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      let found = false;
      for (const mesh of json.meshes ?? []) {
        for (const prim of mesh.primitives ?? []) {
          // POSITION may be an index into accessors or an inline object.
          const ref = prim.attributes?.POSITION;
          const acc = typeof ref === 'number' ? json.accessors?.[ref] : ref;
          if (!acc || !Array.isArray(acc.min) || acc.min.length < 3) continue;
          found = true;
          for (let i = 0; i < 3; i++) {
            if (acc.min[i] < min[i]) min[i] = acc.min[i];
            if (acc.max[i] > max[i]) max[i] = acc.max[i];
          }
        }
      }
      if (found) {
        dimCache.set(url, { x: max[0] - min[0], y: max[1] - min[1], z: max[2] - min[2] });
      }
    })
    .catch(() => {});
  return null;
}

function readDims() {
  const box = mv.model?.dimensions;
  if (box && box.x > 0 && box.y > 0) return box;
  const url = mv.src;
  if (!url || url.startsWith('blob:')) return null;
  return sizeFromGlb(url);
}

function updateDims() {
  const box = readDims();
  if (!box) {
    dimsNote.textContent = 'measuring…';
    return;
  }
  const cm = (v) => Math.round(v * 100);
  const s = parseFloat(scaleRange.value) || 1;
  dimsNote.textContent =
    `${cm(box.x * s)} × ${cm(box.y * s)} × ${cm(box.z * s)} cm  (W × H × D, ${s.toFixed(2)}×)`;
}

function watchDims() {
  let tries = 0;
  const tick = () => {
    const box = readDims();
    if (box) {
      updateDims();
    } else if (tries++ < 25) {
      setTimeout(tick, 200);
    } else {
      dimsNote.textContent = 'dimensions unavailable';
    }
  };
  tick();
}

// Each event fires once per model load; the second pass covers models whose
// dimensions only settle after the first draw.
mv.addEventListener('load', watchDims);
mv.addEventListener('load', () => setTimeout(watchDims, 1200));

mv.addEventListener('error', (e) => {
  arHint.textContent = 'Model failed to load: ' + (e.detail?.type ?? 'unknown error');
});

mv.addEventListener('ar-status', (e) => {
  if (e.detail?.status === 'failed') {
    arHint.textContent = 'AR session could not start. Check camera permission and HTTPS.';
  }
});

/* ---------- Sample switcher ---------- */
SAMPLES.forEach(({ id, src }) => {
  const el = document.getElementById(id);
  el.addEventListener('click', () => {
    clearUserFile();
    mv.src = src;
    markSample(id);
  });
});

function markSample(activeId) {
  SAMPLES.forEach(({ id }) => {
    document.getElementById(id).classList.toggle('on', id === activeId);
  });
}
markSample('sample1');

/* ---------- User file ---------- */
fileInput.addEventListener('change', () => {
  const f = fileInput.files?.[0];
  if (!f) return;
  if (objectURL) URL.revokeObjectURL(objectURL);
  objectURL = URL.createObjectURL(f);
  mv.src = objectURL;
  SAMPLES.forEach(({ id }) => document.getElementById(id).classList.remove('on'));
  arHint.textContent = `Loaded "${f.name}" from your device.`;
});

function clearUserFile() {
  if (objectURL) {
    URL.revokeObjectURL(objectURL);
    objectURL = null;
  }
  fileInput.value = '';
}

/* ---------- Transform controls ---------- */
function applyTransform() {
  const s = parseFloat(scaleRange.value);
  const r = parseFloat(rotRange.value);
  scaleVal.textContent = s.toFixed(2) + '×';
  rotVal.textContent = Math.round(r) + '°';
  mv.scale = `${s} ${s} ${s}`;
  mv.orientation = `0deg ${r}deg 0deg`;
  // Dimensions only settle after the transform is applied, so read them late.
  clearTimeout(dimsTimer); dimsTimer = setTimeout(updateDims, 600);
}
scaleRange.addEventListener('input', applyTransform);
rotRange.addEventListener('input', applyTransform);

document.getElementById('resetBtn').addEventListener('click', () => {
  scaleRange.value = '1';
  rotRange.value = '0';
  applyTransform();
});

/* ---------- Grid floor ---------- */
const grid = document.createElement('div');
grid.style.cssText =
  'position:absolute;inset:auto 0 0 0;height:45%;pointer-events:none;opacity:.25;' +
  'background-image:linear-gradient(#00e5ff66 1px,transparent 1px),' +
  'linear-gradient(90deg,#00e5ff66 1px,transparent 1px);background-size:40px 40px;' +
  'transform:perspective(320px) rotateX(62deg);transform-origin:bottom;' +
  'mask-image:linear-gradient(transparent,#000 60%);-webkit-mask-image:linear-gradient(transparent,#000 60%)';
grid.className = 'hidden';
document.querySelector('.stage').appendChild(grid);

gridChk.addEventListener('change', () => {
  grid.classList.toggle('hidden', !gridChk.checked);
});

/* ---------- Screenshot ---------- */
document.getElementById('shotBtn').addEventListener('click', async () => {
  try {
    const blob = await mv.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = blob;
    a.download = 'ar-furniture-preview.png';
    a.click();
  } catch {
    arHint.textContent = 'Screenshot is not supported in this browser.';
  }
});

/* ---------- Boot ---------- */
applyTransform();
window.addEventListener('load', () => {
  // canActivateAR resolves after the model-viewer polyfill finishes probing.
  detectAR();
  setTimeout(detectAR, 1500);
});