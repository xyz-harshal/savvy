"use client";

import { Moon, Sun } from "lucide-react";

interface ThemeToggleProps {
  variant?: "icon" | "sidebar";
}

export function ThemeToggle({ variant = "icon" }: ThemeToggleProps) {
  function toggleTheme() {
    const root = document.documentElement;
    const nextDark = !root.classList.contains("dark");
    root.classList.toggle("dark", nextDark);
    try {
      localStorage.setItem("savvy_theme", nextDark ? "dark" : "light");
    } catch {
      // Ignore storage failures in private browsing
    }
  }

  if (variant === "sidebar") {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Switch appearance"
        className="w-full flex items-center gap-4 rounded-lg px-3 py-3 text-[15px] text-[#262626] dark:text-[#f5f5f5] hover:bg-[#f2f2f2] dark:hover:bg-[#1a1a1a] active:opacity-75 transition cursor-pointer"
      >
        <Sun className="h-6 w-6 hidden dark:block shrink-0" strokeWidth={1.9} />
        <Moon className="h-6 w-6 block dark:hidden shrink-0" strokeWidth={1.9} />
        <span className="hidden xl:inline">Switch appearance</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Switch appearance"
      title="Switch appearance"
      className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#262626] dark:text-[#f5f5f5] hover:bg-[#f2f2f2] dark:hover:bg-[#1a1a1a] active:scale-95 transition cursor-pointer"
    >
      <Sun className="h-5 w-5 hidden dark:block" strokeWidth={1.9} />
      <Moon className="h-5 w-5 block dark:hidden" strokeWidth={1.9} />
    </button>
  );
}
