import { useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";

const Login = ({ onRegister }) => {

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const navigate = useNavigate();


    const handleLogin = async (e) => {
        e.preventDefault();

        setError("");
        setLoading(true);

        try {

            localStorage.removeItem("token");
            localStorage.removeItem("userId");

            const response = await axios.post(
                "http://localhost:5000/api/auth/login",
                {
                    email,
                    password,
                }
            );

            const { token, user } = response.data;

            localStorage.setItem("token", token);
            localStorage.setItem("userId", user._id);
            localStorage.setItem("userName", user.name);

            navigate("/home");

        } catch (error) {
            console.error(
                "Login Error:",
                error.response?.data || error.message
            );

            setError(
                error.response?.data?.message ||
                "Login failed"
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#080d1c] px-5 py-10 relative overflow-hidden">

            <div className="absolute w-80 h-80 bg-blue-600/20 blur-[120px] rounded-full top-[-80px] left-[-60px]"></div>
            <div className="absolute w-80 h-80 bg-purple-600/20 blur-[120px] rounded-full bottom-[-80px] right-[-60px]"></div>

            <div className="relative w-full max-w-md bg-white/[0.06] border border-white/10 backdrop-blur-xl rounded-3xl p-8 sm:p-10 shadow-2xl">

                <div className="text-center mb-8">

                    <div className="w-16 h-16 mx-auto mb-5 rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
                        <span className="text-3xl">✦</span>
                    </div>

                    <h1 className="text-3xl font-bold text-center text-gray-900">
                        Welcome Back
                    </h1>

                    <p className="text-gray-400 mt-3 text-sm">
                        Sign in to continue your career journey
                    </p>

                    {error && (
                        <div className="mb-5 bg-red-500/10 border border-red-500/30 text-red-300 px-4 py-3 rounded-xl text-sm">
                            {error}
                        </div>
                    )}

                    <form
                        onSubmit={handleLogin}
                        className="space-y-5"
                    >

                        <div>
                            <label className="block text-sm font-medium text-gray-300 mb-2">
                                Email
                            </label>

                            <input
                                type="email"
                                value={email}
                                onChange={(e) =>
                                    setEmail(e.target.value)
                                }
                                placeholder="Enter your email"
                                required
                                className="w-full bg-white/[0.07] border border-gray-white/10 rounded-xl px-4 py-3.5 text-white placeholder-gray-500 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-300 mb-2">
                                Password
                            </label>

                            <input
                                type="password"
                                value={password}
                                onChange={(e) =>
                                    setPassword(e.target.value)
                                }
                                placeholder="Enter your password"
                                required
                                className="w-full bg-white/[0.07] border border-white/10 rounded-xl px-4 py-3.5 text-white placeholder-gray-500 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20"
                            />
                        </div>

                        <div className="flex justify-end">
                            <Link to="/forgot-password"
                             className="text-sm text-blue-400 hover:text-blue-300 transition">
                                Forgot Password?
                            </Link>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 text-white font-semibold shadow-lg shadow-blue-600/20 hover:from-blue-500 hover:to-purple-500 transition duration-300 disabled:opacity-50"
                        >
                            {loading ? "Logging in..." : "Login"}
                        </button>

                    </form>

                    <div className="mt-8 text-center border-t border-white/10 pt-6">

                        <p className="text-sm text-gray-400">
                            Don't have an account?
                        </p>

                        <button
                            type="button"
                            onClick={onRegister}
                            className="mt-2 text-blue-400 font-semibold hover:text-purple-400 transition"
                        >
                            Create Account
                        </button>

                    </div>

                </div>

            </div>

        </div>
    );
};

export default Login;