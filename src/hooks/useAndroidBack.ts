import { useEffect, useRef } from 'react';

/**
 * Syncs a modal, bottom sheet, drawer, or chart drill-down state with
 * window.history.pushState and popstate so Android hardware/gesture Back
 * closes the active layer instead of exiting the WebView/PWA.
 */
export function useAndroidBack(isOpen: boolean, onClose: () => void, layerKey: string): void {
  const pushedRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (isOpen && !pushedRef.current) {
      window.history.pushState({ tlLayer: layerKey, ts: Date.now() }, '');
      pushedRef.current = true;
    } else if (!isOpen && pushedRef.current) {
      pushedRef.current = false;
      if (window.history.state?.tlLayer === layerKey) {
        window.history.back();
      }
    }
  }, [isOpen, layerKey]);

  useEffect(() => {
    const handlePop = () => {
      if (pushedRef.current) {
        pushedRef.current = false;
        onCloseRef.current();
      }
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);
}
