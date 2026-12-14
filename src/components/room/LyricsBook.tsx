import { useEffect, useState } from 'react';
import CinematicOverlay from './CinematicOverlay';
import { ensureRoomHandwritingFont } from './handwriting';

type LyricsBookProps = {
  onClose: () => void;
};

type LyricsSource = {
  title: string;
  lines: string[];
};

const SOURCES = [
  { id: 'maze', file: '/lyrics/maze-crossroads.txt', fallback: '迷宫的十字路口' },
  { id: 'island', file: '/lyrics/island-diary.txt', fallback: '海岛日记' },
] as const;
const PAGE_SIZE = 10;

const LyricsBook = ({ onClose }: LyricsBookProps) => {
  const [books, setBooks] = useState<LyricsSource[]>([]);
  const [track, setTrack] = useState(0);
  const [page, setPage] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      ensureRoomHandwritingFont(),
      Promise.all(
        SOURCES.map(async (source) => {
          const response = await fetch(source.file);
          if (!response.ok) throw new Error(`${source.file}: ${response.status}`);
          const text = await response.text();
          const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
          const title = (lines.shift() || source.fallback).replace(/[섯섺]/g, '');
          return { title, lines };
        })
      ),
    ]).then(([, nextBooks]) => {
      if (active) setBooks(nextBooks);
    }).catch((reason: Error) => {
      if (active) setError(reason.message);
    });
    return () => { active = false; };
  }, []);

  const selectTrack = (index: number) => {
    setTrack(index);
    setPage(0);
  };
  const nextPage = () => {
    if (!book) return;
    if (page < pageCount - 1) {
      setPage((value) => value + 1);
    } else {
      selectTrack((track + 1) % SOURCES.length);
    }
  };

  const book = books[track];
  const pageCount = book ? Math.max(1, Math.ceil(book.lines.length / PAGE_SIZE)) : 1;
  const lines = book?.lines.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE) ?? [];

  return (
    <CinematicOverlay
      kind="lyrics"
      label={book ? `${book.title}歌词` : '歌词'}
      onClose={onClose}
      onAdvance={nextPage}
      className="lyrics-overlay"
    >
      <header className="cinematic-header">
        <p className="cinematic-kicker">FIELD NOTES · SIDE {track === 0 ? 'A' : 'B'}</p>
        <h2 id="lyrics-book-title">{book?.title ?? '歌词'}</h2>
      </header>
      <div className="lyrics-tabs" role="tablist" aria-label="选择歌曲">
        {SOURCES.map((source, index) => (
          <div
            key={source.id}
            role="tab"
            tabIndex={0}
            aria-selected={track === index}
            className="lyrics-tab"
            onClick={(event) => {
              event.stopPropagation();
              selectTrack(index);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                selectTrack(index);
              }
            }}
          >
            {books[index]?.title ?? source.fallback}
          </div>
        ))}
      </div>
      <div
        className="lyrics-paper cinematic-lines"
        key={`${track}-${page}`}
        tabIndex={0}
        aria-label="点击中央区域翻页，末页换歌"
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            nextPage();
          }
        }}
      >
        {error && <p className="lyrics-error">歌词读取失败：{error}</p>}
        {!error && !book && <p className="lyrics-loading">正在接收歌词信号…</p>}
        {book && (
          <ol className="lyrics-lines" start={page * PAGE_SIZE + 1}>
            {lines.map((line, index) => (
              <li key={`${track}-${page}-${index}`}>{line}</li>
            ))}
          </ol>
        )}
        <span className="lyrics-page-number">— {page + 1} / {pageCount} —</span>
      </div>
      <footer className="cinematic-footer">
        <p>点击中央翻页 · 末页换歌 · 点击黑幕或 Esc 关闭</p>
      </footer>
    </CinematicOverlay>
  );
};

export default LyricsBook;
