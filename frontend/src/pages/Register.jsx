import { useState } from "react";
import { FaApple, FaGoogle } from "react-icons/fa6";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import registerImg from "../assets/images/signup.webp";
import { useAuth } from "../context/authContext";

import { useDocumentMeta } from "../hooks/useDocumentMeta";
export default function Register() {
  useDocumentMeta({
    title: "Create Account",
    description:
      "Create a Rabbit Store account to track orders and save addresses.",
  });

  const { isAuthenticated, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fromLocation = location.state?.from;
  const redirectTarget = fromLocation
    ? `${fromLocation.pathname || "/"}${fromLocation.search || ""}`
    : "/profile";

  if (isAuthenticated) {
    return <Navigate to={redirectTarget} replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Please enter your full name.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      const createdUser = await register({ name, email, password });
      toast.success(`Account created! Welcome, ${createdUser.name}.`);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(err?.message || "Could not create account.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSocialPlaceholder = (provider) => {
    toast.info(
      `${provider} registration requires backend OAuth configuration. Register with email above.`,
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
            <h2 className="text-xl font-bold uppercase tracking-wide">
              Rabbit
            </h2>
          </div>

          <h1 className="mb-2 text-2xl font-bold text-gray-900">
            Create an account
          </h1>
          <p className="mb-6 text-sm text-gray-500">
            Save addresses, manage orders, and speed through checkout.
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
              htmlFor="name"
            >
              Full Name
            </label>
            <input
              className="w-full rounded-md border border-gray-300 px-4 py-2.5 text-sm focus:border-black focus:outline-none"
              id="name"
              type="text"
              required
              autoComplete="name"
              placeholder="Enter your name"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>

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

          <div className="mb-4">
            <label
              className="mb-2 block text-sm font-semibold text-gray-700"
              htmlFor="password"
            >
              Password
            </label>
            <div className="relative">
              <input
                className="w-full rounded-md border border-gray-300 py-2.5 pl-4 pr-11 text-sm focus:border-black focus:outline-none"
                id="password"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                autoComplete="new-password"
                placeholder="At least 6 characters"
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

          <div className="mb-6">
            <label
              className="mb-2 block text-sm font-semibold text-gray-700"
              htmlFor="confirmPassword"
            >
              Confirm Password
            </label>
            <input
              className="w-full rounded-md border border-gray-300 px-4 py-2.5 text-sm focus:border-black focus:outline-none"
              id="confirmPassword"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="new-password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
          </div>

          <button
            className="mb-4 w-full rounded-lg bg-black p-2.5 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Creating Account..." : "Create Account"}
          </button>

          <div className="relative my-4 flex items-center py-2">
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
            Already have an account?{" "}
            <Link
              to="/login"
              state={{ from: fromLocation }}
              className="font-medium text-blue-600 hover:underline"
            >
              Log in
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
            src={registerImg}
            alt="Rabbit Store register visual"
            className="h-full w-full object-cover"
          />
        </div>
      </div>
    </div>
  );
}
