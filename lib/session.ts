import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

// Jeton de session Ikiashop (client ou vendeur). SecureStore sur mobile, localStorage sur le web.
const KEY = "ikiashop_session_token";
let current: string | null = null;
let loaded = false;

export function getToken() {
  return current;
}

export async function loadToken() {
  if (loaded) return current;
  try {
    current = Platform.OS === "web"
      ? (typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null)
      : await SecureStore.getItemAsync(KEY);
  } catch {
    current = null;
  }
  loaded = true;
  return current;
}

export async function setToken(token: string | null) {
  current = token;
  loaded = true;
  try {
    if (Platform.OS === "web") {
      if (typeof localStorage === "undefined") return;
      if (token) localStorage.setItem(KEY, token); else localStorage.removeItem(KEY);
    } else if (token) {
      await SecureStore.setItemAsync(KEY, token);
    } else {
      await SecureStore.deleteItemAsync(KEY);
    }
  } catch {
    // Le jeton reste en mémoire pour cette session même si le stockage échoue.
  }
}
