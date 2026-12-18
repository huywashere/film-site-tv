import type { TvHomePayload } from '@netphim/tv-contracts';
import { useEffect, useState } from 'react';
import { demoHome } from '../data/demo-home';
import { directMovieProvider } from '../data/direct-movie-provider';
import { tvClient } from '../data/tv-client';
type FeedState = {status: 'loading'} | {status: 'ready'; data: TvHomePayload; source: 'api' | 'demo'} | {status: 'error'; message: string};
export function useHomeFeed() {
  const [state, setState] = useState<FeedState>({status: 'loading'});
  useEffect(() => {
    const controller = new AbortController();
    const backendController = new AbortController();
    const backendTimeout = window.setTimeout(() => backendController.abort(), 2500);
    controller.signal.addEventListener('abort', () => backendController.abort(), { once: true });
    tvClient.getHome(backendController.signal).then(data => {
      if (!data.hero?.slug || !Array.isArray(data.sections)) throw new Error('Danh mục không hợp lệ');
      if (!controller.signal.aborted) setState({status: 'ready', data, source: 'api'});
    }).catch(async () => {
      if (controller.signal.aborted) return;
      // Khi backend NestJS chưa chạy hoặc chạy TV độc lập, kết nối trực tiếp nguồn phim (KKPhim & NguonC)
      try {
        const directData = await directMovieProvider.getDirectHome(controller.signal);
        if (!controller.signal.aborted) {
          setState({ status: 'ready', data: directData, source: 'api' });
          return;
        }
      } catch (err) {
        console.warn('Lỗi tải trực tiếp từ nguồn phim:', err);
      }

      if (import.meta.env.DEV && import.meta.env.VITE_ALLOW_DEMO_DATA === 'true') {
        if (!controller.signal.aborted) {
          setState({status: 'ready', data: demoHome, source: 'demo'});
        }
      } else {
        setState({status: 'error', message: 'Không kết nối được danh mục FlexPhim. Kiểm tra mạng rồi thử lại.'});
      }
    }).finally(() => window.clearTimeout(backendTimeout));
    return () => controller.abort();
  }, []);
  return state;
}
