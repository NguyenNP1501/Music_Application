import { useEffect, useRef, useState } from "react";
import { useAuth } from "../services/context/useAuth";
import { apiRequest } from "../services/api";
import PageTitles from "../components/common/PageTitles";
import { showToast } from "../utils/toast";

import "./ProfilePage.css";

function getProfileForm(user) {
  return {
    full_name: user?.full_name || "",
    nickname: user?.nickname || "",
    avatar_url: user?.avatar_url || "",
    dateOfBirth: user?.dateOfBirth ? user.dateOfBirth.slice(0, 10) : "",
  };
}

export default function ProfilePage({ theme, onThemeChange }) {
  const { user, updateUser, uploadAvatar, logout } = useAuth();
  const avatarInputRef = useRef(null);
  const [form, setForm] = useState(() => getProfileForm(user));
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [stats, setStats] = useState({
    playlists: 0,
    following: 0,
    followers: 0,
  });
  const [loading, setLoading] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [avatarUploading, setAvatarUploading] = useState(false);

  useEffect(() => {
    if (!avatarPreview) return undefined;
    return () => URL.revokeObjectURL(avatarPreview);
  }, [avatarPreview]);

  useEffect(() => {
    if (!user) return;

    Promise.all([
      apiRequest("/playlists"),
      apiRequest("/users/me/following"),
      apiRequest("/users/me/followers"),
    ])
      .then(([p, following, followers]) => {
        setStats({
          playlists: p.playlists?.length || 0,
          following: following.followings?.length || 0,
          followers: followers.followers?.length || 0,
        });
      })
      .catch(() => {});
  }, [user]);

  function change(e) {
    setForm((old) => ({ ...old, [e.target.name]: e.target.value }));
  }

  async function chooseAvatar(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Hãy chọn một tệp ảnh.", "error");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast("Ảnh đại diện không được lớn hơn 5 MB.", "error");
      return;
    }

    setAvatarPreview(URL.createObjectURL(file));
    setAvatarUploading(true);
    try {
      const updatedUser = await uploadAvatar(file);
      setForm((current) => ({ ...current, avatar_url: updatedUser.avatar_url }));
      setAvatarPreview("");
      showToast("Đã cập nhật ảnh đại diện.");
    } catch (err) {
      setAvatarPreview("");
      showToast(err.message || "Không thể cập nhật ảnh đại diện.", "error");
    } finally {
      setAvatarUploading(false);
    }
  }

  async function save(e) {
    e.preventDefault();
    setLoading(true);

    const payload = { ...form };
    if (!payload.dateOfBirth) delete payload.dateOfBirth;

    try {
      const updatedUser = await updateUser(payload);
      setForm(getProfileForm(updatedUser));
      showToast("Thông tin cá nhân đã được cập nhật.");
    } catch (err) {
      showToast(
        err.message || "Không thể cập nhật thông tin cá nhân.",
        "error",
      );
    } finally {
      setLoading(false);
    }
  }

  async function changePassword(e) {
    e.preventDefault();

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      showToast("Mật khẩu xác nhận không khớp.", "error");
      return;
    }

    if (passwordForm.newPassword.length < 8) {
      showToast("Mật khẩu mới phải có ít nhất 8 ký tự.", "error");
      return;
    }

    setPasswordSaving(true);

    try {
      const data = await apiRequest("/auth/password/change", {
        method: "POST",
        body: passwordForm,
      });

      showToast(data.message || "Đổi mật khẩu thành công.");

      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (err) {
      showToast(err.message || "Không thể đổi mật khẩu.", "error");
    } finally {
      setPasswordSaving(false);
    }
  }

  return (
    <div className="profile-page">
      <PageTitles
        eyebrow="ACCOUNT"
        title="Hồ sơ cá nhân"
        description="Quản lý thông tin và tài khoản của bạn."
      />

      <section className="profile-summary">
        <div className="profile-avatar-control">
          <button
            className="profile-avatar profile-avatar-button"
            type="button"
            onClick={() => avatarInputRef.current?.click()}
            disabled={avatarUploading}
            aria-label="Chọn ảnh đại diện từ thiết bị"
            title="Chọn ảnh đại diện"
          >
          {avatarPreview || user?.avatar_url ? (
            <img src={avatarPreview || user.avatar_url} alt="Ảnh đại diện" />
          ) : (
            (user?.full_name || "U").charAt(0).toUpperCase()
          )}
          </button>
          <input
            ref={avatarInputRef}
            className="profile-avatar-input"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={chooseAvatar}
            aria-label="Tệp ảnh đại diện"
          />
          <span className="profile-avatar-hint">
            {avatarUploading ? "Đang tải ảnh..." : "Nhấn vào ảnh để đổi"}
          </span>
        </div>
        <div className="profile-summary-info">
          <h2>{user?.full_name}</h2>
          <p>{user?.email}</p>
          <span>Thành viên</span>
        </div>
      </section>

      <div className="profile-stats">
        <div>
          <strong>{stats.playlists}</strong>
          <span>Playlist</span>
        </div>
        <div>
          <strong>{stats.following}</strong>
          <span>Đang theo dõi</span>
        </div>
        <div>
          <strong>{stats.followers}</strong>
          <span>Người theo dõi</span>
        </div>
      </div>

      <section className="profile-theme-settings">
        <div className="profile-theme-info">
          <div className="profile-theme-icon">
            {theme === "dark" ? "☾" : "☀"}
          </div>

          <div>
            <h3>Giao diện</h3>
            <p>Tùy chỉnh chế độ hiển thị cho toàn bộ Music Space.</p>
          </div>
        </div>

        <div className="profile-theme-options">
          <button
            type="button"
            className={`profile-theme-option ${
              theme === "light" ? "active" : ""
            }`}
            onClick={() => onThemeChange("light")}
            aria-pressed={theme === "light"}
          >
            <span className="theme-preview light-preview">
              <span />
              <span />
              <span />
            </span>
            <span>
              <strong>Light Mode</strong>
              <small>Giao diện sáng</small>
            </span>
            {theme === "light" && <span className="theme-check">✓</span>}
          </button>

          <button
            type="button"
            className={`profile-theme-option ${
              theme === "dark" ? "active" : ""
            }`}
            onClick={() => onThemeChange("dark")}
            aria-pressed={theme === "dark"}
          >
            <span className="theme-preview dark-preview">
              <span />
              <span />
              <span />
            </span>
            <span>
              <strong>Dark Mode</strong>
              <small>Giao diện tối</small>
            </span>
            {theme === "dark" && <span className="theme-check">✓</span>}
          </button>
        </div>
      </section>

      <form className="profile-form" onSubmit={save}>
        <h3>Thông tin tài khoản</h3>
        <div className="profile-form-grid">
          <label>
            Họ và tên
            <input
              name="full_name"
              value={form.full_name}
              onChange={change}
              required
            />
          </label>

          <label>
            Tên hiển thị
            <input name="nickname" value={form.nickname} onChange={change} />
          </label>

          <label>
            Email
            <input value={user?.email || ""} disabled />
          </label>

          <label>
            Ngày sinh
            <input
              type="date"
              name="dateOfBirth"
              value={form.dateOfBirth}
              onChange={change}
            />
          </label>

          <label className="profile-full">
            Đường dẫn ảnh đại diện
            <input
              name="avatar_url"
              value={form.avatar_url}
              onChange={change}
              placeholder="https://..."
            />
          </label>
        </div>

        <div className="profile-form-actions">
          <button className="primary-button" disabled={loading}>
            {loading ? "Đang lưu..." : "Lưu thay đổi"}
          </button>
          <button type="button" className="secondary-button" onClick={logout}>
            Đăng xuất
          </button>
        </div>
      </form>

      <form className="profile-form" onSubmit={changePassword}>
        <h3>Đổi mật khẩu</h3>
        <div className="profile-form-grid">
          <label className="profile-full">
            Mật khẩu hiện tại
            <input
              type="password"
              value={passwordForm.currentPassword}
              onChange={(e) =>
                setPasswordForm({
                  ...passwordForm,
                  currentPassword: e.target.value,
                })
              }
              autoComplete="current-password"
              required
            />
          </label>

          <label>
            Mật khẩu mới
            <input
              type="password"
              value={passwordForm.newPassword}
              onChange={(e) =>
                setPasswordForm({
                  ...passwordForm,
                  newPassword: e.target.value,
                })
              }
              minLength={8}
              autoComplete="new-password"
              required
            />
          </label>

          <label>
            Xác nhận mật khẩu mới
            <input
              type="password"
              value={passwordForm.confirmPassword}
              onChange={(e) =>
                setPasswordForm({
                  ...passwordForm,
                  confirmPassword: e.target.value,
                })
              }
              minLength={8}
              autoComplete="new-password"
              required
            />
          </label>
        </div>

        <div className="profile-form-actions">
          <button className="primary-button" disabled={passwordSaving}>
            {passwordSaving ? "Đang cập nhật..." : "Đổi mật khẩu"}
          </button>
        </div>
      </form>
    </div>
  );
}
