"use client";

import React, { useState } from "react";
import { useApp } from "@/store/app";
import { useI18n } from "@/lib/i18n";
import { apiPost } from "@/hooks/use-api";
import { Avatar } from "@/components/platform/ui-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BookOpen, GraduationCap, LineChart, ShieldCheck, Sparkles, Loader2, Globe } from "lucide-react";
import { LangToggle } from "@/components/platform/app-shell";
import { toast } from "sonner";
import type { SessionUser } from "@/lib/types";

const demoAccounts = [
  {
    email: "sarah@learnhub.dev",
    name: "Sarah Chen",
    roleKey: "roleInstructor" as const,
    icon: LineChart,
    color: "indigo",
    noteKey: "demoNoteInstructor" as const,
  },
  {
    email: "liam@student.dev",
    name: "Liam Petrov",
    roleKey: "roleStudent" as const,
    icon: GraduationCap,
    color: "blue",
    noteKey: "demoNoteStudent" as const,
  },
  {
    email: "admin@learnhub.dev",
    name: "Marcus Webb",
    roleKey: "roleAdmin" as const,
    icon: ShieldCheck,
    color: "slate",
    noteKey: "demoNoteAdmin" as const,
  },
];

type Mode = "login" | "signup";
type SignupRole = "STUDENT" | "INSTRUCTOR";

const REGISTER_ERRORS: Record<string, string> = {
  EMAIL_TAKEN: "errEmailTaken",
  INVALID_EMAIL: "errInvalidEmail",
  WEAK_PASSWORD: "errWeakPassword",
  INVALID_NAME: "errInvalidName",
  TOO_MANY_REQUESTS: "errTooMany",
};

