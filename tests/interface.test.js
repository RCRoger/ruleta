"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

function setup(storage = new Map()) {
  class Element {
    constructor() {
      this.children = [];
      this.events = {};
      this.value = "";
      this.hidden = false;
      this.dataset = {};
      this.style = { setProperty() {} };
    }
    appendChild(child) { this.children.push(child); }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = children; }
    setAttribute() {}
    addEventListener(name, callback) { this.events[name] = callback; }
  }
  const elements = new Map();
  const document = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, new Element());
      return elements.get(id);
    },
    createElement() { return new Element(); },
    addEventListener() {}
  };
  const math = Object.create(Math);
  math.random = () => 0.99;
  const localStorage = {
    getItem: (key) => storage.has(key) ? storage.get(key) : null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key)
  };
  const context = vm.createContext({ document, window: { confirm: () => true }, localStorage, Math: math, console, clearInterval });
  for (const file of ["game-logic.js", "ruleta_suerte_panel.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context);
  }
  document.getElementById("player-count");
  return { context, elements };
}

test("canviar el nombre de jugadors preserva els noms i les puntuacions ocultes", () => {
  const { context, elements } = setup();
  vm.runInContext("createScores()", context);
  const cards = elements.get("scores").children;
  assert.equal(cards.length, 6);
  const names = cards[4].children[1];
  names.value = "Núria";
  cards[4].children[3].children[3].events.click();
  assert.equal(cards[4].children[2].textContent, "Tauler: 100 €");
  elements.get("player-count").value = "3";
  vm.runInContext("updatePlayerCount()", context);
  assert.equal(cards[4].hidden, true);
  elements.get("player-count").value = "6";
  vm.runInContext("updatePlayerCount()", context);
  assert.equal(cards[4].hidden, false);
  assert.equal(names.value, "Núria");
  assert.equal(cards[4].children[2].textContent, "Tauler: 100 €");
});

test("el tauler aleatori selecciona un índex vàlid i el carrega", () => {
  const { context, elements } = setup();
  elements.set("preset", { value: "" });
  vm.runInContext("state.panels = [{}, {}, {}]; startGame = () => { globalThis.loaded = true; };", context);
  vm.runInContext("selectRandomPanel()", context);
  assert.equal(elements.get("preset").value, "2");
  assert.equal(context.loaded, true);
});

test("cada jugador només té les accions de comprar vocal i fallida", () => {
  const { context, elements } = setup();
  vm.runInContext("createScores()", context);
  const actions = elements.get("scores").children[0].children[4].children;
  assert.deepEqual(actions.map((button) => button.textContent), ["Vocal −50 €", "Fallida"]);
});

test("només el jugador que resol suma el seu saldo al global una vegada", () => {
  const { context } = setup();
  vm.runInContext("createScores(); state.phrase = 'RODA'; state.revealed = crearPanel(state.phrase); state.scores = [300, 200, 0, 0, 0, 0]; solve(1); solve(0);", context);
  assert.deepEqual(Array.from(vm.runInContext("state.globalScores", context)), [0, 200, 0, 0, 0, 0]);
  assert.deepEqual(Array.from(vm.runInContext("state.scores", context)), [300, 200, 0, 0, 0, 0]);
});

test("la partida resolta es recupera sense tornar a adjudicar el saldo", () => {
  const storage = new Map();
  const first = setup(storage);
  first.elements.get("player-count").value = "3";
  vm.runInContext("createScores(); state.panels = [{pista:'Pista', panel:'RODA'}]; restoreGame();", first.context);
  vm.runInContext("state.panelIndex = 0; state.phrase = 'RODA'; state.revealed = crearPanel(state.phrase); state.scores[1] = 200; solve(1);", first.context);
  const second = setup(storage);
  vm.runInContext("createScores(); state.panels = [{pista:'Pista', panel:'RODA'}]; restoreGame(); solve(1);", second.context);
  assert.equal(vm.runInContext("state.globalScores[1]", second.context), 200);
  assert.equal(vm.runInContext("state.solved", second.context), true);
  assert.equal(vm.runInContext("state.countdown", second.context), null);
});

