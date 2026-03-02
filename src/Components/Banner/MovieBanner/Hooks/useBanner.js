import { useState, useEffect, useCallback, useRef, useContext } from "react";
import Hls from "hls.js";
import { useUserContext } from "../../../../Context/userContext";
import { useNavigate } from "react-router-dom";
import { getCategoryIdByCategoryName, showModal } from "../../../../Utils";
import { getBannerPlayData, getTokenisedTvMedia } from "../../../../Utils/MediaDetails";
import { fetchBannerWatchMediaDetails } from "../../../../Service/MediaService";

import {
  FocusedAssetDataContext,
  FocusedAssetUpdateContext,
  BannerDataContext
} from "../../../../Context/movieBannerContext";

import { useFocusable, setFocus } from "@noriginmedia/norigin-spatial-navigation";
import { fetchFreeLiveTvChannelTokenizedMedia } from "../../../../Service/LiveTVService";
import { DecryptAESString } from "../../../../Utils/MediaUtils";
import { CACHE_KEYS, SCREEN_KEYS, setCache } from "../../../../Utils/DataCache";
import { MESSAGE_TYPE } from "../../../../Constants";
import { ModalContext, ModalProvider } from "../../../../Context/modalContext";


const TRAILER_PLAY_DELAY = 2500;
const SHOW_DETAIL_BTN_FOCUS_KEY = "SHOW_DETAIL_BTN_FOCUS_KEY";
const LIVE_TV_UPDATE_INTERVAL_MS = 1000; // 10 second
const STORAGE_KEY = "liveTvWatchData";
// LIVE TV CONSTANTS
const DAILY_LIMIT_MS = 15 * 60 * 1000; // 15 mins for logged in users, 2 mins for guests
const GUEST_DAILY_LIMIT_MS = 5 * 60 * 1000; // 2 mins for guests

const readStore = () => {
  try {
    const d = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return d || null;
  } catch {
    return null;
  }
};

const writeStore = (watchTime) => {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        date: new Date().toDateString(),
        watchTime
      })
    );
  } catch { }
};

const resetIfNewDay = () => {
  const d = readStore();
  if (!d) return 0;

  const today = new Date().toDateString();
  if (d.date !== today) {
    writeStore(0);
    return 0;
  }

  return d.watchTime ?? 0;
};

