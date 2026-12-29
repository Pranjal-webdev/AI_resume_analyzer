import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

function Profile() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem("token");

        if (!token) {
          navigate("/login", { replace: true });
          return;
        }

        const response = await fetch(
          "http://localhost:5000/api/auth/profile",
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to fetch profile");
        }

        setUser(data.user);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userId");
    localStorage.removeItem("userName");
    localStorage.removeItem("profileImage");
    navigate("/login", { replace: true });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
        Loading profile...
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-950 text-white gap-4">
        <p className="text-red-400">{error}</p>
        <button
          onClick={() => navigate("/home")}
          className="bg-blue-600 px-5 py-2 rounded-lg"
        >
          Back to Home
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white px-5 py-10">
      <div className="max-w-2xl mx-auto">
        <button
          onClick={() => navigate("/home")}
          className="text-blue-400 mb-8 hover:text-blue-300"
        >
          ← Back to Home
        </button>

        <div className="bg-slate-900 border border-slate-700 rounded-2xl p-8 shadow-xl">
          <div className="flex flex-col items-center mb-8">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-4xl font-bold">
              {user?.name?.charAt(0).toUpperCase()}
            </div>

            <h1 className="text-2xl font-bold mt-4">
              {user?.name}
            </h1>

            <p className="text-slate-400">My Profile</p>
          </div>

          <div className="space-y-5">
            <div className="bg-slate-800 p-4 rounded-xl">
              <p className="text-sm text-slate-400">Full Name</p>
              <p className="font-medium mt-1">{user?.name}</p>
            </div>

            <div className="bg-slate-800 p-4 rounded-xl">
              <p className="text-sm text-slate-400">Email Address</p>
              <p className="font-medium mt-1">{user?.email}</p>
            </div>

            <div className="bg-slate-800 p-4 rounded-xl">
              <p className="text-sm text-slate-400">Account Created</p>
              <p className="font-medium mt-1">
                {user?.createdAt
                  ? new Date(user.createdAt).toLocaleDateString()
                  : "Not available"}
              </p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full mt-8 bg-red-600 hover:bg-red-700 py-3 rounded-xl font-semibold transition"
          >
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}

export default Profile;
