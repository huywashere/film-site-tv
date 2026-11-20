import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle,
  Gear,
  Info,
  Monitor,
  SpeakerHigh,
  Subtitles,
  Trash,
} from '@phosphor-icons/react';
import { tvStorage, type TvSettings } from '../data/tv-storage';
import { useTvOverlayTrap } from '../hooks/use-tv-overlay-trap';

type SettingsPanelProps = {
  onClose: () => void;
};

export function SettingsPanel({ onClose }: SettingsPanelProps) {
  useTvOverlayTrap(onClose);
  const [settings, setSettings] = useState<TvSettings>(() => tvStorage.getSettings());
  const [saved, setSaved] = useState(false);

  const update = <K extends keyof TvSettings>(key: K, value: TvSettings[K]) => {
    const next = tvStorage.saveSettings({ [key]: value });
    setSettings(next);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
    // Apply liteMode to body class immediately
    if (key === 'liteMode') {
      document.body.classList.toggle('tv-lite-mode', value as boolean);
    }
  };

  const Section = ({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) => (
    <div className="tv-settings-section">
      <div className="tv-settings-section-header">
        {icon}
        <h2>{title}</h2>
      </div>
      <div className="tv-settings-section-body">{children}</div>
    </div>
  );

  const OptionRow = ({
    label,
    desc,
    options,
    value,
    onChange,
    focusRowBase,
  }: {
    label: string;
    desc?: string;
    options: { id: string; label: string }[];
    value: string;
    onChange: (v: string) => void;
    focusRowBase: number;
  }) => (
    <div className="tv-settings-row">
      <div className="tv-settings-row-label">
        <span className="tv-settings-row-title">{label}</span>
        {desc && <span className="tv-settings-row-desc">{desc}</span>}
      </div>
      <div className="tv-settings-chips">
        {options.map((opt, idx) => (
          <button
            key={opt.id}
            type="button"
            className={`tv-settings-chip ${value === opt.id ? 'is-active' : ''}`}
            data-tv-focusable="true"
            data-focus-id={`settings-${label}-${idx}`}
            data-focus-row={focusRowBase}
            onClick={() => onChange(opt.id)}
          >
            {value === opt.id && <CheckCircle weight="fill" size={14} />}
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );

  const ToggleRow = ({
    label,
    desc,
    value,
    onChange,
    focusRow,
  }: {
    label: string;
    desc?: string;
    value: boolean;
    onChange: (v: boolean) => void;
    focusRow: number;
  }) => (
    <div className="tv-settings-row tv-settings-row--toggle">
      <div className="tv-settings-row-label">
        <span className="tv-settings-row-title">{label}</span>
        {desc && <span className="tv-settings-row-desc">{desc}</span>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        className={`tv-settings-toggle ${value ? 'is-on' : ''}`}
        data-tv-focusable="true"
        data-focus-id={`settings-toggle-${focusRow}`}
        data-focus-row={focusRow}
        onClick={() => onChange(!value)}
      >
        <span className="tv-settings-toggle-knob" />
        <span className="sr-only">{value ? 'Bật' : 'Tắt'}</span>
      </button>
    </div>
  );

  return (
    <div
      className="tv-fullscreen-overlay tv-settings-showcase"
      role="dialog"
      aria-modal="true"
      aria-label="Cài đặt FlexPhim TV"
      data-tv-focus-scope="true"
    >
      <div className="tv-settings-ambient" />

      <div className="tv-settings-container">
        {/* Header */}
        <header className="tv-settings-header">
          <button
            type="button"
            className="secondary-button tv-btn-back"
            data-tv-focusable="true"
            data-focus-id="settings-back"
            data-focus-row="0"
            onClick={onClose}
          >
            <ArrowLeft weight="bold" />
            <span>Quay lại</span>
          </button>

          <div className="tv-settings-title-wrap">
            <Gear weight="fill" size={28} className="tv-settings-gear-icon" />
            <div>
              <h1 className="tv-settings-title">Cài đặt TV</h1>
              <p className="tv-settings-subtitle">FlexPhim TV · Thiết bị hiện tại</p>
            </div>
          </div>

          {saved && (
            <div className="tv-settings-saved-badge" role="status">
              <CheckCircle weight="fill" size={16} />
              <span>Đã lưu</span>
            </div>
          )}
        </header>

        <div className="tv-settings-body">
          {/* Hiệu suất */}
          <Section icon={<Monitor size={20} weight="bold" />} title="Hiệu suất & Hiển thị">
            <ToggleRow
              label="Chế độ nhẹ (Lite Mode)"
              desc="Tắt blur và animation nặng. Nên bật trên TV RAM 1GB để tránh giật lag."
              value={settings.liteMode}
              onChange={(v) => update('liteMode', v)}
              focusRow={1}
            />
            <OptionRow
              label="Tỷ lệ khung hình"
              desc="Cách video lấp đầy màn hình TV của bạn."
              options={[
                { id: 'contain', label: 'Vừa vặn (Contain)' },
                { id: 'cover', label: 'Phủ đầy (Cover)' },
                { id: 'fill', label: 'Kéo giãn (Fill)' },
              ]}
              value={settings.aspectRatio}
              onChange={(v) => update('aspectRatio', v as TvSettings['aspectRatio'])}
              focusRowBase={2}
            />
          </Section>

          {/* Phụ đề */}
          <Section icon={<Subtitles size={20} weight="bold" />} title="Phụ đề">
            <OptionRow
              label="Cỡ chữ phụ đề"
              desc="Phụ đề lớn hơn dễ đọc hơn khi ngồi xa TV."
              options={[
                { id: 'small', label: 'Nhỏ' },
                { id: 'medium', label: 'Vừa' },
                { id: 'large', label: 'Lớn' },
              ]}
              value={settings.subtitleSize}
              onChange={(v) => update('subtitleSize', v as TvSettings['subtitleSize'])}
              focusRowBase={3}
            />
          </Section>

          {/* Phát tự động */}
          <Section icon={<SpeakerHigh size={20} weight="bold" />} title="Phát & Tiếp nối">
            <ToggleRow
              label="Tự động chuyển tập tiếp theo"
              desc="Tự động phát tập kế sau khi kết thúc. Countdown 10 giây trong màn hình."
              value={settings.autoAdvanceNext}
              onChange={(v) => update('autoAdvanceNext', v)}
              focusRow={4}
            />
          </Section>

          {/* Bộ nhớ & Dữ liệu */}
          <Section icon={<Trash size={20} weight="bold" />} title="Bộ nhớ & Dữ liệu">
            <div className="tv-settings-row">
              <div className="tv-settings-row-label">
                <span className="tv-settings-row-title">Xóa bộ nhớ đệm (Cache)</span>
                <span className="tv-settings-row-desc">
                  Giải phóng RAM và dọn sạch các tệp hình ảnh tạm thời của TV.
                </span>
              </div>
              <button
                type="button"
                className="secondary-button"
                data-tv-focusable="true"
                data-focus-id="settings-clear-cache"
                data-focus-row={5}
                onClick={() => {
                  tvStorage.clearCache();
                  setSaved(true);
                  window.setTimeout(() => setSaved(false), 2000);
                }}
                style={{ padding: '10px 20px', borderRadius: '8px' }}
              >
                Dọn dẹp Cache
              </button>
            </div>
            <div className="tv-settings-row">
              <div className="tv-settings-row-label">
                <span className="tv-settings-row-title">Xóa toàn bộ lịch sử xem trên TV</span>
                <span className="tv-settings-row-desc">
                  Đặt lại danh sách phim đã xem được lưu trên thiết bị này.
                </span>
              </div>
              <button
                type="button"
                className="secondary-button"
                data-tv-focusable="true"
                data-focus-id="settings-clear-history"
                data-focus-row={5}
                onClick={() => {
                  tvStorage.clearLocalHistory();
                  setSaved(true);
                  window.setTimeout(() => setSaved(false), 2000);
                }}
                style={{ padding: '10px 20px', borderRadius: '8px', color: '#ef4444' }}
              >
                Xóa tất cả
              </button>
            </div>
          </Section>

          {/* Thông tin */}
          <Section icon={<Info size={20} weight="bold" />} title="Thông tin ứng dụng">
            <div className="tv-settings-info-row">
              <span className="tv-settings-info-label">Phiên bản</span>
              <span className="tv-settings-info-value">FlexPhim TV v2.0 · Build 2026</span>
            </div>
            <div className="tv-settings-info-row">
              <span className="tv-settings-info-label">Nền tảng</span>
              <span className="tv-settings-info-value">Android TV / Google TV / Tizen / webOS</span>
            </div>
            <div className="tv-settings-info-row">
              <span className="tv-settings-info-label">Nguồn dữ liệu</span>
              <span className="tv-settings-info-value">KKPhim · NguonC · TMDB · wsrv.nl CDN</span>
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}
