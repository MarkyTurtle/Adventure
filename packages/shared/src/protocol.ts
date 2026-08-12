import { Attributes, ItemSummary, RoomView, Skills, StatusEffect } from "./game-types";

export interface LoginPayload {
  username: string;
  password: string;
  /** If true and the credentials are valid, forcibly disconnects any existing session for this
   * account instead of rejecting the login — lets a user kick their own stuck session. */
  force?: boolean;
}

export interface LoginResult {
  ok: boolean;
  message?: string;
  /** True when login failed specifically because the account is already connected elsewhere —
   * lets the client offer a "log out the other session" retry (with force: true). */
  alreadyConnected?: boolean;
}

export interface StatePayload {
  room: RoomView;
  itemsHere: ItemSummary[];
  playersHere: string[];
}

export interface SheetPayload {
  /** Effective attributes — base values plus any active status-effect modifiers. */
  attributes: Attributes;
  skills: Skills;
  inventory: ItemSummary[];
  health: number;
  maxHealth: number;
  statusEffects: StatusEffect[];
}

export interface ChangePasswordPayload {
  /** Only used when the connection isn't already logged in (login screen). An authenticated
   * connection always changes its own account, regardless of what's sent here. */
  username: string;
  currentPassword: string;
  newPassword: string;
}

export interface ChangePasswordResult {
  ok: boolean;
  message?: string;
}

/** Events the client emits to the server. */
export interface ClientToServerEvents {
  login: (payload: LoginPayload, callback: (result: LoginResult) => void) => void;
  command: (text: string) => void;
  changePassword: (payload: ChangePasswordPayload, callback: (result: ChangePasswordResult) => void) => void;
}

/** Events the server emits to a given client. */
export interface ServerToClientEvents {
  /** Private narration in response to the player's own command. */
  output: (text: string) => void;
  /** Broadcast narration visible to everyone in the room (e.g. another player's action). */
  event: (text: string) => void;
  /** Full room snapshot, sent after movement or on request. */
  state: (payload: StatePayload) => void;
  /** Character sheet snapshot, sent after attribute/skill/inventory changes. */
  sheet: (payload: SheetPayload) => void;
  error: (text: string) => void;
}
