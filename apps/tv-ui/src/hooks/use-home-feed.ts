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
    tvClient.getHome(controller.signal).then(data => {
      if (!data.hero?.slug || !Array.isArray(data.sections)) throw new Error('Danh mục không hợp lệ');
      if (!controller.signal.aborted) setState({status: 'ready', data, source: 'api'});
    }).catch(async () => {
      if (controller.signal.aborted) return;
      if (import.meta.env.DEV && import.meta.env.VITE_ALLOW_DEMO_DATA === 'true') {
        try {
          const directData = await directMovieProvider.getDirectHome(controller.signal);
          if (!controller.signal.aborted) {
            setState({ status: 'ready', data: directData, source: 'api' });
            return;
          }
        } catch {
          // Nguồn công khai lỗi, fallback sang fixture cục bộ
        }
        if (!controller.signal.aborted) {
          setState({status: 'ready', data: demoHome, source: 'demo'});
        }
      } else {
        setState({status: 'error', message: 'Không kết nối được danh mục FlexPhim. Kiểm tra mạng rồi thử lại.'});
      }
    });
    return () => controller.abort();
  }, []);
  return state;
}
