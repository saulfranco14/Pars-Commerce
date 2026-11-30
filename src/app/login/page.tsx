"use client";

import { Suspense, useState, useEffect, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import * as yup from "yup";
import { setPasswordSchema } from "@/features/auth/validations/setPasswordForm";
import { ArrowRight, Lock, Shield } from "lucide-react";
import { BrandPanel } from "@/features/auth/components/BrandPanel";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { PanelLoadingScreen } from "@/components/layout/PanelLoadingScreen";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { AuthBrandMark } from "@/components/brand/AuthBrandMark";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { MobileAuthHeader } from "@/features/auth/components/MobileAuthHeader";
import { createClient } from "@/lib/supabase/client";
import { safeNextPath } from "@/lib/auth/safeNextPath";
import { studioLoginRegistrationHref } from "@/features/studio/helpers/entry";
import {
  isValidLoginIdentifier,
  loginIdentifierToEmail,
} from "@/lib/auth/staffLogin";
import { resolveUserError } from "@/lib/errors/resolveUserError";

function parseHashParams() {
  if (typeof window === "undefined") return {};
  const hash = window.location.hash?.slice(1) ?? "";
  return Object.fromEntries(new URLSearchParams(hash));
}

const loginSchema = yup.object({
  email: yup
    .string()
    .required("Escribe tu email o usuario")
    .test("identifier", "Ingresa un email o usuario válido", (value) =>
      isValidLoginIdentifier(value ?? ""),
    ),
  password: yup
    .string()
    .required("La contraseña es obligatoria")
    .min(6, "Mínimo 6 caracteres"),
});

type FieldErrors = Record<string, string>;

async function resolvePostLoginDestination(next: string): Promise<string> {
  if (next !== "/dashboard") return next;
  try {
    const response = await fetch("/api/me/platform-admin", {
      cache: "no-store",
    });
    if (!response.ok) return next;
    const payload = (await response.json()) as { isPlatformAdmin?: boolean };
    if (payload.isPlatformAdmin) return "/dashboard/plataforma";
    const legalResponse = await fetch("/api/legal/status", {
      cache: "no-store",
    });
    if (!legalResponse.ok) return next;
    const legal = (await legalResponse.json()) as {
      pending?: { tenant_id?: string } | null;
    };
    return legal.pending?.tenant_id
      ? `/dashboard/legal?tenant=${encodeURIComponent(legal.pending.tenant_id)}`
      : next;
  } catch {
    return next;
  }
}

const inputBase =
  "input-form mt-1 block w-full min-h-11 rounded-xl border px-3 py-2.5 text-base text-foreground placeholder:text-muted focus:outline-none focus:ring-2";
const inputNormal = `${inputBase} focus:border-accent focus:ring-accent/20`;
const inputError = `${inputBase} border-red-400 focus:border-red-400 focus:ring-red-400/20`;
const invalidRefreshToken = /invalid refresh token|refresh token not found/i;

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1.5 text-xs text-red-500 dark:text-red-400" role="alert">
      {message}
    </p>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeNextPath(searchParams.get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  // Once the password is accepted the login form never comes back: the panel's loading screen holds until it opens.
  const [entering, setEntering] = useState(false);
  const [inviteMode, setInviteMode] = useState<boolean | null>(null);
  const [isRecoveryMode, setIsRecoveryMode] = useState(false);
  const [setPasswordNew, setSetPasswordNew] = useState("");
  const [setPasswordConfirm, setSetPasswordConfirm] = useState("");
  const [setPasswordLoading, setSetPasswordLoading] = useState(false);
  const [setPasswordError, setSetPasswordError] = useState<string | null>(null);
  const [setPasswordFieldErrors, setSetPasswordFieldErrors] =
    useState<FieldErrors>({});
  const [setPasswordTouched, setSetPasswordTouched] = useState<
    Record<string, boolean>
  >({});

  const validateField = useCallback(
    async (field: string, value: string) => {
      try {
        await loginSchema.validateAt(field, {
          email,
          password,
          [field]: value,
        });
        setFieldErrors((prev) => {
          const next = { ...prev };
          delete next[field];
          return next;
        });
      } catch (err) {
        if (err instanceof yup.ValidationError) {
          setFieldErrors((prev) => ({ ...prev, [field]: err.message }));
        }
      }
    },
    [email, password],
  );

  const handleBlur = (field: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    validateField(field, field === "email" ? email : password);
  };

  useEffect(() => {
    const supabase = createClient();
    const params = parseHashParams();
    const hasToken = !!params.access_token;
    const isInvite = params.type === "invite";
    const isRecovery = params.type === "recovery";
    const showSetPassword = isInvite || isRecovery;

    if (hasToken && params.access_token && params.refresh_token) {
      supabase.auth
        .setSession({
          access_token: params.access_token,
          refresh_token: params.refresh_token,
        })
        .then(async ({ data: { session } }) => {
          if (session && showSetPassword) {
            setInviteMode(true);
            setIsRecoveryMode(isRecovery);
            setEmail(session.user.email ?? "");
          } else if (session) {
            window.history.replaceState(null, "", window.location.pathname);
            window.location.href = await resolvePostLoginDestination(next);
          }
        })
        .catch(() => setInviteMode(false));
    } else {
      // A token may have been revoked in Supabase (for example after a
      // password change or an old session). Clear only that local stale
      // session so the person can sign in again instead of staying stuck in a
      // refresh loop.
      supabase.auth.getSession().then(({ error }) => {
        if (error && invalidRefreshToken.test(error.message)) {
          void supabase.auth.signOut({ scope: "local" });
        }
      });
      setInviteMode(false);
    }
  }, [router, next]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    try {
      await loginSchema.validate({ email, password }, { abortEarly: false });
    } catch (err) {
      if (err instanceof yup.ValidationError) {
        const errors: FieldErrors = {};
        const allTouched: Record<string, boolean> = {};
        err.inner.forEach((e) => {
          if (e.path) {
            errors[e.path] = e.message;
            allTouched[e.path] = true;
          }
        });
        setFieldErrors(errors);
        setTouched((prev) => ({ ...prev, ...allTouched }));
        return;
      }
    }

    setFieldErrors({});
    setLoading(true);
    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: loginIdentifierToEmail(email),
      password,
    });
    if (signInError) {
      setLoading(false);
      setError(resolveUserError(signInError, "supabase"));
      return;
    }
    setEntering(true);
    router.push(await resolvePostLoginDestination(next));
    router.refresh();
  }

  async function handleSetPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSetPasswordError(null);

    try {
      await setPasswordSchema.validate(
        { newPassword: setPasswordNew, confirmPassword: setPasswordConfirm },
        { abortEarly: false },
      );
    } catch (err) {
      if (err instanceof yup.ValidationError) {
        const errors: FieldErrors = {};
        const allTouched: Record<string, boolean> = {};
        err.inner.forEach((e) => {
          if (e.path) {
            errors[e.path] = e.message;
            allTouched[e.path] = true;
          }
        });
        setSetPasswordFieldErrors(errors);
        setSetPasswordTouched((prev) => ({ ...prev, ...allTouched }));
        return;
      }
    }

    setSetPasswordFieldErrors({});
    setSetPasswordLoading(true);
    const supabase = createClient();
    const { error: updateError } = await supabase.auth.updateUser({
      password: setPasswordNew,
    });
    setSetPasswordLoading(false);
    if (updateError) {
      setSetPasswordError(resolveUserError(updateError, "supabase"));
      return;
    }
    window.history.replaceState(null, "", window.location.pathname);
    window.location.href = await resolvePostLoginDestination(next);
  }

  if (entering) return <PanelLoadingScreen />;

  if (inviteMode === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <LoadingBlock message="Cargando…" />
      </div>
    );
  }

  const errorBanner = (msg: string) => (
    <div
      className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 alert-error"
      role="alert"
    >
      {msg}
    </div>
  );

  if (inviteMode === true) {
    return (
      <div className="flex min-h-screen">
        <BrandPanel
          title={
            isRecoveryMode
              ? "Restablece tu contraseña"
              : "Establece tu contraseña"
          }
          subtitle={
            isRecoveryMode
              ? "Crea una nueva contraseña segura para tu cuenta."
              : "Crea una contraseña para acceder a tu cuenta"
          }
          animated
        />
        <div className="relative flex flex-1 items-center justify-center bg-background px-4 py-8">
          <div className="absolute right-4 top-4 z-10">
            <ThemeToggle />
          </div>
          <div className="w-full max-w-100 animate-auth-enter">
            <div className="mb-8 flex justify-center lg:hidden">
              <AuthBrandMark animated />
            </div>

            <div className="px-2 sm:px-4 lg:px-0">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-accent/10">
                <Lock className="h-5 w-5 text-accent" aria-hidden />
              </div>
              <h1 className="text-xl font-bold text-foreground text-center sm:text-2xl">
                {isRecoveryMode
                  ? "Restablece tu contraseña"
                  : "Establece tu contraseña"}
              </h1>
              <p className="mt-2 text-sm text-muted-foreground text-center">
                {isRecoveryMode
                  ? "Crea una nueva contraseña segura para tu cuenta"
                  : "Crea una contraseña para acceder a tu cuenta"}
              </p>
              <form
                onSubmit={handleSetPassword}
                className="mt-6 space-y-4"
                noValidate
              >
                {setPasswordError && errorBanner(setPasswordError)}
                <div>
                  <label
                    htmlFor="invite-email"
                    className="block text-sm font-medium text-muted-foreground"
                  >
                    Email
                  </label>
                  <input
                    id="invite-email"
                    type="email"
                    name="email"
                    value={email}
                    readOnly
                    autoComplete="off"
                    className={`${inputNormal} text-muted`}
                    aria-readonly
                  />
                </div>
                <div>
                  <PasswordInput
                    id="new-password"
                    label="Nueva contraseña"
                    name="new-password"
                    value={setPasswordNew}
                    onChange={(e) => {
                      setSetPasswordNew(e.target.value);
                      if (setPasswordTouched.newPassword) {
                        setPasswordSchema
                          .validateAt("newPassword", {
                            newPassword: e.target.value,
                            confirmPassword: setPasswordConfirm,
                          })
                          .then(() =>
                            setSetPasswordFieldErrors((p) => {
                              const n = { ...p };
                              delete n.newPassword;
                              return n;
                            }),
                          )
                          .catch((err) =>
                            setSetPasswordFieldErrors((p) => ({
                              ...p,
                              newPassword: err.message,
                            })),
                          );
                      }
                    }}
                    onBlur={() => {
                      setSetPasswordTouched((p) => ({
                        ...p,
                        newPassword: true,
                      }));
                      setPasswordSchema
                        .validateAt("newPassword", {
                          newPassword: setPasswordNew,
                          confirmPassword: setPasswordConfirm,
                        })
                        .then(() =>
                          setSetPasswordFieldErrors((p) => {
                            const n = { ...p };
                            delete n.newPassword;
                            return n;
                          }),
                        )
                        .catch((err) =>
                          setSetPasswordFieldErrors((p) => ({
                            ...p,
                            newPassword: err.message,
                          })),
                        );
                    }}
                    required
                    minLength={6}
                    inputClassName={
                      setPasswordTouched.newPassword &&
                      setPasswordFieldErrors.newPassword
                        ? inputError
                        : inputNormal
                    }
                    autoComplete="new-password"
                    placeholder="Mínimo 6 caracteres"
                    aria-invalid={!!setPasswordFieldErrors.newPassword}
                  />
                  <FieldError
                    message={
                      setPasswordTouched.newPassword
                        ? setPasswordFieldErrors.newPassword
                        : undefined
                    }
                  />
                </div>
                <div>
                  <PasswordInput
                    id="new-password-confirm"
                    label="Confirmar contraseña"
                    name="new-password-confirm"
                    value={setPasswordConfirm}
                    onChange={(e) => {
                      setSetPasswordConfirm(e.target.value);
                      if (setPasswordTouched.confirmPassword) {
                        setPasswordSchema
                          .validateAt("confirmPassword", {
                            newPassword: setPasswordNew,
                            confirmPassword: e.target.value,
                          })
                          .then(() =>
                            setSetPasswordFieldErrors((p) => {
                              const n = { ...p };
                              delete n.confirmPassword;
                              return n;
                            }),
                          )
                          .catch((err) =>
                            setSetPasswordFieldErrors((p) => ({
                              ...p,
                              confirmPassword: err.message,
                            })),
                          );
                      }
                    }}
                    onBlur={() => {
                      setSetPasswordTouched((p) => ({
                        ...p,
                        confirmPassword: true,
                      }));
                      setPasswordSchema
                        .validateAt("confirmPassword", {
                          newPassword: setPasswordNew,
                          confirmPassword: setPasswordConfirm,
                        })
                        .then(() =>
                          setSetPasswordFieldErrors((p) => {
                            const n = { ...p };
                            delete n.confirmPassword;
                            return n;
                          }),
                        )
                        .catch((err) =>
                          setSetPasswordFieldErrors((p) => ({
                            ...p,
                            confirmPassword: err.message,
                          })),
                        );
                    }}
                    required
                    minLength={6}
                    inputClassName={
                      setPasswordTouched.confirmPassword &&
                      setPasswordFieldErrors.confirmPassword
                        ? inputError
                        : inputNormal
                    }
                    autoComplete="new-password"
                    aria-invalid={!!setPasswordFieldErrors.confirmPassword}
                  />
                  <FieldError
                    message={
                      setPasswordTouched.confirmPassword
                        ? setPasswordFieldErrors.confirmPassword
                        : undefined
                    }
                  />
                </div>
                <button
                  type="submit"
                  disabled={setPasswordLoading}
                  className="group w-full min-h-12 cursor-pointer rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground transition-all hover:bg-accent-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 flex items-center justify-center gap-2"
                >
                  {setPasswordLoading ? "Guardando..." : "Guardar y entrar"}
                  {!setPasswordLoading && (
                    <ArrowRight
                      className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Normal login
  return (
    <div className="flex min-h-screen">
      <BrandPanel animated />
      <div className="relative flex flex-1 items-center justify-center bg-background px-4 py-8">
        <MobileAuthHeader accountHref="/registro" accountLabel="Crear cuenta" />
        {/* Mobile background decoration */}
        <div
          className="absolute inset-0 opacity-[0.02] dark:opacity-[0.04] lg:hidden"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
          aria-hidden
        />
        <div className="relative w-full max-w-100 animate-auth-enter pt-20 lg:pt-0">
          {/* Card */}
          <div className="px-2 sm:px-4 lg:px-0">
            <h1 className="text-xl font-bold text-foreground sm:text-2xl">
              Iniciar sesión
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Ingresa con tu email o el usuario que te dio el negocio
            </p>
            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              {error && errorBanner(error)}
              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-muted-foreground"
                >
                  Email o usuario
                </label>
                <input
                  id="email"
                  type="text"
                  inputMode="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (touched.email) validateField("email", e.target.value);
                  }}
                  onBlur={() => handleBlur("email")}
                  required
                  className={
                    touched.email && fieldErrors.email
                      ? inputError
                      : inputNormal
                  }
                  autoComplete="username"
                  placeholder="tu@email.com o usuario"
                  aria-invalid={!!(touched.email && fieldErrors.email)}
                />
                <FieldError
                  message={touched.email ? fieldErrors.email : undefined}
                />
              </div>
              <div>
                <PasswordInput
                  id="password"
                  label="Contraseña"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (touched.password)
                      validateField("password", e.target.value);
                  }}
                  onBlur={() => handleBlur("password")}
                  required
                  inputClassName={
                    touched.password && fieldErrors.password
                      ? inputError
                      : inputNormal
                  }
                  autoComplete="current-password"
                  placeholder="Tu contraseña"
                  aria-invalid={!!(touched.password && fieldErrors.password)}
                />
                <FieldError
                  message={touched.password ? fieldErrors.password : undefined}
                />
                <p className="mt-1.5 text-right">
                  <Link
                    href="/login/olvidar"
                    className="text-xs font-medium text-accent hover:text-accent-hover focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 rounded cursor-pointer"
                  >
                    ¿Olvidaste tu contraseña?
                  </Link>
                </p>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="group w-full min-h-12 cursor-pointer rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground transition-all hover:bg-accent-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 flex items-center justify-center gap-2"
              >
                {loading ? "Entrando..." : "Entrar"}
                {!loading && (
                  <ArrowRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden
                  />
                )}
              </button>
            </form>

            <div className="mt-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-border" />
              <span className="text-xs text-muted-foreground">o</span>
              <div className="h-px flex-1 bg-border" />
            </div>

            <p className="mt-5 text-center text-sm text-muted-foreground">
              ¿No tienes cuenta?{" "}
              <Link
                href={studioLoginRegistrationHref(next)}
                className="font-semibold text-accent transition-colors hover:text-accent-hover focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 rounded"
              >
                Regístrate gratis
              </Link>
            </p>
          </div>

          {/* Mobile trust signal */}
          <div className="mt-6 flex items-center justify-center gap-2 lg:hidden">
            <Shield
              className="h-3.5 w-3.5 text-muted-foreground/50"
              aria-hidden
            />
            <span className="text-xs text-muted-foreground/50">
              Conexión segura y cifrada
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background">
          <LoadingBlock message="Cargando…" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
