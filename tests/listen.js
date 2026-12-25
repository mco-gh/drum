// Listens to what the app sends to the speakers, so a test can tell sound from
// silence. The browser itself is muted.
async function listen(page) {
  await page.addInitScript(() => {
    window.loudest = 0;
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (to, ...rest) {
      if (to instanceof AudioDestinationNode && this.context instanceof AudioContext) {
        const tap = new AnalyserNode(this.context, { fftSize: 8192 });
        connect.call(this, tap);
        // Browsers stop updating a tap that leads nowhere, so lead it on, silently.
        const nothing = new GainNode(this.context, { gain: 0 });
        connect.call(tap, nothing);
        connect.call(nothing, to);
        // Keep listening, so a short sound between two checks isn't missed.
        setInterval(() => {
          if (this.context.state !== 'running') return;
          const wave = new Float32Array(tap.fftSize);
          tap.getFloatTimeDomainData(wave);
          window.loudest = Math.max(window.loudest, wave.reduce((most, x) => Math.max(most, Math.abs(x)), 0));
        }, 80);
      }
      return connect.call(this, to, ...rest);
    };
  });
}

/** The loudest moment since the last time it was asked: 0 is silence, 1 the loudest possible. */
const loudness = (page) => page.evaluate(() => {
  const { loudest } = window;
  window.loudest = 0;
  return loudest;
});

module.exports = { listen, loudness };
