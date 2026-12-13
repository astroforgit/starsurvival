const music = new Audio(new URL("./orpheus.mp3", import.meta.url).href);
music.loop = true;
music.volume = 0.26;
let context,
  master,
  hum,
  pulse = 0;
export function sound(enabled, score = true) {
  if (enabled && score) music.play().catch(() => {});
  else music.pause();
  if (!enabled) {
    if (master) master.gain.value = 0;
    return;
  }
  if (!window.AudioContext) return;
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    master.connect(context.destination);
    hum = context.createOscillator();
    hum.frequency.value = 48;
    const gain = context.createGain();
    gain.gain.value = 0.09;
    hum.connect(gain).connect(master);
    hum.start();
  }
  context.resume();
  master.gain.value = 0.15;
}
function beep(hz, end, length, type = "sine", delay = 0) {
  if (!master?.gain.value) return;
  const osc = context.createOscillator(),
    gain = context.createGain();
  const t = context.currentTime + delay;
  osc.type = type;
  osc.frequency.setValueAtTime(hz, t);
  osc.frequency.exponentialRampToValueAtTime(end, t + length);
  gain.gain.setValueAtTime(0.36, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain).connect(master);
  osc.start();
  osc.stop(t + length);
}
export function audioFrame(s, previous) {
  if (!master?.gain.value) return;
  if (s.gameMode) {
    music.pause();
    const notes = s.gameMode === 1 ? [294, 349, 440, 587, 880] : [220, 196, 146, 98];
    notes.forEach((hz, i) => beep(hz, hz * (s.gameMode === 1 ? 1 : 0.7), 0.88, "triangle", i * 0.16));
    return;
  }
  if (s.eventType === "result" && previous.event === "code") {
    const ok = s.eventEntered.length === 4;
    [587, 740, 880].forEach((hz, i) => beep(ok ? hz : 240 - i * 50, ok ? hz : 100, 0.22, "sine", i * 0.08));
  } else if (s.eventType === "code" && previous.entered < s.eventEntered.length) {
    beep(659, 988, 0.1);
  }
  if (s.until !== previous.until && /LETHAL|LOCKED|COOLING/.test(s.notice)) beep(150, 65, 0.14, "triangle");
  hum.frequency.value = s.jump ? 55 + (1500 - s.jump) / 10 : 48;
  if (s.jump && !previous.jump) beep(80, 1250, 4);
  if (previous.event !== s.eventType && ["decision", "code"].includes(s.eventType)) {
    const buffer = context.createBuffer(1, context.sampleRate * 0.18, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() - 0.5) * 0.24 * (1 - i / data.length);
    const radio = context.createBufferSource();
    radio.buffer = buffer;
    radio.connect(master);
    radio.start();
    beep(587, 587, 0.16, "sine", 0.06);
    beep(880, 880, 0.19, "sine", 0.18);
  }
  if (s.clicks.some((v, i) => v !== previous.clicks[i])) beep(230, 70, 0.22, "triangle");
  const danger = s.health.slice(0, 3).findIndex((v) => v <= 2);
  if (context.currentTime >= pulse && (danger >= 0 || s.radioactive >= 8 || s.jump)) {
    const hz = [320, 470, 610][danger] || (s.jump ? 880 : 720);
    beep(hz, hz * 1.25, 0.18);
    pulse = context.currentTime + (s.jump ? 0.22 + s.jump / 1200 : s.health[danger] === 1 ? 0.42 : 1.4);
  }
}
