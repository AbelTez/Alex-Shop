import { useState } from "react";
import { FaApple, FaGoogle } from "react-icons/fa6";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { IoMdClose } from "react-icons/io";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import loginImg from "../assets/images/login.webp";
import { useAuth } from "../context/authContext";
import { useModalBehavior } from "../hooks/useModalBehavior";

import { useDocumentMeta } from "../hooks/useDocumentMeta";
function ForgotPasswordModal({ isOpen, onClose, initialEmail, onRequestReset }) {
  const [resetEmail, setResetEmail] = useState(initialEmail);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);

  const dialogRef = useModalBehavior({ isOpen, onClose });

  if (!isOpen) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setStatusMessage("");
    setIsSending(true);
    try {
      const res = await onRequestReset(resetEmail);
      setStatusMessage(res.message);
    } catch (err) {
      setError(err?.message || "Unable to process reset request.");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="forgot-password-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs focus:outline-none"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <h3 id="forgot-password-title" className="text-lg font-bold text-gray-900">
            Reset Password
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reset password modal"
            className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100 hover:text-black"
          >
            <IoMdClose className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 text-sm text-gray-500">
          Enter the email associated with your account and we&apos;ll send a reset link.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <input
            type="email"
            required
            value={resetEmail}
            onChange={(event) => setResetEmail(event.target.value)}
            placeholder="you@example.com"
            aria-label="Reset password email"
            className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:border-black focus:outline-none"
          />

          {error && <p className="text-xs font-medium text-red-600">{error}</p>}
          {statusMessage && (
            <p className="rounded-lg bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
              {statusMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={isSending}
            className="w-full rounded-lg bg-black py-2.5 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:opacity-50"
          >
            {isSending ? "Sending..." : "Send Reset Instructions"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function Login() {
  useDocumentMeta({
    title: "Sign In",
    description:
      "Sign in to your Rabbit Store account.",
  });

  const { isAuthenticated, isAdmin, login, requestPasswordReset } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isForgotOpen, setIsForgotOpen] = useState(false);

  const fromLocation = location.state?.from;
  const redirectTarget = fromLocation
    ? `${fromLocation.pathname || "/"}${fromLocation.search || ""}`
    : isAdmin
      ? "/admin"
      : "/profile";

  if (isAuthenticated) {
    return <Navigate to={redirectTarget} replace />;
  }

  const executeLogin = async (targetEmail, targetPassword) => {
    setError("");
    if (!targetEmail.trim() || !targetPassword) {
      setError("Please enter both your email and password.");
      return;
    }

    setIsSubmitting(true);
    try {
      const signedIn = await login({
        email: targetEmail,
        password: targetPassword,
      });
      toast.success(`Welcome back, ${signedIn.name}!`);
      const destination = fromLocation
        ? `${fromLocation.pathname || "/"}${fromLocation.search || ""}`
        : signedIn.role === "admin"
          ? "/admin"
          : "/profile";
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err?.message || "Invalid email or password.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    void executeLogin(email, password);
  };

  const handleSocialPlaceholder = (provider) => {
    toast.info(
      `${provider} sign-in requires backend OAuth configuration. Use email sign-in or a demo account below.`,
    );
  };

  return (
    <div className="flex min-h-screen w-full flex-col items-stretch bg-gray-50 md:flex-row">
      {/* Form Side Wrapper */}
      <div className="flex w-full flex-col items-center justify-center p-6 md:w-1/2 md:p-12 lg:p-16">
        <form
          className="w-full max-w-md rounded-2xl border border-gray-100 bg-white p-8 shadow-sm"
          onSubmit={handleSubmit}
        >
          <div className="mb-6 flex justify-center">
            <h2 className="text-xl font-bold uppercase tracking-wide">Rabbit</h2>
          </div>

          <h1 className="mb-2 text-2xl font-bold text-gray-900">
            Hey there!
          </h1>
          <p className="mb-6 text-sm text-gray-500">
            Welcome back! Please enter your details to log in.
          </p>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
            >
              {error}
            </div>
          )}

          <div className="mb-4">
            <label
              className="mb-2 block text-sm font-semibold text-gray-700"
              htmlFor="email"
            >
              Email
            </label>
            <input
              className="w-full rounded-md border border-gray-300 px-4 py-2.5 text-sm focus:border-black focus:outline-none"
              id="email"
              type="email"
              required
              autoComplete="email"
              placeholder="Enter your email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>

          <div className="mb-2">
            <div className="mb-2 flex items-center justify-between">
              <label
                className="block text-sm font-semibold text-gray-700"
                htmlFor="password"
              >
                Password
              </label>
              <button
                type="button"
                onClick={() => setIsForgotOpen(true)}
                className="text-xs font-medium text-blue-600 hover:underline"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <input
                className="w-full rounded-md border border-gray-300 py-2.5 pl-4 pr-11 text-sm focus:border-black focus:outline-none"
                id="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-black"
              >
                {showPassword ? (
                  <FiEyeOff className="h-4 w-4" />
                ) : (
                  <FiEye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <button
            className="mt-5 mb-4 w-full rounded-lg bg-black p-2.5 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Signing In..." : "Log In"}
          </button>

          {/* Demo Accounts Quick Access */}
          <div className="mb-4 rounded-xl border border-gray-100 bg-gray-50 p-3 text-xs text-gray-600">
            <p className="mb-2 font-semibold text-gray-800">
              Quick Demo Access (Frontend Mock):
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setEmail("guest@example.com");
                  setPassword("password123");
                  void executeLogin("guest@example.com", "password123");
                }}
                className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 font-medium text-gray-800 transition hover:border-black"
              >
                Demo Customer
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setEmail("admin@rabbitstore.com");
                  setPassword("admin123");
                  void executeLogin("admin@rabbitstore.com", "admin123");
                }}
                className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 font-medium text-gray-800 transition hover:border-black"
              >
                Demo Admin
              </button>
            </div>
          </div>

          <div className="relative my-4 flex items-center py-1">
            <div className="grow border-t border-gray-200" />
            <span className="mx-4 shrink text-xs uppercase text-gray-400">
              Or continue with
            </span>
            <div className="grow border-t border-gray-200" />
          </div>

          <button
            type="button"
            onClick={() => handleSocialPlaceholder("Google")}
            className="mb-3 flex w-full items-center justify-center rounded-lg bg-gray-100 p-2.5 text-sm font-semibold text-gray-800 transition hover:bg-gray-200"
          >
            <FaGoogle className="h-4 w-4 text-red-500" />
            <span className="ml-2">Sign in with Google</span>
          </button>

          <button
            type="button"
            onClick={() => handleSocialPlaceholder("Apple")}
            className="mb-4 flex w-full items-center justify-center rounded-lg bg-gray-100 p-2.5 text-sm font-semibold text-gray-800 transition hover:bg-gray-200"
          >
            <FaApple className="h-4 w-4 text-black" />
            <span className="ml-2">Sign in with Apple</span>
          </button>

          <p className="mt-6 text-center text-sm text-gray-600">
            Don&apos;t have an account?{" "}
            <Link
              to="/register"
              state={{ from: fromLocation }}
              className="font-medium text-blue-600 hover:underline"
            >
              Register
            </Link>
          </p>
        </form>
      </div>

      {/* Image Side Wrapper */}
      <div className="hidden w-1/2 bg-gray-100 md:block">
        <div className="h-full w-full">
          <img
            loading="lazy"
            decoding="async"
            src={loginImg}
            alt="Rabbit Store login visual"
            className="h-full w-full object-cover"
          />
        </div>
      </div>

      <ForgotPasswordModal
        key={email}
        isOpen={isForgotOpen}
        onClose={() => setIsForgotOpen(false)}
        initialEmail={email}
        onRequestReset={requestPasswordReset}
      />
    </div>
  );
}
