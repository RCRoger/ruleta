"use strict";

const state = {
  panels: [],
  phrase: "",
  revealed: [],
  used: [],
  scores: [0, 0, 0, 0, 0, 0],
  multiplier: 1,
  selectionRevision: 0,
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
    console.warn("No s'ha pogut reproduir el so:", error);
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
      throw new Error("Format dels taulers no vàlid");
    }
    state.panels = panels;
    $("preset").replaceChildren(new Option("Tria una pista", ""));
    panels.forEach((panel, index) => {
      $("preset").add(new Option(`${index + 1}. ${panel.pista}`, String(index)));
    });
    $("preset").disabled = false;
    $("load").disabled = false;
    $("random-panel").disabled = false;
    $("panel-help").textContent = "La solució es manté oculta al tauler.";
  } catch (error) {
    console.error("No s'han pogut carregar els taulers:", error);
    $("preset").replaceChildren(new Option("No s'han pogut carregar els taulers", ""));
    $("panel-help").textContent = "Comprova paneles.json i torna a carregar la pàgina des d'un servidor web.";
    announce("No s'han pogut carregar els taulers.");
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
      tile.setAttribute("aria-label", revealed ? character : "lletra oculta");
      group.appendChild(tile);
    });
    index++;
    board.appendChild(group);
  });
  $("usedletters").textContent = state.used.length ? state.used.join("  ") : "Encara no hi ha lletres";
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
  if (selected === "") return announce("Selecciona un tauler abans de carregar-lo.");
  const panel = state.panels[Number(selected)];
  state.phrase = panel.panel.trim().toUpperCase().normalize("NFC");
  state.revealed = crearPanel(state.phrase);
  state.used = [];
  state.multiplier = 1;
  $("multiplier").textContent = "×1";
  stopTimer();
  setTimer(state.final ? 15 : 30);
  $("cat").textContent = panel.pista;
  try {
    localStorage.setItem("ruleta.panel", JSON.stringify({
      index: Number(selected),
      revision: `${Date.now()}-${state.selectionRevision++}`
    }));
  } catch (error) {
    console.warn("No s'ha pogut sincronitzar el tauler:", error);
    $("sync-help").textContent = "No s'ha pogut sincronitzar el tauler. Tria el mateix número a la vista de presentador.";
  }
  renderPanel();
  announce("Tauler preparat. A jugar!");
}

function selectRandomPanel() {
  if (!state.panels.length) return announce("No hi ha taulers disponibles.");
  $("preset").value = String(Math.floor(Math.random() * state.panels.length));
  startGame();
}

function reveal(event) {
  event.preventDefault();
  if (!state.phrase) return announce("Carrega un tauler abans de descobrir una lletra.");
  const value = $("letter").value.trim().toUpperCase().normalize("NFC");
  if (Array.from(value).length !== 1 || !/^[A-ZÇÑ]$/.test(normalizarLetra(value))) return announce("Introdueix una lletra vàlida.");
  const letter = normalizarLetra(value);
  if (state.used.includes(letter)) return announce(`La lletra ${letter} ja s'ha utilitzat.`);
  state.used.push(letter);
  $("letter").value = "";
  const matches = revelarLetra(state.phrase, state.revealed, letter);
  state.multiplier = multiplicadorConsonante(letter, matches, state.multiplier);
  $("multiplier").textContent = `×${state.multiplier}`;
  renderPanel();
  playTone(matches > 0);
  announce(matches ? `${letter}: ${matches} ${matches === 1 ? "aparició" : "aparicions"}.` : `La lletra ${letter} no és al tauler.`);
}

function solve() {
  if (!state.phrase) return announce("Carrega un tauler abans de resoldre'l.");
  state.revealed.fill(true);
  renderPanel();
  playTone(true);
  announce("Tauler resolt.");
}

function spinWheel() {
  const values = [25, 50, 75, 100, 200, 1000, "Fallida", "Perd el torn"];
  const result = values[Math.floor(Math.random() * values.length)];
  playTone(result !== "Fallida");
  announce(typeof result === "number" ? `La ruleta ha caigut en ${result} €.` :
    result === "Fallida" ? "Fallida. Ajusta el marcador del jugador manualment." : "Perd el torn.");
}

