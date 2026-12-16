"use client";

import { useState } from "react";
import { Nav } from "./nav";

const COOKIE = "kaskuu-nav";

/** Pembungkus tata letak: menyimpan status sidebar (terbuka/tertutup) dan mengingatnya di cookie. */
export function AppShell({
  initialCollapsed,
  pending,
  children,
}: {
  initialCollapsed: boolean;
  pending: number;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${COOKIE}=${next ? "tertutup" : "terbuka"}; path=/; max-age=31536000; samesite=lax`;
  };

  return (
    <div className={`transition-[padding] duration-300 ease-out ${collapsed ? "md:pl-[4.5rem]" : "md:pl-56"}`}>
      <Nav pending={pending} collapsed={collapsed} onToggle={toggle} />
      {children}
    </div>
  );
}
