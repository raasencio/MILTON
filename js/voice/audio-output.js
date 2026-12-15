export function playProcessedVoice(context, { samples, rate }, options, callbacks) {
  const buffer = context.createBuffer(1, samples.length, rate);
  buffer.copyToChannel(samples, 0);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = .94 * options.rate;

  const filter = (type, frequency, gain = 0, q = .8) => {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.gain.value = gain;
    node.Q.value = q;
    return node;
  };
  const lowCut = filter('highpass', 62);
  const bass = filter('lowshelf', 155, 3.2);
  const presence = filter('peaking', 2550, 2.4, 1.05);
  const resonance = filter('peaking', 910, 2.6 * options.metal, 2);
  const metalBand = filter('bandpass', 1350, 0, 1.05);
  const saturation = context.createWaveShaper();
  saturation.oversample = '2x';
  saturation.curve = Float32Array.from({ length: 257 }, (_, i) => {
    const value = i / 128 - 1;
    const drive = 1 + .6 * options.metal;
    return Math.tanh(value * drive) / Math.tanh(drive);
  });
  const modulated = context.createGain();
  modulated.gain.value = 1;
  const modulation = context.createOscillator();
  modulation.frequency.value = 26;
  const modulationDepth = context.createGain();
  modulationDepth.gain.value = .18 * options.metal;
  const metalMix = context.createGain();
  metalMix.gain.value = .2 * options.metal;
  modulation.connect(modulationDepth).connect(modulated.gain);

  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -22;
  compressor.knee.value = 19;
  compressor.ratio.value = 3;
  compressor.attack.value = .009;
  compressor.release.value = .14;
  const dry = context.createGain();
  dry.gain.value = options.volume;
  const reverb = context.createConvolver();
  const impulse = context.createBuffer(1, Math.round(context.sampleRate * .24), context.sampleRate);
  const reflections = impulse.getChannelData(0);
  for (const [delay, gain] of [[.018, .8], [.027, -.55], [.041, .39], [.063, .28], [.097, -.17], [.136, .13], [.185, .08], [.221, -.05]]) {
    reflections[Math.floor(context.sampleRate * delay)] = gain;
  }
  reverb.buffer = impulse;
  const reverbTone = filter('lowpass', 2300);
  const wet = context.createGain();
  wet.gain.value = .16 * options.metal * options.volume;
  const analyser = context.createAnalyser();
  analyser.fftSize = 512;
  const waveform = new Float32Array(analyser.fftSize);

  source.connect(lowCut).connect(bass).connect(resonance).connect(presence).connect(compressor);
  presence.connect(metalBand).connect(saturation).connect(modulated).connect(metalMix).connect(compressor);
  compressor.connect(dry).connect(analyser);
  compressor.connect(reverb).connect(reverbTone).connect(wet).connect(analyser);
  analyser.connect(context.destination);

  let frame = 0;
  let tail = 0;
  let modulationStarted = false;
  let playing = true;
  const release = () => {
    if (!playing) return;
    playing = false;
    cancelAnimationFrame(frame);
    clearTimeout(tail);
    source.onended = null;
    if (modulationStarted) modulation.stop();
    for (const node of [source, lowCut, bass, resonance, presence, metalBand, saturation, modulation, modulationDepth,
      modulated, metalMix, compressor, dry, reverb, reverbTone, wet, analyser]) {
      node.disconnect();
    }
  };
  function measure() {
    if (!playing) return;
    analyser.getFloatTimeDomainData(waveform);
    let energy = 0;
    for (const value of waveform) energy += value * value;
    callbacks.onLevel(Math.min(1, Math.sqrt(energy / waveform.length) * 4.4));
    frame = requestAnimationFrame(measure);
  }
  source.onended = () => {
    tail = setTimeout(() => {
      release();
      callbacks.onEnd();
    }, 240);
  };

  try {
    modulation.start();
    modulationStarted = true;
    source.start();
    callbacks.onStart();
    measure();
  } catch (error) {
    release();
    throw error;
  }

  return () => {
    if (!playing) return;
    release();
    source.stop();
  };
}
