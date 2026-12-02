const element = (id) => document.getElementById(id);
const root = document.documentElement;

function load(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function setTheme(light) {
  root.dataset.theme = light ? "light" : "dark";
  element("theme").textContent = light ? "Dunkles Design" : "Helles Design";
  element("theme").setAttribute("aria-pressed", String(light));
}

setTheme(load("playground-theme") === "light");
element("theme").onclick = () => {
  setTheme(root.dataset.theme !== "light");
  save("playground-theme", root.dataset.theme);
};

const accent = element("accent");
const hex = element("hex");
accent.oninput = () => {
  root.style.setProperty("--accent", accent.value);
  hex.value = accent.value.toUpperCase();
  element("copy-status").textContent = "";
};

element("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(hex.value);
    element("copy-status").textContent = "Farbcode kopiert.";
  } catch {
    element("copy-status").textContent = "Bitte markiere und kopiere den Farbcode manuell.";
  }
};

const note = element("note");
note.value = load("playground-note") ?? "";
note.oninput = () => {
  const stored = save("playground-note", note.value);
  element("note-status").textContent = stored ? "Lokal gespeichert." : "Speichern ist in diesem Browser nicht verfügbar.";
};

const canvas = element("canvas");
const brush = canvas.getContext("2d");
if (brush) {
  let pointer = null;
  let last;
  let cursor = [canvas.width / 2, canvas.height / 2];

  function paint(from, to) {
    brush.strokeStyle = accent.value;
    brush.fillStyle = accent.value;
    brush.lineWidth = 6;
    brush.lineCap = "round";
    brush.beginPath();
    if (from === to) {
      brush.arc(...to, 3, 0, 2 * Math.PI);
      brush.fill();
    } else {
      brush.moveTo(...from);
      brush.lineTo(...to);
      brush.stroke();
    }
  }

  function point(event) {
    const bounds = canvas.getBoundingClientRect();
    return [
      (event.clientX - bounds.left) * canvas.width / bounds.width,
      (event.clientY - bounds.top) * canvas.height / bounds.height,
    ];
  }

  canvas.onpointerdown = (event) => {
    if (pointer !== null || event.button !== 0) return;
    pointer = event.pointerId;
    canvas.setPointerCapture(pointer);
    last = point(event);
    paint(last, last);
  };

  canvas.onpointermove = (event) => {
    if (event.pointerId !== pointer) return;
    const next = point(event);
    paint(last, next);
    last = next;
  };

  canvas.onlostpointercapture = (event) => {
    if (event.pointerId === pointer) pointer = null;
  };

  const directions = new Map([
    ["ArrowLeft", [-8, 0]], ["ArrowRight", [8, 0]],
    ["ArrowUp", [0, -8]], ["ArrowDown", [0, 8]],
  ]);
  canvas.onkeydown = (event) => {
    const direction = directions.get(event.key);
    if (!direction) return;
    event.preventDefault();
    const next = cursor.map((value, axis) =>
      Math.max(3, Math.min(value + direction[axis], [canvas.width, canvas.height][axis] - 3))
    );
    paint(cursor, next);
    cursor = next;
  };

  element("clear").onclick = () => {
    brush.clearRect(0, 0, canvas.width, canvas.height);
    cursor = [canvas.width / 2, canvas.height / 2];
  };
  element("download").onclick = () => {
    const link = document.createElement("a");
    link.download = "hello-world.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  };
} else {
  element("clear").disabled = true;
  element("download").disabled = true;
}

let elapsed = 0;
let started = null;
let frame;
const timer = element("timer");

function showTime() {
  const tenths = Math.floor((elapsed + (started === null ? 0 : performance.now() - started)) / 100);
  const pad = (number) => String(number).padStart(2, "0");
  element("time").value = `${pad(Math.floor(tenths / 600))}:${pad(Math.floor(tenths / 10) % 60)}.${tenths % 10}`;
}

function tick() {
  showTime();
  frame = requestAnimationFrame(tick);
}

timer.onclick = () => {
  if (started === null) {
    started = performance.now();
    timer.textContent = "Pause";
    tick();
  } else {
    elapsed += performance.now() - started;
    started = null;
    cancelAnimationFrame(frame);
    timer.textContent = "Weiter";
    showTime();
  }
};

element("reset").onclick = () => {
  cancelAnimationFrame(frame);
  elapsed = 0;
  started = null;
  timer.textContent = "Start";
  showTime();
};

const image = element("preview");
const imageStatus = element("image-status");
let imageURL;
element("image").onchange = (event) => {
  if (imageURL) URL.revokeObjectURL(imageURL);
  const file = event.target.files[0];
  image.hidden = true;
  image.removeAttribute("src");
  imageStatus.textContent = "";
  imageURL = file ? URL.createObjectURL(file) : null;
  if (imageURL) image.src = imageURL;
};
image.onload = () => { image.hidden = false; };
image.onerror = () => {
  image.hidden = true;
  imageStatus.textContent = "Das Bildformat konnte nicht geöffnet werden.";
};

const dialog = document.querySelector("dialog");
element("open-dialog").onclick = () => dialog.showModal();

function showViewport() {
  element("viewport").value = `${window.innerWidth} × ${window.innerHeight} px`;
}
function showConnection() {
  element("connection").textContent = navigator.onLine ? "Browser meldet: online" : "Browser meldet: offline";
}
window.addEventListener("resize", showViewport);
window.addEventListener("online", showConnection);
window.addEventListener("offline", showConnection);
showViewport();
showConnection();

const count = element("count");
const countAdd = element("count-add");
const countRefresh = element("count-refresh");
const countStatus = element("count-status");
const formatCount = new Intl.NumberFormat("de-CH");
let counterReady = false;

async function updateCounter(method = "GET") {
  countAdd.disabled = true;
  countRefresh.disabled = true;
  countStatus.textContent = "Zähler wird geladen …";

  try {
    const response = await fetch("/api/counter", { method, cache: "no-store" });
    if (!response.ok) throw new Error("Counter request failed");
    const { total } = await response.json();
    if (!Number.isSafeInteger(total) || total < 0) throw new Error("Invalid counter");
    count.value = formatCount.format(total);
    countStatus.textContent = method === "POST" ? "Klick gespeichert." : "";
    counterReady = true;
  } catch {
    countStatus.textContent = method === "POST"
      ? "Klick konnte nicht bestätigt werden. Ruf zuerst den aktuellen Stand ab."
      : "Zähler derzeit nicht erreichbar.";
    counterReady = false;
  } finally {
    countAdd.disabled = !counterReady;
    countRefresh.disabled = false;
  }
}

countAdd.onclick = () => updateCounter("POST");
countRefresh.onclick = () => updateCounter();
updateCounter();
