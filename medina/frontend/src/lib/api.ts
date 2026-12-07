import { ApiEnvelope } from "./types";

const RAW_API_URL =
  process.env.NEXT_PUBLIC_API_URL?.trim() || "http://localhost:5000/api";

export const API_URL = RAW_API_URL.replace(/\/+$/, "");

export class ApiError extends Error {
  public readonly status: number;
  public readonly details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

function messageDepuisPayload(payload: unknown, defaut: string): string {
  if (payload && typeof payload === "object") {
    const message = (payload as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
    const error = (payload as { error?: unknown }).error;
    if (typeof error === "string" && error.trim()) return error;
    if (error && typeof error === "object") {
      const nested = (error as { message?: unknown }).message;
      if (typeof nested === "string" && nested.trim()) return nested;
    }
  }
  return defaut;
}

async function request<T>(
  path: string,
  init?: RequestInit
): Promise<ApiEnvelope<T>> {
  const url = path.startsWith("http") ? path : `${API_URL}${path.startsWith("/") ? path : `/${path}`}`;

  let response: Response;
  try {
    const methode = (init?.method ?? "GET").toUpperCase();
    response = await fetch(url, {
      ...init,
      cache: "no-store",
      // Le cookie de session HTTP-only est envoyé automatiquement (jamais lu en JS).
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        // En-tête anti-CSRF exigé par l'API pour toute écriture.
        ...(methode !== "GET" && methode !== "HEAD" ? { "X-Medina-CSRF": "1" } : {}),
        ...(init?.headers ?? {})
      }
    });
  } catch (erreur) {
    if ((erreur as Error).name === "AbortError") throw erreur;
    throw new ApiError(
      "Impossible de joindre l’API MEDINA. Vérifiez que le backend est démarré sur le port 5000.",
      0
    );
  }

  const texte = await response.text();
  let payload: unknown = null;
  if (texte) {
    try {
      payload = JSON.parse(texte);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const details = payload && typeof payload === "object" ? (payload as { details?: { code?: string } }).details : undefined;
    // Mot de passe initial : l'API refuse tout tant qu'il n'a pas été changé.
    if (response.status === 403 && details?.code === "PASSWORD_CHANGE_REQUIRED" && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("medina:password-change-required"));
    }
    if (response.status === 401 && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("medina:unauthorized"));
    }
    throw new ApiError(
      messageDepuisPayload(payload, `Erreur HTTP ${response.status}`),
      response.status,
      payload && typeof payload === "object"
        ? (payload as { details?: unknown }).details
        : undefined
    );
  }

  if (!payload || typeof payload !== "object") {
    throw new ApiError("Réponse API illisible.", response.status);
  }

  return payload as ApiEnvelope<T>;
}

export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<ApiEnvelope<T>> {
  return request<T>(path, { method: "GET", signal });
}

export async function apiPost<T>(
  path: string,
  body: unknown,
  signal?: AbortSignal
): Promise<ApiEnvelope<T>> {
  return request<T>(path, {
    method: "POST",
    body: JSON.stringify(body),
    signal
  });
}

export async function apiPatch<T>(path: string, body: unknown): Promise<ApiEnvelope<T>> {
  return request<T>(path, { method: "PATCH", body: JSON.stringify(body) });
}

export async function apiPut<T>(path: string, body: unknown): Promise<ApiEnvelope<T>> {
  return request<T>(path, { method: "PUT", body: JSON.stringify(body) });
}

export async function apiDelete<T>(path: string): Promise<ApiEnvelope<T>> {
  return request<T>(path, { method: "DELETE" });
}

/** Message lisible pour une erreur d'API (y compris les détails de validation Zod). */
export function messageErreur(erreur: unknown, defaut = "Une erreur est survenue."): string {
  if (erreur instanceof ApiError) {
    const champs = (erreur.details as { champs?: Array<{ chemin: string; message: string }> } | undefined)?.champs;
    if (champs?.length) return `${erreur.message} : ${champs.map((c) => `${c.chemin || "champ"} — ${c.message}`).join(" ; ")}`;
    return erreur.message;
  }
  return defaut;
}

export function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(params)) {
    if (valeur === undefined || valeur === null || valeur === "") continue;
    search.set(cle, String(valeur));
  }
  const texte = search.toString();
  return texte ? `?${texte}` : "";
}
