import { useEffect, useState } from 'react';
import type { TvUser } from '@netphim/tv-contracts';
import { tvClient, setTvAccessToken } from '../data/tv-client';
import { TvDialog } from './tv-dialog';

export function AccountPanel({user, onAuthenticated, onClose, onLogout}: {user: TvUser | null; onAuthenticated: (refreshToken: string) => void; onClose: () => void; onLogout: () => void}) {
  const [grant, setGrant] = useState<{userCode: string; verificationUri: string} | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (user) return;
    let active = true;
    let timer = 0;
    const deadline = Date.now() + 300_000;
    tvClient.startDevice().then(device => {
      if (!active) return;
      setGrant(device);
      const poll = async () => {
        if (!active) return;
        if (Date.now() >= deadline) { setError('Mã đã hết hạn. Chọn tạo mã mới.'); return; }
        try {
          const result = await tvClient.pollDevice(device.deviceCode);
          if (!active) return;
          if (result.status === 'approved' && result.accessToken && result.refreshToken) {
            setTvAccessToken(result.accessToken); onAuthenticated(result.refreshToken); return;
          }
          timer = window.setTimeout(() => void poll(), Math.max(5, device.interval) * 1000);
        } catch { if (active) setError('Không xác nhận được thiết bị. Hãy tạo mã mới.'); }
      };
      timer = window.setTimeout(() => void poll(), Math.max(5, device.interval) * 1000);
    }).catch(() => { if (active) setError('Không kết nối được dịch vụ tài khoản. Hãy thử lại.'); });
    return () => { active = false; window.clearTimeout(timer); };
  }, [attempt, user, onAuthenticated]);
  return <TvDialog title="Tài khoản FlexPhim" onClose={onClose}>
    {user ? <div className="tv-account"><p className="tv-eyebrow">ĐÃ ĐỒNG BỘ TÀI KHOẢN</p><h2>Chào {user.username}</h2><p>Phim đã lưu và tiến độ xem dùng chung với web.</p><button className="secondary-button" data-tv-focusable="true" data-focus-id="account-logout" data-focus-row="1" onClick={onLogout}>Đăng xuất TV</button></div>
      : <div className="tv-account"><p className="tv-eyebrow">ĐĂNG NHẬP BẰNG ĐIỆN THOẠI</p><h2>Tiếp tục trải nghiệm của bạn</h2><p>Mở địa chỉ dưới đây trên điện thoại, đăng nhập và nhập mã đang hiển thị trên TV.</p>{grant && <><p className="tv-account__url">{grant.verificationUri}</p><strong className="tv-pair-code">{grant.userCode}</strong><p>Mã có hiệu lực 5 phút. Chỉ xác nhận mã từ TV của bạn.</p></>}{!grant && !error && <p>Đang tạo mã...</p>}{error && <p role="alert">{error}</p>}<button className="secondary-button" data-tv-focusable="true" data-focus-id="account-retry" data-focus-row="1" onClick={() => { setGrant(null); setError(''); setAttempt(value => value + 1); }}>Tạo mã mới</button></div>}
  </TvDialog>;
}
