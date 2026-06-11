"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { Bell, CheckCheck } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { useRealtimeSocket } from "@/components/providers/realtime-provider";
import {
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationItem,
} from "@/lib/api";
const SAFETY_POLL_INTERVAL_MS = 300_000; /** * In-app notification center surfaced as a header bell. Polls the unread * count every 60s, loads the full list on open, and lets the candidate mark * one or all as read. Deep-links to the notification target on click. */
export function NotificationBell() {
  const { getToken } = useAuth();
  const realtime = useRealtimeSocket();
  const { t } = useLanguage();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const refreshCount = useCallback(async () => {
    const token = await getToken();
    if (!token) return;
    setUnread(await fetchUnreadNotificationCount(token));
  }, [getToken]);
  // Initial fetch + slow safety poll. Realtime events update the badge
  // immediately, but this recovers from dropped sockets or locked-down proxies.
  useEffect(() => {
    void refreshCount();
    const id = setInterval(() => void refreshCount(), SAFETY_POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [refreshCount]);
  useEffect(() => {
    if (!realtime) return;
    const handleNew = (item: NotificationItem) => {
      setItems((prev) => [item, ...prev.filter((n) => n.id !== item.id)]);
      setUnread((count) => count + (item.read ? 0 : 1));
    };
    const handleUnread = (payload: { unread: number }) => {
      setUnread(payload.unread);
    };
    realtime.on("notification:new", handleNew);
    realtime.on("notification:unread", handleUnread);
    return () => {
      realtime.off("notification:new", handleNew);
      realtime.off("notification:unread", handleUnread);
    };
  }, [realtime]);
  // Close the panel on an outside click or Escape.
  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const loadList = useCallback(async () => {
    setLoading(true);
    const token = await getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    setItems(await fetchNotifications(token, { limit: 20 }));
    setLoading(false);
  }, [getToken]);
  function toggleOpen() {
    const next = !open;
    setOpen(next);
    if (next) void loadList();
  }
  async function handleItemClick(item: NotificationItem) {
    if (!item.read) {
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)),
      );
      setUnread((c) => Math.max(0, c - 1));
      const token = await getToken();
      if (token) await markNotificationRead(item.id, token);
    }
    setOpen(false);
    if (item.link) router.push(item.link);
  }
  async function handleMarkAll() {
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnread(0);
    const token = await getToken();
    if (token) await markAllNotificationsRead(token);
  }
  return (
    <div className="relative" ref={panelRef}>
      {" "}
      <button
        type="button"
        onClick={toggleOpen}
        aria-label={t("notifications.open")}
        aria-haspopup="menu"
        aria-expanded={open}
        className="relative flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background/60 text-muted-foreground transition-colors hover:text-foreground"
      >
        {" "}
        <Bell className="h-[18px] w-[18px]" />{" "}
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold text-white">
            {" "}
            {unread > 9 ? "9+" : unread}{" "}
          </span>
        )}{" "}
      </button>{" "}
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-11 z-50 w-80 overflow-hidden rounded-sm border border-border bg-popover text-popover-foreground "
        >
          {" "}
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
            {" "}
            <span className="text-sm font-semibold">
              {" "}
              {t("notifications.title")}{" "}
            </span>{" "}
            {items.some((n) => !n.read) && (
              <button
                type="button"
                onClick={() => void handleMarkAll()}
                className="flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                {" "}
                <CheckCheck className="h-3.5 w-3.5" />{" "}
                {t("notifications.markAllRead")}{" "}
              </button>
            )}{" "}
          </div>{" "}
          <div className="max-h-96 overflow-y-auto">
            {" "}
            {loading ? (
              <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                {" "}
                {t("common.loading")}{" "}
              </p>
            ) : items.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                {" "}
                {t("notifications.empty")}{" "}
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {" "}
                {items.map((item) => (
                  <li key={item.id}>
                    {" "}
                    <button
                      type="button"
                      onClick={() => void handleItemClick(item)}
                      className={`flex w-full flex-col gap-0.5 px-4 py-3 text-left transition-colors hover:bg-accent ${item.read ? "opacity-70" : ""}`}
                    >
                      {" "}
                      <span className="flex items-center gap-2 text-sm font-medium">
                        {" "}
                        {!item.read && (
                          <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-primary" />
                        )}{" "}
                        {item.title}{" "}
                      </span>{" "}
                      <span className="text-xs text-muted-foreground">
                        {" "}
                        {item.body}{" "}
                      </span>{" "}
                    </button>{" "}
                  </li>
                ))}{" "}
              </ul>
            )}{" "}
          </div>{" "}
        </div>
      )}{" "}
    </div>
  );
}
