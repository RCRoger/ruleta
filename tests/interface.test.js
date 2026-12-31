"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

function setup() {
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
  const context = vm.createContext({ document, Math: math, console, clearInterval });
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
  assert.equal(cards[4].children[2].textContent, "100 €");
  elements.get("player-count").value = "3";
  vm.runInContext("updatePlayerCount()", context);
  assert.equal(cards[4].hidden, true);
  elements.get("player-count").value = "6";
  vm.runInContext("updatePlayerCount()", context);
  assert.equal(cards[4].hidden, false);
  assert.equal(names.value, "Núria");
  assert.equal(cards[4].children[2].textContent, "100 €");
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
