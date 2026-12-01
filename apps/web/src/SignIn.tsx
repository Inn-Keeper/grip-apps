import React, { useCallback, useEffect, useState } from "react";
import { friendlyAuthError } from "@grip/core/auth";
import { LOCALE_LABELS, t } from "@grip/core/i18n";
import { supabase } from "./lib/supabase";
import { brand, colors } from "./lib/tokens";
import { BrandIcon } from "./components/BrandIcon";
import { BrandMark } from "./components/BrandMark";
import { Turnstile } from "./components/Turnstile";
import { TURNSTILE_SITE_KEY } from "./lib/turnstile";
import { Field } from "./components/shared";
import styles from "./SignIn.module.css";

const CAPTCHA_WAIT_MS = 10_000;
// Off until Supabase has a custom SMTP sender; the built-in one only mails the project team.
const PASSWORD_RESET_ENABLED = import.meta.env.VITE_PASSWORD_RESET === "1";
const AI_PROOF = ["auth.aiPlan", "auth.aiDiagram", "auth.aiProof", "auth.aiImport", "auth.aiPoe"] as const;

type Mode = "signin" | "signup" | "reset";

// message: shown above the form, e.g. when a reset link has expired.
export function SignIn({
  locale,
  onLocaleChange,
  initialMode = "signin",
  message,
}: {
  locale: string;
  onLocaleChange: (locale: string) => void;
  initialMode?: Mode;
  message?: string;
}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  // Bumped after each attempt to remount the widget: Turnstile tokens are single-use.
  const [captchaKey, setCaptchaKey] = useState(0);
  const onToken = useCallback((token: string | null) => setCaptchaToken(token), []);
  const waitingForCaptcha = !!TURNSTILE_SITE_KEY && !captchaToken;
  const captchaOptions = { captchaToken: captchaToken ?? undefined };
  // A demo click before the invisible captcha resolves waits for the token instead of a disabled button.
  const [demoQueued, setDemoQueued] = useState(false);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const resetCaptcha = () => {
    setCaptchaToken(null);
    setCaptchaKey((k) => k + 1);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    if (mode === "reset") {
      const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
        captchaToken: captchaToken ?? undefined,
      });
      // Same notice whether or not the email has an account.
      if (err) setError(friendlyAuthError(err.message));
      else setNotice(t("auth.resetLinkSent"));
    } else if (mode === "signin") {
      const { error: err } = await supabase.auth.signInWithPassword({ email, password, options: captchaOptions });
      if (err) setError(err.message);
    } else {
      const { data, error: err } = await supabase.auth.signUp({ email, password, options: captchaOptions });
      if (err) {
        setError(err.message);
      } else if (!data.session) {
        // "Confirm email" is on in Supabase: the mail only arrives once a custom SMTP sender is set up.
        setNotice(t("auth.confirmEmailNotice"));
      }
      // With confirmation disabled, signUp returns a session and the auth listener signs us in.
    }
    resetCaptcha();
    setBusy(false);
  };

  // Guest session; the database seeds sample data for it (migration 0016).
  const tryDemo = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    const { error: err } = await supabase.auth.signInAnonymously({ options: captchaOptions });
    if (err) setError(friendlyAuthError(err.message));
    resetCaptcha();
    setBusy(false);
  };

  useEffect(() => {
    if (!demoQueued || waitingForCaptcha) return;
    setDemoQueued(false);
    void tryDemo();
  }, [demoQueued, waitingForCaptcha]); // eslint-disable-line react-hooks/exhaustive-deps

  // If the captcha never answers (blocked script, offline), stop waiting and say so.
  useEffect(() => {
    if (!demoQueued) return;
    const id = window.setTimeout(() => {
      setDemoQueued(false);
      setError(t("auth.captchaTimeout"));
    }, CAPTCHA_WAIT_MS);
    return () => window.clearTimeout(id);
  }, [demoQueued]);

  const signInWithGitHub = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: "github",
      options: { redirectTo: window.location.origin },
    });
    if (err) {
      setError(friendlyAuthError(err.message));
      setBusy(false);
    }
  };

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        {/* Poe's raven, the same mark as the favicon and header. */}
        <BrandMark
          size={88}
          className={styles.mark}
        />
        <h1 className={styles.title}>{brand.productName}</h1>
        {/* The promise reads at the same weight as the form labels. */}
        <p className={styles.subtitle}>{t("auth.subtitle")}</p>

        <div className={styles.language}>
          <Field label={t("profile.language")}>
            <select
              className={styles.field}
              value={locale}
              onChange={(event) => onLocaleChange(event.target.value)}
              aria-label={t("profile.language")}
            >
              {Object.entries(LOCALE_LABELS).map(([code, label]) => (
                <option
                  key={code}
                  value={code}
                  lang={code}
                >
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <form
          onSubmit={submit}
          className={styles.form}
          data-busy={busy || undefined}
        >
          {message && mode === initialMode && (
            <p
              className={styles.error}
              role="alert"
            >
              {message}
            </p>
          )}
          {mode !== "reset" && (
            <>
              <button
                type="button"
                onClick={signInWithGitHub}
                disabled={busy}
                className={`${styles.action} ${styles.github}`}
              >
                <BrandIcon
                  name="code"
                  color={colors.accentBright}
                  size={15}
                />
                {t("auth.github")}
              </button>
              <button
                type="button"
                onClick={() => (waitingForCaptcha ? setDemoQueued(true) : tryDemo())}
                disabled={busy || demoQueued}
                aria-busy={demoQueued || undefined}
                className={`${styles.action} ${styles.demo}`}
              >
                {demoQueued ? "…" : t("demo.try")}
                <span className={styles.demoHint}>{t("demo.trySub")}</span>
              </button>
              <div className={styles.divider}>
                <span className={styles.dividerLine} />
                {t("auth.or")}
                <span className={styles.dividerLine} />
              </div>
            </>
          )}
          <Field label={t("auth.emailLabel")}>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("auth.emailPlaceholder")}
              aria-label={t("auth.emailLabel")}
              autoComplete="email"
              className={styles.field}
            />
          </Field>
          {mode !== "reset" && (
            <Field label={t("auth.passwordLabel")}>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === "signup" ? t("auth.newPasswordPlaceholder") : t("auth.passwordPlaceholder")}
                aria-label={t("auth.passwordLabel")}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                className={styles.field}
              />
            </Field>
          )}
          <Turnstile
            key={captchaKey}
            onToken={onToken}
          />
          <button
            type="submit"
            disabled={busy || waitingForCaptcha}
            className={`${styles.action} ${styles.submit}`}
          >
            {busy
              ? "…"
              : mode === "reset"
                ? t("auth.sendResetLink")
                : mode === "signin"
                  ? t("auth.signIn")
                  : t("auth.createAccount")}
          </button>
          {error && (
            <p
              className={styles.error}
              role="alert"
            >
              {error}
            </p>
          )}
          {notice && (
            <p
              className={styles.notice}
              role="status"
            >
              {notice}
            </p>
          )}
          {mode === "signin" && PASSWORD_RESET_ENABLED && (
            <button
              type="button"
              onClick={() => switchMode("reset")}
              className={styles.modeSwitch}
            >
              {t("auth.forgotPassword")}
            </button>
          )}
        </form>

        <button
          onClick={() => switchMode(mode === "signin" ? "signup" : "signin")}
          className={styles.modeSwitch}
        >
          {mode === "reset"
            ? t("auth.backToSignIn")
            : mode === "signin"
              ? t("auth.switchToSignUp")
              : t("auth.switchToSignIn")}
        </button>

        {/* Under the form so the main action stays at the top (rule 1). */}
        <ul className={styles.proofList}>
          {AI_PROOF.map((key) => (
            <li
              key={key}
              className={styles.proof}
            >
              <span className={styles.proofIcon}>
                <BrandIcon
                  name="spark"
                  color={colors.accentBright}
                  size={14}
                />
              </span>
              {t(key)}
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
