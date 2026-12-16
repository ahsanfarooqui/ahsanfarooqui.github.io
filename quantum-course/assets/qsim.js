// Circuit playground: a tiny state-vector quantum simulator that runs in the browser.
//
// Usage in a lesson:
//   <div class="qsim" data-n="2" data-circuit="H 0; CX 0 1" data-gates="H X Z CX"
//        data-title="Make a Bell state"></div>
//
// Convention: basis states are written |q0 q1 q2>, qubit 0 on the LEFT (textbook order).
// (Qiskit prints bitstrings the other way round; lesson 27 explains.)
(function () {
  const S = Math.SQRT1_2;
  // Single-qubit gates as [[a,b],[c,d]] with complex entries [re, im].
  const G1 = {
    H: [[[S, 0], [S, 0]], [[S, 0], [-S, 0]]],
    X: [[[0, 0], [1, 0]], [[1, 0], [0, 0]]],
    Y: [[[0, 0], [0, -1]], [[0, 1], [0, 0]]],
    Z: [[[1, 0], [0, 0]], [[0, 0], [-1, 0]]],
    S: [[[1, 0], [0, 0]], [[0, 0], [0, 1]]],
    T: [[[1, 0], [0, 0]], [[0, 0], [S, S]]],
    "S†": [[[1, 0], [0, 0]], [[0, 0], [0, -1]]],
    "T†": [[[1, 0], [0, 0]], [[0, 0], [S, -S]]],
  };
  const TWO = new Set(["CX", "CZ", "SWAP"]);
  const ALIAS = { SDG: "S†", TDG: "T†", CNOT: "CX" };

  function parse(str) {
    return (str || "").split(";").map((s) => s.trim()).filter(Boolean).map((s) => {
      const [g, ...q] = s.split(/\s+/);
      const name = ALIAS[g.toUpperCase()] || g.toUpperCase().replace("DG", "†");
      return { g: name, q: q.map(Number) };
    });
  }

  function simulate(n, ops) {
    const N = 1 << n;
    let re = new Float64Array(N), im = new Float64Array(N);
    re[0] = 1;
    const bit = (q) => 1 << (n - 1 - q); // qubit 0 is the most significant bit
    for (const op of ops) {
      if (G1[op.g]) {
        const m = G1[op.g], b = bit(op.q[0]);
        for (let i = 0; i < N; i++) {
          if (i & b) continue;
          const j = i | b;
          const ar = re[i], ai = im[i], br = re[j], bi = im[j];
          re[i] = m[0][0][0] * ar - m[0][0][1] * ai + m[0][1][0] * br - m[0][1][1] * bi;
          im[i] = m[0][0][0] * ai + m[0][0][1] * ar + m[0][1][0] * bi + m[0][1][1] * br;
          re[j] = m[1][0][0] * ar - m[1][0][1] * ai + m[1][1][0] * br - m[1][1][1] * bi;
          im[j] = m[1][0][0] * ai + m[1][0][1] * ar + m[1][1][0] * bi + m[1][1][1] * br;
        }
      } else if (op.g === "CX") {
        const c = bit(op.q[0]), t = bit(op.q[1]);
        for (let i = 0; i < N; i++) {
          if ((i & c) && !(i & t)) {
            const j = i | t;
            [re[i], re[j]] = [re[j], re[i]];
            [im[i], im[j]] = [im[j], im[i]];
          }
        }
      } else if (op.g === "CZ") {
        const c = bit(op.q[0]), t = bit(op.q[1]);
        for (let i = 0; i < N; i++) if ((i & c) && (i & t)) { re[i] = -re[i]; im[i] = -im[i]; }
      } else if (op.g === "SWAP") {
        const a = bit(op.q[0]), b = bit(op.q[1]);
        for (let i = 0; i < N; i++) {
          if ((i & a) && !(i & b)) {
            const j = (i & ~a) | b;
            [re[i], re[j]] = [re[j], re[i]];
            [im[i], im[j]] = [im[j], im[i]];
          }
        }
      }
    }
    return { re, im };
  }

  const fmt = (x) => (Math.abs(x) < 5e-4 ? "0" : x.toFixed(3).replace(/\.?0+$/, ""));
  function cfmt(r, i) {
    if (Math.abs(i) < 5e-4) return fmt(r).replace("-", "−");
    if (Math.abs(r) < 5e-4) return (Math.abs(Math.abs(i) - 1) < 5e-4 ? (i < 0 ? "−" : "") : fmt(i).replace("-", "−")) + "i";
    return fmt(r).replace("-", "−") + (i < 0 ? " − " : " + ") + fmt(Math.abs(i)) + "i";
  }
  const NS = "http://www.w3.org/2000/svg";
  function el(tag, attrs, parent, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }

  function init(box) {
    const n = Math.max(1, Math.min(4, Number(box.dataset.n || 2)));
    const preset = parse(box.dataset.circuit);
    const gates = (box.dataset.gates || (n > 1 ? "H X Y Z S T CX CZ SWAP" : "H X Y Z S T"))
      .split(/\s+/).map((g) => ALIAS[g.toUpperCase()] || g.toUpperCase().replace("DG", "†"));
    let ops = preset.map((o) => ({ ...o }));
    let sel = gates[0], pending = null, step = null; // step = null means "show final state"
    let shots = null;

    box.innerHTML = "";
    const h = (tag, cls, parent, text) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      (parent || box).appendChild(e);
      return e;
    };
    h("div", "qs-title", null, box.dataset.title || "Circuit playground");
    const bar = h("div", "qs-bar");
    const btns = {};
    gates.forEach((g) => {
      const b = h("button", TWO.has(g) ? "g2" : "", bar, g);
      b.type = "button";
      b.title = TWO.has(g) ? `${g}: click the control qubit, then the target` : `${g} gate: click a qubit wire`;
      b.onclick = () => { sel = g; pending = null; render(); };
      btns[g] = b;
    });
    h("span", "qs-sep", bar);
    const mk = (label, fn, title) => { const b = h("button", "", bar, label); b.type = "button"; b.title = title; b.onclick = fn; };
    mk("Undo", () => { ops.pop(); step = null; shots = null; render(); }, "Remove the last gate");
    mk("Clear", () => { ops = []; step = null; shots = null; render(); }, "Remove all gates");
    if (preset.length) mk("Reset", () => { ops = preset.map((o) => ({ ...o })); step = null; shots = null; render(); }, "Restore the starting circuit");
    const hint = h("div", "qs-hint");
    const circ = h("div", "qs-circ");
    const stepRow = h("div", "qs-hint");
    const tableWrap = h("div");
    const shotRow = h("div", "qs-shots");

    function addOnWire(q) {
      shots = null; step = null;
      if (TWO.has(sel)) {
        if (pending == null) { pending = q; render(); return; }
        if (pending === q) { pending = null; render(); return; }
        ops.push({ g: sel, q: [pending, q] });
        pending = null;
      } else {
        ops.push({ g: sel, q: [q] });
      }
      render();
    }

    function drawCircuit() {
      circ.innerHTML = "";
      const colW = 50, x0 = 74, rowH = 46, y0 = 26;
      const W = x0 + (ops.length + 1) * colW + 20, H = y0 + (n - 1) * rowH + 26;
      const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": "Quantum circuit" }, circ);
      for (let q = 0; q < n; q++) {
        const y = y0 + q * rowH;
        el("text", { x: 4, y: y + 5 }, svg, `q${q}  |0⟩`);
        el("line", { x1: 58, y1: y, x2: W - 10, y2: y, class: "wire" }, svg);
        const lane = el("rect", { x: 56, y: y - rowH / 2 + 2, width: W - 60, height: rowH - 4, class: "lane" }, svg);
        lane.addEventListener("click", () => addOnWire(q));
        if (pending === q) el("circle", { cx: x0 + ops.length * colW + 25, cy: y, r: 6, class: "ctl" }, svg);
      }
      ops.forEach((op, k) => {
        const x = x0 + k * colW + 25;
        const g = el("g", {}, svg);
        g.style.cursor = "pointer";
        g.addEventListener("click", (e) => { e.stopPropagation(); ops.splice(k, 1); step = null; shots = null; render(); });
        el("title", {}, g, "Click to remove this gate");
        const Y = (q) => y0 + q * rowH;
        if (G1[op.g]) {
          el("rect", { x: x - 16, y: Y(op.q[0]) - 16, width: 32, height: 32, rx: 4, class: "gbox" }, g);
          el("text", { x, y: Y(op.q[0]) + 5, class: "c" }, g, op.g);
        } else {
          const [a, b] = op.q;
          el("line", { x1: x, y1: Y(a), x2: x, y2: Y(b), class: "cline" }, g);
          if (op.g === "CX") {
            el("circle", { cx: x, cy: Y(a), r: 5.5, class: "ctl" }, g);
            el("circle", { cx: x, cy: Y(b), r: 12, class: "tgt" }, g);
            el("line", { x1: x - 12, y1: Y(b), x2: x + 12, y2: Y(b), class: "cline" }, g);
            el("line", { x1: x, y1: Y(b) - 12, x2: x, y2: Y(b) + 12, class: "cline" }, g);
          } else if (op.g === "CZ") {
            el("circle", { cx: x, cy: Y(a), r: 5.5, class: "ctl" }, g);
            el("circle", { cx: x, cy: Y(b), r: 5.5, class: "ctl" }, g);
          } else {
            for (const q of [a, b]) {
              el("line", { x1: x - 7, y1: Y(q) - 7, x2: x + 7, y2: Y(q) + 7, class: "cline" }, g);
              el("line", { x1: x - 7, y1: Y(q) + 7, x2: x + 7, y2: Y(q) - 7, class: "cline" }, g);
            }
          }
          el("rect", { x: x - 16, y: Math.min(Y(a), Y(b)) - 16, width: 32, height: Math.abs(Y(a) - Y(b)) + 32, fill: "transparent" }, g);
        }
      });
      if (step != null && ops.length) {
        const x = x0 + step * colW;
        el("line", { x1: x, y1: 6, x2: x, y2: H - 6, stroke: "currentColor", "stroke-dasharray": "4 3", opacity: 0.6 }, svg);
      }
    }

    function render() {
      Object.entries(btns).forEach(([g, b]) => b.classList.toggle("sel", g === sel));
      hint.textContent = TWO.has(sel)
        ? (pending == null ? `${sel}: click the control qubit's wire, then the target's.` : `${sel}: control is q${pending}. Now click the target wire.`)
        : `Click a wire to add ${sel}. Click a gate in the circuit to remove it.`;
      drawCircuit();

      // step slider
      stepRow.innerHTML = "";
      if (ops.length) {
        const k = step == null ? ops.length : step;
        const lab = h("label", "", stepRow, "Show the state after ");
        const r = h("input", "", lab);
        Object.assign(r, { type: "range", min: 0, max: ops.length, value: k });
        r.style.verticalAlign = "middle";
        r.setAttribute("aria-label", "Number of gates applied");
        h("span", "", lab, ` ${k} of ${ops.length} gate${ops.length > 1 ? "s" : ""}`);
        r.oninput = () => { step = Number(r.value) === ops.length ? null : Number(r.value); shots = null; render(); };
      }

      const upto = step == null ? ops : ops.slice(0, step);
      const { re, im } = simulate(n, upto);
      const N = 1 << n;
      tableWrap.innerHTML = "";
      const t = h("table", "", tableWrap);
      t.innerHTML = "<tr><th>Basis state</th><th class='amp'>Amplitude</th><th>Phase</th><th>Probability</th><th></th></tr>";
      for (let i = 0; i < N; i++) {
        const p = re[i] * re[i] + im[i] * im[i];
        const tr = h("tr", "", t);
        h("td", "k", tr, "|" + i.toString(2).padStart(n, "0") + "⟩");
        h("td", "amp", tr, cfmt(re[i], im[i]));
        const ph = h("td", "", tr);
        if (p > 1e-9) {
          const a = Math.atan2(im[i], re[i]);
          const s = el("svg", { viewBox: "-10 -10 20 20", class: "ph" }, ph);
          el("circle", { r: 8, fill: "none", stroke: "currentColor", "stroke-width": 1, opacity: 0.5 }, s);
          el("line", { x1: 0, y1: 0, x2: 8 * Math.cos(a), y2: -8 * Math.sin(a), stroke: "currentColor", "stroke-width": 2 }, s);
          el("title", {}, s, `phase ${Math.round((a * 180) / Math.PI)}°`);
        }
        const bt = h("td", "bar", tr);
        const pb = h("div", "pb", bt);
        pb.style.width = (100 * p).toFixed(1) + "%";
        if (p < 1e-9) pb.style.opacity = 0;
        h("td", "", tr, (100 * p).toFixed(1) + "%");
      }

      shotRow.innerHTML = "";
      const sb = h("button", "", shotRow, "Measure 1000 times");
      sb.type = "button";
      sb.onclick = () => {
        const probs = Array.from({ length: N }, (_, i) => re[i] * re[i] + im[i] * im[i]);
        const c = new Array(N).fill(0);
        for (let s = 0; s < 1000; s++) {
          let r = Math.random(), i = 0;
          while (i < N - 1 && r >= probs[i]) { r -= probs[i]; i++; }
          c[i]++;
        }
        shots = c;
        render();
      };
      if (shots) {
        const parts = shots.map((c, i) => [c, i]).filter(([c]) => c > 0)
          .map(([c, i]) => `<b>${i.toString(2).padStart(n, "0")}</b>: ${c}`);
        const sp = h("span", "", shotRow);
        sp.innerHTML = "&nbsp; Counts: " + parts.join(" &nbsp;·&nbsp; ");
      }
    }
    render();
  }

  document.addEventListener("DOMContentLoaded", () => document.querySelectorAll(".qsim").forEach(init));
})();
