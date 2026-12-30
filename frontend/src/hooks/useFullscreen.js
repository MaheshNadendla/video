import { useCallback, useEffect, useState } from 'react';

/**
 * Full screen for the element in ref. Phones turn sideways where the browser allows it.
 * iPhones can't make a page element full screen, so there it fills the window instead.
 */
export default function useFullscreen(ref) {
  const [native, setNative] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const onChange = () => setNative(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // Stop the page behind from scrolling
  useEffect(() => {
    if (!expanded) return;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [expanded]);

  const toggle = useCallback(async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    if (!ref.current?.requestFullscreen) {
      setExpanded((value) => !value);
      return;
    }
    try {
      await ref.current.requestFullscreen({ navigationUI: 'hide' });
      await screen.orientation?.lock?.('landscape');
    } catch {
      // Computers and some phones can't turn the screen. Full screen still works.
    }
  }, [ref]);

  return { fullscreen: native || expanded, expanded, toggle };
}
