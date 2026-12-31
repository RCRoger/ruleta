"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizarLetra, crearPanel, revelarLetra } = require("../game-logic.js");

test("las vocales acentuadas coinciden con la vocal sin perder la Ñ", () => {
  assert.equal(normalizarLetra("Á"), "A");
  assert.equal(normalizarLetra("ü"), "U");
  assert.equal(normalizarLetra("Ñ"), "Ñ");
  assert.notEqual(normalizarLetra("Ñ"), normalizarLetra("N"));
});

test("se ocultan letras y se conserva la puntuación del panel", () => {
  assert.deepEqual(crearPanel("¡HOLA!"), [true, false, false, false, false, true]);
});

test("revelar una letra encuentra todas sus apariciones acentuadas", () => {
  const phrase = "MAMÁ ÑANDÚ";
  const revealed = crearPanel(phrase);
  assert.equal(revelarLetra(phrase, revealed, "A"), 3);
  assert.equal(revelarLetra(phrase, revealed, "N"), 1);
  assert.equal(revelarLetra(phrase, revealed, "Ñ"), 1);
  assert.equal(revelarLetra(phrase, revealed, "Z"), 0);
});
