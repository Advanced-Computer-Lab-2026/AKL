import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { listRequests, getDetail, act } from "../api";
import type { Detail, HoursRequest } from "../types";
export function useExtraHours() {
  const { token, user } = useAuth();
  const [rows, setRows] = useState<HoursRequest[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [query, setQuery] = useState("page=1");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [total, setTotal] = useState(0);
  const reload = useCallback(async () => {
    const result = await listRequests(token, query);
    setRows(result.items);
    setTotal(result.meta.total);
  }, [token, query]);
  useEffect(() => {
    let active = true;
    listRequests(token, query)
      .then((result) => {
        if (active) {
          setRows(result.items);
          setTotal(result.meta.total);
        }
      })
      .catch((err) => {
        if (active) setError(String(err.message));
      });
    return () => {
      active = false;
    };
  }, [token, query]);
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await work();
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  };
  const select = (id: string) =>
    run(async () => setDetail(await getDetail(token, id)));
  const action = (path: string, body?: unknown) =>
    run(async () => {
      await act(token, path, body);
      if (detail) setDetail(await getDetail(token, detail.request._id));
    });
  return {
    token,
    user,
    rows,
    detail,
    setDetail,
    setQuery,
    error,
    busy,
    total,
    run,
    select,
    action,
  };
}
