import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { authApi } from "../services/api";

const DEV_DEMO_PROFILES = {
  "National Admin": {
    email: "admin@bank.com",
    pass: "Admin@123",
    role: "ADMIN",
    hierarchyLevel: "NATIONAL",
    stateId: null,
    branchId: null,
    title: "National Administrator & Chief Risk Officer",
    name: "Arjun Kapoor",
    branch: "National Headquarters"
  },
  "National Analyst": {
    email: "analyst@bank.com",
    pass: "Analyst@123",
    role: "ANALYST",
    hierarchyLevel: "NATIONAL",
    stateId: null,
    branchId: null,
    title: "Senior National Risk Analyst",
    name: "Neha Sen",
    branch: "National HQ Intelligence Unit"
  },
  "Karnataka State HQ": {
    email: "ka.manager@bank.com",
    pass: "State@123",
    role: "MANAGER",
    hierarchyLevel: "STATE",
    stateId: "ST-KA",
    branchId: null,
    title: "Karnataka State Manager",
    name: "Kavya Murthy",
    branch: "Karnataka Regional HQ"
  },
  "Maharashtra State HQ": {
    email: "mh.manager@bank.com",
    pass: "State@123",
    role: "MANAGER",
    hierarchyLevel: "STATE",
    stateId: "ST-MH",
    branchId: null,
    title: "Maharashtra State Manager",
    name: "Aditi Deshmukh",
    branch: "Maharashtra Regional HQ"
  },
  "Bengaluru Branch": {
    email: "blr.manager@bank.com",
    pass: "Branch@123",
    role: "MANAGER",
    hierarchyLevel: "BRANCH",
    stateId: "ST-KA",
    branchId: "BR-KA-001",
    title: "Bengaluru Branch Manager",
    name: "Rohan Kulkarni",
    branch: "Indiranagar 100ft Rd Branch"
  },
  "Mumbai Branch": {
    email: "bom.manager@bank.com",
    pass: "Branch@123",
    role: "MANAGER",
    hierarchyLevel: "BRANCH",
    stateId: "ST-MH",
    branchId: "BR-MH-002",
    title: "Mumbai BKC Branch Manager",
    name: "Sameer Gokhale",
    branch: "Bandra Kurla Complex Branch"
  }
};

export const DEMO_PROFILES = import.meta.env.DEV ? DEV_DEMO_PROFILES : {};

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => {
    return typeof window !== "undefined" ? localStorage.getItem("aegis_access_token") : null;
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const initAuth = useCallback(async () => {
    const storedToken = localStorage.getItem("aegis_access_token");
    if (!storedToken) {
      setUser(null);
      setToken(null);
      setLoading(false);
      return;
    }

    try {
      const res = await authApi.getMe();
      if (res.data?.user) {
        setUser(res.data.user);
        setToken(storedToken);
      } else {
        throw new Error("Invalid user response");
      }
    } catch {
      // If token expired/invalid, clear
      localStorage.removeItem("aegis_access_token");
      setUser(null);
      setToken(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  const loginWithCredentials = async (email, password) => {
    setError(null);
    const trimmedEmail = email.toLowerCase().trim();
    try {
      const res = await authApi.login({ email: trimmedEmail, password });
      const { accessToken, user: userData } = res.data;
      if (accessToken) {
        localStorage.setItem("aegis_access_token", accessToken);
        setToken(accessToken);
        setUser(userData);
        return true;
      }
      return false;
    } catch (err) {
      // Offline / Demo fallback is strictly gated to local development mode
      if (import.meta.env.DEV) {
        const matched = Object.values(DEMO_PROFILES).find(
          (p) => p.email.toLowerCase() === trimmedEmail && p.pass === password
        );
        if (matched) {
          const mockToken = `demo_jwt_${Date.now()}`;
          localStorage.setItem("aegis_access_token", mockToken);
          setToken(mockToken);
          setUser({
            userId: `USR-${matched.role}-${matched.hierarchyLevel}`,
            name: matched.name,
            email: matched.email,
            role: matched.role,
            hierarchyLevel: matched.hierarchyLevel,
            stateId: matched.stateId,
            branchId: matched.branchId,
            title: matched.title,
            branch: matched.branch
          });
          return true;
        }
      }

      const errMsg = err.response?.data?.error || "Invalid email or password";
      setError(errMsg);
      return false;
    }
  };

  const loginDemoProfile = async (profileKey) => {
    const profile = DEMO_PROFILES[profileKey];
    if (!profile) return false;
    return loginWithCredentials(profile.email, profile.pass);
  };

  const switchProfile = async (profileKey) => {
    const profile = DEMO_PROFILES[profileKey];
    if (profile) {
      await loginWithCredentials(profile.email, profile.pass);
    }
  };

  const switchRole = async (targetRole) => {
    const profile = Object.values(DEMO_PROFILES).find((p) => p.role === targetRole);
    if (profile) {
      await loginWithCredentials(profile.email, profile.pass);
    }
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore errors on logout
    } finally {
      localStorage.removeItem("aegis_access_token");
      setUser(null);
      setToken(null);
    }
  };

  const hierarchyLevel =
    user?.hierarchyLevel ||
    (user?.branchId ? "BRANCH" : user?.stateId ? "STATE" : "NATIONAL");

  const value = {
    user,
    token,
    loading,
    error,
    hierarchyLevel,
    loginWithCredentials,
    loginDemoProfile,
    switchProfile,
    switchRole,
    logout,
    isAuthenticated: !!token && !!user
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
