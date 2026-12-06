"use client";

interface PinInputBoxesProps {
  id: string;
  value: string;
  onChange: (next: string) => void;
  autoFocus?: boolean;
}

export function PinInputBoxes({ id, value, onChange, autoFocus }: PinInputBoxesProps) {
  return (
    <div className="relative">
      <input
        id={id}
        type="password"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{4}"
        maxLength={4}
        autoFocus={autoFocus}
        required
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 4))}
        aria-label="4-digit PIN"
        className="peer absolute inset-0 z-10 h-full w-full opacity-0 cursor-pointer"
      />
      <div className="grid grid-cols-4 gap-2.5">
        {[0, 1, 2, 3].map((idx) => {
          const filled = idx < value.length;
          const isCurrent = idx === value.length;
          return (
            <div
              key={idx}
              className={`h-12 rounded-md border flex items-center justify-center transition ${
                filled
                  ? "border-[#0095f6] bg-[#0095f6]/5 dark:bg-[#0095f6]/10"
                  : isCurrent
                    ? "border-[#a8a8a8] dark:border-[#555555] peer-focus:border-[#0095f6] bg-[#fafafa] dark:bg-[#121212]"
                    : "border-[#dbdbdb] dark:border-[#363636] bg-[#fafafa] dark:bg-[#121212]"
              }`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full transition-transform ${
                  filled
                    ? "scale-100 bg-[#262626] dark:bg-[#f5f5f5]"
                    : "scale-75 bg-[#dbdbdb] dark:bg-[#363636]"
                }`}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
