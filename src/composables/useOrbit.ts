// @ts-nocheck
import { ref, onBeforeUnmount, watch } from "vue";

export function useOrbit(options) {
  const running = ref(false);
  const paused = ref(false);
  const degPerSec = options.degPerSec ?? 8;
  const pitchMin = options.pitchMin ?? 0;
  const pitchMax = options.pitchMax ?? 60;
  const idleDelay = options.idleDelayMs ?? 1500;
  const oscillatePitch = options.oscillatePitch ?? true;
  let active = null;
  let rafId = null;
  let lastTs = 0;
  let idleTimer = null;
  let pitchT = 0;
  let userInteracting = false;

  function clearIdle() { if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; } }
  function onUserStart() { userInteracting = true; paused.value = true; clearIdle(); }
  function onUserEnd() {
    userInteracting = false; clearIdle();
    if (running.value) idleTimer = setTimeout(function () { paused.value = false; }, idleDelay);
  }
  function loop(ts) {
    if (!active || !running.value) return;
    var dt = Math.min((ts - lastTs) / 1000, 0.1);
    lastTs = ts;
    rafId = requestAnimationFrame(loop);
    if (userInteracting || paused.value) return;
    var center = active.getCenter();
    var bearing = (active.getBearing() + degPerSec * dt) % 360;
    var pitch = active.getPitch();
    if (oscillatePitch) {
      pitchT = (pitchT + dt * 0.05) % 1;
      var p = (Math.sin(pitchT * Math.PI * 2) + 1) / 2;
      pitch = pitchMin + p * (pitchMax - pitchMin);
    }
    active.easeTo({
      center: [center.lng, center.lat],
      bearing: bearing,
      pitch: pitch,
      duration: 60,
      easing: function (t) { return t; }
    });
  }
  function start() {
    var m = options.inst.value;
    if (!m || !options.isReady.value) return;
    active = m;
    if (running.value) return;
    running.value = true; paused.value = false;
    lastTs = performance.now(); pitchT = 0;
    m.on("mousedown", onUserStart);
    m.on("touchstart", onUserStart);
    m.on("wheel", onUserStart);
    m.on("mouseup", onUserEnd);
    m.on("touchend", onUserEnd);
    m.on("moveend", function () { if (!userInteracting && running.value) lastTs = performance.now(); });
    rafId = requestAnimationFrame(loop);
  }
  function stop() {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null; clearIdle();
    var m = options.inst.value;
    if (m) {
      m.off("mousedown", onUserStart);
      m.off("touchstart", onUserStart);
      m.off("wheel", onUserStart);
      m.off("mouseup", onUserEnd);
      m.off("touchend", onUserEnd);
    }
    userInteracting = false; running.value = false; paused.value = false;
  }
  watch(options.inst, function (m) { if (!m) stop(); });
  onBeforeUnmount(function () { stop(); });
  return { running: running, paused: paused, start: start, stop: stop };
}

