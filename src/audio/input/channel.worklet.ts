// Raw, single-channel transport. Never write into the output bus.
declare const currentFrame: number;
declare const AudioWorkletProcessor: new () => { port: MessagePort };
declare function registerProcessor(
  name: string,
  processor: typeof ChannelCapture,
): void;
type Config = { processorOptions: { channel: number; hop: number } };

class ChannelCapture extends AudioWorkletProcessor {
  private readonly channel: number;
  private readonly samples: Float32Array;
  private used = 0;
  private expected: number | undefined;
  constructor({ processorOptions: { channel, hop } }: Config) {
    super();
    this.channel = channel;
    this.samples = new Float32Array(hop);
  }
  process(inputs: Float32Array[][]) {
    const input = inputs[0]?.[this.channel];
    if (!input) {
      this.port.postMessage({ error: 'channel' });
      return false;
    }
    if (this.expected !== currentFrame) this.used = 0;
    this.expected = currentFrame + input.length;
    for (let i = 0; i < input.length; i++) {
      this.samples[this.used++] = input[i];
      if (this.used === this.samples.length) {
        this.port.postMessage({
          start: currentFrame + i + 1 - this.used,
          pcm: this.samples,
        });
        this.used = 0;
      }
    }
    return true;
  }
}

registerProcessor('praticlab-channel', ChannelCapture);
export {};
