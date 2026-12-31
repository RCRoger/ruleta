"use strict";

const state = {
  panels: [],
  panelIndex: null,
  phrase: "",
  revealed: [],
  used: [],
  scores: [0, 0, 0, 0, 0, 0],
  globalScores: [0, 0, 0, 0, 0, 0],
  solved: false,
  multiplier: 1,
  selectionRevision: 0,
  round: 1,
  final: false,
  countdown: null,
  timeLeft: 30
};

const $ = (id) => document.getElementById(id);
const announce = (message) => { $("result").textContent = message; };
const scoreCards = [];
const gameStorageKey = "ruleta.partida.v1";
let storageReady = false;

function storageWarning(message, error) {
  console.warn(message, error);
  $("storage-help").textContent = message;
}

function saveGame() {
  if (!storageReady) return;
  const saved = {
    version: 1, panelIndex: state.panelIndex, phrase: state.phrase,
    revealed: state.revealed, used: state.used, scores: state.scores,
    globalScores: state.globalScores, solved: state.solved,
    multiplier: state.multiplier, round: state.round, final: state.final,
    timeLeft: state.timeLeft, playerCount: Number($("player-count").value),
    names: scoreCards.map(({ name }) => name.value)
  };
  try {
    localStorage.setItem(gameStorageKey, JSON.stringify(saved));
    $("storage-help").textContent = "";
  } catch (error) {
    storageWarning("No s'ha pogut desar la partida en aquest navegador.", error);
  }
}

function syncPresenter(index) {
  try {
    if (index === null) localStorage.removeItem("ruleta.panel");
    else localStorage.setItem("ruleta.panel", JSON.stringify({
      index, revision: `${Date.now()}-${state.selectionRevision++}`
    }));
  } catch (error) {
    console.warn("No s'ha pogut sincronitzar el tauler:", error);
    $("sync-help").textContent = "No s'ha pogut sincronitzar el tauler. Tria el mateix número a la vista de presentador.";
  }
}

function restoreGame() {
  let saved;
  try {
    const raw = localStorage.getItem(gameStorageKey);
    if (raw === null) {
      storageReady = true;
      return;
    }
    saved = JSON.parse(raw);
    const amounts = (values) => Array.isArray(values) && values.length === 6 &&
      values.every((value) => Number.isSafeInteger(value) && value >= 0);
    const indexValid = saved && (saved.panelIndex === null ||
      (Number.isInteger(saved.panelIndex) && saved.panelIndex >= 0 && saved.panelIndex < state.panels.length));
    const phrase = indexValid && saved.panelIndex !== null
      ? state.panels[saved.panelIndex].panel.trim().toUpperCase().normalize("NFC") : "";
    if (!saved || saved.version !== 1 || !indexValid || saved.phrase !== phrase ||
        !Array.isArray(saved.revealed) || saved.revealed.length !== Array.from(phrase).length ||
        !saved.revealed.every((value) => typeof value === "boolean") ||
        !Array.isArray(saved.used) || !saved.used.every((value) => typeof value === "string" && Array.from(value).length === 1) ||
        !amounts(saved.scores) || !amounts(saved.globalScores) ||
        typeof saved.solved !== "boolean" || (saved.solved && (!phrase || !saved.revealed.every(Boolean))) ||
        !Number.isSafeInteger(saved.multiplier) || saved.multiplier < 1 ||
        !Number.isSafeInteger(saved.round) || saved.round < 1 || typeof saved.final !== "boolean" ||
        !Number.isInteger(saved.timeLeft) || saved.timeLeft < 0 || saved.timeLeft > 30 ||
        !Number.isInteger(saved.playerCount) || saved.playerCount < 1 || saved.playerCount > 6 ||
        !Array.isArray(saved.names) || saved.names.length !== 6 ||
        !saved.names.every((name) => typeof name === "string" && name.length <= 30)) {
      throw new Error("Dades de partida incompatibles o incompletes");
    }
  } catch (error) {
    storageWarning("No s'ha pogut recuperar la partida. Reinicia-la per començar-ne una de nova.", error);
    return;
  }
  Object.assign(state, {
    panelIndex: saved.panelIndex, phrase: saved.phrase, revealed: saved.revealed,
    used: saved.used, scores: saved.scores, globalScores: saved.globalScores,
    solved: saved.solved, multiplier: saved.multiplier, round: saved.round,
    final: saved.final, timeLeft: saved.timeLeft
  });
  scoreCards.forEach(({ name }, index) => { name.value = saved.names[index]; });
  $("player-count").value = String(saved.playerCount);
  $("preset").value = saved.panelIndex === null ? "" : String(saved.panelIndex);
  $("cat").textContent = saved.panelIndex === null ? "Tria un tauler per començar" : state.panels[saved.panelIndex].pista;
  $("multiplier").textContent = `×${state.multiplier}`;
  $("roundlabel").textContent = state.final ? "Gran final" : `Ronda ${state.round}`;
  setTimer(state.timeLeft);
  updatePlayerCount();
  if (state.phrase) renderPanel();
  renderScores();
  syncPresenter(saved.panelIndex);
  storageReady = true;
  announce("Partida recuperada. El temporitzador està aturat.");
}

