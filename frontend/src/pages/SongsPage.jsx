import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import PageTitle from "../components/common/PageTitles";
import SongCard from "../components/common/SongCard";
import EmptyState from "../components/common/EmptyState";
import Pagination from "../components/common/Pagination";

export default function SongsPage() {
  const [songs, setSongs] = useState([]);
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSongs = useCallback(async (q, p) => {
    try {
      const data = await apiRequest(
        `/songs?page=${p}&limit=12&q=${encodeURIComponent(q)}`,
      );
      setError("");
      setSongs(Array.isArray(data) ? data : (data?.songs || []));
      setTotalPages(data.pagination?.totalPages || 1);
      setPage(p);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    apiRequest("/songs?page=1&limit=12&q=")
      .then((data) => {
        if (!active) return;
        setError("");
        setSongs(Array.isArray(data) ? data : (data?.songs || []));
        setTotalPages(data.pagination?.totalPages || 1);
        setPage(1);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const handleSearch = (event) => {
      const q = event.detail || "";
      setKeyword(q);
      setLoading(true);
      loadSongs(q, 1);
    };

    window.addEventListener("music-search", handleSearch);
    return () => {
      active = false;
      window.removeEventListener("music-search", handleSearch);
    };
  }, [loadSongs]);

  function search(e) {
    e.preventDefault();
    setLoading(true);
    loadSongs(keyword, 1);
  }

  return (
    <>
      <PageTitle
        eyebrow="LIBRARY"
        title="Bài hát"
      />
      <form className="page-search" onSubmit={search}>
        <input
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="Nhập tên bài hát, nghệ sĩ hoặc thể loại..."
        />
        <button className="primary-button">Tìm kiếm</button>
      </form>
      {error && <p className="error-message">{error}</p>}
      {loading ? (
        <div className="loading">Đang tải bài hát...</div>
      ) : songs.length ? (
        <div className="song-grid">
          {songs.map((song) => (
            <SongCard
              key={song.id || song.song_id}
              song={song}
              playlist={songs}
            />
          ))}
        </div>
      ) : (
        <EmptyState>Không tìm thấy bài hát phù hợp.</EmptyState>
      )}
      {!loading && songs.length > 0 && (
        <Pagination
          page={page}
          totalPages={totalPages}
          onChange={(nextPage) => {
            setLoading(true);
            loadSongs(keyword, nextPage);
          }}
        />
      )}
    </>
  );
}
