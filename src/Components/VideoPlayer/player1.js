import React, { useRef, useEffect, useState, useCallback, useContext } from "react";
import Hls from "hls.js";
import "./index.css";
import {
  FocusContext,
  setFocus,
} from "@noriginmedia/norigin-spatial-navigation";
import Popup from "./Popup";
import SideBar_Tab from "./SideBar_Tab";
import { replace, useLocation, useNavigate } from "react-router-dom";
import { useFocusable } from "@noriginmedia/norigin-spatial-navigation";
import VirtualThumbnailStripWithSeekBar from "../VirtualList/VirtualThumbnailStripWithSeekBar1";
import { getCategoryIdByCategoryName, showModal } from "../../Utils";
import { useUserContext } from "../../Context/userContext";
import { sendVideoAnalytics } from "../../Service/MediaService";
import { useSignalR } from "../../Hooks/useSignalR";
import Spinner from "../Common/Spinner";
import { FaPauseFilled, FaPlayFilled } from "../../assets/icons";
import { getTokenisedMedia } from "../../Utils/MediaDetails";
import {
  CACHE_KEYS,
  getCache,
  SCREEN_KEYS,
  setCache,
} from "../../Utils/DataCache";
import { useBackArrayContext } from "../../Context/backArrayContext";
import { DEVICE_TYPE, KEYCODES, TIZEN_DEVICE, VIDAA_AUTO_ANALYTICS_INTERVAL_MINS, VIDAA_DEVICE } from "../../Constants";
import VideoLoader from "./videoLoader";
import { ThumbnailStripUpdateValueContext, UserActiveUpdateValueContext } from "../../Context/thumbnailStripContext";
import { updateScreenContext } from "../../Context/currentScreenContext";
import { getDeviceType, getDeviceUserAgent } from "../../Utils/deviceInfo";

const SEEKBAR_THUMBIAL_STRIP_FOCUSKEY = "PREVIEW_THUMBNAIL_STRIP";
const THUMBNAIL_STRIP_FOCUSKEY = "STRIP_THUMBNAIL";
const VIDEO_PLAYER_FOCUS_KEY = "VIDEO_PLAYER";
const VIDEO_OVERLAY_FOCUS_KEY = "VIDEO_OVERLAY";
const DUMMY_BTN_FOCUS_KEY = "DUMMY_BUTTON";

