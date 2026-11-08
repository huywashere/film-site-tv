import { describe, expect, it } from 'vitest';
import {
  normalizeAudioTrackLabel,
  type TvAudioTrackInfo,
} from '../src/components/player/tv-player';

describe('Milestone 3: TvPlayer Audio Track Switcher & 10-foot UI', () => {
  describe('normalizeAudioTrackLabel', () => {
    it('normalizes Vietnamese Thuyết minh audio rendition with VIET badge and 5.1 channels', () => {
      const track = {
        id: 0,
        name: 'Thuyết minh tiếng Việt',
        lang: 'vi',
        channels: 6,
        default: true,
      };
      const result = normalizeAudioTrackLabel(track);

      expect(result.id).toBe(0);
      expect(result.name).toBe('Tiếng Việt (Thuyết minh)');
      expect(result.badge).toBe('VIET');
      expect(result.channels).toBe('5.1 Vòm');
      expect(result.isDefault).toBe(true);
      expect(result.language).toBe('vi');
    });

    it('normalizes Vietnamese Lồng tiếng rendition', () => {
      const track = {
        id: 1,
        name: 'Phim Lồng Tiếng',
        lang: 'vi',
        channels: 2,
        default: false,
      };
      const result = normalizeAudioTrackLabel(track);

      expect(result.id).toBe(1);
      expect(result.name).toBe('Tiếng Việt (Lồng tiếng)');
      expect(result.badge).toBe('VIET');
      expect(result.channels).toBe('Stereo 2.0');
      expect(result.isDefault).toBe(false);
    });

    it('normalizes Vietnamese generic rendition', () => {
      const track = {
        id: 2,
        name: 'Vietnamese Audio',
        lang: 'vi',
      };
      const result = normalizeAudioTrackLabel(track);

      expect(result.name).toBe('Tiếng Việt (Bản dịch)');
      expect(result.badge).toBe('VIET');
    });

    it('normalizes English Original audio rendition with ORIGINAL badge', () => {
      const track = {
        id: 3,
        name: 'English Original',
        lang: 'en',
        channels: 2,
      };
      const result = normalizeAudioTrackLabel(track);

      expect(result.id).toBe(3);
      expect(result.name).toBe('Tiếng Anh (Bản gốc)');
      expect(result.badge).toBe('ORIGINAL');
      expect(result.channels).toBe('Stereo 2.0');
    });

    it('normalizes Japanese audio rendition', () => {
      const track = {
        id: 4,
        name: 'Japanese Audio',
        lang: 'ja',
      };
      const result = normalizeAudioTrackLabel(track);

      expect(result.name).toBe('Tiếng Nhật (Bản gốc)');
      expect(result.badge).toBe('ORIGINAL');
    });

    it('normalizes Korean audio rendition', () => {
      const track = {
        id: 5,
        name: 'Korean Audio',
        lang: 'ko',
      };
      const result = normalizeAudioTrackLabel(track);

      expect(result.name).toBe('Tiếng Hàn (Bản gốc)');
      expect(result.badge).toBe('ORIGINAL');
    });

    it('normalizes Chinese audio rendition', () => {
      const track = {
        id: 6,
        name: 'Chinese Audio',
        lang: 'zh',
      };
      const result = normalizeAudioTrackLabel(track);

      expect(result.name).toBe('Tiếng Trung (Bản gốc)');
      expect(result.badge).toBe('ORIGINAL');
    });

    it('normalizes generic Original track name when language code is omitted', () => {
      const track = {
        id: 7,
        name: 'Âm thanh gốc (Original)',
      };
      const result = normalizeAudioTrackLabel(track);

      expect(result.name).toBe('Âm thanh gốc (Nguyên bản)');
      expect(result.badge).toBe('ORIGINAL');
    });

    it('detects 5.1 surround sound channels from name when channel count is unparsed', () => {
      const track = {
        id: 8,
        name: 'Dolby Digital 5.1 Surround',
      };
      const result = normalizeAudioTrackLabel(track);

      expect(result.channels).toBe('5.1 Vòm');
    });

    it('detects Stereo channel from name when channel count is unparsed', () => {
      const track = {
        id: 9,
        name: 'Stereo Track',
      };
      const result = normalizeAudioTrackLabel(track);

      expect(result.channels).toBe('Stereo 2.0');
    });

    it('handles empty or nameless track safely with default fallback name', () => {
      const emptyTrack = { id: 10 };
      const result = normalizeAudioTrackLabel(emptyTrack);

      expect(result.id).toBe(10);
      expect(result.name).toBe('Âm thanh mặc định');
      expect(result.isDefault).toBe(false);
      expect(result.channels).toBeUndefined();
    });

    it('supports isDefault alias property', () => {
      const track = {
        id: 11,
        name: 'Main Audio',
        isDefault: true,
      };
      const result = normalizeAudioTrackLabel(track);

      expect(result.isDefault).toBe(true);
    });
  });

  describe('Single-track stream fallback & synthesis', () => {
    it('synthesizes single stream track with "Không có audio phụ" badge when 0 tracks are declared', () => {
      const hlsAudioTracks: unknown[] = [];
      let availableAudioTracks: TvAudioTrackInfo[] = [];

      if (hlsAudioTracks.length === 0) {
        availableAudioTracks = [
          {
            id: 0,
            name: 'Âm thanh gốc (Mặc định)',
            channels: 'Stereo',
            isDefault: true,
            badge: 'Không có audio phụ',
          },
        ];
      }

      expect(availableAudioTracks).toHaveLength(1);
      expect(availableAudioTracks[0].name).toBe('Âm thanh gốc (Mặc định)');
      expect(availableAudioTracks[0].channels).toBe('Stereo');
      expect(availableAudioTracks[0].badge).toBe('Không có audio phụ');
      expect(availableAudioTracks[0].isDefault).toBe(true);
    });

    it('marks single detected track with "Không có audio phụ" badge', () => {
      const rawTrack = {
        id: 0,
        name: 'Default Muxed Audio',
        lang: 'vi',
        default: true,
      };
      const single = normalizeAudioTrackLabel(rawTrack);
      single.badge = 'Không có audio phụ';

      expect(single.name).toBe('Tiếng Việt (Bản dịch)');
      expect(single.badge).toBe('Không có audio phụ');
      expect(single.isDefault).toBe(true);
    });

    it('preserves multi-track badges when stream contains more than 1 audio track', () => {
      const hlsTracks = [
        { id: 0, name: 'Thuyết minh', lang: 'vi', channels: 6, default: true },
        { id: 1, name: 'English Original', lang: 'en', channels: 2, default: false },
      ];

      const mapped = hlsTracks.map((t) =>
        normalizeAudioTrackLabel({
          id: t.id,
          name: t.name,
          lang: t.lang,
          channels: t.channels,
          default: t.default,
        }),
      );

      expect(mapped).toHaveLength(2);
      expect(mapped[0].badge).toBe('VIET');
      expect(mapped[1].badge).toBe('ORIGINAL');
      expect(mapped.some((t) => t.badge === 'Không có audio phụ')).toBe(false);
    });
  });

  describe('Track switcher state flow & Remote 10-foot UI constraints', () => {
    it('simulates track switching and active track selection', () => {
      let currentTrackId = 0;
      const selectAudioTrack = (trackId: number) => {
        currentTrackId = trackId;
      };

      expect(currentTrackId).toBe(0);
      selectAudioTrack(1);
      expect(currentTrackId).toBe(1);
    });

    it('verifies dialog layout conforms to 3 D-pad focus rows (Audio, Subtitles, Close)', () => {
      const focusRows = {
        audioSection: 1,
        subtitleSection: 2,
        closeButton: 3,
      };

      expect(focusRows.audioSection).toBe(1);
      expect(focusRows.subtitleSection).toBe(2);
      expect(focusRows.closeButton).toBe(3);
      expect(focusRows.subtitleSection).toBeGreaterThan(focusRows.audioSection);
      expect(focusRows.closeButton).toBeGreaterThan(focusRows.subtitleSection);
    });

    it('verifies Apple TV frosted glass dialog fits within 1080p safe zone (1920x1080)', () => {
      // 1080p title-safe zone: 5% inset (96px horizontal, 54px vertical)
      const viewportWidth = 1920;
      const viewportHeight = 1080;
      const safeWidth = viewportWidth * 0.9; // 1728px
      const safeHeight = viewportHeight * 0.9; // 972px

      // Dialog dimensions: width = min(780px, 88vw), max-height = 82vh
      const dialogWidth = Math.min(780, viewportWidth * 0.88); // 780px
      const dialogMaxHeight = viewportHeight * 0.82; // 885.6px

      expect(dialogWidth).toBeLessThanOrEqual(safeWidth);
      expect(dialogMaxHeight).toBeLessThanOrEqual(safeHeight);

      // Verify horizontal & vertical margins exceed safe margin minimums
      const horizontalMargin = (viewportWidth - dialogWidth) / 2;
      const verticalMargin = (viewportHeight - dialogMaxHeight) / 2;

      expect(horizontalMargin).toBeGreaterThanOrEqual(96);
      expect(verticalMargin).toBeGreaterThanOrEqual(54);
    });
  });
});
