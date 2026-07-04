import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import api, { API_BASE } from "./api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [providers, setProviders] = useState({ google: false, github: false, dev: true, botUsername: "" });
    const [loading, setLoading] = useState(true);

    const refreshMe = useCallback(async () => {
        const token = localStorage.getItem("wg_token");
        if (!token) {
            setUser(null);
            setLoading(false);
            return null;
        }
        try {
            const { data } = await api.get("/auth/me");
            setUser(data.user);
            return data.user;
        } catch (e) {
            localStorage.removeItem("wg_token");
            setUser(null);
            return null;
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        (async () => {
            try {
                const { data } = await api.get("/auth/providers");
                setProviders(data);
            } catch (e) {
                // Ignore — providers is best-effort
            }
            await refreshMe();
        })();
    }, [refreshMe]);

    const loginWithToken = useCallback(
        async (token) => {
            localStorage.setItem("wg_token", token);
            return await refreshMe();
        },
        [refreshMe],
    );

    const devLogin = useCallback(
        async ({ email, name, provider }) => {
            const { data } = await api.post("/auth/dev/login", { email, name, provider });
            localStorage.setItem("wg_token", data.token);
            setUser(data.user);
            return data.user;
        },
        [],
    );

    const socialLoginUrl = (provider) => `${API_BASE}/auth/${provider}`;

    const logout = useCallback(() => {
        localStorage.removeItem("wg_token");
        setUser(null);
    }, []);

    return (
        <AuthContext.Provider
            value={{
                user,
                setUser,
                providers,
                loading,
                refreshMe,
                devLogin,
                loginWithToken,
                socialLoginUrl,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}
