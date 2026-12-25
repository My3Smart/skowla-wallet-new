import { useLanguage } from "@/hooks/use-language";
import { localizeNode } from "@/lib/i18n";
import { LanguageToggle } from "@/components/skowla/LanguageToggle";
import { Link } from "@tanstack/react-router";
import { Bell, LogOut, Menu, Moon, Sun, School, CheckCheck, Loader2, } from "lucide-react";
import { useState } from "react";
import { useLogout } from "@/components/skowla/AppShell";
import { CapLogo } from "@/components/skowla/Brand";
import { IconButton } from "@/components/skowla/PageHeader";
import { PersonAvatar } from "@/components/skowla/PersonAvatar";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { fmtDateTime } from "@/lib/format";
import { useParentProfile } from "@/hooks/use-parent-profile";
import { actions, rm, useAppState } from "@/lib/store";
import { useWalletNotifications } from "@/hooks/use-wallet-notifications";

export function ParentHeader({ subtitle, menu = false }: { subtitle?: string; menu?: boolean }) {
  const { t: tr } = useLanguage();
  const [notifOpen, setNotifOpen] = useState(false);
  const [acctOpen, setAcctOpen] = useState(false);

  const { children, walletBalance, settings } = useAppState();

  const logout = useLogout();
  const me = useParentProfile();

  const {
    notifications,
    unreadCount,
    loading,
    updating,
    error,
    refresh,
    markAsRead,
    markAllAsRead,
  } = useWalletNotifications(notifOpen);

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center gap-2.5 bg-background/85 px-4 py-3 backdrop-blur-md md:px-8">
        {localizeNode(
          menu ? (
            <IconButton
              label={tr("Open menu")}
              onClick={() => setAcctOpen(true)}
              className="-ml-1.5"
            >
              <Menu className="size-5" />
            </IconButton>
          ) : (
            <CapLogo />
          ),
          tr,
        )}
        <div className="min-w-0 leading-tight">
          <p className="text-base font-extrabold text-foreground">{tr("Skowla")}</p>
          {localizeNode(
            subtitle && (
              <p className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                {localizeNode(subtitle, tr)}
              </p>
            ),
            tr,
          )}
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <IconButton
            label={`${tr("Notifications")} (${unreadCount})`}
            onClick={() => setNotifOpen(true)}
          >
            <Bell className="size-5" />

            {unreadCount > 0 && (
              <span
                className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white ring-2 ring-background"
              >
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </IconButton>
          <button type="button" aria-label={tr("Account")} onClick={() => setAcctOpen(true)}>
            <PersonAvatar name={me.name} photo={me.photo} className="size-9" />
          </button>
        </div>
      </header>

      <Sheet open={notifOpen} onOpenChange={setNotifOpen}>
        <SheetContent
          side="right"
          className="flex h-full w-[22rem] max-w-full flex-col gap-0 p-0"
        >
          <SheetHeader className="shrink-0 border-b border-border p-5 pr-12">
            <SheetTitle>{tr("Notifikasi")}</SheetTitle>

            <div className="flex items-center justify-between gap-2 pt-2">
              <p className="text-xs text-muted-foreground">
                {unreadCount} {tr("unread notifications")}
              </p>

              {unreadCount > 0 && (
                <button
                  type="button"
                  disabled={updating || loading}
                  onClick={() => void markAllAsRead()}
                  className="flex items-center gap-1 text-xs font-semibold text-primary hover:underline disabled:opacity-50"
                >
                  <CheckCheck className="size-4" />
                  {tr("Mark all as read")}
                </button>
              )}
            </div>
          </SheetHeader>

          <div className="min-h-0 flex-1 overflow-y-auto">

            {/* Error message */}
            {error && (
              <div className="border-b border-border p-5">
                <p className="text-sm text-destructive">
                  {tr(error)}
                </p>

                <button
                  type="button"
                  onClick={() => void refresh(true)}
                  className="mt-2 text-xs font-semibold text-primary"
                >
                  {tr("Try again")}
                </button>
              </div>
            )}

            {/* Loading */}
            {loading && notifications.length === 0 && (
              <div className="flex flex-col items-center justify-center gap-3 py-12">
                <Loader2 className="size-6 animate-spin text-primary" />

                <p className="text-sm text-muted-foreground">
                  {tr("Loading notifications...")}
                </p>
              </div>
            )}

            {/* Empty state */}
            {!loading && !error && notifications.length === 0 && (
              <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                <div className="mb-4 grid size-16 place-items-center rounded-full bg-muted">
                  <Bell className="size-7 text-muted-foreground" />
                </div>

                <p className="text-sm font-semibold">
                  {tr("No notifications")}
                </p>

                <p className="mt-1 text-xs text-muted-foreground">
                  {tr("Your notifications will appear here.")}
                </p>
              </div>
            )}

            {/* Notification list */}
            <div className="divide-y divide-border">
              {notifications.map((notification) => {
                const isUnread = !notification.read_at;

                return (
                  <button
                    key={notification.id}
                    type="button"
                    disabled={updating || loading || !isUnread}
                    onClick={() => {
                      if (isUnread) {
                        void markAsRead(notification.id);
                      }
                    }}
                    className={`flex w-full items-start gap-3 px-5 py-4 text-left transition-colors ${
                      isUnread
                        ? "bg-primary/5 hover:bg-primary/10"
                        : "bg-background"
                    }`}
                  >
                    {/* Notification icon */}
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-success-soft text-success">
                      {notification.type === "attendance_check_in" ? (
                        <School className="size-5" />
                      ) : (
                        <Bell className="size-5" />
                      )}
                    </span>

                    {/* Notification content */}
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm ${
                          isUnread ? "font-bold" : "font-semibold"
                        }`}
                      >
                        {tr(notification.title)}
                      </p>

                      <p className="mt-1 break-words text-xs leading-relaxed text-muted-foreground">
                        {notification.message}
                      </p>

                      <p className="mt-2 text-[10px] text-muted-foreground">
                        {fmtDateTime(notification.created_at)}
                      </p>
                    </div>

                    {/* Unread indicator */}
                    {isUnread && (
                      <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={acctOpen} onOpenChange={setAcctOpen}>
        <SheetContent side="right" className="w-[22rem] max-w-full p-0">
          <SheetHeader className="border-b border-border p-5">
            <SheetTitle>{tr("Akaun Saya")}</SheetTitle>
          </SheetHeader>
          <div className="space-y-4 p-5">
            <div className="flex items-center gap-3">
              <PersonAvatar name={me.name} photo={me.photo} className="size-14" />
              <div>
                <p className="font-bold">{me.name}</p>
                <p className="text-sm text-muted-foreground">{me.email}</p>
              </div>
            </div>
            <div className="rounded-2xl bg-gradient-primary p-4 text-primary-foreground">
              <p className="text-xs opacity-90">{tr("Baki Dompet")}</p>
              <p className="text-2xl font-bold">{localizeNode(rm(walletBalance), tr)}</p>
              <p className="mt-1 text-xs opacity-90">
                {localizeNode(children.length, tr)} {tr("anak berdaftar")}
              </p>
            </div>
            <nav className="grid gap-1 text-sm font-semibold">
              {localizeNode(
                (
                  [
                    ["/parent", "Wallet Home"],
                    ["/parent/canteen", "Canteen"],
                    ["/parent/school", "Fees & Attendance"],
                    ["/parent/chat", "AI Chatbot"],
                    ["/parent/history", "Funds + Shop"],
                  ] as const
                ).map(([to, label]) => (
                  <Link
                    key={to}
                    to={to}
                    onClick={() => setAcctOpen(false)}
                    className="rounded-xl px-3 py-2.5 hover:bg-muted"
                  >
                    {localizeNode(label, tr)}
                  </Link>
                )),
                tr,
              )}
            </nav>
            <div className="rounded-xl bg-muted">
              <LanguageToggle />
            </div>
            <label className="flex items-center gap-3 rounded-xl bg-muted px-3 py-3 text-sm font-semibold">
              {localizeNode(
                settings.theme === "Dark" ? (
                  <Moon className="size-4" />
                ) : (
                  <Sun className="size-4" />
                ),
                tr,
              )}
              <span className="flex-1">{tr("Mod Gelap")}</span>
              <Switch
                checked={settings.theme === "Dark"}
                onCheckedChange={(v) => actions.updateSettings({ theme: v ? "Dark" : "Light" })}
              />
            </label>
            <button
              type="button"
              onClick={logout}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-destructive hover:bg-destructive-soft"
            >
              <LogOut className="size-4" /> {tr("Log Keluar")}
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
