"use client";
import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { post, ApiError } from "@/lib/api";
const schema = z.object({
  name: z.string().optional(),
  email: z.string().optional(),
  password: z.string().optional(),
  marketingOptIn: z.boolean().optional(),
});
type Form = z.infer<typeof schema>;
export function AuthForm({
  mode,
}: {
  mode:
    | "login"
    | "register"
    | "forgot-password"
    | "reset-password"
    | "verify-email";
}) {
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState("");
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState("");
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  const router = useRouter();
  const params = useSearchParams();
  const client = useQueryClient();
  const {
    register,
    handleSubmit,
    formState: { isSubmitting, errors },
  } = useForm<Form>({ resolver: zodResolver(schema) });
  const title =
    verificationEmail || mode === "verify-email"
      ? "Check your email."
      : mode === "login"
      ? "Welcome back."
      : mode === "register"
        ? "A beautiful beginning."
        : mode === "reset-password"
            ? "A fresh start."
            : "Let’s find your way back.";
  async function submit(values: Form) {
    setError("");
    setResendMessage("");
    setVerificationEmail("");
    if (mode === "register" || mode === "login") {
      setVerificationEmail(values.email || "");
      setResendMessage(mode === "register" ? "Sending your verification code…" : "Checking your account…");
    }
    try {
      const body =
        mode === "reset-password"
          ? { token: params.get("token"), password: values.password }
          : mode === "register"
            ? { ...values, marketingOptIn: !!values.marketingOptIn }
            : values;
      const response = await post(`/auth/${mode}`, body);
      if (mode === "register") {
        setVerificationEmail(values.email || "");
        setResendMessage(response.message);
        setCooldown(60);
      } else if (mode === "login") {
        client.setQueryData(["me"], response);
        void client.invalidateQueries({ queryKey: ["cart"] });
        const next = params.get("next");
        router.push(
          next && next.startsWith("/") && !next.startsWith("//")
            ? next
            : "/account",
        );
      } else setSuccess(response.message);
    } catch (e) {
      setError((e as Error).message);
      if (mode === "login" && e instanceof ApiError && e.status === 403) {
        setVerificationEmail(values.email || "");
        setResendMessage("Request a verification code to continue.");
      } else {
        setVerificationEmail("");
        setResendMessage("");
      }
    }
  }
  async function resend() {
    setResending(true);
    setResendMessage("");
    try {
      const response = await post("/auth/resend-verification", { email: verificationEmail });
      setResendMessage(response.message);
      setCooldown(60);
      setCode("");
    } catch (e) {
      setResendMessage((e as Error).message);
    } finally {
      setResending(false);
    }
  }
  async function verify() {
    if (isSubmitting) return;
    setVerifying(true);
    setError("");
    try {
      const response = await post("/auth/verify-email", {
        email: verificationEmail,
        code,
      });
      client.setQueryData(["me"], response.user);
      void client.invalidateQueries({ queryKey: ["cart"] });
      const next = params.get("next");
      router.push(next && next.startsWith("/") && !next.startsWith("//") ? next : "/account");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setVerifying(false);
    }
  }
  return (
    <main id="main" className="auth-layout">
      <div className="auth-image">
        <div>
          <span className="eyebrow">A WORLD OF LITTLE LUXURIES</span>
          <h2>
            Distinctly you.
            <br />
            <em>Beautifully Saphire.</em>
          </h2>
        </div>
      </div>
      <div className="auth-panel">
        <div>
          <span className="eyebrow">YOUR SAPHIRE CIRCLE</span>
          <h1>{title}</h1>
          <p className="intro">
            {verificationEmail || mode === "verify-email"
              ? "Check your inbox for your Saphire verification code."
              : mode === "login"
              ? "Your favourites, your stories, your little luxuries."
              : mode === "register"
                ? "Join us for thoughtful details and everyday beauty."
                : "We’ll help you return to the things you love."}
          </p>
          {error && (
            <p className="form-error" role="alert" style={{ marginBottom: 20 }}>
              {error}
            </p>
          )}
          {success ? (
            <div>
              <p className="form-success" role="status">
                {success}
              </p>
              <Link className="button" style={{ marginTop: 25 }} href="/login">
                RETURN TO SIGN IN
              </Link>
            </div>
          ) : verificationEmail || mode === "verify-email" ? (
            <form className="form-stack" onSubmit={(event) => { event.preventDefault(); void verify(); }}>
              <p>Enter the six-digit code from your email. Codes expire after 10 minutes.</p>
              <div className="form-field">
                <label htmlFor="verification-email">Email address</label>
                <input id="verification-email" type="email" autoComplete="email" required readOnly={mode !== "verify-email"}
                  value={verificationEmail} onChange={(event) => { setVerificationEmail(event.target.value); setCode(""); }} />
              </div>
              <div className="form-field">
                <label htmlFor="verification-code">Verification code</label>
                <input id="verification-code" type="text" inputMode="numeric" autoComplete="one-time-code"
                  pattern="[0-9]{6}" maxLength={6} minLength={6} required value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} />
              </div>
              <button className="button" disabled={isSubmitting || verifying || code.length !== 6}>
                {verifying ? "VERIFYING…" : "VERIFY CODE"}
              </button>
            </form>
          ) : (
            <form className="form-stack" onSubmit={handleSubmit(submit)}>
              {mode === "register" && (
                <div className="form-field">
                  <label htmlFor="name">Your name</label>
                  <input
                    id="name"
                    autoComplete="name"
                    {...register("name")}
                    required
                    minLength={2}
                    maxLength={100}
                  />
                </div>
              )}
              {mode !== "reset-password" && (
                <div className="form-field">
                  <label htmlFor="email">Email address</label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    {...register("email")}
                    required
                    maxLength={254}
                  />
                </div>
              )}
              {mode !== "forgot-password" && (
                <div className="form-field">
                  <label htmlFor="password">
                    {mode === "reset-password" ? "New password" : "Password"}
                  </label>
                  <input
                    id="password"
                    type="password"
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    {...register("password")}
                    required
                    minLength={mode === "login" ? 1 : 10}
                    maxLength={72}
                  />
                  {mode !== "login" && (
                    <small style={{ color: "#8c8375" }}>
                      Use at least 10 characters.
                    </small>
                  )}
                </div>
              )}
              {mode === "login" && (
                <Link className="forgot-link" href="/forgot-password">
                  Forgot your password?
                </Link>
              )}
              {mode === "register" && (
                <label className="check-label">
                  <input type="checkbox" {...register("marketingOptIn")} />
                  I’d like collection news and thoughtful stories by email. You
                  can unsubscribe at any time.
                </label>
              )}
              <button className="button" disabled={isSubmitting}>
                {isSubmitting
                  ? "ONE MOMENT…"
                  : mode === "login"
                    ? "SIGN IN"
                    : mode === "register"
                      ? "CREATE YOUR ACCOUNT"
                      : mode === "reset-password"
                        ? "SET NEW PASSWORD"
                        : "SEND RESET LINK"}
              </button>
              {mode === "register" && (
                <p className="tax-note">
                  By creating an account you agree to our{" "}
                  <Link href="/terms-and-conditions">terms</Link> and{" "}
                  <Link href="/privacy-policy">privacy policy</Link>.
                </p>
              )}
            </form>
          )}
          {verificationEmail && !success && (
            <div style={{ marginTop: 20 }}>
              <button type="button" className="text-link" onClick={resend} disabled={isSubmitting || resending || cooldown > 0}>
                {resending ? "SENDING…" : cooldown ? `RESEND CODE IN ${cooldown}s` : "RESEND CODE"}
              </button>
              {resendMessage && <p role="status">{resendMessage}</p>}
            </div>
          )}
          {mode === "login" ? (
            <p className="auth-switch">
              New to Saphire?<Link href="/register">Create an account</Link>
            </p>
          ) : mode === "register" ? (
            <p className="auth-switch">
              Already part of the circle?<Link href="/login">Sign in</Link>
            </p>
          ) : mode !== "verify-email" && !success ? (
            <p className="auth-switch">
              <Link href="/login">Back to sign in</Link>
            </p>
          ) : null}
        </div>
      </div>
    </main>
  );
}
