import React from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "@/lib/AuthContext";
import SignIn from "@/pages/SignIn";
import OAuthCallback from "@/pages/OAuthCallback";
import UserPortal from "@/pages/UserPortal";
import AdminDashboard from "@/pages/AdminDashboard";

function LoadingScreen() {
    return (
        <div className="min-h-screen flex items-center justify-center" data-testid="app-loading">
            <div className="wg-label wg-pulse px-4 py-2 rounded-sm">Initialising terminal…</div>
        </div>
    );
}

function Root() {
    const { user, loading } = useAuth();
    const location = useLocation();

    if (loading) return <LoadingScreen />;
    if (location.pathname === "/oauth/callback") return <OAuthCallback />;

    if (!user) return <SignIn />;
    if (user.isAdmin) return <AdminDashboard />;
    return <UserPortal />;
}

function App() {
    return (
        <div className="App min-h-screen">
            <BrowserRouter>
                <AuthProvider>
                    <Routes>
                        <Route path="/oauth/callback" element={<OAuthCallback />} />
                        <Route path="*" element={<Root />} />
                    </Routes>
                </AuthProvider>
            </BrowserRouter>
        </div>
    );
}

export default App;
