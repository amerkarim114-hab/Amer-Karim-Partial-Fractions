import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const P = require("../lib.js");

// Rebuild the answer the page shows: sum of the printed pieces, evaluated at x.
function evalAnswer(r, x) {
  let s = 0;
  for (const t of r.terms) {
    if (t.kind === "linear") s += t.coef / Math.pow(x - t.root, t.power);
  }
  if (r.quad) {
    let qx = 0, qc = 0;
    for (const t of r.terms) {
      if (t.kind === "quadX") qx = t.coef;
      if (t.kind === "quadC") qc = t.coef;
    }
    s += (qx * x + qc) / P.polyEval(r.quad, x);
  }
  return s;
}

function originalRatio(numText, denText, x) {
  return P.polyEval(P.parsePoly(numText), x) / P.polyEval(P.parsePoly(denText), x);
}

test("parsing the way a student writes a polynomial", () => {
  assert.deepEqual(P.parsePoly("2x + 3"), [3, 2]);
  assert.deepEqual(P.parsePoly("x^2 - 3x + 2"), [2, -3, 1]);
  assert.deepEqual(P.parsePoly("−x + 1"), [1, -1], "typographic minus");
  assert.deepEqual(P.parsePoly("5"), [5]);
  assert.deepEqual(P.parsePoly("-x^2"), [0, 0, -1]);
  assert.deepEqual(P.parsePoly("3x^2+3x^2"), [0, 0, 6], "like terms add up");
  assert.equal(P.parsePoly(""), null);
  assert.equal(P.parsePoly("x^11"), null, "powers above 10 are refused");
  assert.equal(P.parsePoly("x + y"), null);
});

test("printing a polynomial", () => {
  assert.equal(P.polyText([2, -3, 1]), "x^2 − 3x + 2");
  assert.equal(P.polyText([-1, 1]), "x − 1");
  assert.equal(P.polyText([0, 0, 1]), "x^2");
  assert.equal(P.polyText([0]), "0");
  assert.equal(P.polyText([-5]), "−5");
});

test("Horner evaluation matches the long way", () => {
  const c = [2, -3, 0, 1];
  for (let x = -4; x <= 4; x += 0.5) {
    const direct = 2 + -3 * x + 0 * x * x + 1 * x * x * x;
    assert.ok(Math.abs(P.polyEval(c, x) - direct) < 1e-9, `x = ${x}`);
  }
});

test("fractions print exactly", () => {
  assert.equal(P.rat(3), "3");
  assert.equal(P.rat(-3), "−3");
  assert.equal(P.rat(0.5), "1/2");
  assert.equal(P.rat(-0.5), "−1/2");
  assert.equal(P.rat(1 / 3), "1/3");
  assert.equal(P.rat(2 / 3), "2/3");
  assert.equal(P.rat(0.25), "1/4");
  assert.equal(P.rat(0.1), "1/10");
  assert.equal(P.rat(0), "0");
});

test("roots of x^3 - 6x^2 + 11x - 6", () => {
  const r = P.roots("x^3 - 6x^2 + 11x - 6");
  assert.equal(r.ok, true);
  const found = r.roots.map((x) => x.root).sort((a, b) => a - b);
  assert.deepEqual(found, [1, 2, 3]);
  assert.ok(r.roots.every((x) => x.mult === 1));
  assert.equal(r.rest.length, 1, "nothing left over");
});

test("a repeated root and a root at zero", () => {
  const rep = P.roots("x^3 - 3x^2 + 4");
  assert.deepEqual(rep.roots.map((x) => [x.root, x.mult]).sort(), [[-1, 1], [2, 2]]);
  const zero = P.roots("x^3 - 2x^2");
  assert.deepEqual(zero.roots.map((x) => [x.root, x.mult]).sort((a, b) => a[0] - b[0]), [[0, 2], [2, 1]]);
});

test("refusals say why", () => {
  assert.equal(P.roots("x^2 + 0.5x + 1").ok, false, "non-integer coefficients");
  assert.equal(P.roots("banana").ok, false);
  assert.equal(P.decompose("x^2", "x^2").ok, false, "same degree is improper");
  assert.equal(P.decompose("x", "x^2").ok, true, "x / x^2 is proper and is just 1/x");
  assert.equal(P.decompose("x^3", "x^2").ok, false, "improper");
  assert.equal(P.decompose("x", "5").ok, false, "the denominator has no x");
  assert.match(P.decompose("x", "x^2 + 1").reason, /no whole-number or simple-fraction roots/);
});

test("the fraction is printed back exactly as it was typed", () => {
  const r = P.decompose("x + 1", "2x^2 + x - 1");
  assert.equal(r.ok, true);
  assert.deepEqual(r.numInput, P.parsePoly("x + 1"), "the top is not halved on the way to the page");
  assert.deepEqual(r.denInput, P.parsePoly("2x^2 + x - 1"));
  assert.equal(P.polyText(r.numInput), "x + 1");
});

