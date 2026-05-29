import "./index.css";
import { tgInit, tgHaptic } from "./telegram";
import { createEngine } from "./engine";
import { mountHud, showModePicker } from "./ui";
import { MODES, createMode, type ModeId } from "./modesRegistry";

tgInit();

const canvas = document.getElementById("c") as HTMLCanvasElement;
const engine = createEngine(canvas);

const qs = new URLSearchParams(location.search);
const modeParam = (qs.get("mode") || "").toLowerCase();
const savedMode = (localStorage.getItem("cmb_3d_mode") || "").toLowerCase();

function isMode(x: string): x is ModeId {
  return x === "core" || x === "runner";
}

let modeId: ModeId = isMode(modeParam) ? modeParam : isMode(savedMode) ? savedMode : "core";
localStorage.setItem("cmb_3d_mode", modeId);

const hud = mountHud();
hud.modeName.textContent = modeId;

let runtime = createMode(modeId, engine);

async function importantPing() {
  try {
    await fetch("/api/miniapp/ping", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ts: Date.now(), mode: modeId })
    });
  } catch {}
}

function setMode(next: ModeId) {
  try { runtime.dispose(); } catch {}
  modeId = next;
  localStorage.setItem("cmb_3d_mode", modeId);
  hud.modeName.textContent = modeId;
  runtime = createMode(modeId, engine);
  tgHaptic("success");
  importantPing();
}

hud.modeBtn.onclick = () => {
  showModePicker(
    MODES.map((m) => ({ id: m.id, title: m.title, desc: m.desc })),
    (picked) => {
      const id = picked as ModeId;
      setMode(id);
      tgHaptic("light");
      // close handled by picker itself (we remove overlay when picking)
      document.querySelectorAll("div").forEach(() => {});
      // simply reload to clear overlay if needed
      location.search = "?mode=" + id;
    }
  );
};

hud.resetBtn.onclick = () => {
  localStorage.removeItem("cmb_3d_mode");
  tgHaptic("warning");
  location.reload();
};

function loop() {
  runtime.tick();
  engine.renderer.render(engine.scene, engine.camera);
  requestAnimationFrame(loop);
}

loop();
