(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PFLib = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function fin(x) { return typeof x === 'number' && isFinite(x); }

  function parsePoly(text) {
    var s = String(text).replace(/−/g, '-').replace(/\s+/g, '').replace(/\*/g, '');
    if (s === '') return null;
    var parts = s.replace(/-/g, '+-').split('+'), c = [0], i;
    for (i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p === '') continue;
      if (/x/i.test(p)) {
        var m = p.match(/^([+-]?[0-9.]*)x(?:\^([0-9]+))?$/i);
        if (!m) return null;
        var coef = (m[1] === '' || m[1] === '+') ? 1 : (m[1] === '-' ? -1 : Number(m[1]));
        if (!fin(coef)) return null;
        var pw = m[2] ? Number(m[2]) : 1;
        if (pw > 10) return null;
        while (c.length <= pw) c.push(0);
        c[pw] += coef;
      } else {
        var v = Number(p);
        if (!fin(v)) return null;
        c[0] += v;
      }
    }
    while (c.length > 1 && Math.abs(c[c.length - 1]) < 1e-12) c.pop();
    return c;
  }

  function polyText(c) {
    var out = '', i;
    for (i = c.length - 1; i >= 0; i--) {
      var v = Math.round(c[i] * 1e6) / 1e6;
      if (v === 0) continue;
      var mag = Math.abs(v), head;
      if (i === 0) head = String(mag);
      else if (mag === 1) head = (i === 1 ? 'x' : 'x^' + i);
      else head = String(mag) + (i === 1 ? 'x' : 'x^' + i);
      if (out === '') out = (v < 0 ? '−' : '') + head;
      else out += (v < 0 ? ' − ' : ' + ') + head;
    }
    return out === '' ? '0' : out;
  }

  function polyEval(c, x) { var v = 0, i; for (i = c.length - 1; i >= 0; i--) v = v * x + c[i]; return v; }
  function polyMul(a, b) {
    var out = [], i, j;
    for (i = 0; i < a.length + b.length - 1; i++) out.push(0);
    for (i = 0; i < a.length; i++) for (j = 0; j < b.length; j++) out[i + j] += a[i] * b[j];
    return out;
  }
  function polyAdd(a, b) {
    var n = Math.max(a.length, b.length), out = [], i;
    for (i = 0; i < n; i++) out.push((a[i] || 0) + (b[i] || 0));
    return out;
  }
  function polyScale(a, s) { return a.map(function (v) { return v * s; }); }
  function trim(a) { var out = a.slice(); while (out.length > 1 && Math.abs(out[out.length - 1]) < 1e-12) out.pop(); return out; }

  function divisors(n) {
    n = Math.abs(Math.round(n));
    if (n === 0) return [];
    var out = [], i;
    for (i = 1; i <= n; i++) if (n % i === 0) out.push(i);
    return out;
  }

  // divide the polynomial (coefficients low to high) by (x - root)
  function divideByRoot(c, root) {
    var n = c.length - 1, q = [], k;
    for (k = 0; k < n; k++) q.push(0);
    q[n - 1] = c[n];
    for (k = n - 1; k >= 1; k--) q[k - 1] = c[k] + root * q[k];
    return { q: trim(q), rem: c[0] + root * q[0] };
  }

  // Whole-number and simple fraction roots, with how many times each repeats.
  function rationalRoots(c) {
    var ints = [], i, j;
    for (i = 0; i < c.length; i++) {
      if (Math.abs(c[i] - Math.round(c[i])) > 1e-9) return { ok: false, reason: 'The coefficients must be whole numbers for this tool to factor the denominator.' };
      ints.push(Math.round(c[i]));
    }
    ints = trim(ints).map(function (v) { return Math.round(v); });
    var zeroMult = 0;
    while (ints.length > 1 && ints[0] === 0) { ints.shift(); zeroMult++; }
    var lead = ints[ints.length - 1], cons = ints[0];
    if (lead === 0) return { ok: false, reason: 'The leading coefficient cannot be zero.' };
    var ps = divisors(cons), qs = divisors(lead), cands = [], found = [];
    for (i = 0; i < ps.length; i++) {
      for (j = 0; j < qs.length; j++) {
        var a = ps[i] / qs[j], b = -ps[i] / qs[j];
        if (cands.indexOf(a) === -1) cands.push(a);
        if (cands.indexOf(b) === -1) cands.push(b);
      }
    }
    var work = ints.slice();
    if (zeroMult) found.push({ root: 0, mult: zeroMult });
    for (i = 0; i < cands.length; i++) {
      var root = cands[i], mult = 0;
      while (work.length > 1 && Math.abs(polyEval(work, root)) < 1e-9) {
        var d = divideByRoot(work, root);
        if (Math.abs(d.rem) > 1e-9) break;
        work = d.q;
        mult++;
      }
      if (mult) found.push({ root: root, mult: mult });
    }
    return { ok: true, roots: found, rest: trim(work) };
  }

  function gauss(A, b) {
    var n = b.length, i, j, k;
    for (i = 0; i < n; i++) {
      var piv = i;
      for (j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[piv][i])) piv = j;
      if (Math.abs(A[piv][i]) < 1e-12) return null;
      var t = A[i]; A[i] = A[piv]; A[piv] = t;
      var tb = b[i]; b[i] = b[piv]; b[piv] = tb;
      for (j = i + 1; j < n; j++) {
        var f = A[j][i] / A[i][i];
        for (k = i; k < n; k++) A[j][k] -= f * A[i][k];
        b[j] -= f * b[i];
      }
    }
    var x = [], s;
    for (i = n - 1; i >= 0; i--) {
      s = b[i];
      for (j = i + 1; j < n; j++) s -= A[i][j] * x[j];
      x[i] = s / A[i][i];
    }
    return x;
  }

  // the simplest fraction very close to a decimal, for tidy answers
  function rat(v) {
    var sign = v < 0 ? -1 : 1, x = Math.abs(v);
    if (Math.abs(x - Math.round(x)) < 1e-9) return (sign < 0 ? '−' : '') + Math.round(x);
    var lo = { n: 0, d: 1 }, hi = { n: 1, d: 0 }, i;
    for (i = 0; i < 60; i++) {
      var mid = { n: lo.n + hi.n, d: lo.d + hi.d };
      if (mid.d > 5000) break;
      var val = mid.n / mid.d;
      if (Math.abs(val - x) < 1e-10) return (sign < 0 ? '−' : '') + (mid.d === 1 ? String(mid.n) : mid.n + '/' + mid.d);
      if (val < x) lo = mid; else hi = mid;
    }
    return (v < 0 ? '−' : '') + (Math.round(x * 1e4) / 1e4);
  }

  function linearFactorText(root) {
    return 'x' + (root === 0 ? '' : (root > 0 ? ' − ' + rat(root) : ' + ' + rat(-root)));
  }

  function decompose(numText, denText) {
    var num = parsePoly(numText), den = parsePoly(denText);
    if (!num) return { ok: false, reason: 'Cannot read the numerator. Write it like 2x + 3 or x^2 - 1.' };
    if (!den) return { ok: false, reason: 'Cannot read the denominator. Write it like x^2 - 3x + 2.' };
    if (den.length < 2) return { ok: false, reason: 'The denominator must contain x.' };
    if (num.length >= den.length) return { ok: false, reason: 'Improper fraction: the top is the same degree as the bottom or higher. Divide first, then split what is left over.' };
    var fact = rationalRoots(den);
    if (!fact.ok) return { ok: false, reason: fact.reason };
    if (!fact.roots.length) return { ok: false, reason: 'This denominator has no whole-number or simple-fraction roots, so it cannot be split into simple factors here.' };
    // keep the two polynomials exactly as typed, for the page to print back
    var numInput = num.slice(), denInput = den.slice();
    // work with the denominator made monic, and divide the top by its leading number too
    var lead = den[den.length - 1];
    var rest = den.map(function (v) { return v / lead; }), gi, gj;
    for (gi = 0; gi < fact.roots.length; gi++) {
      for (gj = 0; gj < fact.roots[gi].mult; gj++) rest = divideByRoot(rest, fact.roots[gi].root).q;
    }
    rest = trim(rest);
    num = num.map(function (v) { return v / lead; });
    if (rest.length === 2) return { ok: false, reason: 'One factor of the denominator has a root that is not a whole number or a simple fraction, so this tool cannot split it.' };
    if (rest.length > 3) return { ok: false, reason: 'What is left of the denominator is a cubic or higher, so this tool cannot split it.' };

    var groups = fact.roots.map(function (r) { return { root: r.root, mult: r.mult }; });
    var quad = rest.length === 3 ? rest : null;
    var i, j, k, m;

    // every piece of the split, and the polynomial each unknown multiplies
    var unknowns = [], basis = [];
    for (i = 0; i < groups.length; i++) {
      for (j = 1; j <= groups[i].mult; j++) {
        var b = [1];
        for (k = 0; k < groups[i].mult - j; k++) b = polyMul(b, [-groups[i].root, 1]);
        for (k = 0; k < groups.length; k++) {
          if (k === i) continue;
          for (m = 0; m < groups[k].mult; m++) b = polyMul(b, [-groups[k].root, 1]);
        }
        if (quad) b = polyMul(b, quad);
        basis.push(b);
        unknowns.push({ kind: 'linear', root: groups[i].root, power: j });
      }
    }
    if (quad) {
      var base = [1];
      for (k = 0; k < groups.length; k++) for (m = 0; m < groups[k].mult; m++) base = polyMul(base, [-groups[k].root, 1]);
      basis.push(polyMul(base, [0, 1]));
      unknowns.push({ kind: 'quadX' });
      basis.push(base.slice());
      unknowns.push({ kind: 'quadC' });
    }

    var n = unknowns.length, A = [], rhs = [];
    for (i = 0; i < n; i++) {
      var row = [];
      for (j = 0; j < n; j++) row.push(basis[j][i] || 0);
      A.push(row);
      rhs.push(num[i] || 0);
    }
    var sol = gauss(A, rhs);
    if (!sol) return { ok: false, reason: 'This split has no single solution. Check the denominator is written correctly.' };

    var rebuilt = [0], terms = [];
    for (i = 0; i < n; i++) {
      rebuilt = polyAdd(rebuilt, polyScale(basis[i], sol[i]));
      var u = unknowns[i];
      if (u.kind === 'linear') {
        if (Math.abs(sol[i]) < 1e-12) continue;
        terms.push({ kind: 'linear', coef: sol[i], root: u.root, power: u.power, text: rat(sol[i]) + '/(' + linearFactorText(u.root) + ')' + (u.power > 1 ? '^' + u.power : '') });
      } else if (u.kind === 'quadX') {
        terms.push({ kind: 'quadX', coef: sol[i] });
      } else {
        terms.push({ kind: 'quadC', coef: sol[i] });
      }
    }

    var parts = [], quadDone = false, quadText = '';
    if (quad) {
      var qx = 0, qc = 0;
      for (i = 0; i < terms.length; i++) { if (terms[i].kind === 'quadX') qx = terms[i].coef; if (terms[i].kind === 'quadC') qc = terms[i].coef; }
      quadText = (Math.abs(qx) < 1e-12 && Math.abs(qc) < 1e-12) ? '' : '(' + quadTopText(qx, qc) + ')/(' + polyText(quad) + ')';
    }
    for (i = 0; i < terms.length; i++) {
      if (terms[i].kind === 'quadX' || terms[i].kind === 'quadC') { if (!quadDone) { if (quadText) parts.push(quadText); quadDone = true; } continue; }
      parts.push(terms[i].text);
    }
    var answer = parts.join(' + ').replace(/\+ −/g, '− ').replace(/\+ 0\/\(/g, '+ 0/(');

    var worst = 0;
    for (i = 0; i < 15; i++) {
      var tx = -3 + i * 0.55, dd = polyEval(den, tx);
      if (Math.abs(dd) < 1e-4) continue;
      worst = Math.max(worst, Math.abs(polyEval(rebuilt, tx) - polyEval(num, tx)));
    }
    return {
      ok: true, num: num, den: den, numInput: numInput, denInput: denInput,
      groups: groups, quad: quad, terms: terms, answer: answer,
      denominatorFactored: factoredText(groups, quad, lead), rebuilt: rebuilt, worstError: worst,
      check: Math.abs(polyEval(rebuilt, 2.5) - polyEval(num, 2.5)) < 1e-6
    };
  }

  // the top of the quadratic piece: "x + 2", "−x", "3/2x − 1", never "1x" or a trailing "+ 0"
  function quadTopText(qx, qc) {
    var out = '', mag;
    if (Math.abs(qx) > 1e-12) {
      mag = Math.abs(qx);
      out += (qx < 0 ? '−' : '') + (Math.abs(mag - 1) < 1e-12 ? '' : rat(mag)) + 'x';
    }
    if (Math.abs(qc) > 1e-12) {
      mag = Math.abs(qc);
      out += (out === '' ? (qc < 0 ? '−' : '') : (qc < 0 ? ' − ' : ' + ')) + rat(mag);
    }
    return out === '' ? '0' : out;
  }

  function factoredText(groups, quad, lead) {
    var out = [], i;
    for (i = 0; i < groups.length; i++) {
      var body = '(' + linearFactorText(groups[i].root) + ')';
      out.push(groups[i].mult > 1 ? body + '^' + groups[i].mult : body);
    }
    if (quad) out.push('(' + polyText(quad) + ')');
    var text = out.join('');
    // the factors above are the monic ones, so a leading number other than 1 has to be shown
    if (lead !== undefined && Math.abs(lead - 1) > 1e-9) text = rat(lead) + text;
    return text;
  }

  function roots(text) {
    var c = parsePoly(text);
    if (!c) return { ok: false, reason: 'Cannot read that polynomial.' };
    var f = rationalRoots(c);
    if (!f.ok) return { ok: false, reason: f.reason };
    return { ok: true, roots: f.roots, rest: f.rest, text: polyText(c) };
  }

  return { parsePoly: parsePoly, polyText: polyText, polyEval: polyEval, decompose: decompose, roots: roots, rat: rat };
});
