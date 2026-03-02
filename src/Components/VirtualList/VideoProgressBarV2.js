import { useEffect, useRef, useContext } from "react";
import { setFocus, useFocusable } from "@noriginmedia/norigin-spatial-navigation";
import "./virtualList.css";
import { ThumbnailStripUpdateValueContext } from "../../Context/thumbnailStripContext";

const SEEK_INTERVAL = 5;
const COMMIT_DELAY = 700;
const MAX_SEEK_CAP = 30;

const VideoProgressBar = ({
  videoRef,
  virtualSeekTimeRef,
  focusKey,
  setIsSeeking,
  thumbnailStripFocusKey,
  isStripFocusable,
  togglePlayPause,
  lastProgressBarKeyPressedRef,
  pauseAndStopLoad,
  seekAndResume,
}) => {
  const commitTimerRef = useRef(null);
  const isCommittingRef = useRef(false);
  const pressCountRef = useRef(0);
  const isSeekingRef = useRef(false);
  const lastSeekTargetRef = useRef(null);

  const progressRef = useRef(null);
  const progressCircleRef = useRef(null);
  const currentTimeRef = useRef(null);

  const updateIsThumbnailStripVisible = useContext(ThumbnailStripUpdateValueContext);

  // focusable setup
  const { ref, focused } = useFocusable({
    focusKey,
    onArrowPress: (direction) => {
      if (direction === "left" || direction === "right") {
        if (isStripFocusable) {
          updateIsThumbnailStripVisible(true);
          setFocus(thumbnailStripFocusKey);
          return;
        }

        const now = Date.now();
        if (now - lastProgressBarKeyPressedRef.current >= 500) {
          lastProgressBarKeyPressedRef.current = now;
          pressCountRef.current = Math.min(MAX_SEEK_CAP, pressCountRef.current + SEEK_INTERVAL);
        }
        previewSeek(direction);
      } else if (direction === "up" || direction === "down") {
        if (commitTimerRef.current) clearTimeout(commitTimerRef.current);
        commitSeek();
      }
    },
    onEnterPress: togglePlayPause,
  });

  // Imperative visual updates
  const updateProgress = () => {
    const video = videoRef.current;
    if (!video) return;

    const virtualTime = virtualSeekTimeRef.current ?? video.currentTime;
    const duration = video.duration || 1;
    const progressPct = (virtualTime / duration) * 100;

    // Update progress bar width and current time text directly
    if (progressRef.current) progressRef.current.style.width = `${progressPct}%`;
    if (progressCircleRef.current) progressCircleRef.current.style.left = `${progressPct}%`;
    if (currentTimeRef.current) currentTimeRef.current.textContent = formatTime(virtualTime);
  };

  const previewSeek = async (dir) => {
    const video = videoRef.current;
    if (!video || !focused) return;

    const currentVirtual = virtualSeekTimeRef.current ?? video.currentTime;
    const delta = dir === "left" ? -pressCountRef.current : pressCountRef.current;
    const newTime = Math.max(0, Math.min(video.duration, currentVirtual + delta));

    if (!isSeekingRef.current) {
      await setIsSeeking(true);
      pauseAndStopLoad?.();
    }

    virtualSeekTimeRef.current = newTime;
    lastSeekTargetRef.current = newTime;
    isSeekingRef.current = true;

    updateProgress();

    if (commitTimerRef.current) clearTimeout(commitTimerRef.current);
    commitTimerRef.current = setTimeout(commitSeek, COMMIT_DELAY);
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
      seekAndResume?.(targetTime);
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

  // Keep visual sync with movie playback
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const interval = setInterval(updateProgress, 500);
    video.addEventListener("timeupdate", updateProgress);

    return () => {
      clearInterval(interval);
      video.removeEventListener("timeupdate", updateProgress);
    };
  }, [videoRef]);

const formatTime = (seconds) => {
    if (!seconds || isNaN(seconds)) return "00:00:00";
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    return [hrs, mins, secs].map((u) => String(u).padStart(2, "0")).join(":");
  };
  return (
    <div ref={ref} className="seekbar-wrapper">
      <span ref={currentTimeRef} className="time">00:00:00</span>
      <div className="seekbar-container">
        <div ref={progressRef} className="progress" />
        {focused && (
          <div
            ref={progressCircleRef}
            className={`progress-circle ${focused ? "focused" : ""}`}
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