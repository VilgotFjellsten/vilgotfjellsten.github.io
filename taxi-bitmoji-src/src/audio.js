let context = null;

export function unlockAudio() {
  if (!context) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    context = new AudioCtx();
  }
  if (context.state === 'suspended') {
    context.resume();
  }
}

export function beep(frequency, duration = 0.12, type = 'square') {
  if (!context) return;
  const now = context.currentTime;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.05, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(context.destination);
  osc.start(now);
  osc.stop(now + duration);
}

export function suspendAudio() {
  if (context && context.state === 'running') context.suspend();
}

export function resumeAudio() {
  if (context && context.state === 'suspended') context.resume();
}
