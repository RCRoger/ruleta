"use strict";

function normalizarLetra(letter) {
  const upper = letter.toUpperCase().normalize("NFC");
  return upper === "Ñ" || upper === "Ç" ? upper : upper.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function esVocal(letter) {
  return /^[AEIOU]$/.test(normalizarLetra(letter));
}

function multiplicadorConsonante(letter, matches, current) {
  return esVocal(letter) ? current : Math.max(1, matches);
}

function sumarImporte(score, amount, multiplier) {
  return score + amount * multiplier;
}

function comprarVocal(score) {
  return score >= 50 ? score - 50 : null;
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
  module.exports = { normalizarLetra, crearPanel, revelarLetra, esVocal, multiplicadorConsonante, sumarImporte, comprarVocal };
}
