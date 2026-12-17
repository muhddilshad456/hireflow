import { useState, useEffect, useRef } from "react";
import type { KeyboardEvent, ClipboardEvent, MouseEvent } from "react";

export interface OtpTheme {
  primary: string; // buttons, links, icon, focus, errors
  primaryHover: string;
  primaryShadow: string; // 3D edge under the button
  tint: string; // circle behind the mail icon
  ring: string; // focus / error glow
  text: string; // heading and email
}

const DEFAULT_THEME: OtpTheme = {
  primary: "#f26a50",
  primaryHover: "#e85d44",
  primaryShadow: "#c94e36",
  tint: "#f0f4ff",
  ring: "rgba(242,106,80,0.18)",
  text: "#111827",
};

function ClockIcon({ color }: { color: string }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      style={{ transition: "stroke 0.5s ease" }}
    >
      <circle cx="12" cy="12" r="9" stroke={color} strokeWidth="2" />
      <path
        d="M12 7v5l3 3"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MailIcon({ color }: { color: string }) {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
      <rect
        x="2"
        y="4"
        width="20"
        height="16"
        rx="3"
        stroke={color}
        strokeWidth="1.7"
      />
      <path
        d="M2 8l8.586 5.657a2 2 0 002.828 0L22 8"
        stroke={color}
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M15 13l3 3m0 0l-3 3m3-3H9"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function BackArrow() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
      <path
        d="M19 12H5M5 12l7-7M5 12l7 7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const BOX_COUNT = 6;
const OTP_EXPIRY_SECONDS = 120; // 2 minutes

interface EmailVerifyFormProps {
  email?: string;
  onVerify: (code: string) => void;
  onResend: () => void;
  onChangeEmail: () => void;
  onBack: () => void;
  error?: string;
  loading?: boolean;
  theme?: OtpTheme;
}

export function OtpForm({
  email = "user@gmail.com",
  onVerify,
  onResend,
  onChangeEmail,
  onBack,
  error,
  loading,
  theme = DEFAULT_THEME,
}: EmailVerifyFormProps) {
  const [digits, setDigits] = useState<string[]>(Array(BOX_COUNT).fill(""));
  const [expiry, setExpiry] = useState<number>(OTP_EXPIRY_SECONDS);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const isExpired = expiry === 0;
  const codeComplete = digits.join("").length === BOX_COUNT;
  const canSubmit = !loading && codeComplete && !isExpired;
  const restBorder = isExpired
    ? "rgba(0,0,0,0.06)"
    : error
      ? theme.primary
      : "rgba(0,0,0,0.13)";

  // Auto-focus first input on mount
  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  // Expiry countdown
  useEffect(() => {
    if (expiry === 0) return;
    const t = setTimeout(() => setExpiry((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [expiry]);

  const formatTime = (s: number) =>
    `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;

  const update = (i: number, val: string) => {
    const clean = val.replace(/\D/g, "");
    const next = [...digits];
    next[i] = clean ? clean[0] : "";
    setDigits(next);
    if (clean && i < BOX_COUNT - 1) inputRefs.current[i + 1]?.focus();
  };

  const handleKey = (e: KeyboardEvent<HTMLInputElement>, i: number) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      const next = [...digits];
      next[i - 1] = "";
      setDigits(next);
      inputRefs.current[i - 1]?.focus();
    }
    if (e.key === "ArrowLeft" && i > 0) inputRefs.current[i - 1]?.focus();
    if (e.key === "ArrowRight" && i < BOX_COUNT - 1)
      inputRefs.current[i + 1]?.focus();
  };

  const handlePaste = (e: ClipboardEvent) => {
    e.preventDefault();
    const text = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, BOX_COUNT);
    const next = Array(BOX_COUNT).fill("");
    text.split("").forEach((ch, i) => (next[i] = ch));
    setDigits(next);
    inputRefs.current[Math.min(text.length, BOX_COUNT - 1)]?.focus();
  };

  const handleResend = () => {
    setDigits(Array(BOX_COUNT).fill(""));
    setExpiry(OTP_EXPIRY_SECONDS);
    // inputs are still disabled during this click, so focus after re-render
    setTimeout(() => inputRefs.current[0]?.focus(), 0);
    onResend();
  };

  const setButtonState = (e: MouseEvent<HTMLButtonElement>, hover: boolean) => {
    e.currentTarget.style.background = hover
      ? theme.primaryHover
      : theme.primary;
    e.currentTarget.style.transform = hover
      ? "translateY(-1px)"
      : "translateY(0)";
    e.currentTarget.style.boxShadow = `0 ${hover ? 5 : 4}px 0 ${theme.primaryShadow}`;
  };

  // Timer color: green → amber → brand red
  const timerColor =
    expiry > 60 ? "#22c55e" : expiry > 30 ? "#f59e0b" : theme.primary;
  const linkStyle = {
    color: theme.primary,
    fontFamily: "inherit",
    fontSize: "inherit",
  };

  return (
    <div className="text-center">
      <div
        className="flex items-center justify-center mx-auto mb-3"
        style={{
          width: 60,
          height: 60,
          borderRadius: "50%",
          background: theme.tint,
        }}
      >
        <MailIcon color={theme.primary} />
      </div>

      <h2
        className="text-xl font-bold mb-2 leading-tight"
        style={{ color: theme.text }}
      >
        Account Created
        <br />
        Successfully
      </h2>
      <p className="text-sm text-gray-500 mb-1 leading-relaxed">
        Enter the 6-digit verification code sent to your email.
      </p>
      <p className="text-sm font-semibold mb-4" style={{ color: theme.text }}>
        {email}
      </p>

      <div className="flex items-center justify-center gap-1.5 mb-4">
        {isExpired ? (
          <span
            className="text-xs font-semibold px-2.5 py-1 rounded-full"
            style={{ background: theme.tint, color: theme.primary }}
          >
            Code expired
          </span>
        ) : (
          <>
            <ClockIcon color={timerColor} />
            <span
              className="text-sm font-semibold tabular-nums"
              style={{ color: timerColor, transition: "color 0.5s ease" }}
            >
              {formatTime(expiry)}
            </span>
            <span className="text-xs text-gray-400">remaining</span>
          </>
        )}
      </div>

      <div className="flex gap-1.5 justify-center mb-3" onPaste={handlePaste}>
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              inputRefs.current[i] = el;
            }}
            type="text"
            inputMode="numeric"
            maxLength={1}
            value={d}
            disabled={isExpired}
            autoComplete={i === 0 ? "one-time-code" : "off"}
            onChange={(e) => update(i, e.target.value)}
            onKeyDown={(e) => handleKey(e, i)}
            onFocus={(e) => {
              e.currentTarget.style.borderColor = theme.primary;
              e.currentTarget.style.boxShadow = `0 0 0 3px ${theme.ring}`;
            }}
            onBlur={(e) => {
              e.currentTarget.style.borderColor = restBorder;
              e.currentTarget.style.boxShadow = "none";
            }}
            className="text-center text-lg font-bold outline-none transition-all rounded-xl"
            style={{
              width: 44,
              height: 50,
              fontFamily: "inherit",
              border: `1.5px solid ${restBorder}`,
              background: isExpired ? "rgba(0,0,0,0.02)" : "rgba(0,0,0,0.03)",
              caretColor: theme.primary,
              color: isExpired ? "#bbb" : theme.text,
              boxShadow:
                error && !isExpired ? `0 0 0 3px ${theme.ring}` : undefined,
            }}
          />
        ))}
      </div>

      {error && !isExpired && (
        <p className="text-xs mb-2" style={{ color: theme.primary }}>
          {error}
        </p>
      )}

      <p className="text-sm text-gray-500 mb-4" style={{ minHeight: 22 }}>
        {isExpired ? (
          <>
            Didn't receive the code?{" "}
            <button
              onClick={handleResend}
              className="font-semibold border-none bg-transparent p-0 cursor-pointer hover:opacity-70 transition-opacity"
              style={linkStyle}
            >
              Resend
            </button>
          </>
        ) : null}
      </p>

      <button
        onClick={() => onVerify(digits.join(""))}
        disabled={!canSubmit}
        onMouseEnter={canSubmit ? (e) => setButtonState(e, true) : undefined}
        onMouseLeave={(e) => setButtonState(e, false)}
        className="w-full py-3.5 rounded-2xl text-white text-sm font-bold border-none cursor-pointer mb-4 disabled:opacity-50 disabled:cursor-not-allowed"
        style={{
          background: theme.primary,
          boxShadow: `0 4px 0 ${theme.primaryShadow}`,
          fontFamily: "inherit",
          transition: "all 0.13s ease",
        }}
      >
        {loading ? "Verifying…" : isExpired ? "Code Expired" : "Verify Email"}
      </button>

      <p className="text-sm text-gray-500 mb-4">
        Wrong email?{" "}
        <button
          onClick={onChangeEmail}
          className="font-semibold border-none bg-transparent p-0 cursor-pointer hover:underline"
          style={linkStyle}
        >
          Change address
        </button>
      </p>

      <div
        className="border-t pt-4"
        style={{ borderColor: "rgba(0,0,0,0.09)" }}
      >
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 mx-auto text-sm text-gray-500 border-none bg-transparent cursor-pointer hover:text-gray-700 transition-colors"
          style={{ fontFamily: "inherit" }}
        >
          <BackArrow />
          Back to Login
        </button>
      </div>
    </div>
  );
}
