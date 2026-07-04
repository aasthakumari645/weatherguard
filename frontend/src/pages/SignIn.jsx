import React, { useState } from "react";
import { useAuth } from "../lib/AuthContext";

const STORM_BG =
    "https://images.unsplash.com/photo-1599806112354-67f8b5425a06?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMjV8MHwxfHNlYXJjaHwyfHxkYXJrJTIwc3Rvcm15JTIwY2xvdWRzJTIwbmlnaHR8ZW58MHx8fHwxNzgzMTY2ODI3fDA&ixlib=rb-4.1.0&q=85";

function GoogleIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.75h3.57c2.08-1.92 3.28-4.74 3.28-8.07z" fill="#4285F4"/>
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.75c-.99.66-2.26 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
            <path d="M5.84 14.12A6.98 6.98 0 015.42 12c0-.74.13-1.46.36-2.12V7.04H2.18A11 11 0 001 12c0 1.77.43 3.45 1.18 4.96l3.66-2.84z" fill="#FBBC05"/>
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.04l3.66 2.84C6.71 7.28 9.14 5.38 12 5.38z" fill="#EA4335"/>
        </svg>
    );
}
function GithubIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 .3a12 12 0 00-3.8 23.38c.6.12.83-.26.83-.58v-2.03c-3.34.72-4.04-1.61-4.04-1.61-.55-1.38-1.34-1.75-1.34-1.75-1.1-.75.08-.73.08-.73 1.21.09 1.85 1.24 1.85 1.24 1.08 1.84 2.82 1.31 3.51 1 .11-.78.42-1.32.77-1.62-2.67-.31-5.47-1.34-5.47-5.95 0-1.32.47-2.4 1.24-3.24-.13-.3-.54-1.53.12-3.19 0 0 1.02-.32 3.34 1.24a11.5 11.5 0 016.08 0c2.32-1.56 3.33-1.24 3.33-1.24.67 1.66.25 2.89.13 3.19.77.84 1.24 1.92 1.24 3.24 0 4.62-2.8 5.63-5.48 5.93.43.37.81 1.1.81 2.22v3.29c0 .32.22.71.83.58A12 12 0 0012 .3" />
        </svg>
    );
}

export default function SignIn() {
    const { providers, devLogin, socialLoginUrl } = useAuth();
    const [showDev, setShowDev] = useState(false);
    const [email, setEmail] = useState("");
    const [name, setName] = useState("");
    const [provider, setProvider] = useState("google");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const handleSocial = (p) => {
        if (!providers[p]) {
            setShowDev(true);
            setProvider(p);
            return;
        }
        window.location.href = socialLoginUrl(p);
    };

    const handleDevSubmit = async (e) => {
        e.preventDefault();
        setError("");
        if (!email) return setError("Email is required");
        setSubmitting(true);
        try {
            await devLogin({ email: email.trim(), name: name.trim(), provider });
            // AuthContext refreshMe / navigation handled by App
        } catch (err) {
            setError(err?.response?.data?.message || "Login failed");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div
            className="min-h-screen flex items-center justify-center px-4 py-10 relative"
            data-testid="signin-page"
        >
            <div
                className="absolute inset-0 -z-10"
                style={{
                    backgroundImage: `linear-gradient(rgba(9,10,15,0.85), rgba(9,10,15,0.95)), url(${STORM_BG})`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                }}
            />

            <div className="w-full max-w-md wg-glass p-8 wg-fade-up rounded-sm">
                <div className="flex items-center gap-3 mb-8">
                    <div className="w-10 h-10 flex items-center justify-center bg-[#FBBF24] text-black font-black font-display text-lg rounded-sm">
                        WG
                    </div>
                    <div>
                        <div className="wg-label">Restricted / Invite-Only</div>
                        <div className="font-display font-black text-white text-lg leading-tight">WeatherGuard</div>
                    </div>
                </div>

                <h1 className="font-display text-4xl font-black text-white leading-none mb-3">
                    Meteorological<br />Control Terminal
                </h1>
                <p className="text-[#94A3B8] mb-8 text-sm leading-relaxed">
                    Authenticate to request access. Approved operators receive weather alerts
                    directly to their Telegram every 6 hours.
                </p>

                {!showDev && (
                    <div className="space-y-3">
                        <button
                            data-testid="login-google-btn"
                            onClick={() => handleSocial("google")}
                            className="w-full flex items-center justify-center gap-3 wg-btn-outline wg-focus text-sm"
                        >
                            <GoogleIcon />
                            <span>Continue with Google</span>
                            {!providers.google && (
                                <span className="ml-1 text-[10px] font-mono uppercase tracking-widest text-[#94A3B8]">
                                    demo
                                </span>
                            )}
                        </button>

                        <button
                            data-testid="login-github-btn"
                            onClick={() => handleSocial("github")}
                            className="w-full flex items-center justify-center gap-3 wg-btn-outline wg-focus text-sm"
                        >
                            <GithubIcon />
                            <span>Continue with GitHub</span>
                            {!providers.github && (
                                <span className="ml-1 text-[10px] font-mono uppercase tracking-widest text-[#94A3B8]">
                                    demo
                                </span>
                            )}
                        </button>

                        {providers.dev && (!providers.google || !providers.github) && (
                            <p className="text-[11px] font-mono tracking-widest uppercase text-[#94A3B8] pt-2">
                                » OAuth apps not registered — using demo social login
                            </p>
                        )}
                    </div>
                )}

                {showDev && (
                    <form onSubmit={handleDevSubmit} className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="wg-label">
                                {provider === "google" ? "Google Demo Login" : "GitHub Demo Login"}
                            </div>
                            <button
                                type="button"
                                className="wg-btn-ghost text-xs"
                                onClick={() => setShowDev(false)}
                                data-testid="dev-back-btn"
                            >
                                ← back
                            </button>
                        </div>
                        <input
                            data-testid="dev-email-input"
                            type="email"
                            className="wg-input font-mono text-sm"
                            placeholder="you@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            autoFocus
                            required
                        />
                        <input
                            data-testid="dev-name-input"
                            type="text"
                            className="wg-input text-sm"
                            placeholder="Display name (optional)"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                        />
                        {error && (
                            <div
                                className="text-[#EF4444] text-xs font-mono"
                                data-testid="dev-error"
                            >
                                {error}
                            </div>
                        )}
                        <button
                            data-testid="dev-submit-btn"
                            type="submit"
                            disabled={submitting}
                            className="w-full wg-btn-primary wg-focus"
                        >
                            {submitting ? "Signing in…" : "Sign in"}
                        </button>
                        <p className="text-[10px] font-mono uppercase tracking-widest text-[#94A3B8] pt-1">
                            Simulates a {provider} OAuth response for preview.
                        </p>
                    </form>
                )}

                <div className="wg-divider my-8" />
                <p className="text-[10px] font-mono uppercase tracking-widest text-[#94A3B8] leading-relaxed">
                    New operators are set to <span className="text-[#FBBF24]">pending</span> until
                    an administrator manually authorizes access. Alerts require Telegram linking.
                </p>
            </div>
        </div>
    );
}
