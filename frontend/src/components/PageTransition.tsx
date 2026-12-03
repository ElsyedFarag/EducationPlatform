import { useEffect, type ReactNode } from "react";
import { useLocation } from "react-router-dom";

/// Fades each new page in (keyed by path) and returns to the top, so navigation feels like turning a page.
export function PageTransition({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return (
    <div key={pathname} className="soft-in">
      {children}
    </div>
  );
}
