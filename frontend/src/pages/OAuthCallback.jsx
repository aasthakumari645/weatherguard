import React, { useEffect, useRef, useState } from "react";
import { useAuth } from "../lib/AuthContext";
import { useNavigate } from "react-router-dom";

export default function OAuthCallback() {
    const { loginWithToken } = useAuth();
    const navigate = useNavigate();
    const [error, setError] = useState("");
    const consumed = useRef(false);

    useEffect(() => {
        if (consumed.current) return;
        consumed.current = true;
        const url = new URL(window.location.href);
        const token = url.searchParams.get("token");
        const err = url.searchParams.get("error");
        if (err) {
            setError(err);
            return;
        }
        if (!token) {
            setError("Missing token in callback URL");
            return;
        }
        (async () => {
            const user = await loginWithToken(token);
            if (user) {
                navigate("/", { replace: true });
            } else {
                setError("Unable to load account");
            }
        })();
    }, [loginWithToken, navigate]);

    return (
        <div className="min-h-screen flex items-center justify-center" data-testid="oauth-callback">
            <div className="wg-glass p-8 max-w-md w-full rounded-sm">
                <div className="wg-label mb-3">OAuth Callback</div>
                {error ? (
                    <>
                        <h2 className="font-display text-2xl font-black text-[#EF4444]">Authentication failed</h2>
                        <p className="text-sm text-[#94A3B8] mt-2 font-mono">{error}</p>
                        <button
                            className="wg-btn-outline mt-6 text-sm"
                            onClick={() => navigate("/", { replace: true })}
                        >
                            Return to sign-in
                        </button>
                    </>
                ) : (
                    <>
                        <h2 className="font-display text-2xl font-black text-white">Finalising session…</h2>
                        <p className="text-sm text-[#94A3B8] mt-2 font-mono">Exchanging credentials.</p>
                    </>
                )}
            </div>
        </div>
    );
}
