"use client";

import { useState, type FormEvent } from "react";
import { ShieldCheck } from "lucide-react";
import type { UserRecord } from "@/lib/types";
import { PinInputBoxes } from "./PinInputBoxes";
import { ThemeToggle } from "./ThemeToggle";

export function ForcePinChange({ user }: { user: UserRecord }) {
  const [displayName, setDisplayName] = useState(user.display_name);
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    if (!/^\d{4}$/.test(newPin)) {
      setError("PIN must be exactly 4 digits.");
      return;
    }
    if (newPin === "0000") {
      setError("Please pick a private PIN other than 0000.");
      return;
    }
    if (newPin !== confirmPin) {
      setError("PINs do not match.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/auth/change-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPin, displayName }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not update PIN.");
        setSaving(false);
        return;
      }
      window.location.reload();
    } catch {
      setError("Network error. Please try again.");
      setSaving(false);
    }
  }

  async function handleSwitchVault() {
    await fetch("/api/auth", { method: "DELETE" });
    window.location.reload();
  }

  return (
    <div className="min-h-dvh bg-[#fafafa] dark:bg-black text-[#262626] dark:text-[#f5f5f5] flex flex-col justify-between p-4">
      <div className="flex justify-end">
        <ThemeToggle />
      </div>

      <div className="mx-auto w-full max-w-[360px] rounded-sm border border-[#dbdbdb] dark:border-[#262626] bg-white dark:bg-black px-8 py-8 space-y-5">
        <div className="flex flex-col items-center text-center gap-2">
          <div className="p-[2.5px] rounded-full bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888]">
            <div className="h-12 w-12 rounded-full bg-white dark:bg-black flex items-center justify-center">
              <ShieldCheck className="h-6 w-6 text-[#262626] dark:text-[#f5f5f5]" strokeWidth={1.8} />
            </div>
          </div>
          <h1 className="text-base font-semibold">Set Permanent PIN</h1>
          <p className="text-xs text-[#737373] dark:text-[#a8a8a8]">
            Replace default <span className="font-mono font-semibold">0000</span> so your saved
            Reels stay private.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="vault-name"
              className="block text-xs font-medium text-[#737373] dark:text-[#a8a8a8] mb-1"
            >
              Profile / Vault Name
            </label>
            <input
              id="vault-name"
              type="text"
              maxLength={32}
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-sm border border-[#dbdbdb] dark:border-[#363636] bg-[#fafafa] dark:bg-[#121212] px-3 py-2 text-sm text-[#262626] dark:text-[#f5f5f5] focus:border-[#a8a8a8] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="new-pin"
              className="block text-xs font-medium text-[#737373] dark:text-[#a8a8a8] mb-1.5"
            >
              New 4-Digit PIN
            </label>
            <PinInputBoxes id="new-pin" value={newPin} onChange={setNewPin} autoFocus />
          </div>

          <div>
            <label
              htmlFor="confirm-pin"
              className="block text-xs font-medium text-[#737373] dark:text-[#a8a8a8] mb-1.5"
            >
              Confirm 4-Digit PIN
            </label>
            <PinInputBoxes id="confirm-pin" value={confirmPin} onChange={setConfirmPin} />
          </div>

          {error && <p className="text-xs text-[#ed4956] text-center">{error}</p>}

          <button
            type="submit"
            disabled={saving || newPin.length !== 4 || confirmPin.length !== 4}
            className="w-full rounded-lg bg-[#0095f6] hover:bg-[#1877f2] py-2 text-sm font-semibold text-white disabled:opacity-40 transition cursor-pointer"
          >
            {saving ? "Saving..." : "Save PIN & Continue"}
          </button>
        </form>

        <button
          type="button"
          onClick={handleSwitchVault}
          className="w-full text-center text-xs font-semibold text-[#0095f6] hover:text-[#1877f2] transition cursor-pointer"
        >
          Switch account
        </button>
      </div>

      <div className="h-4" />
    </div>
  );
}
