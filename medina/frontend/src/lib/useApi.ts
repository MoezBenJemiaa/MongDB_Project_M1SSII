"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiGet, ApiError } from "@/lib/api";
import { Pagination } from "@/lib/types";

export interface QueryResult<T> {
  data: T | null;
  pagination: Pagination | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/**
 * Hook de lecture API avec annulation de requête, états loading/error
 * et fonction reload. `path = null` désactive la requête.
 */
export function useApi<T>(path: string | null): QueryResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const monted = useRef(true);

  useEffect(() => {
    monted.current = true;
    return () => {
      monted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!path) {
      setLoading(false);
      setData(null);
      setPagination(null);
      setError(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    apiGet<T>(path, controller.signal)
      .then((reponse) => {
        if (!monted.current) return;
        setData(reponse.data);
        setPagination(reponse.pagination ?? null);
      })
      .catch((erreur: unknown) => {
        if (!monted.current) return;
        if ((erreur as Error).name === "AbortError") return;
        setError(
          erreur instanceof ApiError
            ? erreur.message
            : "Une erreur inattendue est survenue lors du chargement."
        );
      })
      .finally(() => {
        if (!monted.current) return;
        setLoading(false);
      });

    return () => controller.abort();
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  return { data, pagination, loading, error, reload };
}
