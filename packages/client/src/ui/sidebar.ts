import { SheetPayload, StatePayload } from "@adventure/shared";

const roomName = document.getElementById("room-name") as HTMLHeadingElement;
const playersHere = document.getElementById("players-here") as HTMLParagraphElement;
const attributesList = document.getElementById("attributes") as HTMLDListElement;
const skillsList = document.getElementById("skills") as HTMLDListElement;
const inventoryList = document.getElementById("inventory") as HTMLUListElement;

export function renderState(state: StatePayload): void {
  roomName.textContent = state.room.name;
  playersHere.textContent =
    state.playersHere.length > 0 ? `Also here: ${state.playersHere.join(", ")}` : "You're alone here.";
}

function renderStatBlock(el: HTMLDListElement, values: Record<string, number>): void {
  el.innerHTML = "";
  for (const [name, value] of Object.entries(values)) {
    const dt = document.createElement("dt");
    dt.textContent = name.replace(/([A-Z])/g, " $1");
    const dd = document.createElement("dd");
    dd.textContent = String(value);
    el.append(dt, dd);
  }
}

export function renderSheet(sheet: SheetPayload): void {
  renderStatBlock(attributesList, sheet.attributes);
  renderStatBlock(skillsList, sheet.skills);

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
  attributesList.innerHTML = "";
  skillsList.innerHTML = "";
  inventoryList.innerHTML = "";
}