test("carregar un nou tauler descarta els saldos però conserva els globals", () => {
  const { context, elements } = setup();
  elements.get("player-count").value = "6";
  vm.runInContext("$('preset').value = '0'", context);
  vm.runInContext("createScores(); state.panels = [{pista:'Pista', panel:'RODA'}]; restoreGame(); startGame();", context);
  vm.runInContext("state.scores[0] = 100; solve(0); startGame();", context);
  assert.equal(vm.runInContext("state.globalScores[0]", context), 100);
  assert.equal(vm.runInContext("state.scores[0]", context), 0);
  assert.equal(vm.runInContext("state.solved", context), false);
  vm.runInContext("state.scores[1] = 250; startGame();", context);
  assert.equal(vm.runInContext("state.scores[1]", context), 0);
  assert.equal(vm.runInContext("state.globalScores[0]", context), 100);
});

test("reiniciar conserva els noms i jugadors, i només actua amb confirmació", () => {
  const storage = new Map();
  const { context, elements } = setup(storage);
  elements.get("player-count").value = "6";
  vm.runInContext("createScores(); restoreGame();", context);
  elements.get("scores").children[4].children[1].value = "Núria";
  vm.runInContext("state.scores[4] = 50; state.globalScores[4] = 300; window.confirm = () => false; resetGame();", context);
  assert.equal(vm.runInContext("state.globalScores[4]", context), 300);
  vm.runInContext("window.confirm = () => true; resetGame();", context);
  assert.equal(vm.runInContext("state.globalScores[4]", context), 0);
  assert.equal(vm.runInContext("state.scores[4]", context), 0);
  const restored = setup(storage);
  vm.runInContext("createScores(); restoreGame();", restored.context);
  assert.equal(restored.elements.get("player-count").value, "6");
  assert.equal(restored.elements.get("scores").children[4].children[1].value, "Núria");
});

test("dades desades incompatibles no es sobreescriuen automàticament", () => {
  const storage = new Map([["ruleta.partida.v1", "invalid"]]);
  const { context, elements } = setup(storage);
  elements.get("player-count").value = "3";
  vm.runInContext("createScores(); restoreGame(); saveGame();", context);
  assert.equal(storage.get("ruleta.partida.v1"), "invalid");
  assert.match(elements.get("storage-help").textContent, /No s'ha pogut recuperar/);
});

test("es recuperen les lletres, el multiplicador, el temps i els jugadors ocults", () => {
  const storage = new Map();
  const first = setup(storage);
  first.elements.get("player-count").value = "6";
  vm.runInContext("createScores(); state.panels = [{pista:'Pista', panel:'RODA'}]; restoreGame(); $('preset').value = '0'; startGame();", first.context);
  first.elements.get("scores").children[4].children[1].value = "Núria";
  vm.runInContext("state.scores[4] = 125; state.used = ['R']; state.revealed[0] = true; state.multiplier = 3; state.round = 2; state.timeLeft = 12; $('player-count').value = '3'; updatePlayerCount();", first.context);
  const second = setup(storage);
  vm.runInContext("createScores(); state.panels = [{pista:'Pista', panel:'RODA'}]; restoreGame();", second.context);
  assert.equal(vm.runInContext("state.scores[4]", second.context), 125);
  assert.equal(vm.runInContext("state.multiplier", second.context), 3);
  assert.equal(vm.runInContext("state.timeLeft", second.context), 12);
  assert.equal(vm.runInContext("state.countdown", second.context), null);
  assert.equal(second.elements.get("usedletters").textContent, "R");
  assert.equal(second.elements.get("scores").children[4].hidden, true);
  assert.equal(second.elements.get("scores").children[4].children[1].value, "Núria");
});

test("es mostra un avís quan el navegador no pot desar la partida", () => {
  const { context, elements } = setup();
  elements.get("player-count").value = "3";
  vm.runInContext("createScores(); restoreGame(); localStorage.setItem = () => { throw new Error('Storage unavailable'); }; saveGame();", context);
  assert.match(elements.get("storage-help").textContent, /No s'ha pogut desar/);
});
