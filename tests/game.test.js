"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizarLetra, crearPanel, revelarLetra, esVocal, multiplicadorConsonante, comprarVocal, sumarImporte } = require("../game-logic.js");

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

test("las vocales catalanas se normalizan y la cedilla permanece distinta", () => {
  assert.equal(normalizarLetra("à"), "A");
  assert.equal(normalizarLetra("È"), "E");
  assert.equal(normalizarLetra("Ò"), "O");
  assert.equal(normalizarLetra("Ï"), "I");
  assert.equal(normalizarLetra("Ç"), "Ç");
  assert.notEqual(normalizarLetra("Ç"), normalizarLetra("C"));
  assert.equal(esVocal("Ò"), true);
  assert.equal(esVocal("Ç"), false);
  const phrase = "PLAÇA CATALANA";
  const revealed = crearPanel(phrase);
  assert.equal(revelarLetra(phrase, revealed, "Ç"), 1);
  assert.equal(revelarLetra(phrase, revealed, "C"), 1);
});

test("el multiplicador sigue las consonantes pero no cambia con las vocales", () => {
  assert.equal(multiplicadorConsonante("R", 3, 1), 3);
  assert.equal(multiplicadorConsonante("À", 2, 3), 3);
  assert.equal(multiplicadorConsonante("C", 0, 3), 1);
});

test("les vocals costen 50 euros i els imports utilitzen el multiplicador", () => {
  assert.equal(sumarImporte(50, 100, 3), 350);
  assert.equal(comprarVocal(50), 0);
  assert.equal(comprarVocal(100), 50);
  assert.equal(comprarVocal(49), null);
});
