/* BEATFORGE — waveform analysis (3-band peaks) and a small BPM / beat-grid detector. */
(function (g) {
  'use strict';

  // 3-band waveform data at 200 columns per second (low = blue, mid = orange, high = white).
  function analyze(buffer) {
    const CPS = 200;
    const sr = buffer.sampleRate;
    const n = Math.max(1, Math.floor(buffer.duration * CPS));
    const hop = sr / CPS;
    const c0 = buffer.getChannelData(0);
    const c1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : c0;
    const peak = new Float32Array(n), low = new Float32Array(n), mid = new Float32Array(n), high = new Float32Array(n);
    const a1 = 1 - Math.exp((-2 * Math.PI * 220) / sr);
    const a2 = 1 - Math.exp((-2 * Math.PI * 3200) / sr);
    let lp1 = 0, lp2 = 0;
    for (let i = 0; i < n; i++) {
      const s = Math.floor(i * hop), e = Math.min(c0.length, Math.floor((i + 1) * hop));
      let pk = 0, el = 0, em = 0, eh = 0;
      for (let j = s; j < e; j++) {
        const x = (c0[j] + c1[j]) * 0.5;
        lp1 += a1 * (x - lp1);
        lp2 += a2 * (x - lp2);
        const l = lp1, m = lp2 - lp1, h = x - lp2;
        el += l * l; em += m * m; eh += h * h;
        const ax = Math.abs(x); if (ax > pk) pk = ax;
      }
      const cnt = Math.max(1, e - s);
      peak[i] = pk; low[i] = Math.sqrt(el / cnt); mid[i] = Math.sqrt(em / cnt); high[i] = Math.sqrt(eh / cnt);
    }
    const norm = (arr) => {
      let mx = 0; for (let i = 0; i < arr.length; i++) if (arr[i] > mx) mx = arr[i];
      mx = mx || 1;
      for (let i = 0; i < arr.length; i++) arr[i] = Math.sqrt(arr[i] / mx);
    };
    norm(peak); norm(low); norm(mid); norm(high);
    return { cps: CPS, n, peak, low, mid, high };
  }

  // Autocorrelation tempo detection on a bass-weighted onset envelope.
  function detectBpm(buffer) {
    const sr = buffer.sampleRate, ch = buffer.getChannelData(0);
    const hop = Math.round(sr / 400), fs = sr / hop, n = Math.floor(ch.length / hop);
    const env = new Float32Array(n);
    const a = 1 - Math.exp((-2 * Math.PI * 160) / sr);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let j = 0; j < hop; j++) { lp += a * (ch[i * hop + j] - lp); s += lp * lp; }
      env[i] = Math.sqrt(s / hop);
    }
    const on = new Float32Array(n);
    for (let i = 1; i < n; i++) on[i] = Math.max(0, env[i] - env[i - 1]);
    const at = (x) => { const i = Math.floor(x); if (i < 0 || i >= n - 1) return 0; const f = x - i; return on[i] * (1 - f) + on[i + 1] * f; };
    let best = -1, bestBpm = 120;
    for (let bpm = 70; bpm <= 180; bpm += 0.25) {
      const lag = (fs * 60) / bpm;
      let sum = 0;
      for (let i = 0; i + lag * 2 < n; i += 1) if (on[i] > 0) sum += on[i] * (at(i + lag) + 0.5 * at(i + 2 * lag));
      if (sum > best) { best = sum; bestBpm = bpm; }
    }
    let bpm = bestBpm;
    while (bpm < 90) bpm *= 2;
    while (bpm > 180) bpm /= 2;
    bpm = Math.round(bpm * 10) / 10;
    const P = (fs * 60) / bpm;
    let bestO = 0, bestS = -1;
    for (let o = 0; o < P; o += 1) {
      let s = 0;
      for (let k = o; k < n; k += P) s += at(k);
      if (s > bestS) { bestS = s; bestO = o; }
    }
    return { bpm, firstBeat: bestO / fs };
  }

  g.Analysis = { analyze, detectBpm };
})(window);
