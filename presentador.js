"use strict";

const preset = document.getElementById("presenter-preset");
const status = document.getElementById("presenter-status");
let panels = [];

function showPanel(index, automatic) {
  if (!Number.isInteger(index) || index < 0 || index >= panels.length) return;
  preset.value = String(index);
  document.getElementById("presenter-category").textContent = panels[index].pista;
  document.getElementById("presenter-answer").textContent = panels[index].panel;
  status.textContent = automatic ? `Tauler ${index + 1} sincronitzat amb el joc.` : `Tauler ${index + 1} seleccionat manualment.`;
}

function syncPanel(value) {
  if (!value) {
    preset.value = "";
    document.getElementById("presenter-category").textContent = "Encara no s'ha triat cap tauler";
    document.getElementById("presenter-answer").textContent = "Selecciona un tauler per veure'n la solució.";
    status.textContent = "Tria un tauler o carrega'l des del joc.";
    return;
  }
  try {
    const saved = JSON.parse(value);
    if (!saved || !Number.isInteger(saved.index) || saved.index < 0 || saved.index >= panels.length) {
      status.textContent = "No s'ha pogut sincronitzar el tauler. Tria'l manualment.";
      return;
    }
    showPanel(saved.index, true);
  } catch (error) {
    console.warn("No s'ha pogut llegir el tauler sincronitzat:", error);
    status.textContent = "No s'ha pogut sincronitzar el tauler. Tria'l manualment.";
  }
}

async function loadPanels() {
  try {
    const response = await fetch("paneles.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data) || !data.length ||
        data.some((panel) => !panel || typeof panel.pista !== "string" ||
          !panel.pista.trim() || typeof panel.panel !== "string" || !panel.panel.trim())) {
      throw new Error("Format dels taulers no vàlid");
    }
    panels = data;
    preset.replaceChildren(new Option("Tria una pista", ""));
    panels.forEach((panel, index) => preset.add(new Option(`${index + 1}. ${panel.pista}`, String(index))));
    preset.disabled = false;
    status.textContent = "Tria un tauler o carrega'l des del joc.";
    window.addEventListener("storage", (event) => {
      if (event.key === "ruleta.panel") syncPanel(event.newValue);
    });
    try {
      syncPanel(localStorage.getItem("ruleta.panel"));
    } catch (error) {
      console.warn("No s'ha pogut accedir a la sincronització:", error);
      status.textContent = "La sincronització no està disponible. Tria el tauler manualment.";
    }
  } catch (error) {
    console.error("No s'han pogut carregar els taulers:", error);
    preset.replaceChildren(new Option("No s'han pogut carregar els taulers", ""));
    status.textContent = "Comprova paneles.json i torna a carregar la pàgina des d'un servidor web.";
  }
}

preset.addEventListener("change", () => {
  if (preset.value !== "") showPanel(Number(preset.value), false);
  else {
    document.getElementById("presenter-category").textContent = "Encara no s'ha triat cap tauler";
    document.getElementById("presenter-answer").textContent = "Selecciona un tauler per veure'n la solució.";
    status.textContent = "Tria un tauler o carrega'l des del joc.";
  }
});
loadPanels();
