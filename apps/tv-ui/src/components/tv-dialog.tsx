import { useEffect, useRef, type ReactNode } from 'react';

export function TvDialog({title, onClose, children}: {title: string; onClose: () => void; children: ReactNode}) {
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const handle = (event: KeyboardEvent) => {
      if (['Escape', 'BrowserBack'].includes(event.key) || event.keyCode === 10009 || event.keyCode === 461) {
        event.preventDefault(); event.stopPropagation(); closeRef.current();
      }
    };
    window.addEventListener('keydown', handle, true);
    return () => { window.removeEventListener('keydown', handle, true); if (previous?.isConnected) previous.focus(); };
  }, []);
  return <div className="tv-dialog-backdrop"><section className="tv-dialog" role="dialog" aria-modal="true" aria-label={title} data-tv-focus-scope>
    <header className="tv-dialog__header"><h1>{title}</h1><button className="secondary-button" data-tv-focusable="true" data-focus-id="dialog-close" data-focus-row="0" onClick={onClose}>Đóng</button></header>
    {children}
  </section></div>;
}