const useBanner = () => {
  // -----------------------------
  // CONTEXT
  // -----------------------------
  const focusedAssetData = useContext(FocusedAssetDataContext);
  const bannerData = useContext(BannerDataContext);
  const updateFocusedAsset = useContext(FocusedAssetUpdateContext);
  const {isModalOpen} = useContext(ModalContext);
  const asset = focusedAssetData;
  const banners = bannerData;


  // -----------------------------
  // STATE
  // -----------------------------
  const [isVideoLoaded, setIsVideoLoaded] = useState(false);
  const [isImageLoaded, setIsImageLoaded] = useState(false);
  // const [isPlaying, setIsPlaying] = useState(false);

  const [displayAsset, setDisplayAsset] = useState(asset);

  const [isTransitioning, setIsTransitioning] = useState(false);
  const [transitionClass, setTransitionClass] = useState("");

  const [videoEl, setVideoEl] = useState(null);

  // -----------------------------
  // REFS
  // -----------------------------
  const prevAsset = useRef(asset);
  const prevBanners = useRef(banners);
  const hasAutoFocused = useRef(false);
  const hlsRef = useRef(null);
  const watchTimeRef = useRef(0);
  const isLiveTvBannerAvailableRef = useRef(false);
  const isLiveTvBannerPlayingRef = useRef(false);
  const liveTvBannerObjRef = useRef(null);
  const lastWatchTSRef = useRef(0); // to store last timestamp for daily limit in users
  const isPlayingRef = useRef(false);
  const guestSessionWatchTimeRef = useRef(0); // for guest users
  const hasExceededGuestLimitRef = useRef(false);
  const fullPageBannerRef = useRef(banners?.find(b => b.bannerType != "LiveTV") || null);
  const isModalOpenedRef = useRef(false);

  // -----------------------------
  // NAVIGATION
  // -----------------------------
  const navigate = useNavigate();
  const { userObjectId, isLoggedIn, isUserSubscribed } = useUserContext();
  // console.log('isUserSub', isUserSubscribed);

  // -----------------------------
  // SPATIAL NAVIGATION
  // -----------------------------
  const { ref, focusSelf, focusKey } = useFocusable({
    focusKey: "MOVIE_BANNER",
    focusable: banners.length > 0,
    preferredChildFocusKey: SHOW_DETAIL_BTN_FOCUS_KEY,
    onFocus: () => updateFocusedAsset(null, true),
    onArrowPress: direction => {
      if ((direction === "down" || direction === "right") &&
        fullPageBannerRef.current && fullPageBannerRef.current.bannerType === "DoNothing") {
        setFocus("PLAYLIST_DATA_CONTENT_WITH_BANNER");
        return false;
      }
      return true;
    }
  });

  const videoRef = useCallback(node => {
    if (node) setVideoEl(node);
  }, []);

  // -----------------------------
  // AUTO FOCUS ON FOCUSLESS BANNER
  // -----------------------------
  useEffect(() => {
    hasAutoFocused.current = false;
    watchTimeRef.current = resetIfNewDay();
    const liveBanner = banners?.find(b => b.bannerType === "LiveTV") || null;
    isLiveTvBannerAvailableRef.current = !!liveBanner && watchTimeRef.current < DAILY_LIMIT_MS;
    liveTvBannerObjRef.current = liveBanner;
  }, [banners]);

  useEffect(() => {
    if (
      !isTransitioning &&
      !hasAutoFocused.current &&
      asset == null &&
      fullPageBannerRef.current
    ) {
      const timer = setTimeout(() => {
        if(!isModalOpen){
        focusSelf();
        hasAutoFocused.current = true;
        }
      }, 50);

      return () => clearTimeout(timer);
    }
  }, [focusSelf, isTransitioning, banners]);

  // -----------------------------
  // TRANSITION HANDLING
  // -----------------------------
  useEffect(() => {
    if (prevAsset.current == null) {
      if (watchTimeRef.current) {
        writeStore(watchTimeRef.current);
      }
    }
    const assetChanged = asset?.mediaID !== prevAsset.current?.mediaID;
    const bannersChanged =
      JSON.stringify(banners) !== JSON.stringify(prevBanners.current);

    if (assetChanged || bannersChanged) {
      setIsTransitioning(true);
      setTransitionClass("fade-out");

      const timer = setTimeout(() => {
        prevAsset.current = asset;
        prevBanners.current = banners;

        setDisplayAsset(asset);

        setTransitionClass("fade-in");
        setIsTransitioning(false);
      }, 150);

      return () => clearTimeout(timer);
    }
  }, [asset, banners]);

  // -----------------------------
  // FOCUS HANDLING LOGIC
  // -----------------------------

  // useEffect(() => {
  //   if (isPlaying && asset == null &&
  //     liveTvBannerObjRef.current &&
  //     watchTimeRef.current <= LIMIT_MS) {
  //     focusSelf();
  //     isLiveTvBannerPlayingRef.current = true;
  //   } else {
  //     isLiveTvBannerPlayingRef.current = false;
  //   }
  // }, [isPlaying]);

  const handleSetIsPlaying = async (val) => {
    let video = videoEl;
    if (!video) return;

    if (val === !!isPlayingRef.current) return;

    try {
      if (val && !isModalOpenedRef.current) {
        lastWatchTSRef.current = Date.now();
        if (hlsRef.current) {
          hlsRef.current.startLoad();
        }
        await video.play();
        isPlayingRef.current = true;
      } else if (!val) {
        await video.pause();
        if (hlsRef.current) {
          hlsRef.current.stopLoad();
        }
        isPlayingRef.current = false;
        lastWatchTSRef.current = 0;
        if (asset === null) {
          writeStore(watchTimeRef.current);
        }
      }else{
        console.log('Modal is opened, cannot play video', {val, isModalOpen: isModalOpenedRef.current} );
      }
    } catch (error) {
      console.error("Error in handleSetIsPlaying:", error);
    }
  };
  // -----------------------------
  // TRAILER PLAYBACK LOGIC
  // -----------------------------
  useEffect(() => {
    if (!videoEl) return;
    const el = videoEl;
    let hls;

    const canPlayLiveTV =
      asset == null &&
      liveTvBannerObjRef.current &&
      watchTimeRef.current <= DAILY_LIMIT_MS;

    let playBackUrl = null;
    let timer = null;

    const cleanup = () => {
      handleSetIsPlaying(false);
      el.removeEventListener("canplay", handleCanPlay);
      el.removeEventListener("playing", handlePlay);
      el.removeEventListener("ended", handleEnded);
      window.removeEventListener("visibilitychange", handleVisibility);
      el.removeEventListener("timeupdate", handleTimeUpdate);
      lastWatchTSRef.current = 0;


      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };

    const handleCanPlay = () => {
      setIsVideoLoaded(true);
    };

    const handlePlay = () => {

    }
    const handleEnded = () => {
      handleSetIsPlaying(false);
      setIsVideoLoaded(false);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        handleSetIsPlaying(false);
      } else {
        handleSetIsPlaying(true);
      }
    };

    const handleTimeUpdate = () => {
      if (!canPlayLiveTV) return;

      if (videoEl?.paused || videoEl?.ended || document.hidden) return;

      const now = Date.now();

      // On first event, initialize baseline
      if (!lastWatchTSRef.current) {
        lastWatchTSRef.current = now;
        return;
      }

      const delta = now - lastWatchTSRef.current;

      if (delta > 2000) {
        lastWatchTSRef.current = now;
        return;
      }

      if (delta >= LIVE_TV_UPDATE_INTERVAL_MS) {
        // Check if we have exceeded limit after this interval
       // console.log('watchTime', watchTimeRef.current);
        const remainingMs = Math.max(0, DAILY_LIMIT_MS - watchTimeRef.current);

        const minutes = Math.floor(remainingMs / 60000);
        const seconds = Math.floor((remainingMs % 60000) / 1000);

        const formattedTime = `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;

      //  console.log("Remaining Time:", formattedTime);
        watchTimeRef.current = watchTimeRef.current + delta;
        lastWatchTSRef.current = now;


        if (watchTimeRef.current >= DAILY_LIMIT_MS) {
          cleanup();
          setIsVideoLoaded(false);
          writeStore(watchTimeRef.current);
          isLiveTvBannerAvailableRef.current = false;
          if (isLoggedIn) {
            if (isUserSubscribed) {
              showModal('Continue Watching',
                'Do you want to continue to player',
                [{ label: 'Ok', action: onPlayLiveTvEnterPress, className: 'primary' },
                {
                  label: "Close", action: () => {
                    setTimeout(() => {
                      
                      focusSelf();
                    }, 500);
                  }, className: "primary"
                }
                ],
                false, true,
                null,
                true,
                true,
                () => {
                  setTimeout(() => {
                    focusSelf();
                  }, 500);
                }
              )
            } else {
              showModal(
                "Warning",
                "You have reached the daily limit for Live TV watching. Please try again tomorrow.",
                [
                  {
                    label: "Close", action: () => {
                      setTimeout(() => {
                        focusSelf();
                      }, 500);
                    }, className: "primary"
                  },
                ],
                false,
                true,
                MESSAGE_TYPE.ERROR_NOT_SUBSCRIBED,
                false,
                true,
                () => {
                  setTimeout(() => {
                    focusSelf();
                  }, 500);
                }
              );
            }
          } else {
            showModal(
              "Warning",
              "You have reached the daily limit for Live TV watching. Please try again tomorrow.",
              [
                {
                  label: "Close", action: () => {
                    setTimeout(() => {
                      focusSelf();
                    }, 500);
                  }, className: "primary"
                },
              ],
              false,
              true,
              null,
              false,
              true,
              () => {
                setTimeout(() => {
                  focusSelf();
                }, 500);
              }
            );
          }
        }

        if (!isLoggedIn && !hasExceededGuestLimitRef.current) {
          guestSessionWatchTimeRef.current += delta;
          // console.log('guest remaing time in mm : ss', ((GUEST_DAILY_LIMIT_MS - guestSessionWatchTimeRef.current) / 60000).toFixed(0), ':', (((GUEST_DAILY_LIMIT_MS - guestSessionWatchTimeRef.current) % 60000) / 1000).toFixed(0));
          if (guestSessionWatchTimeRef.current >= GUEST_DAILY_LIMIT_MS) {
            handleSetIsPlaying(false);
            if (hlsRef.current) {
              hlsRef.current.stopLoad();
            }
            // setIsPlaying(false);
            showModal("Login", "You are not logged in !!", [
              {
                label: "Login", action: () => {
                  setTimeout(() => {
                    redirectToLogin();
                  }, 500);
                }, className: "primary"
              },
              {
                label: "Close", action: () => {
                  hasExceededGuestLimitRef.current = true;
                  handleSetIsPlaying(true);
                },
                className: "primary"
              }
            ],
              false,
              true,
              null,
              false,
              true,
              () => {
                hasExceededGuestLimitRef.current = true;
                handleSetIsPlaying(true);
              },);
          }
        }
      }
    };

    const PlayVideo = async () => {

      if (canPlayLiveTV) {
        isLiveTvBannerAvailableRef.current = true;
        watchTimeRef.current = resetIfNewDay();
        // Play LiveTV trailer
        // playBackUrl = "https://media.kableone.com/Previews/Trailer/Aao_Sangat_Kariye_Trailer3/master.m3u8" 
        // console.log('Live Tv Obj', liveTvBannerObjRef.current);
        playBackUrl = await getFreeLiveTvTokenizedUrl(liveTvBannerObjRef.current.title);
        setTimeout(() => {
          if(!isModalOpen){
          focusSelf();
          }
        }, 0);
        setCache(CACHE_KEYS.HOME_PAGE.IS_LIVE_TV_PLAYING_BANNER, true);
      } else if (asset && asset.trailerUrl) {
        isLiveTvBannerAvailableRef.current = false;
        // No trailer to play
        playBackUrl = asset.trailerUrl;
        setCache(CACHE_KEYS.HOME_PAGE.IS_LIVE_TV_PLAYING_BANNER, false);
      } else {
        isLiveTvBannerAvailableRef.current = false;
        setCache(CACHE_KEYS.HOME_PAGE.IS_LIVE_TV_PLAYING_BANNER, false);
        // No asset or trailer URL
        return;
      }


      if (!playBackUrl) {
        return;
      }

      const initPlayback = () => {
        cleanup();

        el.src = "";
        setIsVideoLoaded(false);

        el.addEventListener("timeupdate", handleTimeUpdate);
        el.addEventListener("canplay", handleCanPlay);
        el.addEventListener("playing", handlePlay);
        el.addEventListener("ended", handleEnded);
        window.addEventListener("visibilitychange", handleVisibility);

        if (Hls.isSupported()) {
          hls = new Hls();

          hls.loadSource(playBackUrl);
          hls.attachMedia(el);

          hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, () => {
            [...el.textTracks].forEach(track => (track.mode = "disabled"));
          });

          hlsRef.current = hls;
          handleSetIsPlaying(true);
        } else if (el.canPlayType("application/vnd.apple.mpegurl")) {
          el.src = asset.trailerUrl;
          handleSetIsPlaying(true);
        }
      };

      timer = setTimeout(initPlayback, canPlayLiveTV ? 0 : TRAILER_PLAY_DELAY);
    }

    PlayVideo();

    return () => {
      clearTimeout(timer);
      cleanup();
    };
  }, [asset?.mediaID, videoEl]);

  // -----------------------------
  // RESET VIDEO ON ASSET CHANGE
  // -----------------------------
  useEffect(() => {
    if (!videoEl) return;
    handleSetIsPlaying(false);
    videoEl.currentTime = 0;
    setIsVideoLoaded(false);
  }, [asset, videoEl]);

  // -----------------------------
  // HELPERS
  // -----------------------------

  // Live Tv Helpers

  const getFreeLiveTvTokenizedUrl = async (channelHandleName) => {
    try {
      const response = await fetchFreeLiveTvChannelTokenizedMedia(channelHandleName);
      if (response.isSuccess) {
        let url = DecryptAESString(response.data.tvUrl);
        return url;
      } else {
        throw new Error(response.message || 'Failed to fetch tokenized URL');
      }
    } catch (error) {
      console.error("Error fetching free live TV tokenized URL:", error);
      return null;
    }
  }

  const redirectToLogin = () =>
    navigate("/login", { state: { from: "/" } });

  const redirectToChannelPage = () => {
    const channelData = {
      image: liveTvBannerObjRef.current.media_WebThumbnail,
      title: liveTvBannerObjRef.current.mediaTitle,
      description: liveTvBannerObjRef.current.shortDescription,
      id: liveTvBannerObjRef.current.mediaID,
      name: liveTvBannerObjRef.current.mediaTitle,
      channelHandle: liveTvBannerObjRef.current.title
    }
    navigate("/livetvschedule", { state: channelData });
  }

  const onPlayLiveTvEnterPress = async () => {
    try {
      const response = await getTokenisedTvMedia(liveTvBannerObjRef.current.title);
      if (response && response.isSuccess) {
        navigate('/livetvplayer', {
          state: {
            src: response.data.tvUrl,
            title: liveTvBannerObjRef.current.mediaTitle,
            channelId: liveTvBannerObjRef.current.mediaID,
          }
        })
      } else {
        handleSetIsPlaying(false);
        isModalOpenedRef.current = true;
        showModal('Warning', response.message,
          [],
          true,
          true,
          response.errorType,
          false,
          true,
          () => {
            isModalOpenedRef.current = false; 
            handleSetIsPlaying(true); 
            
          },
          ()=>{
            isModalOpenedRef.current = false; 
            handleSetIsPlaying(true); 
          }
        );
      }
    } catch (error) {
      console.error('error playing Live Tv');
    }

  }

  // Buttons Actions

  const showMediaDetail = () => {
    if (isLoggedIn && userObjectId) {
      if (isLiveTvBannerAvailableRef.current) {
        redirectToChannelPage();
        return;
      }
      const categoryId = getCategoryIdByCategoryName(fullPageBannerRef.current.subCategory);
      navigate(`/detail/${categoryId}/${fullPageBannerRef.current.mediaID}/0/1`);
    } else {
      showModal("Login", "You are not logged in !!", [
        { label: "Login", action: redirectToLogin, className: "primary" }
      ]);
    }
  };

  const watchMediaVOD = async (isTrailer = false) => {
    if (isLoggedIn && userObjectId) {
      if (isLiveTvBannerAvailableRef.current) {
        onPlayLiveTvEnterPress();
        return;
      }
      const category = getCategoryIdByCategoryName(fullPageBannerRef.current.subCategory);
      const openWebSeries = category === 2 ? true : false;
      const itemWebSeriesId = 0;
      const res = await getBannerPlayData(fullPageBannerRef.current.mediaID, category, itemWebSeriesId, openWebSeries, false, null);
      if (res?.isSuccess) {
        navigate("/play", {
          state: {
            src: res.data.mediaDetail.mediaUrl,
            thumbnailBaseUrl: isTrailer
              ? res.data.mediaDetail?.trailerBasePath
              : res.data.mediaDetail?.trickyPlayBasePath,
            title: res.data.mediaDetail?.title,
            mediaId: res.data.mediaDetail.mediaID,
            onScreenInfo: res.data.mediaDetail.onScreenInfo,
            skipInfo: res.data.mediaDetail.skipInfo,
            isTrailer,
            playDuration: res.data.mediaDetail?.playDuration,
            webSeriesId: res.data.mediaDetail.webSeriesId,
            episodes: res.data.mediaDetail.episodes
          }
        });
      } else {
        console.error(res.message);
        if (res.message != 'No Internet Connection') {
          showModal("Warning", res.message, [], true, true, res.errorType);
        }
      }
    } else {
      showModal("Login", "You are not logged in !!", [
        { label: "Login", action: redirectToLogin, className: "primary" }
      ]);
    }
  };

  // -----------------------------
  // RETURN
  // -----------------------------
  return {
    videoRef,
    isVideoLoaded,
    handleImageLoaded: () => setIsImageLoaded(true),
    isImageLoaded,
    watchMediaVOD,
    showMediaDetail,
    showBanner: asset == null,
    asset,
    displayAsset,
    isTransitioning,
    transitionClass,
    focusKey,
    ref,
    prevAsset,
    prevBanners,
    isLiveTvBannerAvailableRef,
    liveTvBannerObjRef,
    watchTimeRef,
    LIMIT_MS: DAILY_LIMIT_MS,
    fullPageBanner: fullPageBannerRef.current
  };
};

export default useBanner;