function renderScores() {
  scoreCards.forEach(({ amount, total, buttons, solveButton }, index) => {
    amount.textContent = `Tauler: ${state.scores[index]} €`;
    total.textContent = `Global: ${state.globalScores[index]} €`;
    buttons.forEach((button) => { button.disabled = state.solved; });
    solveButton.disabled = state.solved || !state.phrase;
  });
}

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
    restoreGame();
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
  state.panelIndex = Number(selected);
  state.phrase = panel.panel.trim().toUpperCase().normalize("NFC");
  state.revealed = crearPanel(state.phrase);
  state.used = [];
  state.scores.fill(0);
  state.solved = false;
  state.multiplier = 1;
  $("multiplier").textContent = "×1";
  stopTimer();
  setTimer(state.final ? 15 : 30);
  $("cat").textContent = panel.pista;
  syncPresenter(state.panelIndex);
  renderPanel();
  renderScores();
  saveGame();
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
  if (state.solved) return announce("Aquest tauler ja està resolt.");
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
  saveGame();
  playTone(matches > 0);
  announce(matches ? `${letter}: ${matches} ${matches === 1 ? "aparició" : "aparicions"}.` : `La lletra ${letter} no és al tauler.`);
}

function solve(index) {
  if (!state.phrase) return announce("Carrega un tauler abans de resoldre'l.");
  if (state.solved) return announce("Aquest tauler ja està resolt.");
  if (!Number.isInteger(index) || index < 0 || index >= state.scores.length) return;
  state.globalScores[index] += state.scores[index];
  state.solved = true;
  stopTimer();
  state.revealed.fill(true);
  renderPanel();
  renderScores();
  saveGame();
  playTone(true);
  announce(`Jugador ${index + 1} ha resolt el tauler i suma ${state.scores[index]} € al global.`);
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
  if (state.timeLeft === 0) setTimer(duration);
  const end = Date.now() + state.timeLeft * 1000;
  announce(`Temps iniciat: ${state.timeLeft} segons.`);
  saveGame();
  state.countdown = setInterval(() => {
    const remaining = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    if (remaining !== state.timeLeft) {
      setTimer(remaining);
      saveGame();
    }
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
  saveGame();
  announce("Nova ronda. Selecciona i carrega un tauler.");
}

function finalRound() {
  stopTimer();
  state.final = true;
  setTimer(15);
  $("roundlabel").textContent = "Gran final";
  saveGame();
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
    name.addEventListener("input", saveGame);
    const amount = document.createElement("output");
    amount.textContent = "0 €";
    amount.setAttribute("aria-label", `Puntuació del jugador ${index + 1}`);
    const controls = document.createElement("div");
    controls.className = "score-actions";
    const buttons = [];
    [25, 50, 75, 100, 200, 1000].forEach((value) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `amount amount-${value}`;
      button.textContent = `+${value}`;
      button.setAttribute("aria-label", `Suma ${value} euros multiplicats al jugador ${index + 1}`);
      button.addEventListener("click", () => {
        if (state.solved) return;
        const gained = value * state.multiplier;
        state.scores[index] = sumarImporte(state.scores[index], value, state.multiplier);
        renderScores();
        saveGame();
        announce(`Jugador ${index + 1}: +${gained} € (${value} × ${state.multiplier}).`);
      });
      controls.appendChild(button);
      buttons.push(button);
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
        if (state.solved) return;
        const score = update(state.scores[index]);
        if (score === null) return announce(`El jugador ${index + 1} necessita 50 € per comprar una vocal.`);
        state.scores[index] = score;
        renderScores();
        saveGame();
        announce(`${actionName}: jugador ${index + 1}, ${score} €.`);
      });
      actions.appendChild(button);
      buttons.push(button);
    });
    const total = document.createElement("output");
    total.setAttribute("aria-label", `Puntuació global del jugador ${index + 1}`);
    const solveButton = document.createElement("button");
    solveButton.type = "button";
    solveButton.className = "score-solve";
    solveButton.textContent = "Ha resolt";
    solveButton.setAttribute("aria-label", `El jugador ${index + 1} ha resolt el tauler`);
    solveButton.addEventListener("click", () => solve(index));
    block.append(label, name, amount, controls, actions, total, solveButton);
    scores.appendChild(block);
    scoreCards.push({ name, amount, total, buttons, solveButton });
  }
  renderScores();
}

function updatePlayerCount() {
  const count = Number($("player-count").value);
  const scores = $("scores");
  scores.style.setProperty("--player-count", count);
  scores.dataset.players = String(count);
  Array.from(scores.children).forEach((score, index) => {
    score.hidden = index >= count;
  });
  saveGame();
}

function resetGame() {
  if (!window.confirm("Vols reiniciar la partida i esborrar totes les puntuacions?")) return;
  stopTimer();
  Object.assign(state, {
    panelIndex: null, phrase: "", revealed: [], used: [], scores: [0, 0, 0, 0, 0, 0],
    globalScores: [0, 0, 0, 0, 0, 0], solved: false, multiplier: 1, round: 1, final: false
  });
  $("preset").value = "";
  $("cat").textContent = "Tria un tauler per començar";
  const empty = document.createElement("p");
  empty.className = "board-empty";
  empty.textContent = "La propera frase t'espera aquí.";
  $("panel").replaceChildren(empty);
  $("usedletters").textContent = "Encara no hi ha lletres";
  $("roundlabel").textContent = "Ronda 1";
  $("multiplier").textContent = "×1";
  setTimer(30);
  renderScores();
  syncPresenter(null);
  storageReady = true;
  saveGame();
  announce("Partida reiniciada.");
}

document.addEventListener("DOMContentLoaded", () => {
  createScores();
  updatePlayerCount();
  loadPanels();
  $("load").addEventListener("click", startGame);
  $("random-panel").addEventListener("click", selectRandomPanel);
  $("player-count").addEventListener("change", updatePlayerCount);
  $("letter-form").addEventListener("submit", reveal);
  $("spin").addEventListener("click", spinWheel);
  $("start-timer").addEventListener("click", startTimer);
  $("next-round").addEventListener("click", nextRound);
  $("final-round").addEventListener("click", finalRound);
  $("reset-game").addEventListener("click", resetGame);
});
