import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../services/api";
import PageTitle from "../components/common/PageTitles";
import SongCard from "../components/common/SongCard";
import EmptyState from "../components/common/EmptyState";
import Pagination from "../components/common/Pagination";

export default function ArtistsPage({
  selectedArtist,
  onSelectArtist,
  onBack,
}) {
  const [artists, setArtists] = useState([]);
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [artistSongs, setArtistSongs] = useState([]);
  const [songPage, setSongPage] = useState(1);
  const [songTotalPages, setSongTotalPages] = useState(1);
  const [loadedArtist, setLoadedArtist] = useState(null);
  const songLoading = Boolean(selectedArtist) && loadedArtist !== selectedArtist;

  const loadArtists = useCallback(async (q, p) => {
    try {
      const data = await apiRequest(
        `/artists?page=${p}&limit=12&q=${encodeURIComponent(q)}`,
      );

      setError("");
      setArtists(data.artists || []);
      setTotalPages(data.pagination?.totalPages || 1);
      setPage(p);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadArtistSongs = useCallback(async (name, p) => {
    try {
      const data = await apiRequest(
        `/songs?page=${p}&limit=100&q=${encodeURIComponent(name)}`,
      );

      const songs = Array.isArray(data) ? data : data?.songs || [];

      // API tìm kiếm theo contains, nên lọc lại để lấy đúng nghệ sĩ.
      const exactSongs = songs.filter(
        (song) =>
          String(song.singer || "")
            .trim()
            .toLocaleLowerCase() === name.trim().toLocaleLowerCase(),
      );

      setError("");
      setArtistSongs(exactSongs);
      setSongTotalPages(data.pagination?.totalPages || 1);
      setSongPage(p);
      setLoadedArtist(name);
    } catch (err) {
      setError(err.message);
      setArtistSongs([]);
      setLoadedArtist(name);
    }
  }, []);

  useEffect(() => {
    let active = true;

    apiRequest("/artists?page=1&limit=12&q=")
      .then((data) => {
        if (!active) return;
        setError("");
        setArtists(data.artists || []);
        setTotalPages(data.pagination?.totalPages || 1);
        setPage(1);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedArtist) return undefined;

    let active = true;
    const artistName = selectedArtist.trim().toLocaleLowerCase();

    apiRequest(`/songs?page=1&limit=100&q=${encodeURIComponent(selectedArtist)}`)
      .then((data) => {
        if (!active) return;
        const songs = Array.isArray(data) ? data : data?.songs || [];
        const exactSongs = songs.filter(
          (song) =>
            String(song.singer || "").trim().toLocaleLowerCase() === artistName,
        );
        setError("");
        setArtistSongs(exactSongs);
        setSongTotalPages(data.pagination?.totalPages || 1);
        setSongPage(1);
        setLoadedArtist(selectedArtist);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message);
        setArtistSongs([]);
        setLoadedArtist(selectedArtist);
      });

    return () => {
      active = false;
    };
  }, [selectedArtist]);

  if (selectedArtist) {
    return (
      <section className="catalog-detail-page">
        <button
          type="button"
          className="catalog-back-button"
          onClick={() => {
            setLoadedArtist(null);
            onBack();
          }}
        >
          ← Quay lại danh sách nghệ sĩ
        </button>

        <div className="artist-detail-header">
          <div className="artist-detail-avatar">
            {selectedArtist.charAt(0).toUpperCase()}
          </div>

          <div className="catalog-detail-info">
            <span className="catalog-detail-eyebrow">ARTIST</span>
            <h1>{selectedArtist}</h1>
            <span>{artistSongs.length} bài hát trên trang hiện tại</span>
          </div>
        </div>

        <section className="catalog-detail-songs">
          <h2>Tất cả bài hát</h2>

          {error && <p className="error-message">{error}</p>}

          {songLoading ? (
            <div className="loading">Đang tải bài hát...</div>
          ) : artistSongs.length ? (
            <div className="song-grid">
              {artistSongs.map((song) => (
                <SongCard key={song.song_id || song.id} song={song} />
              ))}
            </div>
          ) : (
            <EmptyState>Không tìm thấy bài hát của nghệ sĩ này.</EmptyState>
          )}

          {!songLoading && songTotalPages > 1 && (
            <Pagination
              page={songPage}
              totalPages={songTotalPages}
              onChange={(nextPage) => {
                setLoadedArtist(null);
                loadArtistSongs(selectedArtist, nextPage);
              }}
            />
          )}
        </section>
      </section>
    );
  }

  return (
    <>
      <PageTitle
        eyebrow="ARTISTS"
        title="Nghệ sĩ"
      />

      <form
        className="page-search"
        onSubmit={(e) => {
          e.preventDefault();
          setLoading(true);
          loadArtists(keyword, 1);
        }}
      >
        <input
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="Tìm nghệ sĩ..."
        />
        <button className="primary-button">Tìm kiếm</button>
      </form>

      {error && <p className="error-message">{error}</p>}

      {loading ? (
        <div className="loading">Đang tải nghệ sĩ...</div>
      ) : artists.length ? (
        <div className="artist-grid">
          {artists.map((artist) => (
            <article
              className="artist-card"
              key={artist.name}
              onClick={() => onSelectArtist?.(artist.name)}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelectArtist?.(artist.name);
                }
              }}
              title={`Xem bài hát của ${artist.name}`}
            >
              <div className="artist-avatar">
                {artist.name.charAt(0).toUpperCase()}
              </div>

              <strong>{artist.name}</strong>
              <span>{artist.songCount} bài hát</span>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState>Chưa có dữ liệu nghệ sĩ.</EmptyState>
      )}

      {!loading && artists.length > 0 && (
        <Pagination
          page={page}
          totalPages={totalPages}
          onChange={(nextPage) => {
            setLoading(true);
            loadArtists(keyword, nextPage);
          }}
        />
      )}
    </>
  );
}
