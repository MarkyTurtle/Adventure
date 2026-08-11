import { Server, Socket } from "socket.io";
import { ClientToServerEvents, ServerToClientEvents } from "@adventure/shared";
import { dispatchCommand } from "../engine/commands";
import { OutputChannel } from "../engine/channel";
import { World } from "../engine/world";
import { saveCharacter } from "../persistence/db";
import { authenticate, changePassword } from "./auth";

type GameServer = Server<ClientToServerEvents, ServerToClientEvents>;
type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

function buildChannel(io: GameServer, world: World): OutputChannel {
  const channel: OutputChannel = {
    output(username, text) {
      const session = world.players.get(username);
      if (session) io.to(session.socketId).emit("output", text);
    },
    broadcast(roomId, text, excludeUsername) {
      for (const [username, session] of world.players) {
        if (username === excludeUsername) continue;
        if (session.sheet.location === roomId) io.to(session.socketId).emit("event", text);
      }
    },
    sendState(username) {
      const session = world.players.get(username);
      if (session) io.to(session.socketId).emit("state", world.buildStateFor(username));
    },
    sendSheet(username) {
      const session = world.players.get(username);
      if (session) io.to(session.socketId).emit("sheet", world.buildSheetFor(username));
    },
    moveRoom(username, fromRoomId, toRoomId) {
      const session = world.players.get(username);
      if (!session) return;
      const socket = io.sockets.sockets.get(session.socketId);
      socket?.leave(fromRoomId);
      socket?.join(toRoomId);
    },
    disconnectUser(username) {
      const session = world.players.get(username);
      if (!session) return false;
      const socket = io.sockets.sockets.get(session.socketId);
      if (socket) {
        // Triggers the socket's own "disconnect" handler below, which does the usual cleanup.
        socket.disconnect(true);
      } else {
        // No live socket for this session (e.g. it was orphaned by an unclean disconnect) —
        // clean up the stuck state directly.
        saveCharacter(session.sheet);
        channel.broadcast(session.sheet.location, `${username} vanishes into the dark.`, username);
        world.players.delete(username);
      }
      return true;
    },
  };
  return channel;
}

export function registerConnectionHandlers(io: GameServer, world: World): void {
  const channel = buildChannel(io, world);

  io.on("connection", (socket: GameSocket) => {
    let boundUsername: string | undefined;

    socket.on("login", (payload, callback) => {
      if (boundUsername) {
        callback({ ok: false, message: "Already logged in on this connection." });
        return;
      }

      const result = authenticate(payload.username, payload.password);
      if (!result.ok || !result.sheet) {
        callback({ ok: false, message: result.message ?? "Login failed." });
        return;
      }

      const username = result.sheet.username;
      if (world.players.has(username)) {
        // Admins are never allowed to be locked out by a stuck/duplicate session. Regular users
        // can clear their own stuck session too, but only by explicitly opting in (force: true)
        // — proving the password alone (which already happened above) isn't consent to kick a
        // session that might still be in active use elsewhere.
        if (!result.isAdmin && !payload.force) {
          callback({
            ok: false,
            message: "That character is already connected elsewhere.",
            alreadyConnected: true,
          });
          return;
        }
        channel.output(username, "Logged in from another connection. Disconnecting the previous session.");
        channel.disconnectUser(username);
      }

      boundUsername = username;
      world.players.set(username, { sheet: result.sheet, socketId: socket.id, isAdmin: !!result.isAdmin });
      socket.join(result.sheet.location);
      callback({ ok: true });

      channel.output(username, `Welcome, ${username}. Type "help" for a list of commands.`);
      channel.sendState(username);
      channel.sendSheet(username);
      channel.broadcast(result.sheet.location, `${username} appears.`, username);
    });

    socket.on("command", (text) => {
      if (!boundUsername) {
        socket.emit("error", "You must log in first.");
        return;
      }
      if (typeof text !== "string") {
        socket.emit("error", "Malformed command.");
        return;
      }
      try {
        dispatchCommand(text, world, boundUsername, channel);
      } catch (err) {
        console.error(`Error handling command from ${boundUsername}: ${text}`, err);
        channel.output(boundUsername, "Something went wrong processing that command. Please try again.");
      }
    });

    socket.on("changePassword", (payload, callback) => {
      // An authenticated connection can only ever change its own password — the username field
      // is only consulted when there's no bound session yet (the login-screen flow).
      const targetUsername = boundUsername ?? payload.username?.trim();
      if (!targetUsername) {
        callback({ ok: false, message: "Username is required." });
        return;
      }

      const result = changePassword(targetUsername, payload.currentPassword, payload.newPassword);
      callback(result);
      if (result.ok && boundUsername) {
        channel.output(boundUsername, "Password changed.");
      }
    });

    socket.on("disconnect", () => {
      if (!boundUsername) return;
      const session = world.players.get(boundUsername);
      // Only clean up if the map entry still belongs to this socket — a newer login (e.g. an
      // admin auto-kicking a stuck duplicate session of their own) may already have replaced it.
      if (session && session.socketId === socket.id) {
        saveCharacter(session.sheet);
        channel.broadcast(session.sheet.location, `${boundUsername} vanishes into the dark.`, boundUsername);
        world.players.delete(boundUsername);
      }
    });
  });
}
