import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export interface StudentLeaveNote {
  id: number;
  student_id: number;
  user_id: number;
  school_id: number;
  type: "Sakit" | "Cuti";
  start_date: string;
  end_date: string;
  reason: string;
  mc_text: string | null;
  status: "pending" | "approved" | "rejected";
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

function schoolApi() {
  return (
    process.env["SKOWLA_API_URL"] ??
    "https://dev-api.skowla.com/api"
  ).replace(/\/+$/, "");
}

// Retrieve leave notes
export const getLeaveNotes = createServerFn({
  method: "POST",
})
  .inputValidator((data) =>
    z.object({
      token: z.string().min(1).max(4000),
      childId: z.string().min(1).max(100),
    }).parse(data)
  )
  .handler(async ({ data }): Promise<{
    ok: boolean;
    notes: StudentLeaveNote[];
    error?: string;
  }> => {
    try {
      const response = await fetch(
        `${schoolApi()}/ewallet/leave-notes?child_id=${encodeURIComponent(data.childId)}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${data.token}`,
            Accept: "application/json",
          },
          cache: "no-store",
          signal: AbortSignal.timeout(35000),
        }
      );

      const json = await response.json();

      if (!response.ok || json.success !== true) {
        return {
          ok: false,
          notes: [],
          error: json.message ?? "Unable to retrieve leave notes.",
        };
      }

      return {
        ok: true,
        notes: json.leave_notes?.data ?? [],
      };
    } catch {
      return {
        ok: false,
        notes: [],
        error: "Unable to connect to Skowla.",
      };
    }
  });

// Submit leave note
export const submitLeaveNote = createServerFn({
  method: "POST",
})
  .inputValidator((data) =>
    z.object({
      token: z.string().min(1).max(4000),
      childId: z.string().min(1).max(100),
      type: z.enum(["Sakit", "Cuti"]),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      reason: z.string().trim().min(1).max(2000),
      mcText: z.string().max(10000).nullable(),
    }).parse(data)
  )
  .handler(async ({ data }): Promise<{
    ok: boolean;
    note?: StudentLeaveNote;
    error?: string;
  }> => {
    try {
      const response = await fetch(
        `${schoolApi()}/ewallet/leave-notes`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${data.token}`,
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            child_id: data.childId,
            type: data.type,
            start_date: data.startDate,
            end_date: data.endDate,
            reason: data.reason,
            mc_text: data.mcText,
          }),
          cache: "no-store",
          signal: AbortSignal.timeout(35000),
        }
      );

      const json = await response.json();

      if (!response.ok || json.success !== true) {
        return {
          ok: false,
          error: json.message ?? "Unable to submit leave note.",
        };
      }

      return {
        ok: true,
        note: json.leave_note,
      };
    } catch {
      return {
        ok: false,
        error: "Unable to confirm submission. Check your leave history before retrying.",
      };
    }
  });