const VideoPlayer = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    src,
    title: movieTitle,
    thumbnailBaseUrl: THUMBNAIL_BASE_URL,
    mediaId,
    isTrailer,
    onScreenInfo,
    skipInfo,
    playDuration,
    webSeriesId = 0,
    episodes = [],
  } = location.state || {};
  const { userObjectId } = useUserContext();
  const videoRef = useRef(null);
  const playIconTimeoutRef = useRef(null);
  const inactivityTimeoutRef = useRef(null);
  const isSideBarOpenRef = useRef();

  const showSkipButtonsRef = useRef(false);

  const [showPlayIcon, setShowPlayIcon] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [streamLimitError, setStreamLimitError] = useState(false);

  const [captions, setCaptions] = useState([]);
  const [selectedCaption, setSelectedCaption] = useState(-1);
  const [audioTracks, setAudioTracks] = useState([]);
  const [selectedAudio, setSelectedAudio] = useState(null);
  const [selectedQuality, setSelectedQuality] = useState(-1);
  const [playCapability, setPlayCapability] = useState(true);

  const userActivityRef = useRef(null);
  const isSeekingRef = useRef(null);
  const isSeekbarVisibleRef = useRef(null);
  const isThumbnailStripVisibleRef = useRef(false);
  let inactivityDelay = 5000;
  const analyticsHistoryIdRef = useRef();
  const activeTabsRef = useRef(null);
  const isPlayingRef = useRef(null);
  const virtualSeekTimeRef = useRef(null);
  const streamLimitErrorRef = useRef(null);
  const doesNextEpisodeExistRef = useRef(false);
  let nextEpisodeTimeOutIdRef = useRef(null);
  const isVideoPlayingOnVisiblityChange = useRef(null);
  const videoReadyRef = useRef(false);
  const isModalOpenedRef = useRef(false);

  const stripRef = useRef();

  const updateIsThumbnailStripVisible = useContext(ThumbnailStripUpdateValueContext);
  const updateIsUserActive = useContext(UserActiveUpdateValueContext);

  // REFS TO MANTAIN PLAY TIME FOR ANALYTICS
  const watchTimeRef = useRef(0); // Total watch time in seconds
  const lastWatchTimeUpdateRef = useRef(null);
  const vidaaAnalyticsIntervalRef = useRef(null);

  // AUDIO LANGUAGE ANALYTICS
  const languageCodeRef = useRef(null);
  const languageWatchTimeRef = useRef(0);
  const lastLanguageUpdateRef = useRef(null);
  const isAudioChangedRef = useRef(false);
  const isAudioSetInitiallyRef = useRef(false);

  const {
    setBackArray,
    backHandlerClicked,
    currentArrayStack,
    setBackHandlerClicked,
    popBackArray,
  } = useBackArrayContext();
  const setCurrentScreen = useContext(updateScreenContext);
  // SignalR
  const { isConnected, connectManuallyV2, disconnectManually, isConnectedRef } =
    useSignalR();

  const { ref, focusKey: currentFocusKey } = useFocusable({
    focusKey: VIDEO_PLAYER_FOCUS_KEY,
    trackChildren: false,
  });

  const customResolutions = [
    {
      id: -1,
      label: "Auto",
      resolution: "Auto",
      minBandwidth: "auto",
      maxBandwidth: "auto",
    },
    {
      id: 1,
      label: "Data Saver",
      resolution: "960x540",
      minBandwidth: 0,
      maxBandwidth: 1000000,
    },
    {
      id: 2,
      label: "HD",
      resolution: "1280x720",
      minBandwidth: 1000001,
      maxBandwidth: 3000000,
    },
    {
      id: 3,
      label: "Full HD",
      resolution: "1920x1080",
      minBandwidth: 3900000,
      maxBandwidth: 20000000,
    },
  ];

  // const startWatchTimer = () => {
  //   if (watchTimeIntervalRef.current) return;
  //   watchTimeIntervalRef.current = setInterval(() => {
  //     if (
  //       !isSeekingRef.current &&
  //       videoRef?.current &&
  //       !videoRef?.current.paused
  //     ) {
  //       watchTimeRef.current += 1;
  //     }
  //   }, 1000);
  // };

  // const stopWatchTimer = () => {
  //   clearInterval(watchTimeIntervalRef.current);
  //   watchTimeIntervalRef.current = null;
  // };

  const handleSetIsPlaying = async (val) => {
    let video = videoRef.current;
    if (!video) return;

    if (val === !!isPlayingRef.current) return;

    try {
      if (val && video.paused && !isThumbnailStripVisibleRef.current) {
        // startWatchTimer();
        await video.play();
        isPlayingRef.current = true;
        handleSetIsUserActive(false);
      } else if (!val) {
        // stopWatchTimer();
        await video.pause();
        isPlayingRef.current = false;
        sendAnalyticsForMedia();
        handleSetIsUserActive(true);
      }else{
        console.warn("handleSetIsPlaying called with no state change");
      }
    } catch (error) {
      console.error("Error in handleSetIsPlaying:", error);
    }
  };

  // const THUMBNAIL_BASE_URL = 'https://images.kableone.com/Images/MovieThumbnails/Snowman/thumbnail';
  const togglePlayPause = useCallback(() => {
    if (!videoRef.current) return;
    if (videoRef.current.paused || videoRef.current.ended) {
      // videoRef.current.play();
      handleSetIsPlaying(true);
    } else {
      // videoRef.current.pause();
      handleSetIsPlaying(false);
      handleSetIsUserActive(true);
    }
    setShowPlayIcon(isPlayingRef.current ? 'play' : 'pause');
    clearTimeout(playIconTimeoutRef.current);
    playIconTimeoutRef.current = setTimeout(() => setShowPlayIcon(false), 700);
  }, []);

  const handleSetIsUserActive = (val) => {
    // Only update if value has changed

    if (val === true) {
      // Focus the thumbnail strip only if user was previously inactive
      if (
        userActivityRef.current !== true &&
        isSeekingRef.current != true &&
        isSideBarOpenRef.current != true
      ) {
        setFocus(SEEKBAR_THUMBIAL_STRIP_FOCUSKEY);
      }

      // Clear previous timeout if any
      if (inactivityTimeoutRef.current) {
        clearTimeout(inactivityTimeoutRef.current);
      }

      // Start inactivity timer
      inactivityTimeoutRef.current = setTimeout(() => {
        if (isThumbnailStripVisibleRef.current || isSideBarOpenRef.current || videoRef.current.paused) {
          return;
        }
        handleSetIsUserActive(false);
      }, inactivityDelay);
    }

    if (val === false) {
      setFocus(DUMMY_BTN_FOCUS_KEY);
    }

    if (userActivityRef.current !== val) {
      userActivityRef.current = val;
      updateIsUserActive(val);
    }
  };

  useEffect(() => {
    setBackArray(SCREEN_KEYS.PLAYER.MOVIES_PLAYER_PAGE, false);
  }, []);

  useEffect(() => {
    if (backHandlerClicked && currentArrayStack.length > 0) {
      const backId = currentArrayStack[currentArrayStack.length - 1];

      if (backId === SCREEN_KEYS.PLAYER.MOVIES_PLAYER_PAGE) {
        handleBackPressed();
        setBackHandlerClicked(false);
      }
    }
  }, [backHandlerClicked, currentArrayStack]);

  const handleBackPressed = useCallback(async () => {
    // console.log('backpressed',{
    //   'isThumbnailStripVisible': isThumbnailStripVisibleRef.current,
    //   'isSideBarOpen':isSideBarOpenRef.current,
    //   'isUserActive':userActivityRef.current,
    //   'isSeekbarVisible': isSeekbarVisibleRef.current
    // })

    if (!videoReadyRef.current) {
      return;
    }

    if (nextEpisodeTimeOutIdRef.current) {
      clearTimeout(nextEpisodeTimeOutIdRef.current);
    }
    if (isThumbnailStripVisibleRef.current) {
      updateIsThumbnailStripVisible(false);
      return;
    } else if (isSideBarOpenRef.current) {
      handleSidebarOpen(false);
      // setFocus('Dummy_Btn');
      return;
    } else if (userActivityRef.current) {
      handleSetIsUserActive(false);
      return;
    } else if (isSeekbarVisibleRef.current) {
      return;
    } else {
      await handleSetIsPlaying(false);
      handleBackButtonPressed();
      return;
    }
  }, [isSideBarOpenRef, userActivityRef]);

  const handleBackButtonPressed = () => {
    // console.log('back pressed hanlded back');
    handleSetIsPlaying(false);
    navigate(-1);
    popBackArray();
    setBackHandlerClicked(false);
  };

  const handleSetAnalyticsHistoryId = (historyId) => {
    analyticsHistoryIdRef.current = historyId;
  };

  const switchCaption = (caption) => {
    if (videoRef.current.hls) {
      videoRef.current.hls.subtitleTrack = caption.id === -1 ? -1 : caption.id;
      setSelectedCaption(caption.id);
    }
  };

  const handleQualityChange = (quality) => {
    if (videoRef.current.hls) {
      if (quality.minBandwidth === "auto") {
        videoRef.current.hls.currentLevel = -1; // Auto quality
      } else {
        const level = videoRef.current.hls.levels.findIndex(
          (lvl) =>
            lvl.bitrate >= quality.minBandwidth &&
            lvl.bitrate <= quality.maxBandwidth
        );
        if (level !== -1) {
          videoRef.current.hls.currentLevel = level;
        }
      }
    }
    setSelectedQuality(quality.id);
  };

  const handleAudioChange = (audio) => {
    if (videoRef.current.hls) {

      const track = audio;
      if (!track) return;

      const newLanguage = track.label || null;
      // const label = track.name;

      // Detect language change
      if (languageCodeRef.current !== newLanguage) {
        isAudioChangedRef.current = true;
        lastLanguageUpdateRef.current = videoRef.current.currentTime;
        // setSelectedAudio(audio.id);
        sendAnalyticsForMedia();
      }

      languageCodeRef.current = newLanguage;
      videoRef.current.hls.audioTrack = audio.id;


    }
  };

  const sendAnalyticsForMedia = async () => {
    try {
      var analyticsData = {};
      const playDuration = watchTimeRef.current;
      const currentPosition = videoRef?.current
        ? videoRef?.current.currentTime
        : 0;

         const safeWebSeriesId =
      webSeriesId != undefined &&
      webSeriesId != null &&
      !isNaN(Number(webSeriesId))
        ? parseInt(webSeriesId, 10)
        : null;

      const languageDuarion = parseInt(languageWatchTimeRef.current).toString();
      const languageCode = languageCodeRef.current;

      if (analyticsHistoryIdRef.current) {
        analyticsData = {
          mediaId: mediaId,
          userId: userObjectId,
          deviceId: getCache(CACHE_KEYS.DEVICE_INFO.DEVICE_ID),
          userAgent: getDeviceUserAgent(),
          playDuration: parseInt(playDuration).toString(),
          CurrentPosition: parseInt(currentPosition).toString(),
          status: "Pause",
          action: "AppNew",
          historyid: analyticsHistoryIdRef.current,
          DeviceType: getDeviceType(),
          DeviceName: getCache(CACHE_KEYS.DEVICE_INFO.DEVICE_MODEL),
          IsTrailer: isTrailer,
          webSeriesId: safeWebSeriesId,
          LanguageDuration: languageDuarion,
          Language: languageCode,
          AudioTrackChanged: isAudioChangedRef.current
        };
      } else {
        watchTimeRef.current = 0;
        analyticsData = {
          mediaId: mediaId,
          userId: userObjectId,
          deviceId: getCache(CACHE_KEYS.DEVICE_INFO.DEVICE_ID),
          userAgent: getDeviceUserAgent(),
          playDuration: parseInt(playDuration).toString(),
          CurrentPosition: "0",
          status: "BrowserEvent",
          action: "AppNew",
          DeviceType: getDeviceType(),
          DeviceName: getCache(CACHE_KEYS.DEVICE_INFO.DEVICE_MODEL),
          IsTrailer: isTrailer,
          webSeriesId: safeWebSeriesId,
          LanguageDuration: "0",
          Language: null,
          AudioTrackChanged: false
        };
      }

      languageWatchTimeRef.current = 0;
      isAudioChangedRef.current = false;

      const VideoAnalyticsRes = await sendVideoAnalytics(analyticsData);
      if (VideoAnalyticsRes && VideoAnalyticsRes.isSuccess) {
        vidaaAnalyticsIntervalRef.current = 0;
        if (!analyticsHistoryIdRef.current) {
          handleSetAnalyticsHistoryId(VideoAnalyticsRes.data);
        } else {
          // History Id already set and just need to update data on historyId
        }
      } else {
        //Error fetching response
      }
    } catch (error) {
      // Error fetching Response
    }
  };

  const onAudioSubtitlesSettingsPressed = () => {
    activeTabsRef.current = ["audio", "captions"];
    handleSetIsUserActive(false);
    handleSidebarOpen(true);
  };

  const onVideoSettingsPressed = () => {
    activeTabsRef.current = ["video"];
    handleSetIsUserActive(false);
    handleSidebarOpen(true);
  };

  const handleSidebarOpen = (val) => {
    isSideBarOpenRef.current = val;
    setSidebarOpen(val);
    if (val === false) {
      if (videoRef.current.paused) {
        handleSetIsUserActive(true);
      }
      else {
        handleSetIsUserActive(false);
      }
    }
  };

  const handleFocusVideoOverlay = () => {
    handleSetIsUserActive(true);
  };

  const handleSetIsSeeking = async (val) => {
    if (val === isSeekingRef.current) return;
    isSeekingRef.current = val;
  };

  const doesNextEpisodeExist = useCallback(() => {
    if (episodes && episodes.length > 0) {
      const index = episodes.findIndex((ep) => ep.mediaID == mediaId);
      doesNextEpisodeExistRef.current =
        index >= 0 && index + 1 < episodes.length;
    } else {
      return false;
    }
  }, [episodes, mediaId]);

  const getNextEpisodeMedia = useCallback(() => {
    if (episodes && episodes.length > 0) {
      const index = episodes.findIndex((ep) => ep.mediaID == mediaId);
      return index >= 0 && index + 1 < episodes.length
        ? episodes[index + 1]
        : null;
    } else {
      return null;
    }
  }, [episodes, mediaId]);


  const handleFocusSeekBar = () => {
    // if (isSeekingRef.current && THUMBNAIL_BASE_URL != null) {
    //   setFocus(THUMBNAIL_STRIP_FOCUSKEY);
    //   stripRef.current.handleThumbnialStripVisibility(true);
    // } else {
    setFocus(SEEKBAR_THUMBIAL_STRIP_FOCUSKEY);
    // }
    handleSetIsUserActive(true);
  };

  const handleKeyDown = (e) => {
    e.preventDefault();
    e.stopPropagation();

    const isSidebarOpen = isSideBarOpenRef.current === true;
    const isThumbnailStripVisible = isThumbnailStripVisibleRef.current === true;
    const isSeeking = isSeekingRef.current === true;

    if (
      isThumbnailStripVisible ||
      streamLimitErrorRef.current ||
      !videoReadyRef.current ||
      isModalOpenedRef.current
    )
      return;

    if (userActivityRef.current) {
      handleSetIsUserActive(true);
      return false;
    } else if (isSidebarOpen || isSeeking) return;

    if (
      e.keyCode === KEYCODES.LEFT_KEY_CODE ||
      e.keyCode === KEYCODES.RIGHT_KEY_CODE ||
      e.keyCode === KEYCODES.FORWARD ||
      e.keyCode === KEYCODES.REWIND
    ) {
      handleFocusSeekBar();
    }

    if (e.keyCode === KEYCODES.ENTER_KEY_CODE && !userActivityRef.current) {
      if (e.repeat) return;
      togglePlayPause();
    }

    if (
      e.keyCode === KEYCODES.DOWN_KEY_CODE ||
      e.keyCode === KEYCODES.UP_KEY_CODE ||
      e.keyCode === KEYCODES.INFO_KEY_CODE ||
      e.keyCode === KEYCODES.YELLOW_KEY_CODE
    ) {
      if (e.repeat) return;
      handleFocusSeekBar();
    }
  };

  const handleKeyUp = (e) => {
    const isSidebarOpen = isSideBarOpenRef.current === true;
    const isThumbnailStripVisible = isThumbnailStripVisibleRef.current === true;
    const isShowSkipButtons = showSkipButtonsRef.current === true;
    const isUserActive = userActivityRef.current === true;
    const isSeeking = isSeekingRef.current === true;

    if (
      isSidebarOpen ||
      isThumbnailStripVisible ||
      isSeeking ||
      isShowSkipButtons ||
      isUserActive
    ) {
      return;
    }
  };

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [ref]);


  const initializePlayer = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    if (Hls.isSupported()) {
      const hls = new Hls({
        maxBufferHole: 0.5,
        nudgeOffset: 0.2,
      });

      videoReadyRef.current = false;

      hls.loadSource(src);
      hls.attachMedia(video);
      videoRef.current.hlsInstance = hls;

      hls.on(Hls.Events.MANIFEST_PARSED, (_, data) => {
        // hls.autoLevelCapping = -1;
        setCaptions([
          { id: -1, label: "Off" },
          ...data.subtitleTracks.map((track) => ({
            id: track.id,
            label: track.name || `Subtitle ${track.id}`,
          })),
        ]);

        setAudioTracks(
          data.audioTracks.map((track) => ({
            id: track.id,
            label: track.name || `Audio ${track.id}`,
          }))
        );

        //video.play();
        if (playDuration && parseInt(playDuration) != 0) {
          video.currentTime = playDuration;
        }
        analyticsHistoryIdRef.current = null;
        sendAnalyticsForMedia();
        isAudioSetInitiallyRef.current = false;
        languageCodeRef.current = null;
        doesNextEpisodeExist();
        if (!streamLimitErrorRef.current) {
          handleSetIsPlaying(true);
        }
      });

      hls.on(Hls.Events.SUBTITLE_TRACK_SWITCH, (event, data) => {
        setSelectedCaption(data.id);
      });

      hls.on(Hls.Events.AUDIO_TRACK_SWITCHED, (event, data) => {
        setSelectedAudio(data.id);
        if(!isAudioSetInitiallyRef.current){
          languageCodeRef.current = data.name;
          isAudioSetInitiallyRef.current = true;
        }
      });

      hls.on(Hls.Events.ERROR, (event, data) => {
        console.error("HLS error:", data);
        videoReadyRef.current = true;

        if (data.fatal) {
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              console.warn("Fatal network error. Trying to recover...");
              hls.startLoad(); // retry loading
              break;

            case Hls.ErrorTypes.MEDIA_ERROR:
              console.warn("Fatal media error. Trying to recover...");
              if (video.readyState < 2) {
                hls.recoverMediaError();
              }
              break;

            default:
              console.error("Unrecoverable fatal error. Destroying HLS...");
              // hls.destroy();
              break;
          }
        }
      });

      video.hls = hls;
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = src;
      // video.play();
      if (!streamLimitErrorRef.current) {
        handleSetIsPlaying(true);
      }
    }
  }, [src]);

  useEffect(() => {
    if (videoRef && videoRef.current) {
      const video = videoRef.current;

      const handleEnded = () => {
        if (doesNextEpisodeExistRef.current && !isTrailer) {
          handleWatchNextEpisode();
        }
        isAudioChangedRef.current = false;
        handleSetIsPlaying(false);
        video.currentTime = 0;
      };

      const handleTimeUpdate = () => {
        const video = videoRef.current;
        if (!video || video.paused || isSeekingRef.current) return;

        const currentTime = video.currentTime;

        if (lastWatchTimeUpdateRef.current !== null) {
          const delta = currentTime - lastWatchTimeUpdateRef.current;

          // Protect against seeks, jumps, buffering
          if (delta > 0 && delta < 2) {
            watchTimeRef.current += delta;
            vidaaAnalyticsIntervalRef.current += delta;
            languageWatchTimeRef.current += delta;

            if(DEVICE_TYPE === VIDAA_DEVICE){
              if (vidaaAnalyticsIntervalRef.current > (VIDAA_AUTO_ANALYTICS_INTERVAL_MINS * 60) ) {
                sendAnalyticsForMedia();
              }
            }
          }
        }

        lastWatchTimeUpdateRef.current = currentTime;
      };

      const handlePlayerOnline = () => {
        handleSetIsPlaying(true);
      };
      const handlePlayerOffline = () => {
        handleSetIsPlaying(false);
      };
      const handlePlayerVisibilityChange = async() => {
        if (document.hidden) {
          await handleSetIsPlaying(false);
          isPlayingRef.current= false;

        } else {
          await handleSetIsPlaying(true);
          isPlayingRef.current = true;
        }
      };

      // Add event listeners
      video.addEventListener("timeupdate", handleTimeUpdate);
      video.addEventListener("ended", handleEnded);
      window.addEventListener("online", handlePlayerOnline);
      window.addEventListener("offline", handlePlayerOffline);
      document.addEventListener("visibilitychange", handlePlayerVisibilityChange);

      setCache(
        CACHE_KEYS.CURRENT_SCREEN,
        SCREEN_KEYS.PLAYER.MOVIES_PLAYER_PAGE
      );
      setCurrentScreen(SCREEN_KEYS.PLAYER.MOVIES_PLAYER_PAGE);
      initializePlayer();

      // Cleanup function
      return () => {
        // Pause the video and clean up HLS
        if (video) {
          video.pause();
          if (video.hls) {
            video.hls.destroy();
          }
          if (isConnectedRef.current) {
            disconnectManually();
          }
          video.removeEventListener("timeupdate", handleTimeUpdate);
          video.removeEventListener("ended", handleEnded);
        }

        // Clean up window event listeners
        window.removeEventListener("online", handlePlayerOnline);
        window.removeEventListener("offline", handlePlayerOffline);
        document.removeEventListener(
          "visibilitychange",
          handlePlayerVisibilityChange
        );

        // Clean up timeouts and intervals
        clearTimeout(playIconTimeoutRef.current);
        clearTimeout(inactivityTimeoutRef.current);
        watchTimeRef.current = 0;
        languageCodeRef.current = null;
        languageWatchTimeRef.current = 0;
        // clearInterval(watchTimeIntervalRef.current);
        videoReadyRef.current = false;

        // Send final analytics
        // sendAnalyticsForMedia();
        analyticsHistoryIdRef.current = null;
      };
    }
  }, [initializePlayer, videoRef]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (playCapability === false) {
      // Pause the video and show error
      video.pause();
      video.src = null;
      if (video.hls) {
        video.hls.destroy();
      }
      videoRef.current = null;
      handleSetIsPlaying(false);
      streamLimitErrorRef.current = true;
      setStreamLimitError(true);
      navigate("/streamLimitError", { replace: true });
    } else if (playCapability === true) {
      streamLimitErrorRef.current = false;
      setStreamLimitError(false);
    }
  }, [playCapability]);

  useEffect(() => {
    const setup = async () => {
      try {
        const response = await connectManuallyV2();
        if (response?.streamCapability !== undefined) {
          // You can update `setPlayCapability` here based on result
          setPlayCapability(response.streamCapability);
        }
      } catch (err) {
        console.error("Failed to connect manually:", err);
      }
    };

    if (isConnectedRef.current) {
      setup();
    }
  }, [isConnected]);

  const handleWatchNextEpisode = async () => {
    if (!mediaId || !episodes || episodes.length === 0 || !videoRef.current) return;
    clearTimeout(nextEpisodeTimeOutIdRef.current);
    const nextEpisode = getNextEpisodeMedia();
    if (nextEpisode) {
      const tokenisedResponse = await getTokenisedMedia(
        nextEpisode.mediaID,
        false
      );
      if (tokenisedResponse.isSuccess) {
        if (nextEpisodeTimeOutIdRef.current) {
          clearTimeout(nextEpisodeTimeOutIdRef.current);
        }
        isAudioChangedRef.current = false;
        handleSetIsPlaying(false);
        navigate("/play", {
          replace: true,
          state: {
            src: tokenisedResponse.data.mediaUrl,
            thumbnailBaseUrl: nextEpisode.trickyPlayBasePath,
            title: nextEpisode.title,
            mediaId: nextEpisode.mediaID,
            onScreenInfo: nextEpisode.onScreenInfo,
            skipInfo: nextEpisode.skipInfo,
            isTrailer: false,
            playDuration: 0,
            episodes: episodes,
            webSeriesId: nextEpisode.webSeriesId,
          },
        });
      } else {
        // navigate(
        //   `/detail/${getCategoryIdByCategoryName("WEB SERIES")}/${
        //     nextEpisode.mediaID
        //   }/${webSeriesId}/0`,
        //   { replace: true }
        // );
        doesNextEpisodeExistRef.current = false;
        skipInfo.nextEpisodeST = null;
        handleSetIsPlaying(false);
        setTimeout(() => {
          handleSetIsUserActive(false);
          isModalOpenedRef.current = true;
          showModal('Warning', tokenisedResponse.message, [
            { label: "Close", action: handleBackButtonPressed, className: "primary" }
          ], false, true, tokenisedResponse.errorType, false, true, handleBackButtonPressed);
        }, 300)

        console.error(tokenisedResponse.message);
      }
    }
  };



  if (!src) return <div>Missing video source</div>;

  return (
    <FocusContext.Provider value={currentFocusKey}>
      <div ref={ref} className="video-container">
        <video
          ref={videoRef}
          className="video-player"
          controls={false}
          preload="auto"
        />

        {!streamLimitError && (
          <Popup
            onVideoSettingsPressed={onVideoSettingsPressed}
            onAudioSubtitlesSettingsPressed={onAudioSubtitlesSettingsPressed}
            onBackPress={handleBackPressed}
            videoRef={videoRef}
            title={movieTitle}
            focusKey={VIDEO_OVERLAY_FOCUS_KEY}
            thumbnailBaseUrl={THUMBNAIL_BASE_URL}
            handleBackButtonPressed={handleBackButtonPressed}
            isAudioSubtitlesSettingsAvailable={true}
            isVideoSettingsAvailable={true}
            parent={'VideoPlayer'}
          />
        )}

        {!streamLimitError && (
          <VirtualThumbnailStripWithSeekBar
            ref={stripRef}
            videoRef={videoRef}
            setIsSeeking={handleSetIsSeeking}
            focusKey={SEEKBAR_THUMBIAL_STRIP_FOCUSKEY}
            thumbnailBaseUrl={THUMBNAIL_BASE_URL}
            key={SEEKBAR_THUMBIAL_STRIP_FOCUSKEY}
            isThumbnailStripVisibleRef={isThumbnailStripVisibleRef}
            watchTimeRef={watchTimeRef}
            isSeeking={isSeekingRef.current}
            handleSetIsPlaying={handleSetIsPlaying}
            togglePlayPause={togglePlayPause}
            virtualSeekTimeRef={virtualSeekTimeRef}
            skipInfo={skipInfo}
            onScreenInfo={onScreenInfo}
            doesNextEpisodeExistRef={doesNextEpisodeExistRef}
            isSideBarOpenRef={isSideBarOpenRef}
            handleSetIsUserActive={handleSetIsUserActive}
            nextEpisodeTimeOutIdRef={nextEpisodeTimeOutIdRef}
            handleWatchNextEpisode={handleWatchNextEpisode}
            handleSidebarOpen={handleSidebarOpen}
          // isLoading={isLoading}
          />
        )}

        {!streamLimitError && (
          <div className={`playPauseRipple ${!showPlayIcon ? "" : "show"}`}>
            {showPlayIcon === 'pause' ? <FaPlayFilled /> : <FaPauseFilled />}
          </div>
        )}

        {sidebarOpen && !streamLimitError && (
          <SideBar_Tab
            isOpen={isSideBarOpenRef.current}
            onClose={() => handleSidebarOpen(false)}
            captions={captions}
            selectedCaption={selectedCaption}
            onCaptionSelect={switchCaption}
            qualityLevels={customResolutions}
            selectedQuality={selectedQuality}
            onQualitySelect={handleQualityChange}
            audioTracks={audioTracks}
            selectedAudio={selectedAudio}
            onAudioSelect={handleAudioChange}
            activeTabs={activeTabsRef.current}
          />
        )}

        <VideoLoader
          videoRef={videoRef}
          videoReadyRef={videoReadyRef}
        />
      </div>
    </FocusContext.Provider>
  );
};

export default VideoPlayer;
