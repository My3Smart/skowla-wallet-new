import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export interface WalletNotification {
  id: number;
  user_id: number;
  student_id: number | null;
  record_id: number | null;
  type: string;
  title: string;
  message: string;
  read_at: string | null;
  created_at: string;
  updated_at: string;
}

interface NotificationListResult {
  ok: boolean;
  notifications: WalletNotification[];
  error?: string;
}

interface UnreadCountResult {
  ok: boolean;
  unreadCount: number;
  error?: string;
}

interface NotificationActionResult {
  ok: boolean;
  error?: string;
}

function notificationBase() {
  return (
    process.env["SKOWLA_API_URL"] ??
    "https://dev-api.skowla.com/api"
  ).replace(/\/+$/, "");
}

async function notificationRequest(
  token: string,
  path: string = "",
  method: "GET" | "PATCH" = "GET",
) {
  return fetch(
    `${notificationBase()}/ewallet/notifications${path}`,
    {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    },
  );
}

/* ---------- Get notifications ---------- */

export const getWalletNotifications = createServerFn({
  method: "POST",
})
  .inputValidator((d) =>
    z.object({
      token: z.string().min(1).max(4000),
    }).parse(d),
  )
  .handler(async ({ data }): Promise<NotificationListResult> => {
    try {
      const response = await notificationRequest(data.token);

      if (!response.ok) {
        return {
          ok: false,
          notifications: [],
          error: `Notification API returned ${response.status}`,
        };
      }

      const json = await response.json();

      return {
        ok: json.success === true,
        notifications: Array.isArray(json.notifications?.data)
          ? json.notifications.data
          : [],
      };
    } catch (error) {
      console.error("[Notifications] Fetch failed:", error);

      return {
        ok: false,
        notifications: [],
        error: "Unable to retrieve notifications.",
      };
    }
  });

/* ---------- Get unread count ---------- */

export const getWalletUnreadCount = createServerFn({
  method: "POST",
})
  .inputValidator((d) =>
    z.object({
      token: z.string().min(1).max(4000),
    }).parse(d),
  )
  .handler(async ({ data }): Promise<UnreadCountResult> => {
    try {
      const response = await notificationRequest(
        data.token,
        "/unread-count",
      );

      if (!response.ok) {
        return {
          ok: false,
          unreadCount: 0,
          error: `Notification API returned ${response.status}`,
        };
      }

      const json = await response.json();

      return {
        ok: json.success === true,
        unreadCount: Number(json.unread_count ?? 0),
      };
    } catch (error) {
      console.error("[Notifications] Unread count failed:", error);

      return {
        ok: false,
        unreadCount: 0,
        error: "Unable to retrieve unread count.",
      };
    }
  });

/* ---------- Mark one notification as read ---------- */

export const markWalletNotificationRead = createServerFn({
  method: "POST",
})
  .inputValidator((d) =>
    z.object({
      token: z.string().min(1).max(4000),
      id: z.number().int().positive(),
    }).parse(d),
  )
  .handler(async ({ data }): Promise<NotificationActionResult> => {
    try {
      const response = await notificationRequest(
        data.token,
        `/${data.id}/read`,
        "PATCH",
      );

      const json = await response.json().catch(() => null);

      return {
        ok: response.ok && json?.success === true,
        error: response.ok && json?.success === true
          ? undefined
          : "Unable to mark notification as read.",
      };
    } catch (error) {
      console.error("[Notifications] Mark read failed:", error);

      return {
        ok: false,
        error: "Unable to mark notification as read.",
      };
    }
  });

/* ---------- Mark all notifications as read ---------- */

export const markAllWalletNotificationsRead = createServerFn({
  method: "POST",
})
  .inputValidator((d) =>
    z.object({
      token: z.string().min(1).max(4000),
    }).parse(d),
  )
  .handler(async ({ data }): Promise<NotificationActionResult> => {
    try {
      const response = await notificationRequest(
        data.token,
        "/read-all",
        "PATCH",
      );

      const json = await response.json().catch(() => null);

      return {
        ok: response.ok && json?.success === true,
        error: response.ok && json?.success === true
          ? undefined
          : "Unable to mark all notifications as read.",
      };
    } catch (error) {
      console.error("[Notifications] Mark all read failed:", error);

      return {
        ok: false,
        error: "Unable to mark all notifications as read.",
      };
    }
  });