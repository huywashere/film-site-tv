import { useState } from 'react';
import type { TvDetail, TvServer } from '@netphim/tv-contracts';
import { TvDialog } from './tv-dialog';

export function MovieDetail({movie, onClose, onPlay, onSave}: {movie: TvDetail; onClose: () => void; onPlay: (server: TvServer, episode?: number) => void; onSave: () => void}) {
  const [serverId, setServerId] = useState(movie.servers[0]?.id);
  const server = movie.servers.find(item => item.id === serverId);
  return <TvDialog title="Chi tiết phim" onClose={onClose}>
    <div className="tv-detail"><img className="tv-detail__poster" src={movie.poster.src} alt={movie.title} /><div>
      <p className="tv-eyebrow">FLEXPHIM • {movie.year || ''} {movie.quality}</p><h2>{movie.title}</h2><p className="tv-detail__original">{movie.originalTitle}</p>
      <p>{movie.genres.join(' · ')}</p><p className="tv-detail__description">{movie.description || 'Nội dung đang được cập nhật.'}</p>
      <button className="secondary-button" data-tv-focusable="true" data-focus-id="detail-save" data-focus-row="1" onClick={onSave}>Thêm vào xem sau</button>
    </div></div>
    <h2 className="tv-section-heading">Nguồn phát</h2><div className="tv-source-list">{movie.servers.map(item => <button key={item.id} className={`secondary-button ${item.id === serverId ? 'is-selected' : ''}`} aria-label={item.label} aria-pressed={item.id === serverId} data-tv-focusable="true" data-focus-id={`source-${item.id}`} data-focus-row="2" onClick={() => setServerId(item.id)}>{item.label}<small>{item.provider} · {item.episodes.length} tập</small></button>)}</div>
    {!server && <p role="status">Phim chưa có nguồn phát khả dụng. Hãy thử phim khác hoặc quay lại sau.</p>}
    {server && <><h2 className="tv-section-heading">Danh sách tập</h2><div className="tv-episode-grid">{server.episodes.map((episode, index) => <button key={episode.id} className="secondary-button" data-tv-focusable="true" data-focus-id={`detail-${episode.id}`} data-focus-row={3 + Math.floor(index / 6)} onClick={() => onPlay(server, index)}>{episode.title}{episode.sources.every(source => source.kind === 'embed') && <small>Player bên ngoài</small>}</button>)}</div></>}
  </TvDialog>;
}
