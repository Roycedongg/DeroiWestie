"use client";

import { usePathname } from "next/navigation";
import styles from "./mobile-route-transition.module.css";

export default function MobileRouteTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "";
  const isStaffRoute = /^\/(zh|en)\/grooming(?:\/|$)/.test(pathname);

  if (isStaffRoute) return children;

  return (
    <div key={pathname} className={styles.frame}>
      {children}
    </div>
  );
}
