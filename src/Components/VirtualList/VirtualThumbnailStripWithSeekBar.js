import { useCallback, useEffect, useRef, useState, useImperativeHandle, forwardRef } from "react";
import {
  useFocusable,
  FocusContext,
  setFocus,
} from "@noriginmedia/norigin-spatial-navigation";
import VirtualizedThumbnailStrip from "./VirtualizedThumbnailStripV2";
import VideoProgressBar from "./VideoProgressBarV1";
import FocusableButton from "../Common/FocusableButton";
import "./virtualList.css";

const THUMBNAIL_STRIP_FOCUSKEY = "STRIP_THUMBNAIL";
const VIDEO_PROGRESS_FOCUSKEY = "PROGRESS_VIDEO";

const VirtualThumbnailStripWithSeekBar = forwardRef(({
  videoRef,
  thumbnailBaseUrl,
  focusKey,
  setIsSeeking,
  isVisible,
  isThumbnailStripVisibleRef,
  isSeeking,
  virtualSeekTimeRef,
  togglePlayPause,
  showSkipButtons,
  skipButtonText,
  skipButtonEnterPress,
  skipButtonFocusKey,
  isNextEpidodeFirstFocus,
  setIsNextEpisodeFirstFocus,
  nextEpisodeTimeOutId,
  handleWatchNextEpisode,
  handleSetIsPlaying
}, ref) => {

  // const [isComponentFocused, setIsComponentFocused] = useState(false);
  const [isThumbnailStripVisible, setIsThumbnailStripVisible] = useState(false);
  const lastProgressBarKeyPressedRef = useRef(0);

  // ✅ Handle focus for entire composite
  const { ref: focusableRef, focusKey: currentFocusKey } = useFocusable({
    focusKey,
    trackChildren: false,
    onFocus: () => {
      // setIsComponentFocused(true);
      virtualSeekTimeRef.current = null;
    },
    onBlur: () => {
      // setIsComponentFocused(false);
      virtualSeekTimeRef.current = null;
    },
  });

  // ========================
  // HLS CONTROL HELPERS
  // ========================

  const pauseAndStopLoad = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      await handleSetIsPlaying(false);
      if (video.hlsInstance) {
        video.hlsInstance.stopLoad();
      }
    } catch (e) {
      console.warn("pauseAndStopLoad error:", e);
    }
  }, [videoRef]);

  const resumePlayback = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      if (video.hlsInstance) {
        video.hlsInstance.startLoad();
      }
      await handleSetIsPlaying(true);
    } catch (e) {
      console.warn("resumePlayback error:", e);
    }
  }, [videoRef]);

const seekAndResume = useCallback(async (time) => {
  const video = videoRef.current;
  if (!video) return;

  try {
    pauseAndStopLoad();
    video.currentTime = time;

    // Wait 200ms before resuming HLS load and playing
    await new Promise(resolve => setTimeout(resolve, 200));

    if (video.hlsInstance) {
      video.hlsInstance.startLoad();
    }

    await handleSetIsPlaying(true);
  } catch (e) {
    console.warn("seekAndResume error:", e);
  }
}, [videoRef, pauseAndStopLoad]);


  // ========================
  // Thumbnail Strip Toggle
  // ========================

  const handleThumbnialStripVisibility = async (val) => {
    if(thumbnailBaseUrl === null) return;
    setIsThumbnailStripVisible(val);
    isThumbnailStripVisibleRef.current = val;
    await setIsSeeking(val);

    if (val) {
      pauseAndStopLoad();
    } else {
      resumePlayback();
      setFocus(VIDEO_PROGRESS_FOCUSKEY);
      virtualSeekTimeRef.current = null;
    }
  };

  // expose to parent
  useImperativeHandle(ref, () => ({
    handleThumbnialStripVisibility,
  }));

  // ========================
  // Other UI Logic
  // ========================

  const onClose = useCallback(() => {
    virtualSeekTimeRef.current = null;
    handleThumbnialStripVisibility(false);
    setIsSeeking(false);
    resumePlayback();
  }, [resumePlayback]);

  const onNextEpisodeArrowPress = () => {
    setIsNextEpisodeFirstFocus(false);
    clearTimeout(nextEpisodeTimeOutId.current);
  };

  // useEffect(() => {
  //   if (isComponentFocused && !isSeeking && !showSkipButtons) {
  //     setFocus(VIDEO_PROGRESS_FOCUSKEY);
  //   }
  // }, [isComponentFocused, isSeeking]);

  return (
    <FocusContext.Provider value={currentFocusKey}>
      <div
        ref={focusableRef}
        className="thumbnails_strip"
        style={{ opacity: isVisible ? 1 : 0 }}
      >
        {showSkipButtons && !isThumbnailStripVisible && (
          <div className="skip-buttons-container">
            <FocusableButton
              text={skipButtonText}
              className="skip-button"
              focusClass="skip-button-focused"
              focuskey={skipButtonFocusKey}
              focusable={showSkipButtons && !isThumbnailStripVisible}
              onEnterPress={skipButtonEnterPress}
            />
            {skipButtonText === "Watch Credits" && (
              <FocusableButton
                text="Next Episode"
                className="next-episode-btn"
                focusClass={
                  isNextEpidodeFirstFocus ? "fill-5s" : "skip-button-focused"
                }
                onArrowPress={onNextEpisodeArrowPress}
                focuskey={"btnNextEpisode_Skip"}
                onEnterPress={handleWatchNextEpisode}
              />
            )}
          </div>
        )}

        {thumbnailBaseUrl && (
          <VirtualizedThumbnailStrip
            videoRef={videoRef}
            thumbnailBaseUrl={thumbnailBaseUrl}
            virtualSeekTimeRef={virtualSeekTimeRef}
            focusKey={THUMBNAIL_STRIP_FOCUSKEY}
            setIsSeeking={setIsSeeking}
            isThumbnailStripVisible={isThumbnailStripVisible}
            handleThumbnialStripVisibility={handleThumbnialStripVisibility}
            onClose={onClose}
            pauseAndStopLoad={pauseAndStopLoad}
            resumePlayback={resumePlayback}
            seekAndResume={seekAndResume}
          />
        )}

        <VideoProgressBar
          videoRef={videoRef}
          virtualSeekTimeRef={virtualSeekTimeRef}
          focusKey={VIDEO_PROGRESS_FOCUSKEY}
          setIsSeeking={setIsSeeking}
          handleThumbnialStripVisibility={handleThumbnialStripVisibility}
          thumbnailStripFocusKey={THUMBNAIL_STRIP_FOCUSKEY}
          isStripFocusable={thumbnailBaseUrl != null}
          togglePlayPause={togglePlayPause}
          lastProgressBarKeyPressedRef={lastProgressBarKeyPressedRef}
          pauseAndStopLoad={pauseAndStopLoad}
          resumePlayback={resumePlayback}
          seekAndResume={seekAndResume}
        />
      </div>
    </FocusContext.Provider>
  );
});

export default VirtualThumbnailStripWithSeekBar;