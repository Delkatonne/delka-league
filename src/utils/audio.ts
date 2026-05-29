// Browser Web Audio API synthesizer for football crowd, whistles, and kick sounds.
let audioCtx: AudioContext | null = null;
let ambientSource: AudioWorkletNode | ScriptProcessorNode | null = null;
let ambientGainNode: GainNode | null = null;

function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

export function playWhistle(pattern: 'short' | 'long' | 'double' = 'short') {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    
    const playSingle = (startTime: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2200, startTime);
      osc.frequency.exponentialRampToValueAtTime(1800, startTime + duration);
      
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.12, startTime + 0.02);
      gain.gain.linearRampToValueAtTime(0.1, startTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.05);
    };

    if (pattern === 'short') {
      playSingle(now, 0.15);
    } else if (pattern === 'long') {
      playSingle(now, 0.6);
    } else if (pattern === 'double') {
      playSingle(now, 0.15);
      playSingle(now + 0.25, 0.3);
    }
  } catch (error) {
    console.warn('Audio not allowed yet or unsupported:', error);
  }
}

export function playKick() {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.08);
    
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.start(now);
    osc.stop(now + 0.1);
  } catch (error) {
    // ignore audio block
  }
}

export function playCheer() {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    
    // Simulate cheering crowd with white/pink noise
    const bufferSize = ctx.sampleRate * 1.5; // 1.5 seconds
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    
    // Generate white noise approximation
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    
    const noiseNode = ctx.createBufferSource();
    noiseNode.buffer = buffer;
    
    // Lowpass filter to make it sound like a stadium crowd
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 800;
    filter.Q.value = 1.2;
    
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.15, now + 0.15); // fade in quick
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.6);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5); // fade out
    
    noiseNode.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    
    noiseNode.start(now);
  } catch (error) {
    // ignore
  }
}

export function startCrowdAmbient() {
  try {
    const ctx = getAudioContext();
    if (ambientSource) return; // already running
    
    const now = ctx.currentTime;
    const bufferSize = ctx.sampleRate * 2.0; // loop buffer of 2s
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    
    // Brown noise approximation (richer murmur)
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + (0.02 * white)) / 1.02;
      lastOut = data[i];
      data[i] *= 3.5; // compensate loss of volume
    }
    
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.loop = true;
    
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 400; // pleasant low frequency murmur
    
    ambientGainNode = ctx.createGain();
    ambientGainNode.gain.setValueAtTime(0, now);
    ambientGainNode.gain.linearRampToValueAtTime(0.03, now + 1.0); // very soft
    
    node.connect(filter);
    filter.connect(ambientGainNode);
    ambientGainNode.connect(ctx.destination);
    
    node.start(now);
    ambientSource = node as any;
  } catch (error) {
    // ignore
  }
}

export function setCrowdExcitement(level: 'low' | 'medium' | 'high') {
  if (!ambientGainNode || !audioCtx) return;
  try {
    const targetGain = level === 'low' ? 0.02 : level === 'medium' ? 0.05 : 0.09;
    ambientGainNode.gain.linearRampToValueAtTime(targetGain, audioCtx.currentTime + 0.5);
  } catch (error) {
    // ignore
  }
}

export function stopCrowdAmbient() {
  if (ambientSource) {
    try {
      (ambientSource as any).stop();
    } catch (e) {}
    ambientSource = null;
    ambientGainNode = null;
  }
}
