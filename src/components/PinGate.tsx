"use client";

import { useState, type FormEvent } from "react";
import type { PublicVaultInfo } from "@/lib/types";
import { PinInputBoxes } from "./PinInputBoxes";
import { ThemeToggle } from "./ThemeToggle";

interface PinGateProps {
  vaults: PublicVaultInfo[];
  dbConfigured: boolean;
}

export function PinGate({ vaults, dbConfigured }: PinGateProps) {
  const [selectedUsername, setSelectedUsername] = useState(vaults[0]?.username || "vault1");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: selectedUsername, pin }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "Sorry, your PIN was incorrect.");
        setPin("");
        setLoading(false);
        return;
      }
      window.location.reload();
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh bg-[#fafafa] dark:bg-black text-[#262626] dark:text-[#f5f5f5] flex flex-col justify-between p-4">
      <div className="flex justify-end">
        <ThemeToggle />
      </div>

      <div className="mx-auto w-full max-w-[350px] space-y-3">
        <div className="rounded-sm border border-[#dbdbdb] dark:border-[#262626] bg-white dark:bg-black px-8 py-8">
          {/* Instagram-style wordmark */}
          <div className="text-center mb-7">
            <h1 className="text-3xl font-bold tracking-tight italic bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] bg-clip-text text-transparent inline-block">
              Savvy
            </h1>
            <p className="text-xs text-[#737373] dark:text-[#a8a8a8] mt-1">
              Sign in to view your saved Reels
            </p>
          </div>

          {!dbConfigured ? (
            <p className="text-xs text-[#737373] dark:text-[#a8a8a8] bg-[#fafafa] dark:bg-[#121212] border border-[#dbdbdb] dark:border-[#262626] rounded-md p-3 text-center">
              Add <code className="font-mono">DATABASE_URL</code> in{" "}
              <code className="font-mono">.env</code> to initialize vaults.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Story-ring account selector */}
              <div>
                <p className="text-xs font-semibold text-[#737373] dark:text-[#a8a8a8] text-center mb-3">
                  Choose account
                </p>
                <div className="flex items-center justify-center gap-4 flex-wrap">
                  {vaults.map((v) => {
                    const active = selectedUsername === v.username;
                    return (
                      <button
                        key={v.username}
                        type="button"
                        onClick={() => {
                          setSelectedUsername(v.username);
                          setError("");
                        }}
                        className="flex flex-col items-center gap-1.5 group cursor-pointer"
                      >
                        <div
                          className={`p-[2.5px] rounded-full transition ${
                            active
                              ? "bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888]"
                              : "bg-[#dbdbdb] dark:bg-[#363636] opacity-70 group-hover:opacity-100"
                          }`}
                        >
                          <div className="h-12 w-12 rounded-full bg-white dark:bg-black p-[2px]">
                            <div className="h-full w-full rounded-full bg-[#fafafa] dark:bg-[#121212] flex items-center justify-center text-sm font-semibold">
                              {v.display_name.slice(0, 1).toUpperCase()}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-xs max-w-[76px] truncate ${
                            active
                              ? "font-semibold text-[#262626] dark:text-[#f5f5f5]"
                              : "text-[#737373] dark:text-[#a8a8a8]"
                          }`}
                        >
                          {v.display_name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="pin-input"
                  className="block text-xs text-[#737373] dark:text-[#a8a8a8] mb-2 text-center"
                >
                  Enter 4-digit PIN (first time: <span className="font-mono font-semibold">0000</span>)
                </label>
                <PinInputBoxes id="pin-input" value={pin} onChange={setPin} autoFocus />
              </div>

              {error && (
                <p className="text-xs text-[#ed4956] text-center leading-snug">{error}</p>
              )}

              <button
                type="submit"
                disabled={loading || pin.length !== 4}
                className="w-full rounded-lg bg-[#0095f6] hover:bg-[#1877f2] py-2 text-sm font-semibold text-white disabled:opacity-40 transition cursor-pointer"
              >
                {loading ? "Logging in..." : "Log in"}
              </button>
            </form>
          )}
        </div>

        <div className="rounded-sm border border-[#dbdbdb] dark:border-[#262626] bg-white dark:bg-black px-6 py-4 text-center text-xs text-[#737373] dark:text-[#a8a8a8]">
          DM Reels to <span className="font-semibold text-[#262626] dark:text-[#f5f5f5]">@savvy.twin</span> to save
        </div>
      </div>

      <div className="h-4" />
    </div>
  );
}
