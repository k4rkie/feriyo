import { Link } from "react-router-dom";

function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center h-full px-4 text-center">
      <h1 className="text-6xl font-bold text-[#2ACFCF]">404</h1>
      <h2 className="mt-4 text-2xl font-semibold text-[#E5E5E5]">
        Page not found
      </h2>
      <p className="mt-2 text-[#A1A1A1]">
        The page you're looking for doesn't exist or has been moved.
      </p>
      <Link
        to="/listings"
        className="mt-6 px-4 py-2 rounded-md bg-[#2ACFCF] text-[#111111] hover:bg-[#26BABA] transition-colors duration-300"
      >
        Go to Home
      </Link>
    </div>
  );
}

export default NotFound;
