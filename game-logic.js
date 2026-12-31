"use strict";

function normalizarLetra(letter) {
  const upper = letter.toUpperCase().normalize("NFC");
  return upper === "Ñ" ? upper : upper.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function crearPanel(phrase) {
  return Array.from(phrase, (character) => !/^\p{L}$/u.test(character));
}

function revelarLetra(phrase, revealed, letter) {
  let matches = 0;
  Array.from(phrase).forEach((character, index) => {
    if (/^\p{L}$/u.test(character) && normalizarLetra(character) === letter) {
      revealed[index] = true;
      matches++;
    }
  });
  return matches;
}

if (typeof module !== "undefined") {
  module.exports = { normalizarLetra, crearPanel, revelarLetra };
}
