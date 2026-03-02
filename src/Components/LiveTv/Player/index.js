import React, { useEffect, useRef, useState, useCallback, useContext } from 'react'
import { useSignalR } from '../../../Hooks/useSignalR';
import { DecryptAESString } from '../../../Utils/MediaUtils';
import Hls from "hls.js";
import { useFocusable, FocusContext, setFocus } from '@noriginmedia/norigin-spatial-navigation';
import StreamLimitModal from '../../VideoPlayer/StreamLimitError';
import Popup from '../../VideoPlayer/Popup';
import SideBar_Tab from '../../VideoPlayer/SideBar_Tab';
import { useNavigate, useLocation } from 'react-router-dom';
import Spinner from '../../Common/Spinner';
// import { FaPause, FaPlay } from 'react-icons/fa6';
import { CACHE_KEYS, getCache, SCREEN_KEYS, setCache } from '../../../Utils/DataCache';
import { useUserContext } from '../../../Context/userContext';
import { getTokanizedLiveTVUrl, saveLiveTvChannelProgress } from '../../../Service/LiveTVService';
import { useBackArrayContext } from '../../../Context/backArrayContext';
import { FaPauseFilled, FaPlayFilled } from '../../../assets/icons';
import LiveTvControls from './LiveTvControls';
import { showModal } from '../../../Utils';
import { getTokenisedTvMedia } from '../../../Utils/MediaDetails';
import { DEVICE_TYPE, KEYCODES, MESSAGE_TYPE, VIDAA_AUTO_ANALYTICS_INTERVAL_MINS, VIDAA_DEVICE } from '../../../Constants';
import { updateScreenContext } from '../../../Context/currentScreenContext';
import { DAILY_LIMIT_LIVE_TV_UNSUB_USER_MS, resetStore_LiveTv_DailyLimit, writeStore_LiveTv_DailyLimit } from '../../../Utils/liveTvDailyLimit';

const LIVE_TV_PLAYER_FOCUSKEY = 'LIVE_TV_FOCUSKEY'
const VIDEO_OVERLAY_FOCUS_KEY = 'VIDEO_OVERLAY_FOCUSKEY'
const DUMMY_BTN_FOCUS_KEY = "DUMMY_BUTTON";
const NEXT_CHANNEL_FOCUS_KEY = "NEXT_CHANNEL_BUTTON";
const PREV_CHANNEL_FOCUS_KEY = "PREV_CHANNEL_BUTTON";
const PLAY_PAUSE_FOCUS_KEY = "PLAY_PAUSE_BUTTON";
const TIMER_NEXT_CHANNEL_FOCUS_KEY = "TIMER_NEXT_CHANNEL_BUTTON";
const TIMER_CANCEL_CHANNEL_FOCUS_KEY = "TIMER_CANCEL_CHANNEL_BUTTON";
const LIVE_TV_UPDATE_INTERVAL_MS = 1000;

