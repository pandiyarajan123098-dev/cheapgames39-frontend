import React, {
createContext,
useContext,
useEffect,
useState,
useMemo,
useCallback,
} from "react";
import { supabase } from "../lib/supabase";
import { clearCg39SessionStorage } from "../utils/apiCache";
import { StoreLoader } from "../components/StoreLoader";

const AuthContext = createContext(null);

export const ADMIN_EMAILS = new Set([
  "pandiyarajan007123@gmail.com",
  "ff6869178@gmail.com",
]);

/** Checks whether a Supabase user object grants admin access. */
export const isAdminUser = (user) => {
  if (!user) return false;
  const email = user.email ? user.email.toLowerCase() : "";
  return ADMIN_EMAILS.has(email) || user.user_metadata?.role === "admin";
};

const extractUrlAuthError = () => {
  if (typeof window === "undefined") return null;
  try {
    const searchParams = new URLSearchParams(window.location.search);
    const hashRaw = window.location.hash ? window.location.hash.replace(/^#/, "") : "";
    const hashParams = new URLSearchParams(hashRaw);

    const errDesc =
      searchParams.get("error_description") ||
      hashParams.get("error_description") ||
      searchParams.get("error") ||
      hashParams.get("error");

    if (!errDesc) return null;

    // Clean OAuth error query/hash parameters from the URL
    const cleanUrl = new URL(window.location.href);
    ["error", "error_code", "error_description"].forEach((k) => {
      cleanUrl.searchParams.delete(k);
    });
    if (hashParams.get("error") || hashParams.get("error_description")) {
      cleanUrl.hash = "";
    }
    window.history.replaceState(window.history.state, "", cleanUrl.toString());
    return decodeURIComponent(errDesc.replace(/\+/g, " "));
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
const [user, setUser] = useState(null);
const [session, setSession] = useState(null);
const [accessToken, setAccessToken] = useState(null);
const [loading, setLoading] = useState(true);
const [logoutLoading, setLogoutLoading] = useState(false);
const [authError, setAuthError] = useState(null);

// ================= INITIAL SESSION =================

useEffect(() => {
let mounted = true;

const urlErr = extractUrlAuthError();
if (urlErr && mounted) {
  setAuthError(urlErr);
}

const initializeAuth = async () => {  
  try {
    // Wait for Supabase to finish PKCE / URL session detection before reading session
    const url = typeof window !== "undefined" ? new URL(window.location.href) : null;
    const authCode = url ? url.searchParams.get("code") : null;

    let { data, error } = await supabase.auth.getSession();

    // Fallback: if ?code= is present and initialize didn't exchange it yet, exchange explicitly
    if (authCode && !data?.session) {
      const exchangeRes = await supabase.auth.exchangeCodeForSession(authCode);
      if (exchangeRes.error) {
        error = exchangeRes.error;
      } else if (exchangeRes.data?.session) {
        data = { session: exchangeRes.data.session };
        url.searchParams.delete("code");
        window.history.replaceState(window.history.state, "", url.toString());
      }
    }

    if (error) {  
      console.error("Session fetch error:", error.message);
      if (mounted && !urlErr) setAuthError(error.message);
    }  

    if (mounted) {  
      const currentSession = data?.session ?? null;  

      setSession(currentSession);  
      setUser(currentSession?.user ?? null);  
      setAccessToken(currentSession?.access_token ?? null);  
      setLoading(false);  
    }  
  } catch (err) {
    console.error("Auth initialization failed:", err);
    if (mounted) setLoading(false);
  }
};  

initializeAuth();  

// ================= AUTH STATE LISTENER =================  

const {  
  data: { subscription },  
} = supabase.auth.onAuthStateChange((event, newSession) => {  
  if (!mounted) return;
  setSession(newSession);  
  setUser(newSession?.user ?? null);  
  setAccessToken(newSession?.access_token ?? null);  
  if (event === "SIGNED_IN") {
    setAuthError(null);
    setLoading(false);
  }
});  

return () => {  
  mounted = false;  
  subscription.unsubscribe();  
};

}, []);

// ================= SIGNUP =================

const signup = async (email, password, full_name) => {
const { data, error } = await supabase.auth.signUp({
email,
password,
options: {
data: { full_name },
},
});

if (error) {  
  console.error("Signup error:", error.message);  
  throw error;  
}  

return data;

};

// ================= LOGIN =================

const login = async (email, password) => {
const { data, error } =
await supabase.auth.signInWithPassword({
email,
password,
});

if (error) {  
  console.error("Login error:", error.message);  
  throw error;  
}  

return data;

};

const loginWithGoogle = async () => {
  setAuthError(null);
  const redirectTarget = `${window.location.origin}/login`;
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: redirectTarget,
      queryParams: {
        access_type: "offline",
        prompt: "select_account",
      },
    },
  });

  if (error) throw error;

  if (data?.url) {
    window.location.assign(data.url);
  }

  return data;
};
// ================= LOGOUT =================

const logout = async () => {
  try {
    setLogoutLoading(true);

    const { error } = await supabase.auth.signOut();

    if (error) throw error;

    setUser(null);
    setSession(null);
    setAccessToken(null);
    
    // Clear only CG39 checkout/cart state variables on logout
    clearCg39SessionStorage();

  } catch (error) {
    console.error("Logout error:", error.message);
    throw error;
  } finally {
    setLogoutLoading(false);
  }
};

const clearAuthError = useCallback(() => setAuthError(null), []);

// ================= CONTEXT VALUE =================

const value = useMemo(
  () => ({
    user,
    session,
    accessToken,
    loading,
    logoutLoading,
    authError,
    clearAuthError,
    signup,
    login,
    loginWithGoogle,
    logout,
  }),
  [user, session, accessToken, loading, logoutLoading, authError, clearAuthError]
);

return (
<AuthContext.Provider value={value}>
{loading ? <StoreLoader label="Signing In" /> : children}
</AuthContext.Provider>
);
};

// ================= CUSTOM HOOK =================

export const useAuth = () => {
const context = useContext(AuthContext);

if (!context) {
throw new Error("useAuth must be used within AuthProvider");
}

return context;
};