import type { TvHomePayload } from '@netphim/tv-contracts';
import { useEffect, useState } from 'react';
import { demoHome } from '../data/demo-home';
import { directMovieProvider, getSmartDetail } from '../data/direct-movie-provider';
import { fetchHeroBanners, resolveHeroBanners } from '../data/hero-banners';
import { tvBaseUrl, tvClient } from '../data/tv-client';
type FeedState = {status: 'loading'} | {status: 'ready'; data: TvHomePayload; source: 'api' | 'demo'} | {status: 'error'; message: string};
// The API's home feed can take a few seconds when its cache is cold; giving
// up after 2.5s dropped the TV onto the bare fallback feed far too often.
const HOME_TIMEOUT_MS = 6_000;
export function useHomeFeed() {
  const [state, setState] = useState<FeedState>({status: 'loading'});
  useEffect(() => {
    const controller = new AbortController();
    const backendController = new AbortController();
    const backendTimeout = window.setTimeout(() => backendController.abort(), HOME_TIMEOUT_MS);
    controller.signal.addEventListener('abort', () => backendController.abort(), { once: true });

    const show = (data: TvHomePayload) => {
      if (controller.signal.aborted) return;
      setState({status: 'ready', data, source: 'api'});
      // Then bring in the admin's Hero Banners (films, artwork, title logos)
      // without holding up the first screen, whichever feed answered.
      void fetchHeroBanners(tvBaseUrl, controller.signal)
        .then(config => config.slugs.length ? resolveHeroBanners(data, config, slug => getSmartDetail(slug, controller.signal)) : [])
        .then(heroes => {
          const [first] = heroes;
          if (!first || controller.signal.aborted) return;
          setState({status: 'ready', data: {...data, hero: first, heroes}, source: 'api'});
        })
        .catch(() => {});
    };

    tvClient.getHome(backendController.signal).then(data => {
      if (!data.hero?.slug || !Array.isArray(data.sections)) throw new Error('Danh mục không hợp lệ');
      show(data);
    }).catch(async () => {
      if (controller.signal.aborted) return;
      // Khi backend NestJS chưa chạy hoặc chạy TV độc lập, kết nối trực tiếp nguồn phim (KKPhim & NguonC)
      try {
        const directData = await directMovieProvider.getDirectHome(controller.signal);
        show(directData);
        return;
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
