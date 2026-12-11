import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const lib = readFileSync(new URL("../lib.js", import.meta.url), "utf8");

test("the page loads the same library the tests run", () => {
  assert.match(html, /<script src="lib\.js"><\/script>/);
  assert.match(lib, /root\.PFLib = api/);
});

test("the page wires both tools and prints the checks", () => {
  for (const fn of ["decompose", "roots", "polyText", "rat"]) {
    assert.match(html, new RegExp("PFLib\\." + fn + "\\("), `page never calls PFLib.${fn}`);
  }
  assert.match(html, /denominatorFactored/);
  assert.match(html, /worstError/);
});

test("the page carries the author name", () => {
  assert.match(html, /Amer Karim/);
});
