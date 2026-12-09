"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export default function MetaPixelRouteTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (typeof window !== "undefined" && window.fbq) {
      try {
        window.fbq("track", "PageView");
      } catch {
        /* ignore */
      }
    }
  }, [pathname, searchParams]);

  return null;
}
