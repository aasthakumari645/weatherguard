import React, { useState } from "react";
import { useAuth } from "../lib/AuthContext";
import api from "../lib/api";

const STORM_BG =
    "https://images.unsplash.com/photo-1599806112354-67f8b5425a06?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMjV8MHwxfHNlYXJjaHwyfHxkYXJrJTIwc3Rvcm15JTIwY2xvdWRzJTIwbmlnaHR8ZW58MHx8fHwxNzgzMTY2ODI3fDA&ixlib=rb-4.1.0&q=85";

function BackgroundLayer() {
    return (
        <div
            className="absolute inset-0 -z-10"
            style={{
                backgroundImage: `linear-gradient(rgba(9,10,15,0.88), rgba(9,10,15,0.96)), url(${STORM_BG})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
            }}
        />
    );
}

function StatusPill({ status }) {
    const map = {
        pending: "wg-badge-pending",
        approved: "wg-badge-approved",
        rejected: "wg-badge-rejected",
    };
    return <span className={`wg-badge ${map[status] || "wg-badge-pending"}`} data-testid={`user-status-${status}`}>{status}</span>;
}

function RequestAccessForm({ user, onDone }) {
    const { setUser } = useAuth();
    const [city, setCity] = useState(user.city || "");
    const [reason, setReason] = useState(user.reason || "");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    const submit = async (e) => {
        e.preventDefault();
        setError("");
        if (!city.trim() || !reason.trim()) {
            setError("City and reason are required.");
            return;
        }
        setSubmitting(true);
        try {
            const { data } = await api.post("/auth/me/request-access", { city: city.trim(), reason: reason.trim() });
            setUser(data.user);
            onDone && onDone();
        } catch (err) {
            setError(err?.response?.data?.message || "Failed to submit request");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <form onSubmit={submit} className="space-y-4" data-testid="request-access-form">
            <div>
                <label className="wg-label block mb-2">City / Location</label>
                <input
                    data-testid="request-city-input"
                    className="wg-input font-mono"
                    placeholder="e.g. Mumbai, IN"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    required
                />
            </div>
            <div>
                <label className="wg-label block mb-2">Purpose / Reason</label>
                <textarea
                    data-testid="request-reason-input"
                    className="wg-input min-h-[100px] resize-y"
                    placeholder="Briefly describe why you need weather alerts."
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    required
                />
            </div>
            {error && <div className="text-[#EF4444] text-xs font-mono" data-testid="request-error">{error}</div>}
            <button
                data-testid="request-submit-btn"
                disabled={submitting}
                className="wg-btn-primary w-full wg-focus"
                type="submit"
            >
                {submitting ? "Transmitting…" : "Submit access request"}
            </button>
        </form>
    );
}

function TelegramLinkPanel({ user }) {
    const { setUser } = useAuth();
    const [copied, setCopied] = useState(false);
    const [regenerating, setRegenerating] = useState(false);
    const botUsername = user.botUsername || "";
    const code = user.telegramLinkCode || "—";
    const deepLink = botUsername ? `https://t.me/${botUsername}?start=${code}` : "";

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch {}
    };

    const regenerate = async () => {
        setRegenerating(true);
        try {
            const { data } = await api.post("/auth/me/regenerate-link-code");
            setUser(data.user);
        } finally {
            setRegenerating(false);
        }
    };

    return (
        <div className="wg-card p-6 rounded-sm relative overflow-hidden" data-testid="telegram-link-panel">
            <div className="flex items-start justify-between mb-4">
                <div>
                    <div className="wg-label">Telegram Linking Code</div>
                    <div className="text-xs text-[#94A3B8] mt-1 font-mono">
                        {user.telegramChatId ? "Linked ✓" : "Not linked yet"}
                    </div>
                </div>
                {user.telegramChatId ? (
                    <span className="wg-badge wg-badge-linked" data-testid="telegram-linked-badge">Linked</span>
                ) : (
                    <span className="wg-badge wg-badge-pending" data-testid="telegram-unlinked-badge">Awaiting Link</span>
                )}
            </div>

            <div className="wg-card bg-[#090A0F] p-6 rounded-sm mb-4 text-center">
                <div
                    data-testid="telegram-code-display"
                    className="font-mono text-3xl sm:text-4xl font-bold tracking-[0.25em] text-[#FBBF24] select-all"
                >
                    {code}
                </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
                <button
                    data-testid="copy-code-btn"
                    onClick={copy}
                    className="wg-btn-outline text-sm flex-1"
                >
                    {copied ? "Copied ✓" : "Copy code"}
                </button>
                <a
                    data-testid="open-telegram-btn"
                    href={deepLink || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`wg-btn-primary text-sm flex-1 text-center ${!deepLink ? "opacity-50 pointer-events-none" : ""}`}
                >
                    Open Telegram → /start
                </a>
            </div>

            <div className="wg-divider my-6" />

            <p className="text-xs text-[#94A3B8] leading-relaxed">
                <span className="text-white font-mono">1.</span> Copy the code above.
                <br />
                <span className="text-white font-mono">2.</span> Open{" "}
                {botUsername ? (
                    <span className="font-mono text-[#FBBF24]">@{botUsername}</span>
                ) : (
                    "the WeatherGuard bot"
                )}{" "}
                on Telegram.
                <br />
                <span className="text-white font-mono">3.</span> Send{" "}
                <code className="bg-[#090A0F] px-1.5 py-0.5 text-[#FBBF24]">/start {code}</code>{" "}
                — the bot will confirm the link.
            </p>

            <div className="mt-5 text-right">
                <button
                    data-testid="regenerate-code-btn"
                    onClick={regenerate}
                    disabled={regenerating}
                    className="wg-btn-ghost text-[11px] font-mono uppercase tracking-widest"
                >
                    {regenerating ? "Regenerating…" : "↻ Regenerate code"}
                </button>
            </div>
        </div>
    );
}

export default function UserPortal() {
    const { user, refreshMe, logout } = useAuth();

    if (!user) return null;
    const submitted = !!user.city && !!user.reason;

    return (
        <div className="min-h-screen px-4 py-12 relative" data-testid="user-portal">
            <BackgroundLayer />
            <div className="max-w-2xl mx-auto wg-fade-up">
                <div className="flex items-center justify-between mb-10">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 flex items-center justify-center bg-[#FBBF24] text-black font-black font-display rounded-sm">
                            WG
                        </div>
                        <div>
                            <div className="wg-label">WeatherGuard</div>
                            <div className="text-sm text-white font-mono">{user.email}</div>
                        </div>
                    </div>
                    <button
                        data-testid="logout-btn"
                        className="wg-btn-ghost text-xs font-mono uppercase tracking-widest"
                        onClick={logout}
                    >
                        Sign out
                    </button>
                </div>

                <div className="mb-6 flex items-center gap-3">
                    <StatusPill status={user.status} />
                    {user.telegramChatId ? (
                        <span className="wg-badge wg-badge-linked">Telegram Linked</span>
                    ) : null}
                </div>

                {!submitted && (
                    <>
                        <h1 className="font-display font-black text-4xl sm:text-5xl text-white mb-3 leading-none">
                            Request Access
                        </h1>
                        <p className="text-[#94A3B8] mb-8 text-sm leading-relaxed max-w-lg">
                            Provide the city you want weather alerts for, and a brief reason. An
                            administrator will review your request manually.
                        </p>
                        <div className="wg-card p-6 rounded-sm">
                            <RequestAccessForm user={user} onDone={refreshMe} />
                        </div>
                    </>
                )}

                {submitted && user.status === "pending" && (
                    <>
                        <h1 className="font-display font-black text-4xl sm:text-5xl text-white mb-3 leading-none">
                            Awaiting Approval
                        </h1>
                        <p className="text-[#94A3B8] mb-8 text-sm leading-relaxed max-w-lg">
                            Your request for <span className="text-[#FBBF24] font-mono">{user.city}</span> is queued.
                            Meanwhile, link your Telegram so alerts can be pushed the moment you're approved.
                        </p>
                        <TelegramLinkPanel user={user} />
                    </>
                )}

                {submitted && user.status === "rejected" && (
                    <>
                        <h1 className="font-display font-black text-4xl sm:text-5xl text-white mb-3 leading-none">
                            Request Rejected
                        </h1>
                        <p className="text-[#94A3B8] mb-8 text-sm leading-relaxed max-w-lg">
                            An administrator declined access for{" "}
                            <span className="text-[#EF4444] font-mono">{user.city}</span>. You may resubmit
                            with a different reason below.
                        </p>
                        <div className="wg-card p-6 rounded-sm">
                            <RequestAccessForm user={user} onDone={refreshMe} />
                        </div>
                    </>
                )}

                {submitted && user.status === "approved" && (
                    <>
                        <h1 className="font-display font-black text-4xl sm:text-5xl text-white mb-3 leading-none">
                            Access Approved
                        </h1>
                        <p className="text-[#94A3B8] mb-8 text-sm leading-relaxed max-w-lg">
                            You will receive weather alerts for{" "}
                            <span className="text-[#10B981] font-mono">{user.city}</span> every 6 hours via
                            Telegram once your account is linked.
                        </p>
                        <TelegramLinkPanel user={user} />
                    </>
                )}
            </div>
        </div>
    );
}
