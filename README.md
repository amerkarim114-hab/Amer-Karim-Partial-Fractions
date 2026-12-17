<!-- ak-author -->
<p align="center">
  <a href="https://eng-amer-karim.vercel.app"><img src="author.png" width="88" height="88" alt="Eng. Amer Karim"></a><br>
  <a href="https://eng-amer-karim.vercel.app"><b>Eng. Amer Karim</b> — Senior 2027 · One Day or Day One</a>
</p>

---

# Amer Karim — Partial Fractions Splitter

Splits a rational function into partial fractions with the coefficients as exact
fractions, and factors the denominator first so the split can be read off.

Live page: <https://amerkarim114-hab.github.io/Amer-Karim-Partial-Fractions/>

## What it does

Type a numerator and a denominator the way you write them, for example `2x + 3`
over `x^2 + x - 2`, and the page shows:

- the denominator factored, `(x − 1)(x + 2)`, with the leading number when it is
  not 1, as in `2(x + 1)(x − 1/2)`;
- the split itself, `5/3/(x − 1) + 1/3/(x + 2)`;
- a check that multiplies the pieces back together and compares the result with
  the top you typed.

A second card finds the whole-number and simple-fraction roots of a polynomial,
with how many times each one repeats.

## What it handles, and what it does not

Handles: distinct linear factors, repeated linear factors, and one irreducible
quadratic factor, with denominators up to degree 3 and whole-number coefficients.
Coefficients come out as exact fractions (`1/3`, `−5/2`) rather than rounded
decimals.

Does not handle: a top of the same degree as the bottom or higher (it tells you
to divide first), denominators with irrational or messy rational roots, or more
than one quadratic factor. Each of those is refused with a sentence saying why,
never answered wrongly.

## Why the answers can be trusted

`lib.js` holds the maths and is loaded by both the page and the test suite, so
the page cannot drift from what is tested. The suite solves each unknown by
Gaussian elimination and then does two independent checks:

- it rebuilds the printed pieces and evaluates them at many values of x,
  comparing against the original fraction, over a fixed set of cases and over
  200 seeded random rational functions;
- it multiplies the printed factored denominator back out and asserts it equals
  the denominator that was typed in.

## Run it

```sh
git clone https://github.com/amerkarim114-hab/Amer-Karim-Partial-Fractions.git
cd Amer-Karim-Partial-Fractions
node --test        # 16 tests, Node 18 or newer
```

Open `index.html` in a browser for the page. There is no build step and no
network call.

## Files

- `lib.js` — parsing, factoring, the split, and the exact fraction printer (UMD: `require("./lib.js")` in Node, `PFLib` in the browser).
- `index.html` — the page: split a fraction, find roots.
- `test/partial-fractions.test.mjs` — maths tests and the numerical cross-checks.
- `test/page.test.mjs` — asserts the page loads `lib.js` and calls both tools.
- `.github/workflows/ci.yml` — runs the suite on Node 18, 20 and 22.

## Licence

MIT. See `LICENSE`.

Built by Amer Karim.
