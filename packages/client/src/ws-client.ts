import { io, Socket } from "socket.io-client";
import { ChangePasswordResult, ClientToServerEvents, LoginResult, ServerToClientEvents } from "@adventure/shared";

const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? "http://localhost:3001";

export type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socket: GameSocket | undefined;

export function connect(): GameSocket {
  if (!socket) {
    socket = io(SERVER_URL, { autoConnect: true });
  } else if (!socket.connected) {
    socket.connect();
  }
  return socket;
}

export function login(username: string, password: string, force = false): Promise<LoginResult> {
  return new Promise((resolve) => {
    connect().emit("login", { username, password, force }, (result: LoginResult) => resolve(result));
  });
}

export function sendCommand(text: string): void {
  socket?.emit("command", text);
}

export function logout(): void {
  socket?.disconnect();
}

export function changePassword(
  username: string,
  currentPassword: string,
  newPassword: string,
): Promise<ChangePasswordResult> {
  return new Promise((resolve) => {
    connect().emit(
      "changePassword",
      { username, currentPassword, newPassword },
      (result: ChangePasswordResult) => resolve(result),
    );
  });
}
