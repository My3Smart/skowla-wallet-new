import { useCallback, useEffect, useRef, useState } from "react";

import {
  getWalletNotifications,
  getWalletUnreadCount,
  markWalletNotificationRead,
  markAllWalletNotificationsRead,
  type WalletNotification,
} from "@/lib/notification.functions";

function getToken(): string | null {
  if (typeof window === "undefined") return null;

  return localStorage.getItem("cbsAccessToken");
}

export function useWalletNotifications(isOpen: boolean) {
  const [notifications, setNotifications] = useState<WalletNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshing = useRef(false);
  const mutating = useRef(false);

  // Retrieve notifications and unread count.
  const refresh = useCallback(async (includeList = false) => {
    const token = getToken();

    if (!token) {
      setNotifications([]);
      setUnreadCount(0);
      setError(null);
      return;
    }

    if (refreshing.current || mutating.current) return;

    refreshing.current = true;

    if (includeList) setLoading(true);

    try {
      const countResult = await getWalletUnreadCount({
        data: { token },
      });

      if (getToken() !== token) return;

      if (countResult.ok) {
        setUnreadCount(countResult.unreadCount);
        setError(null);
      } else {
        setError(countResult.error ?? "Unable to retrieve unread count.");
      }

      if (includeList) {
        const listResult = await getWalletNotifications({
          data: { token },
        });

        if (getToken() !== token) return;

        if (listResult.ok) {
          setNotifications(listResult.notifications);
        } else {
          setError(listResult.error ?? "Unable to retrieve notifications.");
        }
      }
    } catch (err) {
      console.error("[Notifications] Refresh failed:", err);

      if (getToken() === token) {
        setError("Unable to retrieve notifications.");
      }
    } finally {
      refreshing.current = false;
      setLoading(false);
    }
  }, []);

  // Check for new notifications every 10 seconds.
  useEffect(() => {
    void refresh(isOpen);

    const interval = window.setInterval(() => {
      void refresh(isOpen);
    }, 10000);

    const onFocus = () => {
      void refresh(isOpen);
    };

    window.addEventListener("focus", onFocus);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [isOpen, refresh]);

  // Mark a single notification as read.
  const markAsRead = useCallback(async (id: number) => {
    const token = getToken();

    if (!token || mutating.current || refreshing.current) return;

    mutating.current = true;
    setUpdating(true);

    try {
      const result = await markWalletNotificationRead({
        data: { token, id },
      });

      if (getToken() !== token) return;

      if (!result.ok) {
        setError(result.error ?? "Unable to mark notification as read.");
        return;
      }

      setNotifications((previous) =>
        previous.map((notification) =>
          notification.id === id
            ? {
                ...notification,
                read_at: notification.read_at ?? new Date().toISOString(),
              }
            : notification,
        ),
      );

      setError(null);
    } catch (err) {
      console.error("[Notifications] Mark read failed:", err);
      setError("Unable to mark notification as read.");
    } finally {
      mutating.current = false;
      setUpdating(false);
      await refresh(true);
    }
  }, [refresh]);

  // Mark all notifications as read.
  const markAllAsRead = useCallback(async () => {
    const token = getToken();

    if (!token || mutating.current || refreshing.current) return;

    mutating.current = true;
    setUpdating(true);

    try {
      const result = await markAllWalletNotificationsRead({
        data: { token },
      });

      if (getToken() !== token) return;

      if (!result.ok) {
        setError(result.error ?? "Unable to mark notifications as read.");
        return;
      }

      const readAt = new Date().toISOString();

      setNotifications((previous) =>
        previous.map((notification) => ({
          ...notification,
          read_at: notification.read_at ?? readAt,
        })),
      );

      setUnreadCount(0);
      setError(null);
    } catch (err) {
      console.error("[Notifications] Mark all read failed:", err);
      setError("Unable to mark notifications as read.");
    } finally {
      mutating.current = false;
      setUpdating(false);
      await refresh(true);
    }
  }, [refresh]);

  return {
    notifications,
    unreadCount,
    loading,
    updating,
    error,
    refresh,
    markAsRead,
    markAllAsRead,
  };
}