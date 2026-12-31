"use strict";

const state = {
  panels: [],
  phrase: "",
  revealed: [],
  used: [],
  scores: [0, 0, 0],
  round: 1,
  final: false,
  countdown: null,
  timeLeft: 30
};

const $ = (id) => document.getElementById(id);
const announce = (message) => { $("result").textContent = message; };

function playTone(success) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    const audio = new Audio();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = success ? 880 : 180;
    oscillator.connect(gain);
    gain.connect(audio.destination);
    gain.gain.setValueAtTime(0.1, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.2);
    oscillator.onended = () => { audio.close(); };
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.2);
  } catch (error) {
    console.warn("No se ha podido reproducir el sonido:", error);
  }
}

async function loadPanels() {
  try {
    const response = await fetch("paneles.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const panels = await response.json();
    if (!Array.isArray(panels) || !panels.length ||
        panels.some((item) => !item || typeof item.pista !== "string" ||
          !item.pista.trim() || typeof item.panel !== "string" || !item.panel.trim())) {
      throw new Error("Formato de paneles inválido");
    }
    state.panels = panels;
    $("preset").replaceChildren(new Option("Elige una pista", ""));
    panels.forEach((panel, index) => {
      $("preset").add(new Option(`${index + 1}. ${panel.pista}`, String(index)));
    });
    $("preset").disabled = false;
    $("load").disabled = false;
    $("panel-help").textContent = "La solución permanece oculta hasta cargar el panel.";
  } catch (error) {
    console.error("No se han podido cargar los paneles:", error);
    $("preset").replaceChildren(new Option("No se han podido cargar los paneles", ""));
    $("panel-help").textContent = "Comprueba paneles.json y recarga la página desde un servidor web.";
    announce("No se han podido cargar los paneles.");
  }
}

function renderPanel() {
  const board = $("panel");
  board.replaceChildren();
  const words = state.phrase.split(" ");
  let index = 0;
  words.forEach((word) => {
    const group = document.createElement("span");
    group.className = "word";
    Array.from(word).forEach((character) => {
      const tile = document.createElement("span");
      const revealed = state.revealed[index++];
      tile.className = `tile ${revealed ? "revealed" : "hidden"}`;
      tile.textContent = revealed ? character : "";
      tile.setAttribute("aria-label", revealed ? character : "letra oculta");
      group.appendChild(tile);
    });
    index++;
    board.appendChild(group);
  });
  $("usedletters").textContent = state.used.length ? state.used.join("  ") : "Aún no hay letras";
}

function stopTimer() {
  clearInterval(state.countdown);
  state.countdown = null;
}

function setTimer(seconds) {
  state.timeLeft = seconds;
  $("timer").textContent = seconds;
}

function startGame() {
  const selected = $("preset").value;
  if (selected === "") return announce("Selecciona un panel antes de cargarlo.");
  const panel = state.panels[Number(selected)];
  state.phrase = panel.panel.trim().toUpperCase().normalize("NFC");
  state.revealed = crearPanel(state.phrase);
  state.used = [];
  stopTimer();
  setTimer(state.final ? 15 : 30);
  $("cat").textContent = panel.pista;
  renderPanel();
  announce("Panel preparado. ¡A jugar!");
}

function reveal(event) {
  event.preventDefault();
  if (!state.phrase) return announce("Carga un panel antes de revelar una letra.");
  const value = $("letter").value.trim().toUpperCase().normalize("NFC");
  if (!/^[A-ZÁÉÍÓÚÜÑ]$/.test(value)) return announce("Introduce una letra válida.");
  const letter = normalizarLetra(value);
  if (state.used.includes(letter)) return announce(`La letra ${letter} ya se ha utilizado.`);
  state.used.push(letter);
  $("letter").value = "";
  const matches = revelarLetra(state.phrase, state.revealed, letter);
  renderPanel();
  playTone(matches > 0);
  announce(matches ? `${letter}: ${matches} ${matches === 1 ? "aparición" : "apariciones"}.` : `La letra ${letter} no está en el panel.`);
}

function solve() {
  if (!state.phrase) return announce("Carga un panel antes de resolverlo.");
  state.revealed.fill(true);
  renderPanel();
  playTone(true);
  announce("Panel resuelto.");
}

function spinWheel() {
  const values = [0, 50, 100, 150, 200, 250, 500, 750, 1000, "Quiebra", "Pierde turno"];
  const result = values[Math.floor(Math.random() * values.length)];
  playTone(result !== "Quiebra");
  announce(typeof result === "number" ? `La ruleta ha caído en ${result} €.` :
    result === "Quiebra" ? "Quiebra. Ajusta el marcador manualmente." : "Pierde turno.");
}

function startTimer() {
  stopTimer();
  const duration = state.final ? 15 : 30;
  const end = Date.now() + duration * 1000;
  setTimer(duration);
  announce(`Tiempo iniciado: ${duration} segundos.`);
  state.countdown = setInterval(() => {
    setTimer(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
    if (state.timeLeft === 0) {
      stopTimer();
      announce("Tiempo agotado.");
    }
  }, 200);
}

function nextRound() {
  stopTimer();
  state.final = false;
  state.round++;
  setTimer(30);
  $("roundlabel").textContent = `Ronda ${state.round}`;
  announce("Nueva ronda. Selecciona y carga un panel.");
}

function finalRound() {
  stopTimer();
  state.final = true;
  setTimer(15);
  $("roundlabel").textContent = "Gran final";
  announce("Gran final preparada. El temporizador durará 15 segundos.");
}

function createScores() {
  const scores = $("scores");
  for (let index = 0; index < 3; index++) {
    const block = document.createElement("div");
    block.className = "score";
    const label = document.createElement("label");
    label.textContent = `Jugador ${index + 1}`;
    label.htmlFor = `player-${index}`;
    const name = document.createElement("input");
    name.id = label.htmlFor;
    name.value = `Jugador ${index + 1}`;
    name.maxLength = 30;
    const amount = document.createElement("output");
    amount.textContent = "0 €";
    amount.setAttribute("aria-label", `Puntuación del jugador ${index + 1}`);
    const controls = document.createElement("div");
    controls.className = "score-actions";
    [-100, 100].forEach((change) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = `${change > 0 ? "+" : "−"}100`;
      button.setAttribute("aria-label", `${change > 0 ? "Sumar" : "Restar"} 100 euros al jugador ${index + 1}`);
      button.addEventListener("click", () => {
        state.scores[index] = Math.max(0, state.scores[index] + change);
        amount.textContent = `${state.scores[index]} €`;
      });
      controls.appendChild(button);
    });
    block.append(label, name, amount, controls);
    scores.appendChild(block);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  createScores();
  loadPanels();
  $("load").addEventListener("click", startGame);
  $("letter-form").addEventListener("submit", reveal);
  $("solve").addEventListener("click", solve);
  $("spin").addEventListener("click", spinWheel);
  $("start-timer").addEventListener("click", startTimer);
  $("next-round").addEventListener("click", nextRound);
  $("final-round").addEventListener("click", finalRound);
});
