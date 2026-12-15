"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Menu } from "lucide-react";
import { usePathname } from "next/navigation";

/**
 * Whether the navigation drawer is open on a small screen.
 *
 * The button and the drawer live in different components — the button belongs in the
 * top bar, where there is room for it, and the drawer belongs with the navigation it
 * slides out. They were not sharing anything, so the button was a floating element
 * pinned over the page with `position: fixed`; the top bar sits at the same stacking
 * level and comes later in the document, so it painted straight over the button. The
 * menu existed and could not be seen or pressed, which on a phone is the whole app.
 */
const MobileNavContext = createContext<{
  open: boolean;
  setOpen: (open: boolean) => void;
} | null>(null);

export function MobileNavProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  // Which page the drawer was opened on, rather than a plain boolean — so following a
  // link closes it by arithmetic instead of by an effect that fires after the new page
  // has already been painted underneath it.
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn === pathname;
  const setOpen = (next: boolean) => setOpenedOn(next ? pathname : null);

  // A drawer over the page must not leave the page scrolling behind it.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [open]);

  return (
    <MobileNavContext.Provider value={{ open, setOpen }}>
      {children}
    </MobileNavContext.Provider>
  );
}

export function useMobileNav() {
  const ctx = useContext(MobileNavContext);
  // Never throws: a screen rendered outside the dashboard shell should still work,
  // it simply has no drawer to open.
  return ctx ?? { open: false, setOpen: () => {} };
}

/** The hamburger, as an ordinary item in the bar rather than something floating over it. */
export function MobileNavButton({ className }: { className?: string }) {
  const { setOpen } = useMobileNav();
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label="Open menu"
      className={
        "-ml-1 shrink-0 rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 lg:hidden " +
        (className ?? "")
      }
    >
      <Menu className="h-5 w-5" />
    </button>
  );
}
