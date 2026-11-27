import Constants from "expo-constants";
import * as ReactNative from "react-native";

const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, string | undefined>;

const API_BASE_URL = extra.apiBaseUrl ?? process.env.EXPO_PUBLIC_API_BASE_URL ?? "";

/**
 * URL de base de l'API.
 * - Web en local : l'API tourne sur le port 3000 du même hôte.
 * - Sinon : EXPO_PUBLIC_API_BASE_URL.
 */
export function getApiBaseUrl(): string {
  if (ReactNative.Platform.OS === "web" && typeof window !== "undefined") {
    const { protocol, hostname } = window.location;
    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return `${protocol}//${hostname}:3000`;
    }
  }

  if (API_BASE_URL) {
    return API_BASE_URL.replace(/\/$/, "");
  }

  return "";
}
