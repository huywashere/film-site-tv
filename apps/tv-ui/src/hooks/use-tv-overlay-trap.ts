import { useEffect, useRef } from 'react';

export function useTvOverlayTrap(onClose: () => void) {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape' ||
        event.key === 'Backspace' ||
        event.key === 'BrowserBack' ||
        event.keyCode === 10009 ||
        event.keyCode === 461
      ) {
        event.preventDefault();
        event.stopPropagation();
        closeRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      if (previous?.isConnected) {
        window.setTimeout(() => previous.focus(), 0);
      }
    };
  }, []);
}

