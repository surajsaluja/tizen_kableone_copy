import { useEffect, useState, useRef, useContext } from "react";
import { fetchScreenSaverContent } from "../../../Service/MediaService";
import { sanitizeAndResizeImage, showModal } from "../../../Utils";
import { useFocusable } from "@noriginmedia/norigin-spatial-navigation";
import { getCachedImage, preloadImage } from "../../../Utils/imageCache";
import { CACHE_KEYS, getCache, SCREEN_KEYS, setCache } from "../../../Utils/DataCache";
import { getBannerPlayData, getTokenisedMedia } from "../../../Utils/MediaDetails";
import { useNavigate } from "react-router-dom";
import { useUserContext } from "../../../Context/userContext";
import { useBackArrayContext } from "../../../Context/backArrayContext";
import { useRetryModal } from "../../../Context/RetryModalContext";
import { updateScreenContext } from "../../../Context/currentScreenContext";

const useScreenSaver = () => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [screensaverResources, setScreensaverResources] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const { setBackArray, backHandlerClicked, currentArrayStack, setBackHandlerClicked, popBackArray } = useBackArrayContext();
  const [cachedImage, setCachedImage] = useState(null);
  const { userObjectId, isLoggedIn } = useUserContext();
  const setCurrentScreen = useContext(updateScreenContext);

  const intervalRef = useRef(null);
  const isScreenSaverLoadedRef = useRef(false);

  const navigate = useNavigate();

  const { ref, focusKey: currentFocusKey, focusSelf } = useFocusable({ focusKey: "SCREENSAVER" });

  const { closeRetryModal } = useRetryModal();

  const loadScreenSaverData = async () => {
    try {
      const cachedScreenSaverContent = getCache(CACHE_KEYS.SCREENSAVER_CONTENT.SCREENSAVER_DATA);
      if (cachedScreenSaverContent) {
        setScreensaverResources(cachedScreenSaverContent);
      } else {
        const response = await fetchScreenSaverContent();
        if (response?.isSuccess && response?.data) {
          const processed = response.data.map((el) => ({
            ...el,
            fullPageBanner: sanitizeAndResizeImage(el.fullPageBanner, 1280),
          }));
          setScreensaverResources(processed);
        } else {
          throw new Error(response?.message || "Failed to load screensaver data");
        }
      }
    } catch (err) {
      console.error("Screensaver load error:", err);
    }
  };

  useEffect(() => {
    if (isScreenSaverLoadedRef.current) return;
    closeRetryModal();
    loadScreenSaverData();
    setCache(CACHE_KEYS.CURRENT_SCREEN, SCREEN_KEYS.SCREEN_SAVER);
    setCurrentScreen(SCREEN_KEYS.SCREEN_SAVER);
  }, []);

  useEffect(() => {
    if (screensaverResources.length > 0 && !isScreenSaverLoadedRef.current) {
      focusSelf();
      isScreenSaverLoadedRef.current = true;
    }
  }, [screensaverResources]);


  useEffect(() => {
    if (screensaverResources.length === 0) return;

    // Cycle through banners every 20 seconds
    intervalRef.current = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % screensaverResources.length);
    }, 20000);

    return () => clearInterval(intervalRef.current);
  }, [screensaverResources]);

  const currentImageUrl = screensaverResources[currentIndex]?.fullPageBanner;

  useEffect(() => {
    if (!currentImageUrl) return;

    const cached = getCachedImage(currentImageUrl);
    if (cached) {
      setCachedImage(cached);
      setIsLoaded(true);
      setHasError(false);
    } else {
      preloadImage(currentImageUrl)
        .then((img) => {
          setCachedImage(img);
          setIsLoaded(true);
          setHasError(false);
        })
        .catch((err) => {
          console.error("Screensaver preload error:", err);
          setHasError(true);
          setIsLoaded(true);
        });
    }
  }, [currentImageUrl]);

  // Preload next image
  useEffect(() => {
    if (!screensaverResources.length) return;
    const nextIndex = (currentIndex + 1) % screensaverResources.length;
    const nextImage = screensaverResources[nextIndex]?.fullPageBanner;
    if (nextImage && !getCachedImage(nextImage)) {
      preloadImage(nextImage).catch(() => { });
    }
  }, [currentIndex, screensaverResources]);

  const redirectToLogin = () => {
    navigate('/login', { replace: true, state: { from: '/' } });
  };

  const onWatchClipSS = async () => {
    const currentMedia = screensaverResources[currentIndex];
    if (isLoggedIn && userObjectId) {
      const openWebSeries = currentMedia.categoryID === 2 ? true : false;
      const itemWebSeriesId = 0;
      const res = await getBannerPlayData(currentMedia.mediaID, currentMedia.categoryID, itemWebSeriesId, openWebSeries, false, null);
      if (res?.isSuccess) {
        navigate("/play", {
          replace: true,
          state: {
            src: res.data.mediaDetail.mediaUrl,
            thumbnailBaseUrl: res.data.mediaDetail?.trickyPlayBasePath,
            title: res.data.mediaDetail?.title,
            mediaId: res.data.mediaDetail.mediaID,
            onScreenInfo: res.data.mediaDetail.onScreenInfo,
            skipInfo: res.data.mediaDetail.skipInfo,
            isTrailer: false,
            playDuration: res.data.mediaDetail?.playDuration,
            webSeriesId: res.data.mediaDetail.webSeriesId,
            episodes: res.data.mediaDetail?.episodes || []
          }
        });
      } else {
        navigate(`/detail/${currentMedia.categoryID}/${currentMedia.mediaID}/${currentMedia.webSeriesId ?? 0}/1`, { replace: true });
      }
    } else {
      navigate('/login', {
        replace: true,
        state: {
          from: '/play', props: {
            mediaID: currentMedia.mediaID,
            categoryID: currentMedia.categoryID,
            webSeriesId: currentMedia.webSeriesId ?? 0,
            openWebSeries: 1,
            isTrailer: false
          }
        }
      });
    }
  };

  const onMoreInfoItemClickSS = () => {
    const currentMedia = screensaverResources[currentIndex];
    if (isLoggedIn && userObjectId) {
      navigate(`/detail/${currentMedia.categoryID}/${currentMedia.mediaID}/${currentMedia.webSeriesId ?? 0}/1`, { replace: true });

    } else {
      navigate('/login', { state: { replace: true, from: `/detail/${currentMedia.categoryID}/${currentMedia.mediaID}/${currentMedia.webSeriesId ?? 0}/1` } });
    }
  };

  useEffect(() => {
    setBackArray(SCREEN_KEYS.SCREEN_SAVER, false);
  }, []);

  useEffect(() => {
    if (backHandlerClicked && currentArrayStack.length > 0) {
      const backId = currentArrayStack[currentArrayStack.length - 1];

      if (backId === SCREEN_KEYS.SCREEN_SAVER) {
        navigate(-1);
        popBackArray();
        setBackHandlerClicked(false);
      }
    }
  }, [backHandlerClicked, currentArrayStack]);

  return {
    ref,
    currentFocusKey,
    currentIndex,
    screensaverResources,
    cachedImage,
    isLoaded,
    hasError,
    onWatchClipSS,
    onMoreInfoItemClickSS,
  };
};

export default useScreenSaver;