function startTimer() {
  stopTimer();
  const duration = state.final ? 15 : 30;
  const end = Date.now() + duration * 1000;
  setTimer(duration);
  announce(`Temps iniciat: ${duration} segons.`);
  state.countdown = setInterval(() => {
    setTimer(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
    if (state.timeLeft === 0) {
      stopTimer();
      announce("S'ha acabat el temps.");
    }
  }, 200);
}

function nextRound() {
  stopTimer();
  state.final = false;
  state.round++;
  setTimer(30);
  $("roundlabel").textContent = `Ronda ${state.round}`;
  announce("Nova ronda. Selecciona i carrega un tauler.");
}

function finalRound() {
  stopTimer();
  state.final = true;
  setTimer(15);
  $("roundlabel").textContent = "Gran final";
  announce("Gran final preparada. El temporitzador durarà 15 segons.");
}

function createScores() {
  const scores = $("scores");
  for (let index = 0; index < 6; index++) {
    const block = document.createElement("div");
    block.className = `score score-${index + 1}`;
    const label = document.createElement("label");
    label.textContent = `Jugador ${index + 1}`;
    label.htmlFor = `player-${index}`;
    const name = document.createElement("input");
    name.id = label.htmlFor;
    name.value = `Jugador ${index + 1}`;
    name.maxLength = 30;
    const amount = document.createElement("output");
    amount.textContent = "0 €";
    amount.setAttribute("aria-label", `Puntuació del jugador ${index + 1}`);
    const controls = document.createElement("div");
    controls.className = "score-actions";
    [25, 50, 75, 100, 200, 1000].forEach((value) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `amount amount-${value}`;
      button.textContent = `+${value}`;
      button.setAttribute("aria-label", `Suma ${value} euros multiplicats al jugador ${index + 1}`);
      button.addEventListener("click", () => {
        const gained = value * state.multiplier;
        state.scores[index] = sumarImporte(state.scores[index], value, state.multiplier);
        amount.textContent = `${state.scores[index]} €`;
        announce(`Jugador ${index + 1}: +${gained} € (${value} × ${state.multiplier}).`);
      });
      controls.appendChild(button);
    });
    const actions = document.createElement("div");
    actions.className = "score-adjustments";
    [
      { label: "Vocal −50 €", name: "Compra una vocal", update: comprarVocal },
      { label: "Fallida", name: "Aplica una fallida", update: () => 0 }
    ].forEach(({ label: text, name: actionName, update }) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.setAttribute("aria-label", `${actionName} al jugador ${index + 1}`);
      button.addEventListener("click", () => {
        const score = update(state.scores[index]);
        if (score === null) return announce(`El jugador ${index + 1} necessita 50 € per comprar una vocal.`);
        state.scores[index] = score;
        amount.textContent = `${score} €`;
        announce(`${actionName}: jugador ${index + 1}, ${score} €.`);
      });
      actions.appendChild(button);
    });
    block.append(label, name, amount, controls, actions);
    scores.appendChild(block);
  }
}

function updatePlayerCount() {
  const count = Number($("player-count").value);
  const scores = $("scores");
  scores.style.setProperty("--player-count", count);
  scores.dataset.players = String(count);
  Array.from(scores.children).forEach((score, index) => {
    score.hidden = index >= count;
  });
}

document.addEventListener("DOMContentLoaded", () => {
  createScores();
  updatePlayerCount();
  loadPanels();
  $("load").addEventListener("click", startGame);
  $("random-panel").addEventListener("click", selectRandomPanel);
  $("player-count").addEventListener("change", updatePlayerCount);
  $("letter-form").addEventListener("submit", reveal);
  $("solve").addEventListener("click", solve);
  $("spin").addEventListener("click", spinWheel);
  $("start-timer").addEventListener("click", startTimer);
  $("next-round").addEventListener("click", nextRound);
  $("final-round").addEventListener("click", finalRound);
});
