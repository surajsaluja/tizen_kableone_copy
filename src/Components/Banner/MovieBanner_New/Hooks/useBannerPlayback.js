import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import { AUTO_PLAY_MS, BANNER_TYPE } from "../BannerContainer";
import { fetchFreeLiveTvChannelTokenizedMedia } from "../../../../Service/LiveTVService";
import { DecryptAESString } from "../../../../Utils/MediaUtils";
import { CACHE_KEYS, getCache, hasCache, setCache } from "../../../../Utils/DataCache";

export const getFreeLiveTvTokenizedUrl = async (channelHandleName) => {
  try {

    const response = await fetchFreeLiveTvChannelTokenizedMedia(channelHandleName);

    if (response.isSuccess) {
      const res = DecryptAESString(response.data.tvUrl);
      return res || null;
    }
  } catch (err) {
    console.error("Token fetch failed:", err);
  }
  return null;
};

export function useBannerPlayback(banner) {
  const videoRef = useRef(null);
  const hlsRef = useRef(null);
  const sessionRef = useRef(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const cleanup = (session) => {
    if (session !== sessionRef.current) return;
    setIsPlaying(false);

    if (hlsRef.current) {
      try {
        hlsRef.current.stopLoad();
        hlsRef.current.destroy();
      } catch { }
      hlsRef.current = null;
    }

    const video = videoRef.current;
    if (video) {
      video.pause();
      video.src = "";
      video.load();
    }
  };

  useEffect(() => {
    if (!banner || !videoRef.current) return;

    const session = ++sessionRef.current; // 🔥 new playback session
    const video = videoRef.current;

    const setupVideo = async () => {
      cleanup(session); // clean previous safely

      let url = null;

      if (banner.bannerType === BANNER_TYPE.ASSET_TRIALER) {
        url = banner.trailerUrl;
      }

      if (banner.bannerType === BANNER_TYPE.LIVE_TV) {
        if (session !== sessionRef.current) return;
        if (hasCache(CACHE_KEYS.HOME_PAGE.BANNER_FREE_LIVE_TV_URL + '_' + banner.title)) {
          url = getCache(CACHE_KEYS.HOME_PAGE.BANNER_FREE_LIVE_TV_URL + '_' + banner.title);
        } else {
          url = await getFreeLiveTvTokenizedUrl(banner.title);
          setCache(CACHE_KEYS.HOME_PAGE.BANNER_FREE_LIVE_TV_URL + '_' + banner.title, url);
        }
      }

      if (!url || session !== sessionRef.current) return;

      if (Hls.isSupported()) {
        const hls = new Hls({ lowLatencyMode: true });
        hlsRef.current = hls;
        hls.loadSource(url);
        hls.attachMedia(video);
      } else {
        video.src = url;
      }

      try {
        await video.play();
        setIsPlaying(true);
      } catch {
        cleanup(session);
        return;
      }

      const onEnded = () => cleanup(session);
      video.addEventListener("ended", onEnded);

      return () => video.removeEventListener("ended", onEnded);
    };

    const dispose = setupVideo();

    return () => {
      cleanup(session);
      if (dispose instanceof Function) dispose();
    };
  }, [banner]);

  return { videoRef, isPlaying };
}
