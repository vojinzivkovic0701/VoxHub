import { router } from "expo-router";
import { Platform } from "react-native";
import { io } from "socket.io-client";

export const API = (
  process.env.EXPO_PUBLIC_API_URL || "https://voxhub.onrender.com"
).replace(/\/$/, "");

export type Session = {
  token: string;
  user: { id: string; email: string; name: string; roles: string[] };
};

// Na telefonu sesija živi samo u memoriji. Na webu je u sessionStorage, pa
// preživi osvežavanje stranice, a nestaje kad se kartica zatvori.
const KEY = "voxhub-session";
const storage =
  Platform.OS === "web" && typeof sessionStorage !== "undefined"
    ? sessionStorage
    : null;

const readStored = (): Session | null => {
  try {
    return JSON.parse(storage?.getItem(KEY) || "null");
  } catch {
    return null;
  }
};

let session: Session | null = readStored();

// Jedna veza za celu aplikaciju; server je prihvata samo uz važeći token.
export const socket = io(API, {
  transports: ["websocket"],
  autoConnect: false,
  auth: (send) => send({ token: session?.token }),
});
if (session) socket.connect();

export const getSession = () => session;

export function setSession(next: Session) {
  session = next;
  storage?.setItem(KEY, JSON.stringify(next));
  socket.disconnect().connect();
}

export function clearSession() {
  session = null;
  storage?.removeItem(KEY);
  socket.disconnect();
}

// fetch ka VoxHub serveru sa tokenom prijavljenog korisnika
export async function apiFetch(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (session) headers.set("Authorization", `Bearer ${session.token}`);

  const response = await fetch(`${API}${path}`, { ...init, headers });
  if (response.status === 401 && path !== "/login") {
    clearSession();
    router.replace("/");
    throw new Error("Sesija je istekla, prijavi se ponovo");
  }
  return response;
}
