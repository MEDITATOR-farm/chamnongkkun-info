"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  consumePendingHashScroll,
  markPendingHashScroll,
  scheduleAccurateHashScroll,
} from "@/lib/scrollToHash";

// 다른 페이지에서 /#map, /#wisdom 등으로 넘어왔거나 해시가 바뀔 때
// 사진·지도가 늦게 펼쳐져 위치가 어긋나는 현상을 자동으로 보정합니다.
export default function HashScrollFixer() {
  const pathname = usePathname();

  useEffect(() => {
    const pending = consumePendingHashScroll();
    const urlHash = typeof window !== "undefined" ? window.location.hash.replace(/^#/, "") : "";
    const target = pending || urlHash;
    if (target) {
      scheduleAccurateHashScroll(target);
    }
  }, [pathname]);

  useEffect(() => {
    const onHashChange = () => {
      const id = window.location.hash.replace(/^#/, "");
      if (id) scheduleAccurateHashScroll(id);
    };
    const onDocClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement | null)?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const rawHref = anchor.getAttribute("href") || "";
      if (!rawHref.startsWith("/#") && !rawHref.startsWith("#")) return;
      const id = rawHref.replace(/^\/?#/, "").trim();
      if (!id) return;

      if (pathname === "/") {
        e.preventDefault();
        window.history.replaceState(null, "", `/#${id}`);
        scheduleAccurateHashScroll(id);
      } else if (rawHref.startsWith("/#")) {
        markPendingHashScroll(id);
      }
    };
    window.addEventListener("hashchange", onHashChange);
    document.addEventListener("click", onDocClick);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
      document.removeEventListener("click", onDocClick);
    };
  }, [pathname]);

  return null;
}
