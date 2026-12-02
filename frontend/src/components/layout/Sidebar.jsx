const menus = [
  { id: "home", icon: "⌂", label: "Trang chủ" },
  { id: "library", icon: "▤", label: "Thư viện" },
  { id: "playlists", icon: "♫", label: "Playlist" },
  { id: "screening", icon: "◉", label: "Phòng công chiếu" },
  { id: "my-content", icon: "▧", label: "Nội dung của tôi" },
];

export default function Sidebar({ page, navigate }) {
  return (
    <aside className="sidebar">
      {/* Brand: Match Figma Frame 6:60 */}
      <div className="sidebar-brand" onClick={() => navigate("home")} style={{ cursor: "pointer" }}>
        <span className="brand-icon">◖◖</span>
        <div className="brand-text-group">
          <span className="brand-title">Music</span>
          <span className="brand-subtitle">APPLICATION</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        {menus.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-item ${page === item.id ? "active" : ""}`}
            onClick={() => navigate(item.id)}
          >
            <span className="nav-icon">{item.icon}</span>
            <span className="nav-text">{item.label}</span>
          </button>
        ))}

        <button
          type="button"
          className={`nav-item ${page === "create" ? "active" : ""}`}
          onClick={() => navigate("create")}
        >
          <span className="nav-icon">＋</span>
          <span className="nav-text">Tạo mới</span>
        </button>
      </nav>

      <div className="sidebar-bottom">
        <div className="sidebar-note">Một nhịp điệu. Một hệ thống.</div>
      </div>
    </aside>
  );
}
