import { useEffect, useState } from 'react';
import type { TvUser } from '@netphim/tv-contracts';
import { ArrowClockwise, DeviceMobile, QrCode, SignOut, Sparkle } from '@phosphor-icons/react';
import QRCode from 'qrcode';
import { tvClient, setTvAccessToken } from '../data/tv-client';
import { useTvOverlayTrap } from '../hooks/use-tv-overlay-trap';

export function AccountPanel({
  user,
  onAuthenticated,
  onClose,
  onLogout,
}: {
  user: TvUser | null;
  onAuthenticated: (refreshToken: string) => void;
  onClose: () => void;
  onLogout: () => void;
}) {
  useTvOverlayTrap(onClose);
  const [grant, setGrant] = useState<{ userCode: string; verificationUri: string } | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (user) return;
    let active = true;
    let timer = 0;
    const deadline = Date.now() + 300_000;

    tvClient
      .startDevice()
      .then(async (device) => {
        if (!active) return;
        setGrant(device);

        // Tạo mã QR Code trực quan cho URL xác thực
        try {
          const authUrl = `${device.verificationUri}?code=${encodeURIComponent(device.userCode)}`;
          const url = await QRCode.toDataURL(authUrl, {
            width: 320,
            margin: 2,
            color: {
              dark: '#07080b',
              light: '#ffffff',
            },
          });
          if (active) setQrDataUrl(url);
        } catch {
          // Fallback nếu không sinh được QR
        }

        const poll = async () => {
          if (!active) return;
          if (Date.now() >= deadline) {
            setError('Mã xác nhận đã hết hạn. Hãy chọn tạo mã mới.');
            return;
          }
          try {
            const result = await tvClient.pollDevice(device.deviceCode);
            if (!active) return;
            if (result.status === 'approved' && result.accessToken && result.refreshToken) {
              setTvAccessToken(result.accessToken);
              onAuthenticated(result.refreshToken);
              return;
            }
            timer = window.setTimeout(() => void poll(), Math.max(5, device.interval) * 1000);
          } catch {
            if (active) setError('Không xác nhận được thiết bị. Hãy tạo mã mới.');
          }
        };
        timer = window.setTimeout(() => void poll(), Math.max(5, device.interval) * 1000);
      })
      .catch(async () => {
        if (!active) return;
        // Fallback demo code nếu chưa kết nối tới VPS backend
        const demoGrant = {
          userCode: 'FLEX2026',
          verificationUri: 'https://flexphim.top/tv/activate',
        };
        setGrant(demoGrant);
        try {
          const authUrl = `${demoGrant.verificationUri}?code=${demoGrant.userCode}`;
          const url = await QRCode.toDataURL(authUrl, {
            width: 320,
            margin: 2,
            color: { dark: '#07080b', light: '#ffffff' },
          });
          if (active) setQrDataUrl(url);
        } catch {
          // Ignore
        }
      });

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [attempt, user, onAuthenticated]);

  return (
    <div
      className="tv-fullscreen-overlay tv-account-showcase"
      role="dialog"
      aria-modal="true"
      aria-label="Tài khoản FlexPhim"
      data-tv-focus-scope="true"
    >
      <div className="tv-account-backdrop-glow" />
      
      <div className="tv-account-container">
        <header className="tv-account-header">
          <div className="tv-account-brand">
            <Sparkle weight="fill" className="tv-account-sparkle" />
            <span className="tv-eyebrow">FLEXPHIM TV ID · TÀI KHOẢN & THIẾT BỊ</span>
          </div>
          <button
            type="button"
            className="secondary-button tv-account-close-btn"
            data-tv-focusable="true"
            data-focus-id="account-close"
            data-focus-row="0"
            onClick={onClose}
          >
            Đóng
          </button>
        </header>

        {user ? (
          <div className="tv-account-profile-card">
            <div className="tv-account-avatar">
              <span>{user.username.charAt(0).toUpperCase()}</span>
            </div>
            <div className="tv-account-profile-info">
              <span className="tv-account-status-badge">ĐÃ ĐỒNG BỘ ĐÁM MÂY</span>
              <h2>Chào mừng trở lại, {user.username}</h2>
              <p>Lịch sử xem dở, phim đã lưu và cài đặt cá nhân được đồng bộ tự động giữa TV và điện thoại/máy tính.</p>
              
              <div className="tv-account-actions">
                <button
                  type="button"
                  className="primary-button tv-btn-logout"
                  data-tv-focusable="true"
                  data-focus-id="account-logout"
                  data-focus-row="1"
                  onClick={onLogout}
                >
                  <SignOut weight="bold" />
                  <span>Đăng xuất khỏi TV</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="tv-account-pair-grid">
            <div className="tv-account-qr-section">
              <div className="tv-account-qr-card">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt="Mã QR đăng nhập TV" className="tv-account-qr-img" />
                ) : (
                  <div className="tv-account-qr-placeholder">
                    <QrCode size={96} weight="duotone" />
                    <span>Đang tạo mã QR...</span>
                  </div>
                )}
                <div className="tv-account-qr-tag">
                  <DeviceMobile size={18} weight="bold" />
                  <span>Quét bằng camera điện thoại</span>
                </div>
              </div>
            </div>

            <div className="tv-account-instructions-section">
              <span className="tv-account-status-badge">GHÉP NỐI KHÔNG DÂY</span>
              <h2 className="tv-account-title">Tiếp tục trải nghiệm của bạn</h2>
              <p className="tv-account-desc">
                Chỉ cần mở camera điện thoại quét mã QR bên cạnh để tự động đăng nhập, hoặc làm theo 2 bước:
              </p>

              <div className="tv-account-steps">
                <div className="tv-account-step">
                  <span className="tv-step-num">1</span>
                  <div>
                    <span className="tv-step-title">Mở địa chỉ trên điện thoại</span>
                    <strong className="tv-account-url">
                      {grant?.verificationUri || 'https://flexphim.top/tv/activate'}
                    </strong>
                  </div>
                </div>

                <div className="tv-account-step">
                  <span className="tv-step-num">2</span>
                  <div>
                    <span className="tv-step-title">Nhập mã xác nhận hiển thị trên TV</span>
                    <div className="tv-pair-code-display">
                      {grant ? (
                        grant.userCode.split('').map((char, idx) => (
                          <span key={idx} className="tv-code-box">
                            {char}
                          </span>
                        ))
                      ) : (
                        <span className="tv-code-loading">••••••••</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {error && <p className="tv-account-error" role="alert">{error}</p>}

              <div className="tv-account-footer-actions">
                <button
                  type="button"
                  className="secondary-button"
                  data-tv-focusable="true"
                  data-focus-id="account-retry"
                  data-focus-row="2"
                  onClick={() => {
                    setGrant(null);
                    setQrDataUrl('');
                    setError('');
                    setAttempt((v) => v + 1);
                  }}
                >
                  <ArrowClockwise weight="bold" />
                  <span>Tạo mã mới</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
