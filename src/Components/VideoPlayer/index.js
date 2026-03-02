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
import VirtualThumbnailStripWithSeekBar from "../VirtualList/VirtualThumbnailStripWithSeekBar";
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
import { DEVICE_TYPE, KEYCODES, TIZEN_DEVICE } from "../../Constants";
import VideoLoader from "./videoLoader";
import { getDeviceType, getDeviceUserAgent } from "../../Utils/deviceInfo";
import { SpatialNavigation } from "@noriginmedia/norigin-spatial-navigation";
import { updateScreenContext } from "../../Context/currentScreenContext";

const SEEKBAR_THUMBIAL_STRIP_FOCUSKEY = "PREVIEW_THUMBNAIL_STRIP";
const THUMBNAIL_STRIP_FOCUSKEY = "STRIP_THUMBNAIL";
const VIDEO_PLAYER_FOCUS_KEY = "VIDEO_PLAYER";
const VIDEO_OVERLAY_FOCUS_KEY = "VIDEO_OVERLAY";
const SKIP_BTN_FOCUS_KEY = "SKIP_BUTTON";
const SKIP_INTRO_TEXT = "Skip Intro";
const SKIP_RECAP_TEXT = "Skip Recap";
const SKIP_NEXT_EPISODE_TEXT = "Watch Credits";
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
  const seekIconTimeoutRef = useRef(null);
  const isSideBarOpenRef = useRef();

  const [isPlaying, setIsPlaying] = useState(true);
  const [showPlayIcon, setShowPlayIcon] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isUserActive, setIsUserActive] = useState(false);
  const [isSeeking, setIsSeeking] = useState(false);
  const [isSeekbarVisible, setIsSeekbarVisible] = useState(false);

  const [streamLimitError, setStreamLimitError] = useState(false);

  const [captions, setCaptions] = useState([]);
  const [selectedCaption, setSelectedCaption] = useState(-1);
  const [audioTracks, setAudioTracks] = useState([]);
  const [selectedAudio, setSelectedAudio] = useState(null);
  const [selectedQuality, setSelectedQuality] = useState(-1);
  const [playCapability, setPlayCapability] = useState(true);
  const [isNextEpidodeFirstFocus, setIsNextEpisodeFirstFocus] = useState(true);

  const [showSkipButtons, setShowSkipButtons] = useState(false);
  const [skipButtonText, setSkipButtonText] = useState("");
  const [showDescriptionDialogue, setShowDescriptionDialogue] = useState(false);
  const [showdescriptionDialoguetext, setShowDescriptionDialogueText] =
    useState("");
  const showSkipButtonsRef = useRef(false);
  const skipButtonTextRef = useRef("");
  const showDescriptionDialogueRef = useRef(false);
  const showDescriptionDialogueTextRef = useRef("");

  const userActivityRef = useRef(null);
  const isSeekingRef = useRef(null);
  const isSeekbarVisibleRef = useRef(null);
  const isThumbnailStripVisibleRef = useRef(false);
  const resumePlayTimeoutRef = useRef(null);
  let inactivityDelay = 5000;
  const seekInterval = 10;
  const analyticsHistoryIdRef = useRef();
  const activeTabsRef = useRef(null);
  const isPlayingRef = useRef(null);
  const virtualSeekTimeRef = useRef(null);
  const streamLimitErrorRef = useRef(null);
  const doesNextEpisodeExistRef = useRef(false);
  let nextEpisodeTimeOutId = useRef(null);
  const isVideoPlayingOnVisiblityChange = useRef(null);
  const videoReadyRef = useRef(false);
  const isModalOpenedRef = useRef(false);

  const stripRef = useRef();

  // REFS TO MANTAIN PLAY TIME FOR ANALYTICS
  const watchTimeRef = useRef(0); // Total watch time in seconds
  const watchTimeIntervalRef = useRef(null);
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
    trackChildren: true,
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

  const startWatchTimer = () => {
    if (watchTimeIntervalRef.current) return;
    watchTimeIntervalRef.current = setInterval(() => {
      if (
        !isSeekingRef.current &&
        videoRef?.current &&
        !videoRef?.current.paused
      ) {
        watchTimeRef.current += 1;
      }
    }, 1000);
  };

  const stopWatchTimer = () => {
    clearInterval(watchTimeIntervalRef.current);
    watchTimeIntervalRef.current = null;
  };

  const handleSetIsPlaying = async (val) => {
    let video = videoRef.current;
    if (!video) return;

    if (val === !!isPlayingRef.current) return;

    try {
      if (val && video.paused && !isThumbnailStripVisibleRef.current) {
        startWatchTimer();
        await video.play();
        isPlayingRef.current = true;
        setIsPlaying(true);
      } else if (!val && (!video.paused || video.ended)) {
        stopWatchTimer();
        await video.pause();
        isPlayingRef.current = false;
        setIsPlaying(false);
        sendAnalyticsForMedia();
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
    setShowPlayIcon(true);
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
        if ((isThumbnailStripVisibleRef.current || isSideBarOpenRef.current || videoRef.current.paused)) {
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
      setIsUserActive(val);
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

    if (nextEpisodeTimeOutId.current) {
      clearTimeout(nextEpisodeTimeOutId.current);
    }
    if (isThumbnailStripVisibleRef.current) {
      stripRef.current.handleThumbnialStripVisibility(false);
      return;
    } else if (isSideBarOpenRef.current) {
      handleSidebarOpen(false);
      // handleSetIsUserActive(false);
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
      videoRef.current.hls.audioTrack = audio.id;
      setSelectedAudio(audio.id);
    }
  };

  const sendAnalyticsForMedia = async () => {
    try {
      var analyticsData = {};
      const playDuration = watchTimeRef.current;
      const currentPosition = videoRef?.current
        ? videoRef?.current.currentTime
        : 0;

      if (analyticsHistoryIdRef.current) {
        analyticsData = {
          mediaId: mediaId,
          userId: userObjectId,
          deviceId: getCache(CACHE_KEYS.DEVICE_INFO.DEVICE_ID),
          userAgent: getDeviceUserAgent(),
          playDuration: playDuration.toString(),
          CurrentPosition: parseInt(currentPosition).toString(),
          status: "Pause",
          action: "AppNew",
          historyid: analyticsHistoryIdRef.current,
          DeviceType: getDeviceType(),
          DeviceName: getCache(CACHE_KEYS.DEVICE_INFO.DEVICE_MODEL),
          IsTrailer: isTrailer,
          webSeriesId: parseInt(webSeriesId),
        };
      } else {
        watchTimeRef.current = 0;
        analyticsData = {
          mediaId: mediaId,
          userId: userObjectId,
          deviceId: getCache(CACHE_KEYS.DEVICE_INFO.DEVICE_ID),
          userAgent: getDeviceUserAgent(),
          playDuration: playDuration.toString(),
          CurrentPosition: "0",
          status: "BrowserEvent",
          action: "AppNew",
          DeviceType: getDeviceType(),
          DeviceName: getCache(CACHE_KEYS.DEVICE_INFO.DEVICE_MODEL),
          IsTrailer: isTrailer,
          webSeriesId: parseInt(webSeriesId),
        };
      }

      const VideoAnalyticsRes = await sendVideoAnalytics(analyticsData);
      if (VideoAnalyticsRes && VideoAnalyticsRes.isSuccess) {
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
    if (val === true) {
      setIsSeeking(true);
      // await handleSetIsPlaying(false);
    } else if (val === false) {
      // await handleSetIsPlaying(true);
      setIsSeeking(false);
    }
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

  const handleWatchNextEpisode = async () => {
    if (!mediaId || !episodes || episodes.length === 0 || !videoRef.current) return;
    clearTimeout(nextEpisodeTimeOutId.current);
    const nextEpisode = getNextEpisodeMedia();
    if (nextEpisode) {
      const tokenisedResponse = await getTokenisedMedia(
        nextEpisode.mediaID,
        false
      );
      if (tokenisedResponse.isSuccess) {
        if (nextEpisodeTimeOutId.current) {
          clearTimeout(nextEpisodeTimeOutId.current);
        }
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

  const skipButtonEnterPress = () => {
    const currentSkipLabel = skipButtonTextRef.current;
    let endTime = null;
    let handleNextEpisode = false;

    if (!currentSkipLabel || !skipInfo || !showSkipButtonsRef.current) return;

    switch (currentSkipLabel) {
      case SKIP_INTRO_TEXT:
        endTime = skipInfo.skipIntroET;
        break;
      case SKIP_RECAP_TEXT:
        endTime = skipInfo.skipRecapET;
        break;
      case SKIP_NEXT_EPISODE_TEXT:
        handleNextEpisode = true;
        break;
      default:
        return;
    }

    if (handleNextEpisode && doesNextEpisodeExistRef.current) {
      if (skipInfo) {
        skipInfo.nextEpisodeST = null;
      }
      //handleWatchNextEpisode();
    }

    if (endTime !== null && !isNaN(endTime) && Number(endTime) > 0) {
      videoRef.current.currentTime = Number(endTime);
      setShowSkipButtons(false);
      handleSetIsUserActive(true);
    }
  };

  const handleFocusSeekBar = () => {
    // if (isSeekingRef.current && THUMBNAIL_BASE_URL != null) {
    //   setFocus(THUMBNAIL_STRIP_FOCUSKEY);
    //   stripRef.current.handleThumbnialStripVisibility(true);
    // } else {
      handleSetIsUserActive(true);
    setFocus(SEEKBAR_THUMBIAL_STRIP_FOCUSKEY);
    // }
    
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

    if (e.keyCode === KEYCODES.PLAY_KEY_CODE) {
      handleSetIsPlaying(true);
      setShowPlayIcon(true);
      clearTimeout(playIconTimeoutRef.current);
      playIconTimeoutRef.current = setTimeout(() => setShowPlayIcon(false), 700);
    }

    if (e.keyCode === KEYCODES.PAUSE_KEY_CODE) {
      handleSetIsPlaying(false);
      setShowPlayIcon(true);
      clearTimeout(playIconTimeoutRef.current);
      playIconTimeoutRef.current = setTimeout(() => setShowPlayIcon(false), 700);
    }

    if (e.keyCode === KEYCODES.STOP_KEY_CODE) {
      handleBackButtonPressed();
    }

    if (userActivityRef.current) {
      handleSetIsUserActive(true);
      return false;
    } else if (isSidebarOpen || isSeeking) return;

    if (
      e.keyCode === KEYCODES.LEFT_KEY_CODE ||
      e.keyCode === KEYCODES.RIGHT_KEY_CODE ||
      e.keyCode === KEYCODES.REWIND ||
      e.keyCode === KEYCODES.FORWARD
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

    // if ((e.keyCode === KEYCODES.FORWARD || e.keyCode === KEYCODES.REWIND)) {
    //   console.log('seek key down');
    //   if (e.reprat) return;
    //   handleFocusSeekBar();
    // }
  };

  const handleKeyUp = (e) => {
    const isSidebarOpen = isSideBarOpenRef.current === true;
    const isThumbnailStripVisible = isThumbnailStripVisibleRef.current === true;
    const isShowSkipButtons = showSkipButtonsRef.current === true;
    const isUserActive = userActivityRef.current === true;

    if (
      isSidebarOpen ||
      isThumbnailStripVisible ||
      isSeekbarVisible ||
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

  //   const prevStates = useRef({});
  // useEffect(() => {
  //   const current = {
  //     showPlayIcon,
  //     sidebarOpen,
  //     isUserActive,
  //     // isThumbnailStripVisible,
  //     // isLoading,
  //     streamLimitError,
  //     captions,
  //     selectedCaption,
  //     audioTracks,
  //     selectedAudio,
  //     selectedQuality,
  //     playCapability,
  //     showSkipButtons,
  //     skipButtonText,
  //     showDescriptionDialogue,
  //     showdescriptionDialoguetext
  //   };
  //   for (const key in current) {
  //     if (prevStates.current[key] !== current[key]) {
  //       console.log(`🔄 ${key} changed`, {
  //         from: prevStates.current[key],
  //         to: current[key]
  //       });
  //     }
  //   }
  //   prevStates.current = current;
  // });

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
        handleSetIsPlaying(false);
        video.currentTime = 0;
      };
      const handlePlayerOnline = () => {
        handleSetIsPlaying(true);
      };
      const handlePlayerOffline = () => {
        handleSetIsPlaying(false);
      };
      const handlePlayerVisibilityChange = () => {
        if (document.hidden) {
          console.log('document hidden');
          handleSetIsPlaying(false);
          // stripRef.current.handleThumbnialStripVisibility(false);
        } else {
          handleSetIsPlaying(true);
        }
      };

      // Add event listeners
      video.addEventListener("ended", handleEnded);
      window.addEventListener("online", handlePlayerOnline);
      window.addEventListener("offline", handlePlayerOffline);
      window.addEventListener("visibilitychange", handlePlayerVisibilityChange);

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
          video.removeEventListener("ended", handleEnded);
        }

        // Clean up window event listeners
        window.removeEventListener("online", handlePlayerOnline);
        window.removeEventListener("offline", handlePlayerOffline);
        window.removeEventListener(
          "visibilitychange",
          handlePlayerVisibilityChange
        );

        // Clean up timeouts and intervals
        clearTimeout(playIconTimeoutRef.current);
        clearTimeout(inactivityTimeoutRef.current);
        clearInterval(watchTimeIntervalRef.current);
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

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleTimeUpdate = () => {
      const currentTime = video.currentTime;
      let newShowSkipButtons = false;
      let newSkipButtonText = "";
      let newShowDescriptionDialogue = false;
      let newShowDescriptionDialogueText = "";

      if (
        skipInfo?.skipIntroST &&
        skipInfo.skipIntroST > 0 &&
        currentTime >= skipInfo.skipIntroST &&
        currentTime <= skipInfo.skipIntroET
      ) {
        newShowSkipButtons = true;
        newSkipButtonText = SKIP_INTRO_TEXT;
      } else if (
        skipInfo?.skipRecapST &&
        skipInfo.skipRecapST > 0 &&
        currentTime >= skipInfo.skipRecapST &&
        currentTime <= skipInfo.skipRecapET
      ) {
        newShowSkipButtons = true;
        newSkipButtonText = SKIP_RECAP_TEXT;
      } else if (
        skipInfo?.nextEpisodeST &&
        skipInfo.nextEpisodeST > 0 &&
        currentTime >= skipInfo.nextEpisodeST &&
        doesNextEpisodeExistRef.current
      ) {
        newShowSkipButtons = true;
        newSkipButtonText = SKIP_NEXT_EPISODE_TEXT;
      }

      if (
        onScreenInfo?.onScreenDescription &&
        currentTime >= onScreenInfo.onScreenDescriptionST &&
        currentTime <= onScreenInfo.onScreenDescriptionET
      ) {
        newShowDescriptionDialogue = true;
        newShowDescriptionDialogueText = onScreenInfo.onScreenDescription;
      } else if (
        onScreenInfo?.onScreenDescription2 &&
        currentTime >= onScreenInfo.onScreenDescription2ST &&
        currentTime <= onScreenInfo.onScreenDescription2ET
      ) {
        newShowDescriptionDialogue = true;
        newShowDescriptionDialogueText = onScreenInfo.onScreenDescription2;
      } else {
        newShowDescriptionDialogue = false;
        newShowDescriptionDialogueText = "";
      }

      // Update state only if changed
      if (newShowDescriptionDialogue !== showDescriptionDialogueRef.current) {
        setShowDescriptionDialogue(newShowDescriptionDialogue);
        showDescriptionDialogueRef.current = newShowDescriptionDialogue;
      }

      if (
        newShowDescriptionDialogueText !==
        showDescriptionDialogueTextRef.current
      ) {
        setShowDescriptionDialogueText(newShowDescriptionDialogueText);
        showDescriptionDialogueTextRef.current = newShowDescriptionDialogueText;
      }

      if (newShowSkipButtons !== showSkipButtonsRef.current) {
        setShowSkipButtons(newShowSkipButtons);
        setIsNextEpisodeFirstFocus(true);
        showSkipButtonsRef.current = newShowSkipButtons;
        if (!isSideBarOpenRef.current) {
          handleSetIsUserActive(true);
        }
      }

      if (newSkipButtonText !== skipButtonTextRef.current) {
        setSkipButtonText(newSkipButtonText);
        skipButtonTextRef.current = newSkipButtonText;
      }
    };

    video.addEventListener("timeupdate", handleTimeUpdate);

    return () => {
      video.removeEventListener("timeupdate", handleTimeUpdate);
    };
  }, [skipInfo, onScreenInfo]);

  // useEffect(() => {
  //   userActivityRef.current = isUserActive;
  //   if (userActivityRef.current) {
  //   } else {
  //   }
  // }, [isUserActive]);

  useEffect(() => {
    if (
      showSkipButtons === true &&
      skipButtonText === SKIP_NEXT_EPISODE_TEXT &&
      isThumbnailStripVisibleRef.current === false &&
      videoRef.current.currentTime < videoRef.current.duration - 10
    ) {
      handleSidebarOpen(false);
      setTimeout(() => {
        setFocus("btnNextEpisode_Skip");
        if (nextEpisodeTimeOutId.current) {
          clearTimeout(nextEpisodeTimeOutId.current);
        }
        handleSetIsUserActive(true);
        nextEpisodeTimeOutId.current = setTimeout(() => {
          handleWatchNextEpisode();
        }, 5000);
      }, 500);
    }
  }, [skipButtonText]);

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

        {showDescriptionDialogue && (
          <div className="movie-description-box">
            <div style={{ fontWeight: "700" }}>{onScreenInfo.ageRatedText}</div>
            <div>{showdescriptionDialoguetext}</div>
          </div>
        )}

        {!streamLimitError && (
          <Popup
            onVideoSettingsPressed={onVideoSettingsPressed}
            onAudioSubtitlesSettingsPressed={onAudioSubtitlesSettingsPressed}
            onBackPress={handleBackPressed}
            videoRef={videoRef}
            title={movieTitle}
            focusKey={VIDEO_OVERLAY_FOCUS_KEY}
            isVisible={isUserActive}
            thumbnailBaseUrl={THUMBNAIL_BASE_URL}
            handleBackButtonPressed={handleBackButtonPressed}
            isAudioSubtitlesSettingsAvailable={true}
            isVideoSettingsAvailable={true}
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
            // isThumbnailStripVisible={isThumbnailStripVisible}
            // handleThumbnialStripVisibility={handleThumbnialStripVisibility}
            isThumbnailStripVisibleRef={isThumbnailStripVisibleRef}
            isVisible={isUserActive} // used to make seekbar visible from prent
            watchTimeRef={watchTimeRef}
            isSeeking={isSeekingRef.current}
            setShowSkipButtons={setShowSkipButtons}
            setSkipButtonText={setSkipButtonText}
            handleSetIsPlaying={handleSetIsPlaying}
            togglePlayPause={togglePlayPause}
            virtualSeekTimeRef={virtualSeekTimeRef}
            showSkipButtons={showSkipButtons}
            skipButtonText={skipButtonText}
            skipButtonEnterPress={skipButtonEnterPress}
            skipButtonFocusKey={SKIP_BTN_FOCUS_KEY}
            isNextEpidodeFirstFocus={isNextEpidodeFirstFocus}
            setIsNextEpisodeFirstFocus={setIsNextEpisodeFirstFocus}
            nextEpisodeTimeOutId={nextEpisodeTimeOutId}
            handleWatchNextEpisode={handleWatchNextEpisode}
          // isLoading={isLoading}
          />
        )}

        {!streamLimitError && (
          <div className={`playPauseRipple ${showPlayIcon ? "show" : ""}`}>
            {isPlaying ? <FaPlayFilled /> : <FaPauseFilled />}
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
