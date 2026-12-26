"use client";

import { useCallback, useEffect, useState } from "react";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(BASE + path, { credentials: "include", ...init });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
  }
  const body = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    // Validation errors arrive as a list; everything else is a plain sentence.
    const detail = Array.isArray(body?.detail)
      ? body.detail.map((d: { loc: string[]; msg: string }) => `${d.loc.at(-1)}: ${d.msg}`).join(". ")
      : body?.detail;
    throw new ApiError(response.status, detail ?? "Something went wrong. Please try again.");
  }
  return body as T;
}

export const get = <T>(path: string) => request<T>(path);
export const post = <T>(path: string, body: unknown = {}) =>
  request<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

interface Result<T> {
  path: string;
  data?: T;
  error?: ApiError;
}

/** Load data for a path. Results for a path no longer shown are ignored. */
export function useApi<T>(path: string) {
  const [result, setResult] = useState<Result<T>>();
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    get<T>(path).then(
      (data) => active && setResult({ path, data }),
      (error) => active && setResult({ path, error }),
    );
    return () => {
      active = false;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const current = result?.path === path ? result : undefined;
  return { data: current?.data, error: current?.error, reload };
}
