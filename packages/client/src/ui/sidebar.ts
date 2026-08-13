import { attributeBand, SheetPayload, skillBand, StatePayload } from "@adventure/shared";

const roomName = document.getElementById("room-name") as HTMLHeadingElement;
const playersHere = document.getElementById("players-here") as HTMLParagraphElement;
const health = document.getElementById("health") as HTMLParagraphElement;
const statusEffectsList = document.getElementById("status-effects") as HTMLUListElement;
const attributesList = document.getElementById("attributes") as HTMLDListElement;
const skillsList = document.getElementById("skills") as HTMLDListElement;
const inventoryList = document.getElementById("inventory") as HTMLUListElement;

export function renderState(state: StatePayload): void {
  roomName.textContent = state.room.name;
  playersHere.textContent =
    state.playersHere.length > 0 ? `Also here: ${state.playersHere.join(", ")}` : "You're alone here.";
}

function renderStatBlock(
  el: HTMLDListElement,
  values: Record<string, number>,
  band?: (value: number) => string,
): void {
  el.innerHTML = "";
  for (const [name, value] of Object.entries(values)) {
    const dt = document.createElement("dt");
    dt.textContent = name.replace(/([A-Z])/g, " $1");
    const dd = document.createElement("dd");
    dd.textContent = band ? `${value} (${band(value)})` : String(value);
    el.append(dt, dd);
  }
}

export function renderSheet(sheet: SheetPayload): void {
  health.textContent = `${sheet.health} / ${sheet.maxHealth}`;

  statusEffectsList.innerHTML = "";
  for (const effect of sheet.statusEffects) {
    const li = document.createElement("li");
    const minutesLeft = Math.max(1, Math.round((effect.expiresAt - Date.now()) / 60_000));
    const sign = effect.amount >= 0 ? "+" : "";
    li.textContent = `${effect.label} (${effect.attribute} ${sign}${effect.amount}, ~${minutesLeft}m left)`;
    statusEffectsList.appendChild(li);
  }

  renderStatBlock(attributesList, sheet.attributes, attributeBand);
  renderStatBlock(skillsList, sheet.skills, skillBand);

  inventoryList.innerHTML = "";
  for (const item of sheet.inventory) {
    const li = document.createElement("li");
    li.textContent = item.label;
    inventoryList.appendChild(li);
  }
}

export function clearSidebar(): void {
  roomName.textContent = "—";
  playersHere.textContent = "";
  health.textContent = "";
  statusEffectsList.innerHTML = "";
  attributesList.innerHTML = "";
  skillsList.innerHTML = "";
  inventoryList.innerHTML = "";
}