export function AuthView() {
  const { t } = useI18n();
  const { setUser, view, pendingCourseId, clearCheckoutIntent, openCourse } = useApp();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [country, setCountry] = useState("");
  const [signupRole, setSignupRole] = useState<SignupRole>("STUDENT");
  const [busy, setBusy] = useState<string | null>(null);
  const isCheckout = view === "login" && !!pendingCourseId;

  function afterAuth(user: SessionUser) {
    setUser(user);
    if (pendingCourseId) {
      const cid = pendingCourseId;
      clearCheckoutIntent();
      openCourse(cid);
    }
  }

  async function login(mail: string, pass: string, tag: string) {
    setBusy(tag);
    const { ok, data } = await apiPost<{ user?: SessionUser; error?: string }>("/api/auth/login", {
      email: mail,
      password: pass,
    });
    setBusy(null);
    if (!ok || !data?.user) {
      toast.error(data?.error === "TOO_MANY_REQUESTS" ? t("errTooMany") : t("invalidCreds"));
      return;
    }
    afterAuth(data.user);
  }

  async function register(e: React.FormEvent) {
    e.preventDefault();
    setBusy("signup");
    const { ok, data } = await apiPost<{ user: SessionUser }>("/api/auth/register", {
      name,
      email,
      password,
      role: signupRole,
      country: country || undefined,
    });
    setBusy(null);
    if (!ok || !data?.user) {
      const errKey = REGISTER_ERRORS[(data as { error?: string } | null)?.error ?? ""] ?? "errRegisterFailed";
      toast.error(t(errKey));
      return;
    }
    toast.success(t(signupRole === "INSTRUCTOR" ? "signupSuccessInstructor" : "signupSuccessStudent"));
    afterAuth(data.user);
  }

  const roleCards: { value: SignupRole; icon: typeof GraduationCap; titleKey: string }[] = [
    { value: "STUDENT", icon: GraduationCap, titleKey: "signupRoleStudent" },
    { value: "INSTRUCTOR", icon: LineChart, titleKey: "signupRoleInstructor" },
  ];

  return (
    <div className="flex min-h-screen bg-slate-950">
      {/* left branding panel */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-700 p-12 text-white lg:flex">
        <div className="absolute inset-0 opacity-10" aria-hidden>
          <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="authgrid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path d="M32 0H0v32" fill="none" stroke="white" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#authgrid)" />
          </svg>
        </div>
        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
              <BookOpen className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold">LearnHub</span>
          </div>
          <LangToggle light />
        </div>
        <div className="relative max-w-md space-y-6">
          <h2 className="text-4xl font-bold leading-tight tracking-tight">
            {t("authMarketingTitle")}
          </h2>
          <p className="text-lg leading-relaxed text-white/80">
            {t("authMarketingBody")}
          </p>
          <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
            <Sparkles className="h-5 w-5 shrink-0" />
            <p className="text-sm text-white/90">
              {t("authMarketingFeatures")}
            </p>
          </div>
        </div>
        <p className="relative text-sm text-white/60">© 2026 LearnHub — {t("footerRights")}</p>
      </div>

      {/* right auth panel */}
      <div className="relative flex w-full items-center justify-center bg-slate-50 px-6 py-12 lg:w-1/2">
        <div className="absolute right-4 top-4 lg:hidden">
          <LangToggle />
        </div>
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
              <BookOpen className="h-4.5 w-4.5" />
            </div>
            <span className="text-lg font-bold text-slate-900">LearnHub</span>
          </div>

          {/* mode tabs */}
          <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                mode === "login" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {t("signIn")}
            </button>
            <button
              type="button"
              onClick={() => setMode("signup")}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                mode === "signup" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {t("createAccount")}
            </button>
          </div>

          {mode === "login" ? (
            <>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t("loginTitle")}</h1>
              <p className="mt-1.5 text-sm text-muted-foreground">{t("loginSubtitle")}</p>

              {isCheckout && (
                <div className="mt-4 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-700">
                  {t("authCheckoutReturn")}
                </div>
              )}

              <form
                className="mt-6 space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  login(email, password, "form");
                }}
              >
                <div className="space-y-1.5">
                  <Label htmlFor="email">{t("email")}</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="password">{t("password")}</Label>
                  <Input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="demo123"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700" disabled={busy === "form"}>
                  {busy === "form" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {busy === "form" ? t("signingIn") : t("signIn")}
                </Button>
              </form>

              <p className="mt-5 text-center text-sm">
                <button
                  type="button"
                  onClick={() => setMode("signup")}
                  className="font-medium text-indigo-600 hover:text-indigo-700 hover:underline"
                >
                  {t("noAccountSignup")}
                </button>
              </p>

              <div className="my-6 flex items-center gap-3">
                <div className="h-px flex-1 bg-border" />
                <span className="text-xs font-medium text-muted-foreground">{t("quickLogin")}</span>
                <div className="h-px flex-1 bg-border" />
              </div>

              <div className="space-y-2.5">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => login(acc.email, "demo123", acc.email)}
                    disabled={!!busy}
                    className="flex w-full items-center gap-3 rounded-xl border bg-white p-3.5 text-left shadow-sm transition hover:border-indigo-300 hover:shadow-md disabled:opacity-60"
                  >
                    <Avatar name={acc.name} color={acc.color} size="lg" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">{acc.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {t(acc.roleKey)} · {t(acc.noteKey)}
                      </p>
                    </div>
                    {busy === acc.email ? (
                      <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                    ) : (
                      <acc.icon className="h-5 w-5 text-slate-400" />
                    )}
                  </button>
                ))}
              </div>
              <p className="mt-6 text-center text-xs text-muted-foreground">{t("quickLoginHint")}</p>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">{t("signupTitle")}</h1>
              <p className="mt-1.5 text-sm text-muted-foreground">{t("signupSubtitle")}</p>

              <form className="mt-6 space-y-4" onSubmit={register}>
                <div className="space-y-1.5">
                  <Label htmlFor="name">{t("signupName")}</Label>
                  <Input
                    id="name"
                    type="text"
                    autoComplete="name"
                    placeholder="Ada Lovelace"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    minLength={2}
                    maxLength={60}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="signup-email">{t("email")}</Label>
                  <Input
                    id="signup-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="signup-password">{t("password")}</Label>
                  <Input
                    id="signup-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    maxLength={100}
                  />
                  <p className="text-xs text-muted-foreground">{t("passwordMinHint")}</p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="country">{t("signupCountry")}</Label>
                  <div className="relative">
                    <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      id="country"
                      type="text"
                      autoComplete="country-name"
                      placeholder="Egypt"
                      className="pl-9"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      maxLength={60}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>{t("signupRole")}</Label>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {roleCards.map((rc) => (
                      <button
                        key={rc.value}
                        type="button"
                        onClick={() => setSignupRole(rc.value)}
                        className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-left transition ${
                          signupRole === rc.value
                            ? "border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500"
                            : "border-slate-200 bg-white hover:border-indigo-300"
                        }`}
                      >
                        <rc.icon
                          className={`mt-0.5 h-5 w-5 shrink-0 ${
                            signupRole === rc.value ? "text-indigo-600" : "text-slate-400"
                          }`}
                        />
                        <span className="text-xs font-medium leading-snug text-slate-700">
                          {t(rc.titleKey)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <Button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700" disabled={busy === "signup"}>
                  {busy === "signup" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {busy === "signup" ? t("creatingAccount") : t("createAccount")}
                </Button>
              </form>

              <p className="mt-5 text-center text-sm">
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="font-medium text-indigo-600 hover:text-indigo-700 hover:underline"
                >
                  {t("haveAccountLogin")}
                </button>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
