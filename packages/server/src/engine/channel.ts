/**
 * Everything a command handler needs to talk back to players, without depending on socket.io
 * directly. Implemented in src/session/connection.ts.
 */
export interface OutputChannel {
  /** Private narration in response to the acting player's own command. */
  output(username: string, text: string): void;
  /** Broadcast narration to everyone currently in a room (e.g. another player's action). */
  broadcast(roomId: string, text: string, excludeUsername?: string): void;
  /** Send a fresh room snapshot to a player. */
  sendState(username: string): void;
  /** Send a fresh character sheet snapshot to a player. */
  sendSheet(username: string): void;
  /** Move a player's live connection between cave-room broadcast groups. */
  moveRoom(username: string, fromRoomId: string, toRoomId: string): void;
  /** Force-disconnect a player's live connection (admin use), clearing a stuck "already
   * connected elsewhere" session. Returns false if the player wasn't connected. */
  disconnectUser(username: string): boolean;
}
