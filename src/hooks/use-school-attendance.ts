import { useEffect, useState } from "react";

import {
  getSchoolAttendance,
  type SchoolAttendance,
} from "@/lib/attendance.functions";

interface AttendanceState {
  childId: string;
  attendance: SchoolAttendance | null;
  loading: boolean;
  error: string | null;
}

export function useSchoolAttendance(childId: string) {
  const [state, setState] = useState<AttendanceState>({
    childId: "",
    attendance: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    let active = true;
    let fetching = false;

    setState({
      childId,
      attendance: null,
      loading: Boolean(childId),
      error: null,
    });

    if (!childId) return;

    async function refresh() {
      if (!active || fetching) return;

      const token = localStorage.getItem("cbsAccessToken");

      if (!token) {
        setState({
          childId,
          attendance: null,
          loading: false,
          error: "Please log in to view attendance.",
        });

        return;
      }

      fetching = true;

      try {
        const result = await getSchoolAttendance({
          data: {
            token,
            childId,
          },
        });

        if (!active) return;

        if (localStorage.getItem("cbsAccessToken") !== token) {
          setState({
            childId,
            attendance: null,
            loading: false,
            error: "Session changed. Please refresh.",
          });

          return;
        }

        if (result.ok && result.attendance) {
          setState({
            childId,
            attendance: result.attendance,
            loading: false,
            error: null,
          });
        } else {
          setState({
            childId,
            attendance: null,
            loading: false,
            error: result.error ?? "Unable to retrieve attendance.",
          });
        }
      } catch (error) {
        console.error("[Attendance] Refresh failed:", error);

        if (active) {
          setState({
            childId,
            attendance: null,
            loading: false,
            error: "Unable to retrieve attendance.",
          });
        }
      } finally {
        fetching = false;
      }
    }

    // Retrieve attendance immediately.
    void refresh();

    // Automatically refresh every 10 seconds.
    const interval = window.setInterval(() => {
      void refresh();
    }, 10000);

    // Refresh when the parent returns to the wallet.
    const onFocus = () => {
      void refresh();
    };

    window.addEventListener("focus", onFocus);

    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [childId]);

  // Prevent the previous child's attendance from appearing
  // when the parent selects another child.
  if (state.childId !== childId) {
    return {
      attendance: null,
      loading: Boolean(childId),
      error: null,
    };
  }

  return {
    attendance: state.attendance,
    loading: state.loading,
    error: state.error,
  };
}