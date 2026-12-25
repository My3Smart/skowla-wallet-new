import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export interface SchoolAttendance {
  student_id: number;
  student_name: string;
  date: string;
  card_registered: boolean;
  checked_in: boolean;
  record_id: number | null;
  check_in_at: string | null;
  check_in_time: string | null;
  last_seen_at: string | null;
  last_seen_time: string | null;
  latest_record_id: number | null;
  scan_type: string | null;
  status: "attend" | "late" | "absent" | null;
}

interface SchoolAttendanceResult {
  ok: boolean;
  attendance: SchoolAttendance | null;
  error?: string;
}

export const getSchoolAttendance = createServerFn({
  method: "POST",
})
  .inputValidator((d) =>
    z.object({
      token: z.string().min(1).max(4000),
      childId: z.string().min(1).max(100),
    }).parse(d),
  )
  .handler(async ({ data }): Promise<SchoolAttendanceResult> => {
    const baseUrl = (
      process.env["SKOWLA_API_URL"] ??
      "https://dev-api.skowla.com/api"
    ).replace(/\/+$/, "");

    try {
      const response = await fetch(
        `${baseUrl}/ewallet/attendance/today?child_id=${encodeURIComponent(data.childId)}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${data.token}`,
            Accept: "application/json",
          },
          cache: "no-store",
          signal: AbortSignal.timeout(35000),
        },
      );

      if (!response.ok) {
        return {
          ok: false,
          attendance: null,
          error: `Attendance API returned ${response.status}`,
        };
      }

      const json = await response.json();

      if (json.success !== true || !json.attendance) {
        return {
          ok: false,
          attendance: null,
          error: "Invalid attendance response.",
        };
      }

      return {
        ok: true,
        attendance: json.attendance,
      };
    } catch (error) {
      console.error("[Attendance] Fetch failed:", error);

      return {
        ok: false,
        attendance: null,
        error: "Unable to retrieve attendance.",
      };
    }
  });