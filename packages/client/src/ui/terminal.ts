type LineKind = "output" | "event" | "error" | "meta";

const output = document.getElementById("output") as HTMLDivElement;

export function appendLine(text: string, kind: LineKind = "output"): void {
  const line = document.createElement("div");
  if (kind !== "output") line.classList.add(`line-${kind}`);
  line.textContent = text;
  output.appendChild(line);
  output.scrollTop = output.scrollHeight;
}

export function clearOutput(): void {
  output.innerHTML = "";
}
