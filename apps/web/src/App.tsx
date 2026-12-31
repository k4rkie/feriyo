import { Route, Routes, Navigate } from "react-router-dom";
import Signup from "./pages/Signup";
import Login from "./pages/Login";
import VerifyEmail from "./pages/VerifyEmail";
import AppLayout from "./layouts/AppLayout";
import { AuthProvider } from "./context/AuthProvider";
import { Toaster } from "react-hot-toast";
import CreateListing from "./pages/CreateListing";
import Listings from "./pages/Listings";
import ListingDetail from "./pages/ListingDetail";
import UserProfile from "./pages/UserProfile";
import EditListing from "./pages/EditListing";
import MyListings from "./pages/MyListings";
import SavedListings from "./pages/SavedListings";
import { SocketProvider } from "./context/SocketProvider";
import Chats from "./pages/Chats";
import EditProfile from "./pages/EditProfile";
import ProtectedRoute from "./components/ProtectedRoute";
import NotFound from "./pages/NotFound";

function App() {
  return (
    <>
      <AuthProvider>
        <SocketProvider>
          <Toaster
            position="bottom-right"
            toastOptions={{
              duration: 5000,
              style: {
                background: "#111111",
                color: "#fff",
              },
            }}
          />
          <Routes>
            <Route path="/" element={<Navigate to="/listings" replace />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/login" element={<Login />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="/" element={<AppLayout />}>
              <Route path="listings" element={<Listings />} />
              <Route path="listings/:listingId" element={<ListingDetail />} />
              <Route path="users/:username" element={<UserProfile />} />
              <Route element={<ProtectedRoute />}>
                <Route path="listings/create" element={<CreateListing />} />
                <Route
                  path="listings/edit/:listingId"
                  element={<EditListing />}
                />
                <Route path="users/:username/edit" element={<EditProfile />} />
                <Route path="my-listings" element={<MyListings />} />
                <Route path="saved-items" element={<SavedListings />} />
                <Route path="chats/" element={<Chats />} />
                <Route path="chats/:chatId" element={<Chats />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </SocketProvider>
      </AuthProvider>
    </>
  );
}

export default App;
