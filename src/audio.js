let context,
  master,
  hum,
  pulse = 0;
export function sound(enabled) {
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
function beep(hz, end, length, type = "sine") {
  if (!master?.gain.value) return;
  const osc = context.createOscillator(),
    gain = context.createGain();
  const t = context.currentTime;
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
  if (s.gameMode) return beep(420, s.gameMode === 1 ? 1800 : 35, 1.8);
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
  }
  if (s.clicks.some((v, i) => v !== previous.clicks[i])) beep(230, 70, 0.22, "triangle");
  const danger = s.health.slice(0, 3).findIndex((v) => v <= 2);
  if (context.currentTime >= pulse && (danger >= 0 || s.radioactive >= 8 || s.jump)) {
    const hz = [320, 470, 610][danger] || (s.jump ? 880 : 720);
    beep(hz, hz * 1.25, 0.18);
    pulse = context.currentTime + (s.jump ? 0.22 + s.jump / 1200 : s.health[danger] === 1 ? 0.42 : 1.4);
  }
}
