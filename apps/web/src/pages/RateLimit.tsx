import { Link } from "react-router-dom";

type RateLimitProps = {
  message?: string;
  onRetry?: () => void;
};

function RateLimit({ message, onRetry }: RateLimitProps) {
  return (
    <div className="flex flex-col items-center justify-center h-full px-4 text-center">
      <h1 className="text-6xl font-bold text-[#2ACFCF]">429</h1>
      <h2 className="mt-4 text-2xl font-semibold text-[#E5E5E5]">
        Too many requests
      </h2>
      <p className="mt-2 text-[#A1A1A1]">
        {message ||
          "You're going a bit too fast. Please wait a moment and try again."}
      </p>
      <div className="mt-6 flex items-center gap-3">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="px-4 py-2 rounded-md bg-[#2ACFCF] text-[#111111] hover:bg-[#26BABA] transition-colors duration-300 cursor-pointer"
          >
            Try again
          </button>
        )}
        <Link
          to="/listings"
          className={`px-4 py-2 rounded-md transition-colors duration-300 ${
            onRetry
              ? "border border-[#2A2A2A] text-[#E5E5E5] hover:bg-[#2A2A2A]"
              : "bg-[#2ACFCF] text-[#111111] hover:bg-[#26BABA]"
          }`}
        >
          Go to Home
        </Link>
      </div>
    </div>
  );
}

export default RateLimit;