function LiveTvPlayer() {

    const videoRef = useRef(null);
    const activeTabsRef = useRef(null);
    const isPlayingRef = useRef(null);
    const inactivityTimeoutRef = useRef(null);
    const playIconTimeoutRef = useRef(null);
    const userActivityRef = useRef(null);
    const isSideBarOpenRef = useRef();

    const [isLoading, setIsLoading] = useState(true);
    const [streamLimitError, setStreamLimitError] = useState(false);
    const [isPlaying, setIsPlaying] = useState(true);
    const [showPlayIcon, setShowPlayIcon] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [isUserActive, setIsUserActive] = useState(false);
    const [playCapability, setPlayCapability] = useState(true);
    const [selectedQuality, setSelectedQuality] = useState(-1);
    const [showNextChannelButton, setShowNextChannelButton] = useState(false);
    const channelPlayStartTimeRef = useRef(null);
    const streamLimitErrorRef = useRef(null);
    const channelPlaylistRef = useRef(null);
    const channelDirectionRef = useRef(0);
    const autoChannelTimerRef = useRef(null);
    const isVideoReadyRef = useRef(false);
    const isAutoChannelTimerRunningRef = useRef(false);
    const lastWatchTSRef = useRef(0);
    const hlsRef = useRef(null);
    const watchTimeUnsubUserFromBannnerRef = useRef(0);
    const watchTimeRef = useRef(0);


    let inactivityDelay = 5000;

    const navigate = useNavigate();
    const location = useLocation();
    const { src, title: movieTitle, channelId, isFromBanner} = location.state || {};

    const { setBackArray, backHandlerClicked, currentArrayStack, setBackHandlerClicked, popBackArray } = useBackArrayContext();
    const setCurrentScreen = useContext(updateScreenContext);
    const {isLoggedIn, isUserSubscribed} = useUserContext();



    // SignalR
    const { isConnected, connectManuallyV2, disconnectManually, isConnectedRef } =
        useSignalR();

    const { ref, focusKey: currentFocusKey } = useFocusable({
        focusKey: LIVE_TV_PLAYER_FOCUSKEY,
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

    async function handlePlayChannelFromPlayList(dir) {
        if (!channelPlaylistRef.current || channelPlaylistRef.current.length === 0) return;

        const currentIndex = channelPlaylistRef.current.findIndex(ch => ch.id === channelId);
        if (currentIndex === -1) return;

        let newIndex = currentIndex + dir;
        if (newIndex < 0) newIndex = channelPlaylistRef.current.length - 1;
        if (newIndex >= channelPlaylistRef.current.length) newIndex = 0;


        const newChannel = channelPlaylistRef.current[newIndex];
        try {
            const response = await getTokenisedTvMedia(newChannel.channelHandle);
            if (response && response.isSuccess) {
                clearAutoChannelTimer();
                handleSetIsPlaying(false);
                navigate('/livetvplayer', {
                    replace: true,
                    state: {
                        src: response.data.tvUrl,
                        title: newChannel.channelName,
                        channelId: newChannel.id,
                        isFree: newChannel.isFree,
                    }
                })
            } else {
                showModal('Warning', response.message,
                    [],
                    true,
                    true,
                    response.errorType);
            }
        } catch (error) {
            console.error('error playing Live Tv');
        }

    }

    const saveChannelProgress = async () => {
        try {
            const channelPlayEndTime = new Date();
            if(isFromBanner && !isUserSubscribed){
                writeStore_LiveTv_DailyLimit(watchTimeUnsubUserFromBannnerRef.current);
            }
            const res = await saveLiveTvChannelProgress(channelPlayStartTimeRef.current, channelPlayEndTime, channelId);
            if (res && res.isSuccess) {
                watchTimeRef.current = 0;
            }
            else {
                throw new Error(res.message || res);
            }
        } catch (err) {
            console.warn('error saving live tv analytics', err.message || err);
        }
    }

    const handleSetIsPlaying = async (val) => {
        let video = videoRef.current;
        if (!video) return;

        if (val === !!isPlayingRef.current) return;

        try {
            if (val) {
                // startWatchTimer();
                await video.play();
                isPlayingRef.current = true;
                setIsPlaying(true);
                channelPlayStartTimeRef.current = new Date();
            } else if (!val) {
                // stopWatchTimer();
                await video.pause();
                isPlayingRef.current = false;
                setIsPlaying(false);
                saveChannelProgress();
            }
        } catch (error) {
            console.error("Error in handleSetIsPlaying:", error);
        }
    };

    const togglePlayPause = useCallback(() => {
        if (!videoRef.current) return;
        if (videoRef.current.paused) {
            // videoRef.current.play();
            handleSetIsPlaying(true);
        } else {
            // videoRef.current.pause();
            handleSetIsPlaying(false);
        }
        setShowPlayIcon(true);
        clearTimeout(playIconTimeoutRef.current);
        playIconTimeoutRef.current = setTimeout(() => setShowPlayIcon(false), 700);
    }, []);

    const handleBackButtonPressed = () => {
        handleSetIsPlaying(false);
        navigate(-1);
        popBackArray();
        setBackHandlerClicked(false);
    }

    const handleBackPressed = useCallback(async () => {

        if (isAutoChannelTimerRunningRef.current) {
            clearAutoChannelTimer();
            return;
        }

        if (isSideBarOpenRef.current) {
            handleSidebarOpen(false);
            handleSetIsUserActive(false);
            return;
        } else if (userActivityRef.current) {
            handleSetIsUserActive(false);
            return;
        } else {
            await handleSetIsPlaying(false);
            handleBackButtonPressed();
            return;
        }
    }, [isSideBarOpenRef, userActivityRef]);

    useEffect(() => {
        setBackArray(SCREEN_KEYS.PLAYER.LIVE_TV_PLAYER_PAGE, true);
    }, [channelId]);

    useEffect(() => {
        if (backHandlerClicked && currentArrayStack.length > 0) {
            const backId = currentArrayStack[currentArrayStack.length - 1];

            if (backId === SCREEN_KEYS.PLAYER.LIVE_TV_PLAYER_PAGE) {
                handleBackPressed();
                setBackHandlerClicked(false);
            }
        }
    }, [backHandlerClicked, currentArrayStack]);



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


    const onVideoSettingsPressed = () => {
        activeTabsRef.current = ["video"];
        handleSetIsUserActive(false);
        handleSidebarOpen(true);
    };

    const handleSidebarOpen = (val) => {
        isSideBarOpenRef.current = val;
        setSidebarOpen(val);
        handleSetIsUserActive(false);

    };

    const handleFocusVideoOverlay = () => {
        handleSetIsUserActive(true);
        setFocus("settingsBtn");
    };

    const handleSetIsUserActive = (val) => {
        // Only update if value has changed

        if (val === true) {

            // Clear previous timeout if any
            if (inactivityTimeoutRef.current) {
                clearTimeout(inactivityTimeoutRef.current);
            }

            // Start inactivity timer
            inactivityTimeoutRef.current = setTimeout(() => {
                handleSetIsUserActive(false);
            }, inactivityDelay);
        }

        if (val === false) {
            if (isSideBarOpenRef.current) return;
            setFocus(DUMMY_BTN_FOCUS_KEY);
        }

        if (userActivityRef.current !== val) {
            userActivityRef.current = val;
            setIsUserActive(val);
        }
    };


    const initializePlayer = useCallback(() => {
        const video = videoRef.current;
        if (!video) return;

        setIsLoading(true); // Start loader while player initializes

        if (Hls.isSupported()) {
            const hls = new Hls();
            isVideoReadyRef.current = false;
            hls.loadSource(src);
            hls.attachMedia(video);

            // sendAnalyticsForMedia();
            if (!streamLimitErrorRef.current) {
                handleSetIsPlaying(true);
            }

            hls.on(Hls.Events.ERROR, (event, data) => {
                console.error("HLS error:", data);
                isVideoReadyRef.current = false;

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
            watchTimeRef.current = 0;
        } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
            video.src = src;
            // video.play();
            if (!streamLimitErrorRef.current) {
                handleSetIsPlaying(true);
            }
        }
    }, [src, channelId]);

    useEffect(() => {
        setCache(CACHE_KEYS.CURRENT_SCREEN, SCREEN_KEYS.PLAYER.LIVE_TV_PLAYER_PAGE);
        setCurrentScreen(SCREEN_KEYS.PLAYER.LIVE_TV_PLAYER_PAGE);
        watchTimeUnsubUserFromBannnerRef.current = resetStore_LiveTv_DailyLimit();

        if (videoRef && videoRef.current) {
            const video = videoRef.current;

                    const cleanup = () => {
                handleSetIsPlaying(false);
                video?.hls?.destroy();
                clearTimeout(playIconTimeoutRef.current);
                clearTimeout(inactivityTimeoutRef.current);
                // clearInterval(watchTimeIntervalRef.current);
                // analyticsHistoryIdRef.current = null;
                if (isConnectedRef.current) {
                    disconnectManually();
                }

                video.removeEventListener("waiting", handleWaiting);
                video.removeEventListener("canplay", handleCanPlay);
                video.removeEventListener("playing", handlePlaying);
                video.removeEventListener("stalled", handleStalled);
                window.removeEventListener('online', handlePlayerOnline);
                window.removeEventListener('offline', handlePlayerOffline);
                window.removeEventListener('visibilitychange', handlePlayerVisibilityChange);
                if(isFromBanner && !isUserSubscribed){
                video.removeEventListener("timeupdate", handleTimeUpdate);
                }

            };

            const handleWaiting = () => {
                setIsLoading(true);
            };
            const handleCanPlay = () => {
                setIsLoading(false);
            };
            const handlePlaying = () => {
                setIsLoading(false);
                isVideoReadyRef.current = true;
            };
            const handleStalled = () => {
                setIsLoading(true);
            };

            const handlePlayerOnline = () => {
                handleSetIsPlaying(true);
            }

            const handlePlayerOffline = () => {
                handleSetIsPlaying(false);
            }

            const handlePlayerVisibilityChange = () => {
                if (document.hidden) {
                    handleSetIsPlaying(false);
                } else {
                    handleSetIsPlaying(true);
                }
            }

            const handleTimeUpdate = async () => {

                if (video?.paused || video?.ended || document.hidden) return;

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

                    // Calculate remaining time for unsubscribed users
                    // const remainingMs = Math.max(0, DAILY_LIMIT_LIVE_TV_UNSUB_USER_MS - watchTimeUnsubUserFromBannnerRef.current);
                    // const minutes = Math.floor(remainingMs / 60000);
                    // const seconds = Math.floor((remainingMs % 60000) / 1000);
                    // const formattedTime = `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
                    //  console.log("Remaining Time:", formattedTime);

                    watchTimeUnsubUserFromBannnerRef.current = watchTimeUnsubUserFromBannnerRef.current + delta;
                    watchTimeRef.current = watchTimeRef.current + delta;
                    lastWatchTSRef.current = now;

                    if(DEVICE_TYPE === VIDAA_DEVICE){
                        // console.log('Updating watch time for VIDAA device in mins:', watchTimeRef.current);
                        if(watchTimeRef.current > VIDAA_AUTO_ANALYTICS_INTERVAL_MINS * 60 * 1000){ 
                            // every 5 mins
                            await saveChannelProgress();
                            channelPlayStartTimeRef.current = new Date();
                        }
                    }


                    if (isFromBanner && watchTimeUnsubUserFromBannnerRef.current >= DAILY_LIMIT_LIVE_TV_UNSUB_USER_MS) {
                        if(!isUserSubscribed){
                            cleanup();
                            isVideoReadyRef.current = false;
                            showModal(
                                "Warning",
                                "You have reached the daily limit for Live TV watching. Please try again tomorrow.",
                                [],
                                true,
                                false,
                                MESSAGE_TYPE.ERROR_NOT_SUBSCRIBED,
                                false,
                                true,
                                () => {
                                    handleBackButtonPressed();
                                },
                                () => {
                                    handleBackButtonPressed();
                                }
                            )
                        }
                    }
                }
            };

            video.addEventListener("waiting", handleWaiting);
            video.addEventListener("canplay", handleCanPlay);
            video.addEventListener("playing", handlePlaying);
            video.addEventListener("stalled", handleStalled);
            if((isFromBanner && !isUserSubscribed) || (DEVICE_TYPE === VIDAA_DEVICE)){
            video.addEventListener("timeupdate", handleTimeUpdate);
            }
            window.addEventListener('online', handlePlayerOnline);
            window.addEventListener('offline', handlePlayerOffline);
            window.addEventListener('visibilitychange', handlePlayerVisibilityChange)

            initializePlayer();

            return () => cleanup();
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
            navigate('/streamLimitError', { replace: true });
        } else if (playCapability === true) {
            streamLimitErrorRef.current = false;
            setStreamLimitError(false);
        }
    }, [playCapability]);

    const startAutoChannelTimer = (direction) => {
        if (isAutoChannelTimerRunningRef.current) {
            // Timer already running → ignore repeated RIGHT/LEFT
            return;
        }


        clearAutoChannelTimer();

        channelDirectionRef.current = direction;
        isAutoChannelTimerRunningRef.current = true;
        setShowNextChannelButton(true);

        autoChannelTimerRef.current = setTimeout(() => {
            handlePlayChannelFromPlayList(direction);
            setShowNextChannelButton(false);
        }, 5000);

        setFocus(TIMER_NEXT_CHANNEL_FOCUS_KEY);
    };

    const clearAutoChannelTimer = () => {

        if (autoChannelTimerRef.current) {
            clearTimeout(autoChannelTimerRef.current);
            autoChannelTimerRef.current = null;
        }
        isAutoChannelTimerRunningRef.current = false;
        setShowNextChannelButton(false);
    };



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

    const handleKeyDown = (e) => {

        if (!isVideoReadyRef.current) {
            return;
        }

        if (isSideBarOpenRef.current || streamLimitErrorRef.current) {
            return;
        }

        if (isAutoChannelTimerRunningRef.current) {
            if (e.keyCode === KEYCODES.BACK_KEY_CODE) {
                clearAutoChannelTimer();
            }
            return;
        }

        if (!userActivityRef.current  && !isFromBanner) {
            if (e.keyCode === KEYCODES.RIGHT_KEY_CODE) {
                startAutoChannelTimer(1);
                return;
            } else if (e.keyCode === KEYCODES.LEFT_KEY_CODE) {
                startAutoChannelTimer(-1);
                return;
            }
        }

        if (userActivityRef.current) {
            handleSetIsUserActive(true);
            return false;
        }

        if (e.keyCode == KEYCODES.ENTER_KEY_CODE) {
            togglePlayPause();
        } else {
            handleFocusVideoOverlay();
        }


    }

    useEffect(() => {
        channelPlaylistRef.current = getCache(CACHE_KEYS.LIVE_TV_PAGE.LIVE_TV_PLAYLIST_DATA);
        window.addEventListener("keydown", handleKeyDown);
        return () => {
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, []);



    return (
        <FocusContext.Provider value={currentFocusKey}>

            <div ref={ref} className="video-container">
                <video ref={videoRef} className="video-player" controls={false} />

                {isUserActive && <Popup
                    onVideoSettingsPressed={onVideoSettingsPressed}
                    onAudioSubtitlesSettingsPressed={() => { }}
                    onBackPress={handleBackPressed}
                    videoRef={videoRef}
                    title={movieTitle}
                    focusKey={VIDEO_OVERLAY_FOCUS_KEY}
                    isVisible={isUserActive}
                    thumbnailBaseUrl={null}
                    handleBackButtonPressed={handleBackButtonPressed}
                    isAudioSubtitlesSettingsAvailable={false}
                    isVideoSettingsAvailable={true}
                    parent='LiveTvPlayer'
                />}

                {!isFromBanner && <LiveTvControls
                    focusKey={'LiveTvControls'}
                    isVisible={isUserActive}
                    isPlaying={isPlaying}
                    togglePlayPause={togglePlayPause}
                    showPlayIcon={showPlayIcon}
                    handlePlayChannelFromPlayList={handlePlayChannelFromPlayList}
                    channelDirectionRef={channelDirectionRef}
                    showNextChannelButton={showNextChannelButton}
                    NEXT_CHANNEL_FOCUS_KEY={NEXT_CHANNEL_FOCUS_KEY}
                    PREV_CHANNEL_FOCUS_KEY={PREV_CHANNEL_FOCUS_KEY}
                    PLAY_PAUSE_FOCUS_KEY={PLAY_PAUSE_FOCUS_KEY}
                    TIMER_NEXT_CHANNEL_FOCUS_KEY={TIMER_NEXT_CHANNEL_FOCUS_KEY}
                    TIMER_CANCEL_CHANNEL_FOCUS_KEY={TIMER_CANCEL_CHANNEL_FOCUS_KEY}
                    clearAutoChannelTimer={clearAutoChannelTimer}
                />}

                {showPlayIcon && (
                    <div className={`playPauseRipple ${showPlayIcon ? "show" : ""}`}>
                        {isPlaying ? <FaPlayFilled /> : <FaPauseFilled />}
                    </div>
                )}

                {sidebarOpen && (
                    <SideBar_Tab
                        isOpen={isSideBarOpenRef.current}
                        onClose={() => handleSidebarOpen(false)}
                        qualityLevels={customResolutions}
                        selectedQuality={selectedQuality}
                        onQualitySelect={handleQualityChange}
                        activeTabs={activeTabsRef.current}
                    />
                )}


                {isLoading && <Spinner />}
            </div>
        </FocusContext.Provider>
    );
}

export default LiveTvPlayer