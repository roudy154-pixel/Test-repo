/* BEATFORGE — tiny UI widgets: rotary knob and fader (pointer-driven, keyboard accessible). */
(function (g) {
  'use strict';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  class Knob {
    constructor(el, opts) {
      this.el = el; this.v = opts.value ?? 0.5; this.def = opts.def ?? this.v; this.onInput = opts.onInput || (() => {});
      el.classList.add('knob'); el.tabIndex = 0; el.setAttribute('role', 'slider');
      el.setAttribute('aria-label', opts.label || 'knob'); el.setAttribute('aria-valuemin', '0'); el.setAttribute('aria-valuemax', '1');
      el.innerHTML = '<div class="k-ring"></div><div class="k-body"><i></i></div><span class="k-label"></span>';
      el.querySelector('.k-label').textContent = opts.label || '';
      let drag = null;
      el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); drag = { y: e.clientY, v: this.v }; e.preventDefault(); });
      el.addEventListener('pointermove', (e) => { if (drag) this.set(drag.v + (drag.y - e.clientY) / (e.shiftKey ? 700 : 170), true); });
      const end = () => { drag = null; };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
      el.addEventListener('dblclick', () => this.set(this.def, true));
      el.addEventListener('wheel', (e) => { e.preventDefault(); this.set(this.v - Math.sign(e.deltaY) * 0.04, true); }, { passive: false });
      el.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { this.set(this.v + 0.05, true); e.preventDefault(); e.stopPropagation(); }
        else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { this.set(this.v - 0.05, true); e.preventDefault(); e.stopPropagation(); }
      });
      this.set(this.v, false);
    }
    set(v, emit) {
      this.v = clamp(v, 0, 1);
      this.el.style.setProperty('--rot', (-135 + 270 * this.v) + 'deg');
      this.el.style.setProperty('--p', this.v.toFixed(3));
      this.el.setAttribute('aria-valuenow', this.v.toFixed(2));
      if (emit) this.onInput(this.v);
    }
  }

  class Fader {
    constructor(el, opts) {
      this.el = el; this.v = opts.value ?? 0.5; this.def = opts.def ?? this.v; this.onInput = opts.onInput || (() => {});
      this.vertical = opts.vertical !== false;
      el.classList.add('fader', this.vertical ? 'v' : 'h'); el.tabIndex = 0; el.setAttribute('role', 'slider');
      el.setAttribute('aria-label', opts.label || 'fader'); el.setAttribute('aria-valuemin', '0'); el.setAttribute('aria-valuemax', '1');
      el.innerHTML = '<div class="f-track"></div><div class="f-thumb"></div>';
      const fromEvent = (e) => {
        const r = el.getBoundingClientRect(), th = 22;
        if (this.vertical) return 1 - clamp((e.clientY - r.top - th / 2) / (r.height - th), 0, 1);
        return clamp((e.clientX - r.left - th / 2) / (r.width - th), 0, 1);
      };
      let on = false;
      el.addEventListener('pointerdown', (e) => { on = true; el.setPointerCapture(e.pointerId); this.set(fromEvent(e), true); e.preventDefault(); });
      el.addEventListener('pointermove', (e) => { if (on) this.set(fromEvent(e), true); });
      const end = () => { on = false; };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
      el.addEventListener('dblclick', () => this.set(this.def, true));
      el.addEventListener('wheel', (e) => { e.preventDefault(); this.set(this.v - Math.sign(e.deltaY) * 0.03, true); }, { passive: false });
      el.addEventListener('keydown', (e) => {
        const up = this.vertical ? 'ArrowUp' : 'ArrowRight', dn = this.vertical ? 'ArrowDown' : 'ArrowLeft';
        if (e.key === up) { this.set(this.v + 0.04, true); e.preventDefault(); e.stopPropagation(); }
        else if (e.key === dn) { this.set(this.v - 0.04, true); e.preventDefault(); e.stopPropagation(); }
      });
      this.set(this.v, false);
    }
    set(v, emit) {
      this.v = clamp(v, 0, 1);
      this.el.style.setProperty('--p', this.v.toFixed(4));
      this.el.setAttribute('aria-valuenow', this.v.toFixed(2));
      if (emit) this.onInput(this.v);
    }
  }

  g.UI = { Knob, Fader };
})(window);
