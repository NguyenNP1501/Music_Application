import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../services/context/useAuth";
import { usePlayer } from "../../context/usePlayer";
import { apiRequest } from "../../services/api";

export default function Header({
  navigate,
  onSelectAlbum,
  onSelectArtist,
  onNotifications,
  theme,
  onThemeChange,
}) {
  const { user } = useAuth();
  const { playSong } = usePlayer();
  const [keyword, setKeyword] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [songQueue, setSongQueue] = useState([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const searchRef = useRef(null);

  useEffect(() => {
    const query = keyword.trim();
    if (!query) return undefined;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSuggestionsLoading(true);
      const encoded = encodeURIComponent(query);
      const [songResult, albumResult, artistResult] = await Promise.allSettled([
        apiRequest(`/songs?page=1&limit=5&q=${encoded}`),
        apiRequest(`/albums?page=1&limit=3&q=${encoded}`),
        apiRequest(`/artists?page=1&limit=3&q=${encoded}`),
      ]);

      if (cancelled) return;

      const songs = songResult.status === "fulfilled"
        ? songResult.value.songs || []
        : [];
      const albums = albumResult.status === "fulfilled"
        ? albumResult.value.albums || []
        : [];
      const artists = artistResult.status === "fulfilled"
        ? artistResult.value.artists || []
        : [];

      setSongQueue(songs);
      setSuggestions([
        ...songs.map((item) => ({
          type: "song",
          id: `song-${item.song_id}`,
          title: item.title,
          subtitle: item.singer || "Bài hát",
          image: item.album?.cover_image_url,
          item,
        })),
        ...albums.map((item) => ({
          type: "album",
          id: `album-${item.album_id}`,
          title: item.title,
          subtitle: "Album",
          image: item.cover_image_url,
          item,
        })),
        ...artists.map((item) => ({
          type: "artist",
          id: `artist-${item.name}`,
          title: item.name,
          subtitle: `${item.songCount} bài hát · Nghệ sĩ`,
          item,
        })),
      ]);
      setSuggestionsLoading(false);
      setActiveSuggestion(-1);
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [keyword]);

  useEffect(() => {
    function closeOnOutsideClick(event) {
      if (!searchRef.current?.contains(event.target)) {
        setSuggestionsOpen(false);
      }
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, []);

  function search(e) {
    e.preventDefault();
    if (keyword.trim()) {
      navigate("songs");
      window.dispatchEvent(new CustomEvent("music-search", { detail: keyword.trim() }));
      setSuggestionsOpen(false);
    }
  }

  function chooseSuggestion(suggestion) {
    setSuggestionsOpen(false);
    setKeyword("");
    setSuggestions([]);
    setSongQueue([]);
    setSuggestionsLoading(false);
    setActiveSuggestion(-1);
    if (suggestion.type === "song") {
      playSong(suggestion.item, songQueue);
    } else if (suggestion.type === "album") {
      onSelectAlbum?.(suggestion.item);
    } else {
      onSelectArtist?.(suggestion.item.name);
    }
  }

  function handleSearchKeyDown(event) {
    if (event.key === "Escape") {
      setSuggestionsOpen(false);
      setActiveSuggestion(-1);
    } else if (event.key === "ArrowDown" && suggestions.length) {
      event.preventDefault();
      setSuggestionsOpen(true);
      setActiveSuggestion((index) => (index + 1) % suggestions.length);
    } else if (event.key === "ArrowUp" && suggestions.length) {
      event.preventDefault();
      setActiveSuggestion((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
    } else if (event.key === "Enter" && activeSuggestion >= 0) {
      event.preventDefault();
      chooseSuggestion(suggestions[activeSuggestion]);
    }
  }

  const userInitial = (user?.full_name || user?.email || "U")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="top-header">
      {/* Search Bar - Figma Frame 6:34 */}
      <div className="header-search-container" ref={searchRef}>
        <form className="header-search-bar" onSubmit={search}>
          <span className="search-icon">⌕</span>
          <input
            value={keyword}
            onChange={(e) => {
              const value = e.target.value;
              setKeyword(value);
              setSuggestionsOpen(true);
              setSuggestions([]);
              setSongQueue([]);
              setSuggestionsLoading(Boolean(value.trim()));
              setActiveSuggestion(-1);
            }}
            onFocus={() => keyword.trim() && setSuggestionsOpen(true)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Tìm bài hát, album, nghệ sĩ..."
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={suggestionsOpen && keyword.trim().length > 0}
            aria-controls="header-search-suggestions"
            aria-activedescendant={activeSuggestion >= 0 ? `search-suggestion-${activeSuggestion}` : undefined}
          />
        </form>
        {suggestionsOpen && keyword.trim() && (
          <div className="header-search-suggestions" id="header-search-suggestions" role="listbox">
            {suggestionsLoading ? (
              <div className="search-suggestion-message">Đang tìm...</div>
            ) : suggestions.length ? (
              suggestions.map((suggestion, index) => (
                <button
                  id={`search-suggestion-${index}`}
                  key={suggestion.id}
                  type="button"
                  role="option"
                  aria-selected={index === activeSuggestion}
                  className={`search-suggestion ${index === activeSuggestion ? "active" : ""}`}
                  onMouseEnter={() => setActiveSuggestion(index)}
                  onClick={() => chooseSuggestion(suggestion)}
                >
                  {suggestion.image ? (
                    <img src={suggestion.image} alt="" />
                  ) : (
                    <span className={`search-suggestion-icon ${suggestion.type}`}>
                      {suggestion.type === "song" ? "♫" : suggestion.type === "album" ? "▣" : "♙"}
                    </span>
                  )}
                  <span className="search-suggestion-copy">
                    <strong>{suggestion.title}</strong>
                    <small>{suggestion.subtitle}</small>
                  </span>
                  <span className="search-suggestion-type">
                    {suggestion.type === "song" ? "Bài hát" : suggestion.type === "album" ? "Album" : "Nghệ sĩ"}
                  </span>
                </button>
              ))
            ) : (
              <div className="search-suggestion-message">Không tìm thấy kết quả.</div>
            )}
          </div>
        )}
      </div>

      <div className="header-actions">
        <button
          type="button"
          className="secondary-button header-create-btn"
          onClick={() => navigate("create")}
        >
          <span>＋</span> Tạo mới
        </button>

        <button
          type="button"
          className="header-action-btn"
          onClick={() => onThemeChange(theme === "dark" ? "light" : "dark")}
          aria-label={
            theme === "dark"
              ? "Chuyển sang giao diện sáng"
              : "Chuyển sang giao diện tối"
          }
          title={theme === "dark" ? "Light Mode" : "Dark Mode"}
        >
          {theme === "dark" ? "☀" : "☾"}
        </button>

        <button
          type="button"
          className="header-action-btn"
          onClick={onNotifications}
          aria-label="Thông báo"
          title="Thông báo"
        >
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
            <path d="M10 21h4" />
          </svg>
        </button>

        {/* User Avatar - Figma Frame 6:37 */}
        <button
          type="button"
          className="header-user-avatar"
          onClick={() => navigate("profile")}
          aria-label="Hồ sơ cá nhân"
          title={user?.full_name || user?.email}
        >
          {user?.avatar_url ? (
            <img src={user.avatar_url} alt="Avatar" />
          ) : (
            <span>{userInitial}</span>
          )}
        </button>
      </div>
    </header>
  );
}
