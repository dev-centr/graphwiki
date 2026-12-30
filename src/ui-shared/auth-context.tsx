import * as Dialog from "@kobalte/core/dialog";
import type { JSX } from "@solidjs/web";
import { createContext, createSignal, For, onSettled, Show, useContext } from "solid-js";
import { Button } from "../ui-modern/components/ui/button.tsx";
import { CloseIcon } from "../ui-modern/components/ui/icons.tsx";
import { Input } from "../ui-modern/components/ui/input.tsx";
import { useSiteConfig } from "../ui-modern/lib/site-config-context.tsx";
import type { AuthUser } from "../ui-modern/lib/types.ts";

export interface AuthContextValue {
  user: () => AuthUser | null;
  hasUsers: () => boolean;
  unreadCount: () => number;
  refreshAuth: () => Promise<void>;
  openAuthModal: (tab?: "login" | "register" | "reset") => void;
  startDemoAdmin: (handle?: string) => Promise<void>;
  exitDemoAdmin: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>();

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider (or AppShell / ClassicShell)");
  return ctx;
}

export function AuthProvider(props: { children?: JSX.Element }) {
  const { config, demoMode, demoRetentionDays, refreshConfig } = useSiteConfig();

  const [user, setUser] = createSignal<AuthUser | null>(null);
  const [hasUsers, setHasUsers] = createSignal(false);
  const [unreadCount, setUnreadCount] = createSignal(0);

  const [authOpen, setAuthOpen] = createSignal(false);
  const [authTab, setAuthTab] = createSignal<"login" | "register" | "reset" | "oauth_complete">("login");
  const [username, setUsername] = createSignal("");
  const [email, setEmail] = createSignal("");
  const [password, setPassword] = createSignal("");
  const [resetIdentifier, setResetIdentifier] = createSignal("");
  const [resetToken, setResetToken] = createSignal("");
  const [resetNewPass, setResetNewPass] = createSignal("");
  const [demoHandleInput, setDemoHandleInput] = createSignal("demo-admin");
  const [oauthProviders, setOauthProviders] = createSignal<Array<{ id: string; name: string }>>([]);
  const [oauthPendingToken, setOauthPendingToken] = createSignal("");
  const [oauthPendingInfo, setOauthPendingInfo] = createSignal<{
    provider: string;
    email: string;
    displayName: string;
    suggestedUsername: string;
  } | null>(null);
  const [authMessage, setAuthMessage] = createSignal<{ kind: "ok" | "err"; text: string } | null>(null);

  const refreshAuth = async () => {
    try {
      const res = await fetch("/api/v1/auth/me");
      if (!res.ok) return;
      const data = await res.json();
      setUser(data.user ?? null);
      setHasUsers(Boolean(data.hasUsers));
      if (data.user?.role === "admin") {
        const nr = await fetch("/api/v1/admin/notifications");
        if (nr.ok) setUnreadCount(Number((await nr.json()).unreadCount || 0));
      } else {
        setUnreadCount(0);
      }
    } catch {
      // ignore during SSR
    }
  };

  const startDemoAdmin = async (handle?: string) => {
    const res = await fetch("/api/v1/demo/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ handle: (handle || demoHandleInput() || "demo-admin").trim() }),
    });
    if (res.ok) {
      setAuthOpen(false);
      await refreshConfig();
    }
  };

  const exitDemoAdmin = async () => {
    await fetch("/api/v1/demo/session", { method: "DELETE" });
    await refreshConfig();
  };

  const loadOAuthProviders = async () => {
    try {
      const res = await fetch("/api/v1/auth/oauth/providers");
      if (res.ok) {
        const data = await res.json();
        setOauthProviders(Array.isArray(data.providers) ? data.providers : []);
      }
    } catch {
      // ignore
    }
  };

  const checkPendingOAuthSignup = async () => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const token = params.get("oauth_signup");
    if (!token) return;
    params.delete("oauth_signup");
    const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}${window.location.hash}`;
    window.history.replaceState({}, "", nextUrl);
    try {
      const res = await fetch(`/api/v1/auth/oauth/pending?token=${encodeURIComponent(token)}`);
      if (!res.ok) {
        setAuthMessage({ kind: "err", text: "OAuth signup link expired or was already used. Please try again." });
        setAuthTab("login");
        setAuthOpen(true);
        return;
      }
      const data = await res.json();
      setOauthPendingToken(token);
      setOauthPendingInfo(data.pending);
      setUsername(data.pending.suggestedUsername || "");
      setEmail(data.pending.email || "");
      setPassword("");
      setAuthMessage(null);
      setAuthTab("oauth_complete");
      setAuthOpen(true);
    } catch {
      // ignore
    }
  };

  onSettled(() => {
    if (typeof window === "undefined") return;
    void refreshAuth();
    void loadOAuthProviders();
    void checkPendingOAuthSignup();
  });

  const openAuthModal = (tab: "login" | "register" | "reset" = "login") => {
    setAuthMessage(null);
    setAuthTab(tab);
    setAuthOpen(true);
  };

  const submitLogin = async (e: Event) => {
    e.preventDefault();
    setAuthMessage(null);
    const res = await fetch("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: username(), password: password() }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAuthMessage({ kind: "err", text: data.error || "Sign in failed." });
      return;
    }
    await refreshAuth();
    setAuthOpen(false);
    setPassword("");
  };

  const submitRegister = async (e: Event) => {
    e.preventDefault();
    setAuthMessage(null);
    const res = await fetch("/api/v1/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: username(), email: email(), password: password() }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAuthMessage({ kind: "err", text: data.error || "Registration failed." });
      return;
    }
    await refreshAuth();
    setAuthOpen(false);
    setPassword("");
  };

  const submitResetRequest = async (e: Event) => {
    e.preventDefault();
    setAuthMessage(null);
    const res = await fetch("/api/v1/auth/reset/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: resetIdentifier() }),
    });
    const data = await res.json();
    if (data.devResetToken) {
      setResetToken(data.devResetToken);
      setAuthMessage({ kind: "ok", text: "Local dev reset token populated below (single-use)." });
    } else {
      setAuthMessage({ kind: res.ok ? "ok" : "err", text: data.message || data.error });
    }
  };

  const submitResetConfirm = async (e: Event) => {
    e.preventDefault();
    setAuthMessage(null);
    const res = await fetch("/api/v1/auth/reset/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: resetToken(), newPassword: resetNewPass() }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAuthMessage({ kind: "err", text: data.error || "Reset failed." });
      return;
    }
    setAuthMessage({ kind: "ok", text: "Password updated! Sign in with your new password." });
    setAuthTab("login");
    setResetNewPass("");
    setResetToken("");
  };

  const submitOAuthComplete = async (e: Event) => {
    e.preventDefault();
    setAuthMessage(null);
    const res = await fetch("/api/v1/auth/oauth/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: oauthPendingToken(),
        username: username(),
        email: email(),
        password: password(),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAuthMessage({ kind: "err", text: data.error || "Could not finish account setup." });
      return;
    }
    setOauthPendingToken("");
    setOauthPendingInfo(null);
    setPassword("");
    await refreshAuth();
    setAuthOpen(false);
  };

  const logout = async () => {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    await refreshAuth();
  };

  return (
    <AuthContext value={{ user, hasUsers, unreadCount, refreshAuth, openAuthModal, startDemoAdmin, exitDemoAdmin, logout }}>
      {props.children}

      {/* Shared Auth Dialog (stable outer height + Demo Admin CTA when demoMode is enabled) */}
      <Dialog.Root open={authOpen()} onOpenChange={setAuthOpen}>
        <Dialog.Portal>
          <Dialog.Overlay class="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs" />
          <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
            <Dialog.Content class="w-full max-w-md rounded-[var(--radius-panel)] border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-6 shadow-[var(--shadow-dialog)]">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <Dialog.Title class="text-lg font-semibold text-[var(--ink-primary)]">{config().siteName} Account</Dialog.Title>
                  <Dialog.Description class="mt-0.5 text-xs text-[var(--ink-secondary)]">
                    {demoMode()
                      ? `Launch a private Demo Admin workspace (${demoRetentionDays()}-day retention), or sign in with an instance account.`
                      : hasUsers()
                        ? "Sign in to edit pages or open the Admin Panel."
                        : "First registered account becomes the wiki administrator."}
                  </Dialog.Description>
                </div>
                <Dialog.CloseButton class="rounded p-1 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] cursor-pointer" aria-label="Close account dialog">
                  <CloseIcon />
                </Dialog.CloseButton>
              </div>

              <Show when={demoMode()}>
                <div class="mt-4 rounded-[var(--radius-control)] border border-[var(--accent-primary)]/30 bg-[var(--accent-primary-soft)] p-3 space-y-2">
                  <div class="text-xs font-semibold text-[var(--ink-primary)]">Try as Demo Admin ({demoRetentionDays()}-Day Workspace)</div>
                  <p class="text-[0.72rem] text-[var(--ink-secondary)]">
                    Customize branding, icon, colors, or web interface privately — saved for {demoRetentionDays()} days — then export a version-signed Config Digest.
                  </p>
                  <div class="flex gap-2">
                    <Input
                      value={demoHandleInput()}
                      onInput={(e) => setDemoHandleInput(e.currentTarget.value)}
                      placeholder="Sandbox handle"
                      class="h-8 text-xs"
                    />
                    <Button size="sm" onClick={() => void startDemoAdmin()}>
                      Start Demo
                    </Button>
                  </div>
                </div>
              </Show>

              <div class="mt-4 grid grid-cols-3 gap-1 rounded-[var(--radius-pill)] border border-[var(--border-subtle)] bg-[var(--surface-muted)] p-1" role="tablist">
                <For
                  each={[
                    { value: "login" as const, label: "Sign in" },
                    { value: "register" as const, label: hasUsers() ? "Register" : "Create Admin" },
                    { value: "reset" as const, label: "Reset" },
                  ]}
                >
                  {(tab) => (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={authTab() === tab.value ? "true" : "false"}
                      onClick={() => {
                        setAuthMessage(null);
                        setAuthTab(tab.value);
                      }}
                      class={`cursor-pointer rounded-[var(--radius-pill)] px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        authTab() === tab.value
                          ? "bg-[var(--surface-elevated)] text-[var(--ink-primary)] shadow-soft-sm"
                          : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  )}
                </For>
              </div>

              <div class="mt-4 min-h-[21rem]">
                <Show when={authMessage()}>
                  {(msg) => (
                    <div
                      class={`mb-3 rounded-[var(--radius-control)] border px-3 py-2 text-xs ${
                        msg().kind === "ok"
                          ? "border-[var(--accent-verified)]/35 bg-[var(--accent-verified-soft)] text-[var(--accent-verified)]"
                          : "border-[var(--accent-danger)]/35 bg-[var(--accent-danger-soft)] text-[var(--accent-danger)]"
                      }`}
                    >
                      {msg().text}
                    </div>
                  )}
                </Show>
                <Show when={authTab() === "oauth_complete"}>
                  <form onSubmit={submitOAuthComplete} class="space-y-3">
                    <div class="rounded-[var(--radius-control)] border border-[var(--accent-primary)]/30 bg-[var(--accent-primary-soft)] p-3 text-xs text-[var(--ink-secondary)]">
                      <div class="font-semibold text-[var(--ink-primary)]">Finish setting up your account</div>
                      <p class="mt-0.5">
                        Verified via <strong>{oauthPendingInfo()?.provider || "OAuth"}</strong>. Your account is not
                        created until you pick a username and local password below.
                      </p>
                    </div>
                    <label class="block space-y-1">
                      <span class="text-xs font-medium text-[var(--ink-secondary)]">Username</span>
                      <Input required value={username()} onInput={(e) => setUsername(e.currentTarget.value)} autocomplete="username" />
                    </label>
                    <label class="block space-y-1">
                      <span class="text-xs font-medium text-[var(--ink-secondary)]">Email</span>
                      <Input type="email" required value={email()} onInput={(e) => setEmail(e.currentTarget.value)} autocomplete="email" />
                    </label>
                    <label class="block space-y-1">
                      <span class="text-xs font-medium text-[var(--ink-secondary)]">Local Password (8+ chars)</span>
                      <Input type="password" required minlength={8} value={password()} onInput={(e) => setPassword(e.currentTarget.value)} autocomplete="new-password" />
                    </label>
                    <div class="flex gap-2">
                      <Button type="submit" class="flex-1">Create Account</Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setOauthPendingToken("");
                          setOauthPendingInfo(null);
                          setAuthTab("login");
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                </Show>
                <Show when={authTab() === "login"}>
                  <form onSubmit={submitLogin} class="space-y-3">
                    <label class="block space-y-1">
                      <span class="text-xs font-medium text-[var(--ink-secondary)]">Username or email</span>
                      <Input required value={username()} onInput={(e) => setUsername(e.currentTarget.value)} autocomplete="username" />
                    </label>
                    <label class="block space-y-1">
                      <span class="text-xs font-medium text-[var(--ink-secondary)]">Password</span>
                      <Input type="password" required minlength={8} value={password()} onInput={(e) => setPassword(e.currentTarget.value)} autocomplete="current-password" />
                    </label>
                    <Button type="submit" class="w-full">Sign in</Button>
                    <button type="button" onClick={() => setAuthTab("reset")} class="block w-full text-center text-xs text-[var(--accent-primary)] hover:underline cursor-pointer pt-1">
                      Forgot password? Reset it right here
                    </button>
                  </form>
                  <Show when={oauthProviders().length > 0}>
                    <div class="mt-4 space-y-2 border-t border-[var(--border-subtle)] pt-3">
                      <div class="text-[0.68rem] text-center text-[var(--ink-muted)]">Or continue with an identity provider</div>
                      <div class="flex flex-col gap-1.5">
                        <For each={oauthProviders()}>
                          {(p) => (
                            <a href={`/api/v1/auth/oauth/${encodeURIComponent(p.id)}/start`} class="no-underline">
                              <Button type="button" variant="outline" size="sm" class="w-full">Continue with {p.name}</Button>
                            </a>
                          )}
                        </For>
                      </div>
                    </div>
                  </Show>
                </Show>
                <Show when={authTab() === "register"}>
                  <form onSubmit={submitRegister} class="space-y-3">
                    <label class="block space-y-1">
                      <span class="text-xs font-medium text-[var(--ink-secondary)]">Username</span>
                      <Input required value={username()} onInput={(e) => setUsername(e.currentTarget.value)} />
                    </label>
                    <label class="block space-y-1">
                      <span class="text-xs font-medium text-[var(--ink-secondary)]">Email</span>
                      <Input type="email" required value={email()} onInput={(e) => setEmail(e.currentTarget.value)} />
                    </label>
                    <label class="block space-y-1">
                      <span class="text-xs font-medium text-[var(--ink-secondary)]">Password (8+ chars)</span>
                      <Input type="password" required minlength={8} value={password()} onInput={(e) => setPassword(e.currentTarget.value)} />
                    </label>
                    <Button type="submit" class="w-full">{hasUsers() ? "Create editor account" : "Create admin account"}</Button>
                  </form>
                  <Show when={oauthProviders().length > 0}>
                    <div class="mt-4 space-y-2 border-t border-[var(--border-subtle)] pt-3">
                      <div class="text-[0.68rem] text-center text-[var(--ink-muted)]">New OAuth signups set a username &amp; local password atomically</div>
                      <div class="flex flex-col gap-1.5">
                        <For each={oauthProviders()}>
                          {(p) => (
                            <a href={`/api/v1/auth/oauth/${encodeURIComponent(p.id)}/start`} class="no-underline">
                              <Button type="button" variant="outline" size="sm" class="w-full">Sign up with {p.name}</Button>
                            </a>
                          )}
                        </For>
                      </div>
                    </div>
                  </Show>
                </Show>
                <Show when={authTab() === "reset"}>
                  <div class="space-y-3">
                    <form onSubmit={submitResetRequest} class="space-y-2">
                      <label class="block space-y-1">
                        <span class="text-xs font-medium text-[var(--ink-secondary)]">Username or email</span>
                        <Input required value={resetIdentifier()} onInput={(e) => setResetIdentifier(e.currentTarget.value)} />
                      </label>
                      <Button type="submit" variant="secondary" size="sm" class="w-full">Request reset token</Button>
                    </form>
                    <form onSubmit={submitResetConfirm} class="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                      <label class="block space-y-1">
                        <span class="text-xs font-medium text-[var(--ink-secondary)]">Reset token</span>
                        <Input required value={resetToken()} onInput={(e) => setResetToken(e.currentTarget.value)} />
                      </label>
                      <label class="block space-y-1">
                        <span class="text-xs font-medium text-[var(--ink-secondary)]">New password</span>
                        <Input type="password" required minlength={8} value={resetNewPass()} onInput={(e) => setResetNewPass(e.currentTarget.value)} />
                      </label>
                      <Button type="submit" size="sm" class="w-full">Confirm reset</Button>
                    </form>
                  </div>
                </Show>
              </div>
            </Dialog.Content>
          </div>
        </Dialog.Portal>
      </Dialog.Root>
    </AuthContext>
  );
}
