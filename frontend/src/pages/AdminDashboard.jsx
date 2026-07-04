import React, { useCallback, useEffect, useMemo, useState } from "react";
import api from "../lib/api";
import { useAuth } from "../lib/AuthContext";

const RADAR_BG =
    "https://images.unsplash.com/photo-1578309876267-d2205176bafd?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2NzF8MHwxfHNlYXJjaHwxfHx3ZWF0aGVyJTIwcmFkYXIlMjBtYXAlMjBhYnN0cmFjdHxlbnwwfHx8fDE3ODMxNjY4Mjd8MA&ixlib=rb-4.1.0&q=85";

function StatCard({ label, value, testid, sub, accent }) {
    return (
        <div className="wg-card p-5 rounded-sm">
            <div className="wg-label mb-3">{label}</div>
            <div
                data-testid={testid}
                className="font-mono font-bold text-4xl tracking-tight"
                style={{ color: accent || "#F8FAFC" }}
            >
                {value}
            </div>
            {sub && <div className="text-[11px] font-mono uppercase tracking-widest text-[#94A3B8] mt-2">{sub}</div>}
        </div>
    );
}

function Badge({ status, isAdmin }) {
    if (isAdmin) return <span className="wg-badge wg-badge-admin">Admin</span>;
    const map = { pending: "wg-badge-pending", approved: "wg-badge-approved", rejected: "wg-badge-rejected" };
    return <span className={`wg-badge ${map[status] || "wg-badge-pending"}`}>{status}</span>;
}

function ProviderIcon({ provider }) {
    const label = provider === "google" ? "G" : provider === "github" ? "GH" : "DEV";
    const color = provider === "google" ? "#4285F4" : provider === "github" ? "#F8FAFC" : "#94A3B8";
    return (
        <span
            className="inline-flex items-center justify-center w-6 h-6 rounded-sm text-[10px] font-mono font-bold"
            style={{ background: `${color}20`, color, border: `1px solid ${color}40` }}
        >
            {label}
        </span>
    );
}

