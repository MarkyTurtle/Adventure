import { LoginResult, StatePayload } from "@adventure/shared";
import { changePassword, connect, login, logout, sendCommand } from "./ws-client";
import { appendLine, clearOutput } from "./ui/terminal";
import { clearSidebar, renderSheet, renderState } from "./ui/sidebar";

const loginScreen = document.getElementById("login-screen") as HTMLDivElement;
const gameScreen = document.getElementById("game-screen") as HTMLDivElement;
const loginForm = document.getElementById("login-form") as HTMLFormElement;
const loginError = document.getElementById("login-error") as HTMLParagraphElement;
const forceLoginButton = document.getElementById("force-login-button") as HTMLButtonElement;
const usernameInput = document.getElementById("username") as HTMLInputElement;
const passwordInput = document.getElementById("password") as HTMLInputElement;
const commandForm = document.getElementById("command-form") as HTMLFormElement;
const commandInput = document.getElementById("command-input") as HTMLInputElement;
const logoutButton = document.getElementById("logout-button") as HTMLButtonElement;

const showChangePasswordLink = document.getElementById("show-change-password") as HTMLAnchorElement;
const changePasswordForm = document.getElementById("change-password-form") as HTMLFormElement;
const cancelChangePasswordButton = document.getElementById("cancel-change-password") as HTMLButtonElement;
const cpUsernameInput = document.getElementById("cp-username") as HTMLInputElement;
const cpCurrentPasswordInput = document.getElementById("cp-current-password") as HTMLInputElement;
const cpNewPasswordInput = document.getElementById("cp-new-password") as HTMLInputElement;
const changePasswordError = document.getElementById("change-password-error") as HTMLParagraphElement;
const changePasswordSuccess = document.getElementById("change-password-success") as HTMLParagraphElement;

const showChangePasswordIngameButton = document.getElementById("show-change-password-ingame") as HTMLButtonElement;
const changePasswordIngameForm = document.getElementById("change-password-ingame-form") as HTMLFormElement;
const cancelChangePasswordIngameButton = document.getElementById("cancel-change-password-ingame") as HTMLButtonElement;
const cp2CurrentPasswordInput = document.getElementById("cp2-current-password") as HTMLInputElement;
const cp2NewPasswordInput = document.getElementById("cp2-new-password") as HTMLInputElement;
const changePasswordIngameError = document.getElementById("change-password-ingame-error") as HTMLParagraphElement;

function describeRoom(state: StatePayload): string {
  const lines = [state.room.name, state.room.description];
  if (state.itemsHere.length > 0) {
    lines.push(`You see: ${state.itemsHere.map((item) => item.label).join(", ")}.`);
  }
  if (state.playersHere.length > 0) {
    lines.push(`Also here: ${state.playersHere.join(", ")}.`);
  }
  if (state.room.exits.length > 0) {
    lines.push(`Exits: ${state.room.exits.join(", ")}.`);
  } else {
    lines.push("There are no obvious exits.");
  }
  return lines.join("\n");
}

let socketBound = false;
let loggingOut = false;

// Open the connection as soon as the login screen loads, rather than waiting for form submit —
// hides the handshake latency behind the time the user spends typing credentials instead of
// stacking it in front of the first room description.
bindSocketListeners();

function bindSocketListeners(): void {
  if (socketBound) return;
  socketBound = true;
  const socket = connect();

  socket.on("output", (text) => appendLine(text));
  socket.on("event", (text) => appendLine(text, "event"));
  socket.on("error", (text) => appendLine(text, "error"));
  socket.on("state", (state) => {
    renderState(state);
    appendLine(describeRoom(state), "meta");
  });
  socket.on("sheet", (sheet) => renderSheet(sheet));
  socket.on("connect_error", (err) => {
    if (!gameScreen.classList.contains("hidden")) return;
    loginError.textContent = `Could not reach server: ${err.message}`;
  });
  socket.on("disconnect", () => {
    if (loggingOut) {
      loggingOut = false;
      return;
    }
    appendLine("Connection lost. Refresh to reconnect.", "error");
  });
}

