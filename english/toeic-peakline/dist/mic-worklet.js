class MicFrames extends AudioWorkletProcessor {
  constructor() {
    super();
    this.frame = new Float32Array(Math.round(sampleRate / 50));
    this.offset = 0;
  }
  process(inputs) {
    const samples = inputs[0][0];
    if (samples) for (const sample of samples) {
      this.frame[this.offset++] = sample;
      if (this.offset === this.frame.length) {
        this.port.postMessage(this.frame);
        this.offset = 0;
      }
    }
    // Leave output silent. Never route microphone input to the speakers.
    return true;
  }
}
registerProcessor('mic-frames',MicFrames);
