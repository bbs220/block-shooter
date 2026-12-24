import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { Eye, EyeOff } from "lucide-react";
import HubLayout from "../layout/HubLayout";
import AccountGate from "../components/AccountGate";
import { authClient, signOut, useSession } from "../lib/authClient";

const apiBase = import.meta.env.PROD ? "" : "http://localhost:9208";

const ProfilePage = () => {
  const navigate = useNavigate();
  const { data: session } = useSession();
  const user = session?.user;

  const [newEmail, setNewEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleChangeEmail = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setStatus("");
    setBusy(true);
    try {
      const res = await authClient.changeEmail({ newEmail: newEmail.trim() });
      if (res.error) {
        setError(res.error.message || "Email change failed");
      } else {
        setStatus("Email updated.");
        setNewEmail("");
      }
    } catch {
      setError("Email change failed");
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setStatus("");
    setBusy(true);
    try {
      const res = await authClient.changePassword({
        currentPassword,
        newPassword,
      });
      if (res.error) {
        setError(res.error.message || "Password change failed");
      } else {
        setStatus("Password updated.");
        setCurrentPassword("");
        setNewPassword("");
      }
    } catch {
      setError("Password change failed");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    setError("");
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/account`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("failed");
      await signOut();
      navigate("/");
    } catch {
      setError("Failed to delete account");
    } finally {
      setBusy(false);
    }
  };

  return (
    <HubLayout>
      <AccountGate feature="Profile">
        {user && (
          <div className="flex flex-col gap-6 font-mono">
            <div>
              <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-widest">
                Profile
              </h1>
              <p className="text-xs text-gray-400 mt-1">
                Manage your account identity, email, and password.
              </p>
            </div>

            <section className="bg-black/40 border-4 border-white/15 p-6 flex flex-col gap-5">
              <div className="flex items-center gap-4 border-b-2 border-white/10 pb-4">
                <div className="w-12 h-12 bg-marathon-accent text-black flex items-center justify-center font-black text-lg uppercase shrink-0">
                  {(user.name || "P").slice(0, 2)}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-black uppercase tracking-widest text-white truncate">
                    {user.name}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-gray-400">
                    <span className="truncate">{user.email}</span>
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-black uppercase tracking-widest border ${
                        user.emailVerified
                          ? "border-marathon-accent/60 text-marathon-accent"
                          : "border-white/20 text-gray-400"
                      }`}
                    >
                      {user.emailVerified ? "Verified" : "Unverified"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <form onSubmit={handleChangeEmail} className="flex flex-col gap-3">
                  <h2 className="text-xs font-black uppercase tracking-widest text-gray-300">
                    Change Email
                  </h2>
                  <label htmlFor="profile-new-email" className="sr-only">
                    New Email
                  </label>
                  <input
                    id="profile-new-email"
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="new@example.com"
                    className="w-full px-3 py-2 bg-black/60 border-2 border-white/20 text-white text-xs focus:border-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-fit px-4 py-2 bg-white text-black hover:bg-gray-200 text-xs font-black uppercase tracking-widest cursor-pointer disabled:opacity-50"
                  >
                    Update Email
                  </button>
                </form>

                <form
                  onSubmit={handleChangePassword}
                  className="flex flex-col gap-3"
                >
                  <h2 className="text-xs font-black uppercase tracking-widest text-gray-300">
                    Change Password
                  </h2>
                  <div className="relative">
                    <label htmlFor="profile-current-pw" className="sr-only">
                      Current Password
                    </label>
                    <input
                      id="profile-current-pw"
                      type={showCurrentPw ? "text" : "password"}
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Current password"
                      className="w-full px-3 py-2 pr-10 bg-black/60 border-2 border-white/20 text-white text-xs focus:border-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPw((v) => !v)}
                      aria-label={
                        showCurrentPw
                          ? "Hide current password"
                          : "Show current password"
                      }
                      className="absolute inset-y-0 right-0 px-2.5 flex items-center text-gray-400 hover:text-white cursor-pointer"
                    >
                      {showCurrentPw ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <div className="relative">
                    <label htmlFor="profile-new-pw" className="sr-only">
                      New Password
                    </label>
                    <input
                      id="profile-new-pw"
                      type={showNewPw ? "text" : "password"}
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New password (min 8 chars)"
                      className="w-full px-3 py-2 pr-10 bg-black/60 border-2 border-white/20 text-white text-xs focus:border-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw((v) => !v)}
                      aria-label={
                        showNewPw ? "Hide new password" : "Show new password"
                      }
                      className="absolute inset-y-0 right-0 px-2.5 flex items-center text-gray-400 hover:text-white cursor-pointer"
                    >
                      {showNewPw ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-fit px-4 py-2 bg-white text-black hover:bg-gray-200 text-xs font-black uppercase tracking-widest cursor-pointer disabled:opacity-50"
                  >
                    Update Password
                  </button>
                </form>
              </div>

              <div className="min-h-4 text-xs font-bold">
                {error ? (
                  <span role="alert" className="text-red-400">
                    {error}
                  </span>
                ) : status ? (
                  <span className="text-marathon-accent">{status}</span>
                ) : null}
              </div>
            </section>

            <section className="bg-black/40 border-4 border-red-500/30 p-6 flex flex-col gap-3">
              <h2 className="text-sm font-black uppercase tracking-widest text-red-400">
                Danger Zone
              </h2>
              <p className="text-xs text-gray-400">
                Permanently deletes your account, active sessions, and saved settings.
              </p>
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="w-fit px-4 py-2 border-2 border-red-500/50 text-red-300 hover:bg-red-500/20 text-xs font-black uppercase tracking-widest cursor-pointer transition-colors"
                >
                  Delete Account
                </button>
              ) : (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleDeleteAccount}
                    className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-black uppercase tracking-widest cursor-pointer disabled:opacity-50"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-4 py-2 border border-white/20 text-gray-300 hover:text-white text-xs font-black uppercase tracking-widest cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </section>
          </div>
        )}
      </AccountGate>
    </HubLayout>
  );
};

export default ProfilePage;
