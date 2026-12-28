let activeLoopTimer: number | null = null;
let isLoopRunning = false;
let currentAnnouncementText = '';
let sharedAudioCtx: AudioContext | null = null;
let keepAliveOsc: OscillatorNode | null = null;
let listenersAttached = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {
      // Ignore autoplay restriction errors silently.
    });
  }
  return sharedAudioCtx;
}

function ensureKeepAlive() {
  try {
    const ctx = getAudioContext();
    if (!ctx || keepAliveOsc) return;
    // Virtually silent keep-alive tone to reduce browser audio suspension while ringing
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 30;
    gain.gain.value = 0.0001;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    keepAliveOsc = osc;
  } catch {
    // Ignore errors silently.
  }
}

function stopKeepAlive() {
  if (keepAliveOsc) {
    try {
      keepAliveOsc.stop();
      keepAliveOsc.disconnect();
    } catch {
      // Ignore errors silently.
    }
    keepAliveOsc = null;
  }
}

function handleResumeTrigger() {
  if (!isLoopRunning) return;
  try {
    getAudioContext();
    ensureKeepAlive();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.resume();
    }
    if (activeLoopTimer === null && currentAnnouncementText) {
      speakOnceAndScheduleNext(currentAnnouncementText);
    }
  } catch {
    // Ignore resume errors silently.
  }
}

function handleVisibilityChange() {
  if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
    handleResumeTrigger();
  }
}

function attachBackgroundListeners() {
  if (listenersAttached || typeof window === 'undefined') return;
  listenersAttached = true;
  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('pointerdown', handleResumeTrigger, { passive: true });
  window.addEventListener('touchstart', handleResumeTrigger, { passive: true });
  window.addEventListener('keydown', handleResumeTrigger, { passive: true });
}

function detachBackgroundListeners() {
  if (!listenersAttached || typeof window === 'undefined') return;
  listenersAttached = false;
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  window.removeEventListener('pointerdown', handleResumeTrigger);
  window.removeEventListener('touchstart', handleResumeTrigger);
  window.removeEventListener('keydown', handleResumeTrigger);
}

export function unlockAnnouncementAudio() {
  try {
    getAudioContext();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }
  } catch {
    // Ignore errors silently.
  }
}

function playBellTone(startDelaySec = 0) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const notes = [659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const t = ctx.currentTime + startDelaySec + idx * 0.14;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.22, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.47);
    });
  } catch {
    // Ignore autoplay restriction errors silently.
  }
}

function getIndonesianVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  return (
    voices.find((v) => v.lang.toLowerCase().startsWith('id')) ||
    voices.find((v) => v.lang.toLowerCase().includes('indones')) ||
    null
  );
}

function speakOnceAndScheduleNext(text: string) {
  if (!isLoopRunning) return;

  playBellTone(0);

  const scheduleFallbackNext = (delayMs: number) => {
    if (!isLoopRunning) return;
    if (activeLoopTimer !== null) window.clearTimeout(activeLoopTimer);
    activeLoopTimer = window.setTimeout(() => {
      speakOnceAndScheduleNext(currentAnnouncementText);
    }, delayMs);
  };

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    scheduleFallbackNext(3800);
    return;
  }

  try {
    window.speechSynthesis.cancel();
    window.speechSynthesis.resume();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'id-ID';
    utterance.rate = 0.94;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    const idVoice = getIndonesianVoice();
    if (idVoice) {
      utterance.voice = idVoice;
    }

    let settled = false;
    const finishAndRepeat = () => {
      if (settled) return;
      settled = true;
      scheduleFallbackNext(1600);
    };

    utterance.onend = finishAndRepeat;
    utterance.onerror = finishAndRepeat;

    if (activeLoopTimer !== null) window.clearTimeout(activeLoopTimer);
    activeLoopTimer = window.setTimeout(() => {
      if (!isLoopRunning) return;
      try {
        window.speechSynthesis.resume();
        window.speechSynthesis.speak(utterance);
        const maxSpeechMs = Math.max(7500, text.length * 110);
        activeLoopTimer = window.setTimeout(finishAndRepeat, maxSpeechMs);
      } catch {
        scheduleFallbackNext(3200);
      }
    }, 520);
  } catch {
    scheduleFallbackNext(3800);
  }
}

export function buildPickupAnnouncementText(customerNames: string[]): string {
  const uniqueNames = Array.from(new Set(customerNames.map((n) => n.trim()).filter(Boolean)));
  if (uniqueNames.length === 1) {
    return `Pesanan atas nama ${uniqueNames[0]}, telah selesai, silakan ambil.`;
  }
  if (uniqueNames.length > 1) {
    return `Pesanan atas nama ${uniqueNames.slice(0, 3).join(', ')}, telah selesai, silakan ambil.`;
  }
  return 'Pesanan telah selesai, silakan ambil.';
}

export function startPickupAnnouncementLoop(customerNames: string[]) {
  const text = buildPickupAnnouncementText(customerNames);
  if (isLoopRunning && currentAnnouncementText === text) {
    handleResumeTrigger();
    return;
  }
  currentAnnouncementText = text;
  isLoopRunning = true;
  attachBackgroundListeners();
  ensureKeepAlive();
  if (activeLoopTimer !== null) {
    window.clearTimeout(activeLoopTimer);
    activeLoopTimer = null;
  }
  speakOnceAndScheduleNext(text);
}

export function stopPickupAnnouncementLoop() {
  isLoopRunning = false;
  currentAnnouncementText = '';
  stopKeepAlive();
  detachBackgroundListeners();
  if (activeLoopTimer !== null) {
    window.clearTimeout(activeLoopTimer);
    activeLoopTimer = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cancel errors.
    }
  }
}

export function isPickupAnnouncementRunning(): boolean {
  return isLoopRunning;
}
