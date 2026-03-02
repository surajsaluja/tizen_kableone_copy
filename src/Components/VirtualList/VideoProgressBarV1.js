import { useState, useEffect, useRef } from "react";
import {
  setFocus,
  useFocusable,
} from "@noriginmedia/norigin-spatial-navigation";
import "./virtualList.css";

const VideoProgressBar = ({
  videoRef,
  virtualSeekTimeRef,
  isFocusable = true,
  isStripFocusable,
  focusKey,
  handleThumbnialStripVisibility,
  thumbnailStripFocusKey,
  togglePlayPause,
  setIsSeeking,
  lastProgressBarKeyPressedRef,
    pauseAndStopLoad,
  resumePlayback,
  seekAndResume,
}) => {
  const [progress, setProgress] = useState(0);
  const [displayTime, setDisplayTime] = useState(0);

  const SEEK_INTERVAL = 5;
  const COMMIT_DELAY = 700;
  const MAX_SEEK_CAP = 30;

  const commitTimerRef = useRef(null);
  const isCommittingRef = useRef(false);
  const pressCountRef = useRef(0);
  const isSeekingRef = useRef(false);
  const hlsLoadAbortControllerRef = useRef(null);

  // ✅ New ref to store last safe seek target
  const lastSeekTargetRef = useRef(null);

  const { ref, focused } = useFocusable({
    focusKey,
    focusable: isFocusable,
    onArrowPress: (direction) => {
      if (direction === "left" || direction === "right") {
        if (isStripFocusable) {
          setFocus(thumbnailStripFocusKey);
          handleThumbnialStripVisibility(true);
        } else {
          const now = Date.now();
          if (now - lastProgressBarKeyPressedRef.current >= 500) {
            lastProgressBarKeyPressedRef.current = now;
            pressCountRef.current = Math.min(
              MAX_SEEK_CAP,
              pressCountRef.current + SEEK_INTERVAL
            );
          }
          previewSeek(direction);
        }
      } else if (direction === "up" || direction === "down") {
        if (commitTimerRef.current) {
          clearTimeout(commitTimerRef.current);
          commitTimerRef.current = null;
        }
        commitSeek();
      }
    },
    onEnterPress: () => {
      togglePlayPause();
    },
    onFocus: () => {
    //   handleThumbnialStripVisibility(false);
    },
  });

  const updateProgress = () => {
    const video = videoRef.current;
    if (!video) return;

    // Only update progress if not actively seeking
    if (!isSeekingRef.current) {
      const virtualTime = virtualSeekTimeRef.current;
      const duration = video.duration || 1;
      const progressTime = virtualTime != null ? virtualTime : video.currentTime;

      setProgress((progressTime / duration) * 100);
      setDisplayTime(video.currentTime);
    }
  };

  // ✅ Cancel any ongoing HLS load operations
  const cancelPendingHlsLoad = () => {
    if (hlsLoadAbortControllerRef.current) {
      hlsLoadAbortControllerRef.current.abort();
      hlsLoadAbortControllerRef.current = null;
    }
  };

  // ✅ Cancel video playback during seeking
  const cancelVideoPlayback = async () => {
    const video = videoRef.current;
    if (!video) return;

    try {
      // Pause the video immediately
      if (!video.paused) {
        video.pause();
      }
      
      // Cancel any pending HLS operations
      cancelPendingHlsLoad();
    } catch (error) {
      console.warn("Error cancelling video playback:", error);
    }
  };

const previewSeek = async (dir) => {
  const video = videoRef.current;
  if (!video || !focused) return;

  const currentVirtual = virtualSeekTimeRef.current ?? video.currentTime;
  const delta = dir === "left" ? -pressCountRef.current : pressCountRef.current;
  const newTime = Math.max(0, Math.min(video.duration, currentVirtual + delta));

  if (!isSeekingRef.current) {
    await setIsSeeking(true);
    // await handleSetIsPlaying(false);

    // Use parent's pause function
    if (pauseAndStopLoad) {
      pauseAndStopLoad();
    }
  }

  virtualSeekTimeRef.current = newTime;
  lastSeekTargetRef.current = newTime; // ✅ safe copy
  isSeekingRef.current = true;

  setProgress((newTime / (video.duration || 1)) * 100);
  setDisplayTime(newTime);

  if (commitTimerRef.current) {
    clearTimeout(commitTimerRef.current);
    commitTimerRef.current = null;
  }

  commitTimerRef.current = setTimeout(() => {
    commitSeek();
  }, COMMIT_DELAY);
};


const commitSeek = async () => {
  if (isCommittingRef.current) return;
  isCommittingRef.current = true;

  pressCountRef.current = 0;
  const video = videoRef.current;
  const targetTime = lastSeekTargetRef.current;

  if (!video || targetTime == null) {
    isCommittingRef.current = false;
    isSeekingRef.current = false;
    return;
  }

  try {
    isSeekingRef.current = true;

    // Use parent's seek function
    if (seekAndResume) {
      seekAndResume(targetTime);
    }

    // Reset seeking state after short delay
    setTimeout(() => {
      isSeekingRef.current = false;
      setIsSeeking(false);
    }, 100);

  } catch (err) {
    console.error("commitSeek error:", err);
    isSeekingRef.current = false;
    setIsSeeking(false);
  }

  virtualSeekTimeRef.current = null;
  lastSeekTargetRef.current = null;
  commitTimerRef.current = null;
  isCommittingRef.current = false;
};


  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cancelPendingHlsLoad();
      if (commitTimerRef.current) {
        clearTimeout(commitTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const interval = setInterval(updateProgress,500);

    video.addEventListener("timeupdate", updateProgress);

    return () => {
      clearInterval(interval);
      video.removeEventListener("timeupdate", updateProgress);
    };
  }, [videoRef, virtualSeekTimeRef]);

  const formatTime = (seconds) => {
    if (!seconds || isNaN(seconds)) return "00:00:00";
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    return [hrs, mins, secs]
      .map((unit) => String(unit).padStart(2, "0"))
      .join(":");
  };

  return (
    <div ref={ref} className="seekbar-wrapper">
      <span className="time">
        {formatTime(virtualSeekTimeRef.current ?? displayTime)}
      </span>
      <div className="seekbar-container">
        <div className="progress" style={{ width: `${progress}%` }} />
        {focused && (
          <div
            className={`progress-circle ${focused ? "focused" : ""}`}
            style={{ left: `${progress}%` }}
          />
        )}
      </div>
      <span className="time">
        {videoRef.current && !isNaN(videoRef.current.duration)
          ? formatTime(videoRef.current.duration)
          : "00:00:00"}
      </span>
    </div>
  );
};

export default VideoProgressBar;