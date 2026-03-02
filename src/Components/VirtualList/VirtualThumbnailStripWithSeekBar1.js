import { useCallback, useEffect, useRef, forwardRef, useContext, useImperativeHandle } from "react";
import {
  useFocusable,
  FocusContext,
  setFocus,
} from "@noriginmedia/norigin-spatial-navigation";
import VirtualizedThumbnailStrip from "./VirtualizedThumbnailStripV21";
import VideoProgressBar from "./VideoProgressBarV2";
import "./virtualList.css";
import SkipIntoButtons from "../VideoPlayer/SkipIntoButtons";
import { ThumbnailStripUpdateValueContext, UserActiveGetValueContext } from "../../Context/thumbnailStripContext";

const THUMBNAIL_STRIP_FOCUSKEY = "STRIP_THUMBNAIL";
const VIDEO_PROGRESS_FOCUSKEY = "PROGRESS_VIDEO";

const VirtualThumbnailStripWithSeekBar = forwardRef(({
  videoRef,
  thumbnailBaseUrl,
  focusKey,
  setIsSeeking,
  isThumbnailStripVisibleRef,
  isSeeking,
  virtualSeekTimeRef,
  togglePlayPause,
  showSkipButtons,
  handleWatchNextEpisode,
  handleSetIsPlaying,
  skipInfo,
  onScreenInfo,
  doesNextEpisodeExistRef,
  isSideBarOpenRef,
  handleSetIsUserActive,
  handleSidebarOpen,
  nextEpisodeTimeOutIdRef
}, ref) => {

  const lastProgressBarKeyPressedRef = useRef(0);

  // ✅ Handle focus for entire composite
  const { ref: focusableRef, focusKey: currentFocusKey } = useFocusable({
    focusKey,
    trackChildren: false,
    onFocus: () => {
      virtualSeekTimeRef.current = null;
    },
    onBlur: () => {
      virtualSeekTimeRef.current = null;
    },
  });

  const updateIsThumbnailStripVisible = useContext(ThumbnailStripUpdateValueContext);
  const isUserActive = useContext(UserActiveGetValueContext);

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
  // Other UI Logic
  // ========================

  const onThumbnailStripClose = useCallback(() => {
    virtualSeekTimeRef.current = null;
    updateIsThumbnailStripVisible(false);
  }, [resumePlayback]);


  return (
    <FocusContext.Provider value={currentFocusKey}>
      
        <SkipIntoButtons
          videoRef={videoRef}
          skipInfo={skipInfo}
          onScreenInfo={onScreenInfo}
          doesNextEpisodeExistRef={doesNextEpisodeExistRef}
          isSideBarOpenRef={isSideBarOpenRef}
          handleSetIsUserActive={handleSetIsUserActive}
          nextEpisodeTimeOutIdRef={nextEpisodeTimeOutIdRef}
          handleWatchNextEpisode={handleWatchNextEpisode}
          handleSidebarOpen={handleSidebarOpen}
        />
      <div
        ref={focusableRef}
        className="thumbnails_strip"
        style={{ opacity: isUserActive ? 1 : 0 }}
      >

        {thumbnailBaseUrl && (
          <VirtualizedThumbnailStrip
            videoRef={videoRef}
            thumbnailBaseUrl={thumbnailBaseUrl}
            virtualSeekTimeRef={virtualSeekTimeRef}
            focusKey={THUMBNAIL_STRIP_FOCUSKEY}
            setIsSeeking={setIsSeeking}
            onThumbnailStripClose={onThumbnailStripClose}
            pauseAndStopLoad={pauseAndStopLoad}
            seekAndResume={seekAndResume}
            resumePlayback={resumePlayback}
            VIDEO_PROGRESS_FOCUSKEY={VIDEO_PROGRESS_FOCUSKEY}
            isThumbnailStripVisibleRef = {isThumbnailStripVisibleRef}
          />
        )}

        <VideoProgressBar
          videoRef={videoRef}
          virtualSeekTimeRef={virtualSeekTimeRef}
          focusKey={VIDEO_PROGRESS_FOCUSKEY}
          setIsSeeking={setIsSeeking}
          thumbnailStripFocusKey={THUMBNAIL_STRIP_FOCUSKEY}
          isStripFocusable={thumbnailBaseUrl != null}
          togglePlayPause={togglePlayPause}
          lastProgressBarKeyPressedRef={lastProgressBarKeyPressedRef}
          pauseAndStopLoad={pauseAndStopLoad}
          seekAndResume={seekAndResume}
        />
      </div>
    </FocusContext.Provider>
  );
});

export default VirtualThumbnailStripWithSeekBar;