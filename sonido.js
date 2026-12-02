// Sonidos sencillos hechos con WebAudio (no necesitan archivos de audio)
let ctx = null;

function audio() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// Un tono que baja o sube de frecuencia (retraso en segundos)
export function tono(freq, dur = 0.2, vol = 0.2, tipo = 'sine', freqFinal = freq, retraso = 0) {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + retraso;
  const o = a.createOscillator(), g = a.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(freq, t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, freqFinal), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

export const sonidos = {
  crujidoCama() { tono(110, 0.55, 0.2, 'sawtooth', 65); tono(150, 0.45, 0.14, 'sawtooth', 85, 0.4); },
  apagon() { tono(90, 0.7, 0.3, 'square', 35); },
  timbreReloj(vol = 0.2) { for (let i = 0; i < 3; i++) tono(1800, 0.07, vol, 'square', 1800, i * 0.11); },
  golpe() { tono(160, 0.25, 0.3, 'square', 50); },
  acierto() { tono(660, 0.1, 0.18, 'square', 660); tono(990, 0.12, 0.18, 'square', 990, 0.1); },
  susto() { tono(220, 0.9, 0.35, 'sawtooth', 40); tono(330, 0.9, 0.25, 'square', 60); },
};