test("distinct linear factors", () => {
  const r = P.decompose("2x + 3", "x^2 + x - 2");
  assert.equal(r.ok, true);
  assert.equal(r.denominatorFactored, "(x − 1)(x + 2)");
  assert.match(r.answer, /5\/3\/\(x − 1\)/);
  assert.match(r.answer, /1\/3\/\(x \+ 2\)/);
});

test("a repeated linear factor", () => {
  const r = P.decompose("x", "x^2 - 2x + 1");
  assert.equal(r.ok, true);
  assert.equal(r.denominatorFactored, "(x − 1)^2");
  assert.equal(r.answer, "1/(x − 1) + 1/(x − 1)^2");
});

test("one irreducible quadratic factor", () => {
  const r = P.decompose("x + 1", "x^3 - x^2 + x - 1");
  assert.equal(r.ok, true);
  assert.equal(r.denominatorFactored, "(x − 1)(x^2 + 1)");
  assert.match(r.answer, /1\/\(x − 1\)/);
  assert.match(r.answer, /\(−x\)\/\(x\^2 \+ 1\)/, "a coefficient of −1 prints as −x, and a zero constant is dropped");
});

test("the printed factored denominator multiplies back to the one typed in", () => {
  const cases = [
    ["x + 1", "x^2 + x - 2"],
    ["1", "2x^2 + x - 1"],
    ["x", "3x^2 - 2x - 1"],
    ["1", "-x^2 + 1"],
  ];
  for (const [numText, denText] of cases) {
    const r = P.decompose(numText, denText);
    assert.equal(r.ok, true, `${denText}: ${r.reason}`);
    const expanded = expandFactored(r);
    const want = P.parsePoly(denText);
    const n = Math.max(expanded.length, want.length);
    for (let i = 0; i < n; i += 1) {
      assert.ok(
        Math.abs((expanded[i] || 0) - (want[i] || 0)) < 1e-9,
        `${denText}: printed "${r.denominatorFactored}" expands to ${JSON.stringify(expanded)}, not ${JSON.stringify(want)}`
      );
    }
  }
});

// Expand the printed denominator text back into coefficients.
function expandFactored(r) {
  const lead = r.den[r.den.length - 1];
  let out = [1];
  for (const g of r.groups) {
    const lin = [-g.root, 1];
    for (let k = 0; k < g.mult; k += 1) out = P.polyEval ? mul(out, lin) : out;
  }
  if (r.quad) out = mul(out, r.quad);
  return out.map((v) => v * lead);
  function mul(a, b) {
    const o = new Array(a.length + b.length - 1).fill(0);
    for (let i = 0; i < a.length; i += 1) for (let j = 0; j < b.length; j += 1) o[i + j] += a[i] * b[j];
    return o;
  }
}

test("the split really equals the original fraction", () => {
  const cases = [
    ["2x + 3", "x^2 + x - 2"],
    ["x", "x^2 - 2x + 1"],
    ["x + 1", "x^3 - x^2 + x - 1"],
    ["1", "2x^2 + x - 1"],
    ["x^2", "x^3 - 6x^2 + 11x - 6"],
    ["5", "x^3 - 2x^2"],
    ["3x - 1", "x^2 - 1"],
  ];
  for (const [numText, denText] of cases) {
    const r = P.decompose(numText, denText);
    assert.equal(r.ok, true, `${numText} / ${denText}: ${r.reason}`);
    const den = P.parsePoly(denText);
    for (let x = -4; x <= 4; x += 0.125) {
      if (Math.abs(P.polyEval(den, x)) < 1e-3) continue;
      const got = evalAnswer(r, x);
      const want = originalRatio(numText, denText, x);
      assert.ok(Math.abs(got - want) < 1e-6, `${numText}/${denText} at x = ${x}: split gives ${got}, original gives ${want}`);
    }
  }
});

test("the split equals the original over 200 seeded rational functions", () => {
  let seed = 20251211;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const denoms = ["x^2 + x - 2", "x^2 - 2x + 1", "x^2 - 1", "x^3 - 6x^2 + 11x - 6", "x^3 - x^2 + x - 1", "x^3 - 3x^2 + 4", "2x^2 + x - 1", "x^2 + 3x + 2"];
  let checked = 0;
  for (let i = 0; i < 200; i += 1) {
    const denText = pick(denoms);
    const deg = P.parsePoly(denText).length - 1;
    const coefs = [];
    for (let k = 0; k < deg; k += 1) coefs.push(Math.round(rnd() * 12 - 6));
    const numText = coefs.map((c, k) => (k === 0 ? String(c) : `${c >= 0 ? "+" : "-"}${Math.abs(c)}x${k > 1 ? "^" + k : ""}`)).join("");
    const r = P.decompose(numText, denText);
    if (!r.ok) continue;
    checked += 1;
    const den = P.parsePoly(denText);
    for (let x = -5; x <= 5; x += 0.5) {
      if (Math.abs(P.polyEval(den, x)) < 1e-2) continue;
      const got = evalAnswer(r, x), want = originalRatio(numText, denText, x);
      assert.ok(Math.abs(got - want) < 1e-6, `${numText} / ${denText} at x = ${x}: ${got} vs ${want}`);
    }
  }
  assert.ok(checked > 150, `only ${checked} of 200 were splittable`);
});
