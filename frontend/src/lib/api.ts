/** PearlEcho API client. */

import type {
  AdminObjectList,
  AdminUserList,
  AuthResponse,
  Community,
  CreatedObject,
  CreatorKey,
  CreatorKeyRequest,
  CulturalObject,
  DeleteResponse,
  Derivative,
  Language,
  ObjectType,
  PaginatedObjects,
  Permission,
  Place,
  PublishCheck,
  RegisterPayload,
  ReviewerApplication,
  SearchResponse,
  User,
} from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api/v1";

const CSRF_COOKIE = "pearlecho_csrf";
const CSRF_HEADER = "X-CSRF-Token";
const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

let csrfTokenCache: string | null = null;

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${name}=`;
  for (const part of document.cookie.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return null;
}

export function rememberCsrfToken(token?: string | null) {
  csrfTokenCache = token || null;
}

async function getCsrfToken(): Promise<string | null> {
  const fromCookie = readCookie(CSRF_COOKIE);
  if (fromCookie) {
    csrfTokenCache = fromCookie;
    return fromCookie;
  }
  if (csrfTokenCache) return csrfTokenCache;
  try {
    const res = await fetch(`${API_BASE}/auth/csrf`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { csrf_token?: string };
    csrfTokenCache = data.csrf_token ?? null;
    return csrfTokenCache;
  } catch {
    return null;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const method = (init?.method ?? "GET").toUpperCase();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((init?.headers as Record<string, string> | undefined) ?? {}),
  };
  if (UNSAFE_METHODS.has(method)) {
    const csrf = await getCsrfToken();
    if (csrf) headers[CSRF_HEADER] = csrf;
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: "include",
    cache: "no-store",
  });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail ?? JSON.stringify(body);
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  /**
   * Build a playable media URL. Browser media requests (`<audio>`/`<video>`)
   * rely on the HttpOnly session cookie (sent with `crossOrigin="use-credentials"`
   * when the API is on another origin); no session token is placed in the URL.
   */
  mediaUrl: (objectId: string, assetId: string) =>
    `${API_BASE}/cultural-objects/${objectId}/media/${assetId}`,

  // Reference data
  languages: () => request<Language[]>("/languages"),
  communities: () => request<Community[]>("/communities"),
  places: () => request<Place[]>("/places"),

  // Auth
  auth: {
    register: async (payload: RegisterPayload) => {
      const data = await request<AuthResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      rememberCsrfToken(data.csrf_token);
      return data;
    },
    login: async (email: string, password: string) => {
      const data = await request<AuthResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      rememberCsrfToken(data.csrf_token);
      return data;
    },
    me: () => request<User>("/auth/me"),
    logout: async () => {
      try {
        return await request<{ ok: boolean }>("/auth/logout", {
          method: "POST",
        });
      } finally {
        rememberCsrfToken(null);
      }
    },
    myObjects: () => request<CulturalObject[]>("/auth/me/objects"),
    applyReviewer: (statement: string) =>
      request<ReviewerApplication>("/auth/apply-reviewer", {
        method: "POST",
        body: JSON.stringify({ statement }),
      }),
    listApplications: () => request<ReviewerApplication[]>("/auth/reviewer-applications"),
    decideApplication: (id: string, approve: boolean) =>
      request<ReviewerApplication>(`/auth/reviewer-applications/${id}/decide`, {
        method: "POST",
        body: JSON.stringify({ approve }),
      }),
  },

  // Cultural objects
  listObjects: (params: Record<string, string | number | undefined> = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined) as [string, string][]
    ).toString();
    return request<PaginatedObjects>(`/cultural-objects${qs ? `?${qs}` : ""}`);
  },
  getObject: (id: string) => request<CulturalObject>(`/cultural-objects/${id}`),
  updateObject: (
    id: string,
    payload: {
      title?: string;
      description?: string;
      original_language_id?: string;
      community_id?: string;
      place_id?: string;
    }
  ) =>
    request<CulturalObject>(`/cultural-objects/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  createObject: (payload: {
    object_type: ObjectType;
    title?: string;
    description?: string;
    original_language_id?: string;
    community_id?: string;
    place_id?: string;
  }) =>
    request<CreatedObject>("/cultural-objects", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  uploadMedia: async (objectId: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    const csrf = await getCsrfToken();
    const res = await fetch(`${API_BASE}/cultural-objects/${objectId}/media`, {
      method: "POST",
      body: form,
      credentials: "include",
      headers: csrf ? { [CSRF_HEADER]: csrf } : undefined,
    });
    if (!res.ok) {
      let detail = `Upload failed (${res.status})`;
      try {
        const body = await res.json();
        if (body?.detail) detail = body.detail;
      } catch {
        /* ignore */
      }
      throw new Error(detail);
    }
    return res.json();
  },
  setPermissions: (
    objectId: string,
    payload: Partial<Record<string, boolean>>,
    creatorKey?: string
  ) =>
    request<Permission>(`/cultural-objects/${objectId}/permissions`, {
      method: "PUT",
      body: JSON.stringify(payload),
      ...(creatorKey ? { headers: { "X-Creator-Key": creatorKey } } : {}),
    }),
  createTranscription: (
    objectId: string,
    payload: { text: string; language_id?: string; verification_status?: string }
  ) =>
    request(`/cultural-objects/${objectId}/transcriptions`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createTranslation: (
    objectId: string,
    payload: { text: string; source_language_id?: string; target_language_id?: string }
  ) =>
    request(`/cultural-objects/${objectId}/translations`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createConsent: (objectId: string, payload: { consenting_party: string; consent_type: string }) =>
    request(`/cultural-objects/${objectId}/consents`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createDerivative: (
    objectId: string,
    payload: { derivative_type: string; title?: string; content?: string; model_name?: string }
  ) =>
    request<Derivative>(`/cultural-objects/${objectId}/derivatives`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  setStatus: (objectId: string, status: string) =>
    request(`/cultural-objects/${objectId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  publish: (objectId: string) =>
    request<CulturalObject>(`/cultural-objects/${objectId}/publish`, { method: "POST" }),
  publishCheck: (objectId: string) =>
    request<PublishCheck>(
      `/cultural-objects/${objectId}/publish-check`
    ),
  deleteObject: (objectId: string) =>
    request<{ ok: boolean; detail: string; object_code?: string }>(`/cultural-objects/${objectId}`, {
      method: "DELETE",
    }),

  // Creator-key recovery
  requestCreatorKey: (objectId: string) =>
    request<CreatorKeyRequest>("/creator-keys/requests", {
      method: "POST",
      body: JSON.stringify({ object_id: objectId }),
    }),
  myKeyRequests: () => request<CreatorKeyRequest[]>("/creator-keys/requests"),

  // Admin console
  admin: {
    users: () => request<AdminUserList>("/admin/users"),
    objects: (params: Record<string, string | number | undefined> = {}) => {
      const qs = new URLSearchParams(
        Object.entries(params).filter(([, v]) => v !== undefined) as [string, string][]
      ).toString();
      return request<AdminObjectList>(`/admin/objects${qs ? `?${qs}` : ""}`);
    },
    deleteObject: (id: string) =>
      request<DeleteResponse>(`/admin/objects/${id}`, { method: "DELETE" }),
    creatorKeys: () => request<CreatorKey[]>("/admin/creator-keys"),
    keyRequests: () => request<CreatorKeyRequest[]>("/admin/creator-key-requests"),
    issueKey: (id: string) =>
      request<CreatorKeyRequest>(`/admin/creator-key-requests/${id}/issue`, {
        method: "POST",
      }),
    declineKey: (id: string) =>
      request<CreatorKeyRequest>(`/admin/creator-key-requests/${id}/decline`, {
        method: "POST",
      }),
  },

  // Search
  search: (q: string) => request<SearchResponse>(`/search?q=${encodeURIComponent(q)}`),
};