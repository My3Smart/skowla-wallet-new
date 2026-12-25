import { useCallback, useEffect, useState } from "react";

import {
  getLeaveNotes,
  type StudentLeaveNote,
} from "@/lib/leave-note.functions";

export function useLeaveNotes(childId: string) {
  const [state, setState] = useState<{
    childId: string;
    notes: StudentLeaveNote[];
    loading: boolean;
    error: string | null;
  }>({
    childId: "",
    notes: [],
    loading: true,
    error: null,
  });

  const [version, setVersion] = useState(0);

  const refresh = useCallback(() => {
    setVersion((previous) => previous + 1);
  }, []);

  useEffect(() => {
    let active = true;

    setState({
      childId,
      notes: [],
      loading: Boolean(childId),
      error: null,
    });

    if (!childId) return;

    async function loadNotes() {
      const token = localStorage.getItem("cbsAccessToken");

      if (!token) {
        setState({
          childId,
          notes: [],
          loading: false,
          error: "Please log in again.",
        });

        return;
      }

      try {
        const result = await getLeaveNotes({
          data: { token, childId },
        });

        if (
          !active ||
          localStorage.getItem("cbsAccessToken") !== token
        ) return;

        setState({
          childId,
          notes: result.ok ? result.notes : [],
          loading: false,
          error: result.ok
            ? null
            : result.error ?? "Unable to retrieve leave notes.",
        });
      } catch {
        if (!active) return;

        setState({
          childId,
          notes: [],
          loading: false,
          error: "Unable to retrieve leave notes.",
        });
      }
    }

    void loadNotes();

    return () => {
      active = false;
    };
  }, [childId, version]);

  return {
    notes: state.childId === childId ? state.notes : [],
    loading: state.childId !== childId || state.loading,
    error: state.childId === childId ? state.error : null,
    refresh,
  };
}