async function submitChangePassword(
  username: string,
  currentPassword: string,
  newPassword: string,
  errorEl: HTMLElement,
  onSuccess: () => void,
): Promise<void> {
  errorEl.textContent = "";
  if (newPassword.length < 4) {
    errorEl.textContent = "New password must be at least 4 characters.";
    return;
  }

  const result = await changePassword(username, currentPassword, newPassword);
  if (!result.ok) {
    errorEl.textContent = result.message ?? "Could not change password.";
    return;
  }
  onSuccess();
}

function resetChangePasswordScreens(): void {
  changePasswordForm.classList.add("hidden");
  loginForm.classList.remove("hidden");
  cpCurrentPasswordInput.value = "";
  cpNewPasswordInput.value = "";
  changePasswordError.textContent = "";
  changePasswordSuccess.textContent = "";

  changePasswordIngameForm.classList.add("hidden");
  cp2CurrentPasswordInput.value = "";
  cp2NewPasswordInput.value = "";
  changePasswordIngameError.textContent = "";
}

function enterGame(): void {
  forceLoginButton.classList.add("hidden");
  loginScreen.classList.add("hidden");
  gameScreen.classList.remove("hidden");
  commandInput.focus();
}

async function attemptLogin(force: boolean): Promise<void> {
  loginError.textContent = "";

  const result: LoginResult = await login(usernameInput.value.trim(), passwordInput.value, force);
  if (!result.ok) {
    loginError.textContent = result.message ?? "Login failed.";
    forceLoginButton.classList.toggle("hidden", !result.alreadyConnected);
    return;
  }

  enterGame();
}

loginForm.addEventListener("submit", (evt) => {
  evt.preventDefault();
  void attemptLogin(false);
});

forceLoginButton.addEventListener("click", () => {
  void attemptLogin(true);
});

showChangePasswordLink.addEventListener("click", (evt) => {
  evt.preventDefault();
  loginForm.classList.add("hidden");
  changePasswordForm.classList.remove("hidden");
  changePasswordError.textContent = "";
  changePasswordSuccess.textContent = "";
  cpUsernameInput.value = usernameInput.value;
});

cancelChangePasswordButton.addEventListener("click", () => {
  changePasswordForm.classList.add("hidden");
  loginForm.classList.remove("hidden");
});

changePasswordForm.addEventListener("submit", (evt) => {
  evt.preventDefault();
  void submitChangePassword(
    cpUsernameInput.value.trim(),
    cpCurrentPasswordInput.value,
    cpNewPasswordInput.value,
    changePasswordError,
    () => {
      changePasswordSuccess.textContent = "Password changed. You can log in now.";
      cpCurrentPasswordInput.value = "";
      cpNewPasswordInput.value = "";
    },
  );
});

showChangePasswordIngameButton.addEventListener("click", () => {
  changePasswordIngameForm.classList.toggle("hidden");
  changePasswordIngameError.textContent = "";
});

cancelChangePasswordIngameButton.addEventListener("click", () => {
  changePasswordIngameForm.classList.add("hidden");
  cp2CurrentPasswordInput.value = "";
  cp2NewPasswordInput.value = "";
  changePasswordIngameError.textContent = "";
});

changePasswordIngameForm.addEventListener("submit", (evt) => {
  evt.preventDefault();
  void submitChangePassword(
    usernameInput.value.trim(),
    cp2CurrentPasswordInput.value,
    cp2NewPasswordInput.value,
    changePasswordIngameError,
    () => {
      // The server also pushes an "output" confirmation to the terminal, so nothing extra here.
      changePasswordIngameForm.classList.add("hidden");
      cp2CurrentPasswordInput.value = "";
      cp2NewPasswordInput.value = "";
    },
  );
});

logoutButton.addEventListener("click", () => {
  loggingOut = true;
  logout();
  gameScreen.classList.add("hidden");
  loginScreen.classList.remove("hidden");
  passwordInput.value = "";
  loginError.textContent = "";
  forceLoginButton.classList.add("hidden");
  resetChangePasswordScreens();
  clearOutput();
  clearSidebar();
  usernameInput.focus();
  // Re-open the connection immediately so the next login isn't stuck waiting on a fresh handshake.
  connect();
});

commandForm.addEventListener("submit", (evt) => {
  evt.preventDefault();
  const text = commandInput.value.trim();
  if (!text) return;
  appendLine(`> ${text}`, "meta");
  sendCommand(text);
  commandInput.value = "";
});
