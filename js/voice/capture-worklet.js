class MiltonCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.samples = new Float32Array(2048);
    this.length = 0;
    this.finished = false;
    this.port.onmessage = () => {
      this.finished = true;
      this.sendSamples();
      this.port.postMessage(null);
    };
  }

  sendSamples() {
    if (!this.length) return;
    const chunk = this.samples.slice(0, this.length);
    this.port.postMessage(chunk, [chunk.buffer]);
    this.length = 0;
  }

  process(inputs) {
    if (this.finished) return false;
    const channel = inputs[0]?.[0];
    if (channel) {
      for (const sample of channel) {
        this.samples[this.length++] = sample;
        if (this.length === this.samples.length) this.sendSamples();
      }
    }
    return true;
  }
}

registerProcessor('milton-capture', MiltonCapture);