function WeatherModal({ user, onClose }) {
    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        (async () => {
            setLoading(true);
            try {
                const res = await api.get(`/admin/users/${user.id}/weather`);
                setData(res.data);
            } catch (e) {
                setError(e?.response?.data?.message || "Failed to load weather");
            } finally {
                setLoading(false);
            }
        })();
    }, [user.id]);

    return (
        <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={onClose}
            data-testid="weather-modal"
        >
            <div
                className="wg-card max-w-lg w-full p-6 relative overflow-hidden rounded-sm"
                onClick={(e) => e.stopPropagation()}
            >
                <div
                    className="absolute inset-0 opacity-10 pointer-events-none"
                    style={{
                        backgroundImage: `url(${RADAR_BG})`,
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                    }}
                />
                <div className="relative">
                    <div className="flex items-start justify-between mb-4">
                        <div>
                            <div className="wg-label">Weather Preview</div>
                            <div className="font-mono text-white mt-1">{user.email}</div>
                        </div>
                        <button className="wg-btn-ghost text-xs" onClick={onClose} data-testid="weather-modal-close">
                            ✕ close
                        </button>
                    </div>

                    {loading && <div className="text-[#94A3B8] font-mono text-sm">Fetching…</div>}
                    {error && <div className="text-[#EF4444] font-mono text-sm">{error}</div>}

                    {data && data.weather && (
                        <div>
                            <div className="wg-label mb-2">Location</div>
                            <div className="font-display font-black text-3xl text-white mb-4">
                                {data.weather.city}
                                {data.weather.country ? `, ${data.weather.country}` : ""}
                            </div>

                            <div className="grid grid-cols-2 gap-3 mb-4">
                                <div className="wg-card p-4 bg-[#090A0F]">
                                    <div className="wg-label">Temperature</div>
                                    <div className="font-mono font-bold text-3xl text-[#FBBF24] mt-1">
                                        {data.weather.temperature}°C
                                    </div>
                                    <div className="text-[11px] font-mono text-[#94A3B8] mt-1">
                                        feels {data.weather.feelsLike}°C
                                    </div>
                                </div>
                                <div className="wg-card p-4 bg-[#090A0F]">
                                    <div className="wg-label">Conditions</div>
                                    <div className="font-mono font-semibold text-lg text-white capitalize mt-1">
                                        {data.weather.description}
                                    </div>
                                    <div className="text-[11px] font-mono text-[#94A3B8] mt-1">
                                        {data.weather.main}
                                    </div>
                                </div>
                                <div className="wg-card p-4 bg-[#090A0F]">
                                    <div className="wg-label">Humidity</div>
                                    <div className="font-mono text-white text-xl mt-1">
                                        {data.weather.humidity}%
                                    </div>
                                </div>
                                <div className="wg-card p-4 bg-[#090A0F]">
                                    <div className="wg-label">Wind</div>
                                    <div className="font-mono text-white text-xl mt-1">
                                        {data.weather.windSpeed} m/s
                                    </div>
                                </div>
                            </div>
                            <p className="text-[11px] font-mono uppercase tracking-widest text-[#94A3B8]">
                                » Source: OpenWeatherMap · Delivered every 6h via Telegram
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default function AdminDashboard() {
    const { user, logout } = useAuth();
    const [tab, setTab] = useState("pending");
    const [stats, setStats] = useState(null);
    const [users, setUsers] = useState([]);
    const [pending, setPending] = useState([]);
    const [logs, setLogs] = useState([]);
    const [selected, setSelected] = useState(null);
    const [running, setRunning] = useState(false);
    const [toast, setToast] = useState("");

    const refresh = useCallback(async () => {
        const [s, u, p, l] = await Promise.all([
            api.get("/admin/stats"),
            api.get("/admin/users"),
            api.get("/admin/users/pending"),
            api.get("/admin/alerts/logs"),
        ]);
        setStats(s.data);
        setUsers(u.data.users);
        setPending(p.data.users);
        setLogs(l.data.logs);
    }, []);

    useEffect(() => {
        refresh();
    }, [refresh]);

    const setStatus = async (id, action) => {
        await api.post(`/admin/users/${id}/${action}`);
        setToast(action === "approve" ? "User approved ✓" : "User rejected");
        setTimeout(() => setToast(""), 2200);
        refresh();
    };

    const runAlertsNow = async () => {
        setRunning(true);
        try {
            const { data } = await api.post("/admin/alerts/run-now");
            setToast(`Alerts dispatched: ${data.sent} sent, ${data.failed} failed`);
        } catch (e) {
            setToast(`Alert run failed: ${e?.response?.data?.message || e.message}`);
        } finally {
            setRunning(false);
            setTimeout(() => setToast(""), 3000);
            refresh();
        }
    };

    const filteredUsers = useMemo(() => users.filter((u) => !u.isAdmin), [users]);

    return (
        <div className="min-h-screen" data-testid="admin-dashboard">
            {/* Header */}
            <header className="border-b border-white/10">
                <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 flex items-center justify-center bg-[#FBBF24] text-black font-black font-display rounded-sm">
                            WG
                        </div>
                        <div>
                            <div className="wg-label">WeatherGuard · Command</div>
                            <div className="text-sm text-white font-mono">{user.email}</div>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            data-testid="run-alerts-now-btn"
                            onClick={runAlertsNow}
                            disabled={running}
                            className="wg-btn-outline text-xs font-mono uppercase tracking-widest"
                        >
                            {running ? "Dispatching…" : "⚡ Run alerts now"}
                        </button>
                        <button
                            data-testid="admin-logout-btn"
                            onClick={logout}
                            className="wg-btn-ghost text-xs font-mono uppercase tracking-widest"
                        >
                            Sign out
                        </button>
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-6 py-8 space-y-8 wg-fade-up">
                {/* Stat cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <StatCard
                        label="Pending Requests"
                        value={stats?.pending ?? "—"}
                        testid="stat-pending-count"
                        accent="#FBBF24"
                        sub="Awaiting review"
                    />
                    <StatCard
                        label="Approved Users"
                        value={stats?.approved ?? "—"}
                        testid="stat-approved-count"
                        accent="#10B981"
                        sub="Receiving alerts"
                    />
                    <StatCard
                        label="Telegram Linked"
                        value={stats?.linked ?? "—"}
                        testid="stat-linked-count"
                        accent="#60A5FA"
                        sub="Bot connected"
                    />
                    <StatCard
                        label="Alerts Sent"
                        value={stats?.alertsSent ?? "—"}
                        testid="stat-alerts-count"
                        sub={`via @${stats?.botUsername || "—"}`}
                    />
                </div>

                {/* Tabs */}
                <div className="flex items-center gap-1 border-b border-white/10">
                    {[
                        { k: "pending", label: `Pending (${pending.length})`, tid: "tab-pending" },
                        { k: "users", label: `All Users (${filteredUsers.length})`, tid: "tab-users" },
                        { k: "logs", label: `Alert Logs (${logs.length})`, tid: "tab-logs" },
                    ].map((t) => (
                        <button
                            key={t.k}
                            data-testid={t.tid}
                            onClick={() => setTab(t.k)}
                            className={`px-4 py-3 text-xs font-mono uppercase tracking-widest transition-colors ${
                                tab === t.k
                                    ? "text-[#FBBF24] border-b-2 border-[#FBBF24]"
                                    : "text-[#94A3B8] hover:text-white border-b-2 border-transparent"
                            }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                {/* Pending Requests */}
                {tab === "pending" && (
                    <section className="wg-card rounded-sm overflow-hidden" data-testid="table-pending-requests">
                        <div className="grid grid-cols-12 px-4 py-3 border-b border-white/10 bg-[#090A0F] wg-label">
                            <div className="col-span-4">Operator</div>
                            <div className="col-span-2">City</div>
                            <div className="col-span-3">Reason</div>
                            <div className="col-span-1 text-center">Auth</div>
                            <div className="col-span-2 text-right">Actions</div>
                        </div>
                        {pending.length === 0 && (
                            <div className="px-4 py-16 text-center text-[#94A3B8] font-mono text-sm">
                                » No pending requests. Queue is clear.
                            </div>
                        )}
                        {pending.map((u) => (
                            <div
                                key={u.id}
                                className="wg-tr grid grid-cols-12 items-center px-4 py-4 border-b border-white/5"
                                data-testid={`pending-row-${u.id}`}
                            >
                                <div className="col-span-4">
                                    <div className="text-white font-mono text-sm">{u.email}</div>
                                    <div className="text-[11px] text-[#94A3B8] font-mono mt-0.5">
                                        {u.name || "—"}
                                    </div>
                                </div>
                                <div className="col-span-2 font-mono text-sm text-white">{u.city}</div>
                                <div className="col-span-3 text-xs text-[#94A3B8] truncate" title={u.reason}>
                                    {u.reason}
                                </div>
                                <div className="col-span-1 flex justify-center">
                                    <ProviderIcon provider={u.provider} />
                                </div>
                                <div className="col-span-2 flex justify-end gap-2">
                                    <button
                                        data-testid={`approve-user-btn-${u.id}`}
                                        onClick={() => setStatus(u.id, "approve")}
                                        className="wg-btn-approve"
                                    >
                                        Approve
                                    </button>
                                    <button
                                        data-testid={`reject-user-btn-${u.id}`}
                                        onClick={() => setStatus(u.id, "reject")}
                                        className="wg-btn-reject"
                                    >
                                        Reject
                                    </button>
                                </div>
                            </div>
                        ))}
                    </section>
                )}

                {/* All Users */}
                {tab === "users" && (
                    <section className="wg-card rounded-sm overflow-hidden" data-testid="table-all-users">
                        <div className="grid grid-cols-12 px-4 py-3 border-b border-white/10 bg-[#090A0F] wg-label">
                            <div className="col-span-4">Operator</div>
                            <div className="col-span-2">City</div>
                            <div className="col-span-2">Status</div>
                            <div className="col-span-2">Telegram</div>
                            <div className="col-span-2 text-right">Actions</div>
                        </div>
                        {filteredUsers.length === 0 && (
                            <div className="px-4 py-16 text-center text-[#94A3B8] font-mono text-sm">
                                » No operators registered yet.
                            </div>
                        )}
                        {filteredUsers.map((u) => (
                            <div
                                key={u.id}
                                className="wg-tr grid grid-cols-12 items-center px-4 py-4 border-b border-white/5"
                                data-testid={`user-row-${u.id}`}
                            >
                                <div className="col-span-4 flex items-center gap-3">
                                    <ProviderIcon provider={u.provider} />
                                    <div>
                                        <div className="text-white font-mono text-sm">{u.email}</div>
                                        <div className="text-[11px] text-[#94A3B8] mt-0.5">{u.name || "—"}</div>
                                    </div>
                                </div>
                                <div className="col-span-2 font-mono text-sm text-white">{u.city || "—"}</div>
                                <div className="col-span-2">
                                    <Badge status={u.status} />
                                </div>
                                <div className="col-span-2 font-mono text-xs">
                                    {u.telegramChatId ? (
                                        <span className="text-[#60A5FA]">
                                            @{u.telegramUsername || "linked"}
                                        </span>
                                    ) : (
                                        <span className="text-[#94A3B8]">—</span>
                                    )}
                                </div>
                                <div className="col-span-2 flex justify-end gap-2">
                                    {u.city && (
                                        <button
                                            data-testid={`view-weather-btn-${u.id}`}
                                            onClick={() => setSelected(u)}
                                            className="wg-btn-ghost text-[11px] font-mono uppercase tracking-widest"
                                        >
                                            weather ↗
                                        </button>
                                    )}
                                    {u.status !== "approved" && u.city && (
                                        <button
                                            data-testid={`approve-user-btn-${u.id}`}
                                            onClick={() => setStatus(u.id, "approve")}
                                            className="wg-btn-approve"
                                        >
                                            Approve
                                        </button>
                                    )}
                                    {u.status !== "rejected" && u.city && (
                                        <button
                                            data-testid={`reject-user-btn-${u.id}`}
                                            onClick={() => setStatus(u.id, "reject")}
                                            className="wg-btn-reject"
                                        >
                                            Reject
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </section>
                )}

                {/* Alert logs */}
                {tab === "logs" && (
                    <section className="wg-card rounded-sm overflow-hidden" data-testid="table-alert-logs">
                        <div className="grid grid-cols-12 px-4 py-3 border-b border-white/10 bg-[#090A0F] wg-label">
                            <div className="col-span-3">Timestamp</div>
                            <div className="col-span-3">Operator</div>
                            <div className="col-span-2">City</div>
                            <div className="col-span-2">Conditions</div>
                            <div className="col-span-1">Temp</div>
                            <div className="col-span-1 text-right">Status</div>
                        </div>
                        {logs.length === 0 && (
                            <div className="px-4 py-16 text-center text-[#94A3B8] font-mono text-sm">
                                » No alerts dispatched yet. Cron runs every 6h — or click "Run alerts now".
                            </div>
                        )}
                        {logs.map((l) => (
                            <div
                                key={l._id}
                                className="wg-tr grid grid-cols-12 items-center px-4 py-3 border-b border-white/5"
                                data-testid={`log-row-${l._id}`}
                            >
                                <div className="col-span-3 font-mono text-[11px] text-[#94A3B8]">
                                    {new Date(l.createdAt).toISOString().replace("T", " ").slice(0, 19)}
                                </div>
                                <div className="col-span-3 font-mono text-sm text-white">{l.email}</div>
                                <div className="col-span-2 font-mono text-sm text-white">{l.city || "—"}</div>
                                <div className="col-span-2 text-xs text-[#94A3B8] capitalize truncate">
                                    {l.description || l.error || "—"}
                                </div>
                                <div className="col-span-1 font-mono text-sm text-[#FBBF24]">
                                    {l.temperature != null ? `${l.temperature}°C` : "—"}
                                </div>
                                <div className="col-span-1 text-right">
                                    <span
                                        className={`wg-badge ${
                                            l.status === "sent" ? "wg-badge-approved" : "wg-badge-rejected"
                                        }`}
                                    >
                                        {l.status}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </section>
                )}
            </main>

            {selected && <WeatherModal user={selected} onClose={() => setSelected(null)} />}

            {toast && (
                <div
                    className="fixed bottom-6 left-1/2 -translate-x-1/2 wg-card px-5 py-3 rounded-sm z-40 font-mono text-sm text-white"
                    data-testid="admin-toast"
                >
                    {toast}
                </div>
            )}
        </div>
    );
}
