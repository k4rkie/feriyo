import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/auth-context";
import toast from "react-hot-toast";

type VerifyEmailLocationState = {
  email?: string;
};

function VerifyEmail() {
  const location = useLocation();
  const navigate = useNavigate();
  const auth = useAuth();

  const email = (location.state as VerifyEmailLocationState | null)?.email;

  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_BASE_BACKEND_URL}/api/auth/verify-email`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, code }),
        },
      );

      const result = await response.json();

      if (!response.ok) {
        setError(
          result.error?.root?.[0] ??
            result.error?.code?.[0] ??
            result.message ??
            "An error occured",
        );
        return;
      }

      auth.login(result.data.user, result.data.accessToken);
      navigate("/listings");
      toast.success("Email verified successfully");
    } catch {
      setError("Something went wrong");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    setIsResending(true);
    setError(null);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_BASE_BACKEND_URL}/api/auth/resend-otp`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        },
      );

      const result = await response.json();

      if (!response.ok) {
        toast.error(result.message || "Could not resend code");
        return;
      }

      toast.success(result.message || "Verification code sent");
    } catch {
      toast.error("Something went wrong");
    } finally {
      setIsResending(false);
    }
  };

  if (!email) {
    return <Navigate to="/signup" replace />;
  }

  return (
    <>
      <div className="flex items-center justify-center min-h-screen">
        <div className="bg-[#111111] border border-[#2A2A2A] rounded-lg p-8 w-full max-w-md">
          <h2 className="text-2xl font-semibold text-[#E5E5E5] mb-2 text-center">
            Verify Email
          </h2>
          <p className="text-center text-[#A1A1A1] mb-6 text-sm">
            Enter the 6-digit code sent to {email}
          </p>
          <form className="space-y-4" onSubmit={handleVerify}>
            <div>
              <input
                id="code"
                name="code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Enter code (eg: 123456)"
                maxLength={6}
                className="w-full px-4 py-2 rounded-md bg-[#1A1A1A] text-[#E5E5E5] placeholder:text-[#A1A1A1] focus:outline-none focus:ring-2 focus:ring-[#2ACFCF] focus:border-[#2ACFCF]"
              />
            </div>

            {error && <p className="text-red-500">{error}</p>}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-[#2ACFCF] text-[#111111] px-4 py-2 rounded hover:bg-[#26BABA] transition-colors duration-300 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-[#111111]"></span>
                  Verifying...
                </span>
              ) : (
                "Verify"
              )}
            </button>
          </form>
          <p className="text-center mt-4 text-[#A1A1A1]">
            Didn't get a code?{" "}
            <button
              type="button"
              onClick={handleResend}
              disabled={isResending}
              className="text-[#2ACFCF] hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isResending ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="animate-spin rounded-full h-3 w-3 border-b-2 border-[#2ACFCF]"></span>
                  Resending...
                </span>
              ) : (
                "Resend"
              )}
            </button>
          </p>
        </div>
      </div>
    </>
  );
}

export default VerifyEmail;
