import React, { useState } from"react";
import { motion } from"motion/react";
import { Link, useNavigate } from"react-router-dom";
import {
  Mail,
  Lock,
  User,
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
  BookOpen,
  Users,
} from "lucide-react";
import { useUser } from "../context/UserContext";

const Signup = () => {
  const navigate = useNavigate();
  const { loginWithGoogle, signupWithEmail } =
    useUser();
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"student" | "teacher" | "parent">("student");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const validateEmail = (email: string) => {
    return String(email)
      .toLowerCase()
      .match(
        /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/,
      );
  };

  const validatePassword = (password: string) => {
    // Requires at least 8 characters, one number, one uppercase and one lowercase letter
    const re = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,}$/;
    return re.test(password);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateEmail(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!validatePassword(password)) {
      setError("Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, and one number.",
      );
      return;
    }

    try {
      setError("");
      setLoading(true);
      await signupWithEmail(email, password, name, role);
      if (role === "teacher") navigate("/teacher");
      else if (role === "parent") navigate("/parent");
      else navigate("/app");
    } catch (err: any) {
      if (err.code ==="auth/email-already-in-use") {
        setError("This email is already in use by another account. Please log in instead.",
        );
      } else if (err.code ==="auth/weak-password") {
        setError("Password should be at least 6 characters.");
      } else if (
        err.message &&
        err.message.includes("Email/Password authentication is not enabled")
      ) {
        setError(err.message);
      } else if (err.code ==="auth/operation-not-allowed") {
        setError("Email/Password authentication is not enabled. Please enable it in the Firebase Console under Authentication > Sign-in method.",
        );
      } else if (err.code ==="auth/invalid-email") {
        setError("The email address is improperly formatted.");
      } else {
        setError("Failed to create an account. Please check your internet connection and try again.",
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignup = async () => {
    try {
      setError("");
      setLoading(true);
      await loginWithGoogle();
      navigate("/app");
    } catch (err: any) {
      if (
        err.code === "auth/popup-closed-by-user" ||
        err.code === "auth/user-cancelled"
      ) {
        setError("Sign-up popup was closed. Please try again.");
      } else if (err.code === "auth/popup-blocked") {
        setError("Popup was blocked by your browser. Please allow popups or open in a new tab.");
      } else if (err.code === "auth/unauthorized-domain") {
        setError("This domain is not authorized for OAuth operations in Firebase Console.");
      } else {
        setError(`Google sign-up failed: ${err.message || "Please try again."}`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-white dark:bg-slate-900 rounded-3xl shadow-xl shadow-slate-200/50 dark:shadow-none p-8 md:p-10 border border-slate-200/80 dark:border-slate-800"
      >
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2.5 mb-4 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand to-amber-400 flex items-center justify-center text-white font-black text-base shadow-lg shadow-brand/20 group-hover:scale-105 transition-transform">
              EA
            </div>
            <span className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              Entrance <span className="text-brand">Arena</span>
            </span>
          </Link>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white">Create Account</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1.5 text-sm">
            Join aspirants mastering GATE, JEE &amp; NEET inside Entrance Arena
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 text-red-600 rounded-xl text-sm font-medium border border-red-100 flex flex-col gap-3">
            <p>{error}</p>
            {error.includes("popup was blocked") && (
              <button
                onClick={() => window.open(window.location.href,"_blank")}
                className="bg-red-100 text-red-700 py-2 px-4 rounded-lg font-bold hover:bg-red-200 transition-colors w-full"
              >
                Open App in New Tab
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">
              Select Your Role
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { id: "student", label: "Student", Icon: GraduationCap },
                { id: "teacher", label: "Teacher", Icon: BookOpen },
                { id: "parent", label: "Parent", Icon: Users },
              ].map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRole(r.id as "student" | "teacher" | "parent")}
                  className={`py-2.5 px-2 rounded-xl text-xs font-bold transition-all border flex flex-col items-center gap-1.5 ${
                    role === r.id
                      ? "bg-brand/10 border-brand text-brand shadow-sm"
                      : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <r.Icon size={18} />
                  <span>{r.label}</span>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-400 ml-1">
              Institute Admin accounts are provisioned via invite.
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">
              Full Name
            </label>
            <div className="relative">
              <User
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400"
                size={20}
              />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="John Doe"
                className="w-full pl-12 pr-4 py-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl focus:ring-2 focus:ring-brand focus:border-brand outline-none transition-all"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">
              Email Address
            </label>
            <div className="relative">
              <Mail
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400"
                size={20}
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full pl-12 pr-4 py-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl focus:ring-2 focus:ring-brand focus:border-brand outline-none transition-all"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700 dark:text-slate-300 ml-1">
              Password
            </label>
            <div className="relative">
              <Lock
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400"
                size={20}
              />
              <input
                type={showPassword ?"text" :"password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-12 pr-12 py-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl focus:ring-2 focus:ring-brand focus:border-brand outline-none transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 hover:text-slate-600 focus:outline-none"
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-brand text-slate-900 py-4 rounded-2xl font-bold text-lg shadow-lg shadow-brand/20 hover:bg-brand/90 transition-all flex items-center justify-center gap-2 group disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {loading ?"Creating Account..." :"Create Account"}
            {!loading && (
              <ArrowRight
                size={20}
                className="group-hover:translate-x-1 transition-transform"
              />
            )}
          </button>
        </form>

        <div className="mt-8">
          <div className="relative flex items-center justify-center mb-8">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200 dark:border-slate-700"></div>
            </div>
            <span className="relative px-4 bg-white dark:bg-slate-900 text-sm text-slate-500 dark:text-slate-400 font-medium">
              Or sign up with
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <button
              onClick={handleGoogleSignup}
              type="button"
              disabled={loading}
              className="flex items-center justify-center gap-3 py-3 border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 transition-all font-bold text-slate-700 dark:text-slate-300 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <img
                src="https://www.google.com/favicon.ico"
                className="w-5 h-5"
                alt="Google"
              />
              <span>Sign up with Google</span>
            </button>
          </div>
        </div>

        <p className="text-center mt-10 text-slate-500 dark:text-slate-400 font-medium">
          Already have an account?{""}
          <Link to="/login" className="text-brand font-bold hover:underline">
            Log in
          </Link>
        </p>
      </motion.div>
    </div>
  );
};

export default Signup;
