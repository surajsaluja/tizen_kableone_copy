import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { BannerDataContext, FocusedAssetDataContext } from "../../../../Context/movieBannerContext";
import { mapAssetToBanner } from "../BannerView";
import { AUTO_PLAY_MS } from "../BannerContainer";

export function useBannerCarousel() {
  const banners = useContext(BannerDataContext);
  const focusedAsset = useContext(FocusedAssetDataContext);
  const [index, setIndex] = useState(0);
  const timerRef = useRef(null);
  const pausedRef = useRef(false);

  const stop = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const resetTimer = () => {  if (pausedRef.current || !banners.length) return;
  stop(); 
  timerRef.current = window.setTimeout(() => {
    setIndex(i => (i + 1) % banners.length);
    timerRef.current = null;
    resetTimer();
  }, AUTO_PLAY_MS);
};

  const pause = () => {
    pausedRef.current = true;
    stop();
  };

  const resume = () => {
    pausedRef.current = false;
    resetTimer();
  };

  const next = () => {
    setIndex(i => (i + 1) % banners.length);
    if (!pausedRef.current) resetTimer();
  };

  const previous = () => {
    setIndex(i => (i - 1 + banners.length) % banners.length);
    if (!pausedRef.current) resetTimer();
  };


  const activeBanner = useMemo(() => {
    return focusedAsset ? mapAssetToBanner(focusedAsset) : banners[index];
  }, [focusedAsset, index]);

  /** Pause/resume carousel when focus changes */
  useEffect(() => {
    focusedAsset ? pause() : resume();
  }, [focusedAsset]);

  /** Start carousel timer on mount and clean up on unmount */
  useEffect(() => {
    resetTimer();
    return stop;
  }, [banners]);

  return {
    activeBanner,
    pause,
    resume,
    next,
    previous,
    index,
    total: banners.length
  };
}

