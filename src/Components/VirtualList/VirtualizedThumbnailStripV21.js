import React, { useRef, useCallback, useEffect, useState, memo, use, useContext } from "react";
import { FixedSizeList as List } from "react-window";
import {
  useFocusable,
  setFocus,
  FocusContext,
} from "@noriginmedia/norigin-spatial-navigation";
import throttle from "lodash/throttle";
import "./virtualList.css";
import { ThumbnialStripGetValueContext } from "../../Context/thumbnailStripContext";

const THUMBNAIL_WIDTH = 400;
const THUMBNAIL_HEIGHT = 200;
const THUMBNAIL_GAP = 50;
const ITEM_SIZE = THUMBNAIL_WIDTH + THUMBNAIL_GAP;
const OVERSCAN_COUNT = 3;
const THUMBNAIL_INTERVAL = 10;
const MAX_CACHE_SIZE = 20;
const PRELOAD_FWD_WINDOW = 3;
const PRELOAD_BACK_WINDOW = 3;

// --- Image Cache --- //
const imageCache = new Map();
let currentBaseUrl = null;

const clearCacheOnBaseUrlChange = (newBaseUrl) => {
  if (newBaseUrl === currentBaseUrl) return;
  imageCache.clear();
  currentBaseUrl = newBaseUrl;
};

const enforceCacheLimit = () => {
  while (imageCache.size > MAX_CACHE_SIZE) {
    const oldestKey = imageCache.keys().next().value;
    imageCache.delete(oldestKey);
  }
};

const getThumbnailUrl = (baseUrl, index) =>
  index < 0
    ? null
    : `${baseUrl}thumbnail${String(index + 1).padStart(9, "0")}.jpg`;

const preloadImage = (url) => {
  if (!url || imageCache.has(url)) return;
  const img = new Image();
  img.src = url;
  img.onload = () => {
    imageCache.set(url, url);
    enforceCacheLimit();
  };
  img.onerror = () => {
    imageCache.set(url, null);
    enforceCacheLimit();
  };
};

const preloadImageRange = (baseUrl, centerIndex, totalThumbnails) => {
  const start = Math.max(0, centerIndex - PRELOAD_BACK_WINDOW);
  const stop = Math.min(totalThumbnails - 1, centerIndex + PRELOAD_FWD_WINDOW);
  for (let i = start; i <= stop; i++) preloadImage(getThumbnailUrl(baseUrl, i));
};

const throttledPreload = throttle(preloadImageRange, 300);

const ThumbnailItem = memo(
  ({
    index,
    parentFocusKey,
    scrollToCenter,
    baseUrl,
    onFocus,
    onEnterPress,
    lastNavTimeRef,
    onThumbnailStripClose,
    isFocusable,
     totalThumbnails
  }) => {
    const url = index > 0 && index <= totalThumbnails ? getThumbnailUrl(baseUrl, index) : null;
    const [loaded, setLoaded] = useState(!!imageCache.get(url));

    const formatTime = useCallback((seconds) => {
      seconds = Math.floor(seconds);
      const hrs = Math.floor(seconds / 3600);
      const mins = Math.floor((seconds % 3600) / 60);
      const secs = seconds % 60;
      return hrs > 0
        ? `${hrs}:${mins.toString().padStart(2, "0")}:${secs
          .toString()
          .padStart(2, "0")}`
        : `${mins}:${secs.toString().padStart(2, "0")}`;
    }, []);

    const { ref, focused } = useFocusable({
      focusKey: `THUMB_${index}`,
      saveLastFocusedChild: false,
      trackChildren: false,
      focusable: isFocusable,
      //   parentFocusKey,
      onEnterPress: () => {
        onEnterPress(index);
      },
      onFocus: () => {
        scrollToCenter(index);
        // debugger;
        onFocus(index); // Pass the time to the parent
      },
      onArrowPress: (direction, keyPressDetails) => {
        if (!focused) return false;
        if (direction === "left" || direction === "right") {
          const now = Date.now();
          if (now - lastNavTimeRef.current < 50) {
            return false; // prevent focus move
          }

          lastNavTimeRef.current = now;
          return true; // allow move
        }
        if (direction == "up") {
          onThumbnailStripClose();
          return;
        }
        return false;
      },
    });

useEffect(() => {
      if (!loaded && url && index < totalThumbnails && index > 0) {
        preloadImage(url);
        setLoaded(true);
      }
    }, [url, loaded, totalThumbnails]);

      if (index < 0 || index >= totalThumbnails) {
      return; // Don't render if index is out of bounds
    }

    return (
      <div
        ref={ref}
        style={{
          width: THUMBNAIL_WIDTH,
          // height: THUMBNAIL_HEIGHT + 30,
          marginRight: THUMBNAIL_GAP,
          padding: "5px",
        }}
      >
        <div
          className={`thumbnail ${focused ? "focused" : ""}`}
        //transition={{ type: "spring", stiffness: 300 }}
        >
          {loaded ? (
            <img
              src={url}
              alt={`Thumb ${index}`}
              style={{ width: "100%", height: "100%", display: "block" }}
            />
          ) : (
            <div className="thumbnail-placeholder" />
          )}
          <div className="thumbnail-time-label">
            {formatTime(index * THUMBNAIL_INTERVAL)}
          </div>
        </div>
      </div>
    );
  }
);

const VirtualizedThumbnailStrip = ({
  videoRef,
  thumbnailBaseUrl,
  virtualSeekTimeRef,
  focusKey,
  setIsSeeking,
  onThumbnailStripClose,
  pauseAndStopLoad,
  resumePlayback,
  seekAndResume,
  VIDEO_PROGRESS_FOCUSKEY,
  isThumbnailStripVisibleRef
}) => {
  const [viewportWidth, setViewportWidth] = useState(1000);
  const [isStripVisible, setIsStripVisible] = useState(false);
  const listRef = useRef();
  const lastIndexRef = useRef(null);
  const lastNavTimeRef = useRef(0); // for referencing the time between button press when hold
  const SCROLL_TROTTLE_TIME = 200;
  const isSeekingRef = useRef(false);
  const seekTargetRef = useRef(null);
   const totalThumbnailsCountRef = useRef(0);
  const isThumbnailStripVisible = useContext(ThumbnialStripGetValueContext);

  const { ref, focusKey: currentFocusKey } = useFocusable({
    focusKey,
    trackChildren: true,
    focusable: thumbnailBaseUrl && isThumbnailStripVisible,
    saveLastFocusedChild: false,
  });

  useEffect(() => {
    if (isThumbnailStripVisible === true) {
      requestAnimationFrame(() => {
        const currentIndex = getCurrentThumbnailIndex();
        if (currentIndex !== undefined && currentIndex !== null) {
          scrollToCenter(currentIndex);
          setIsSeeking(true);
          pauseAndStopLoad();
          setTimeout(() => {
            setFocus(`THUMB_${currentIndex}`);
            isThumbnailStripVisibleRef.current = true;
            setIsStripVisible(true);
          }, 50);
        }
      });
    } else if (isThumbnailStripVisible === false && isStripVisible) {
       isThumbnailStripVisibleRef.current = false;
        setFocus(VIDEO_PROGRESS_FOCUSKEY);
        setIsSeeking(false);
       if(seekTargetRef.current !== null){
        seekAndResume(seekTargetRef.current);
       }else{
        resumePlayback();
       }
        setIsStripVisible(false);
        virtualSeekTimeRef.current = null;
      }
      // virtualSeekTimeRef.current = videoRef.current.currentTime;
  }, [isThumbnailStripVisible]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleLoadedMetadata = () => {
      throttledPreload.cancel();
      const duration = video.duration;
      if (duration && !isNaN(duration)) {
        const total = Math.floor(duration / THUMBNAIL_INTERVAL);
         totalThumbnailsCountRef.current = total;
      }
      clearCacheOnBaseUrlChange(thumbnailBaseUrl);
     if (totalThumbnailsCountRef.current > 0) {
      throttledPreload(thumbnailBaseUrl, 0, 10);
    }
    };

    const handleTimeUpdate = () => {
      if (!videoRef?.current || videoRef.current.paused) return;

      const currentIndex = Math.floor(
        videoRef.current.currentTime / THUMBNAIL_INTERVAL
      );

      if (lastIndexRef.current !== currentIndex) {
        lastIndexRef.current = currentIndex;
        scrollToCenter(currentIndex);
      }
    };

    if (video.readyState >= 1) {
      handleLoadedMetadata();
      handleTimeUpdate(); // scroll initially
    } else {
      video.addEventListener("loadedmetadata", handleLoadedMetadata);
    }

    video.addEventListener("timeupdate", handleTimeUpdate);

    return () => {
      video.removeEventListener("loadedmetadata", handleLoadedMetadata);
      video.removeEventListener("timeupdate", handleTimeUpdate);
    };
  }, [videoRef]);

  const getCurrentThumbnailIndex = () => {
    if (videoRef?.current) {
      const currentTime = videoRef.current?.currentTime || 0;
      return Math.floor(currentTime / THUMBNAIL_INTERVAL);
    }
  };

  useEffect(() => {
    if (!thumbnailBaseUrl || !videoRef.current) return;

    const handleResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const scrollToCenter = useCallback(
    (index) => {
      listRef.current?.scrollToItem(index, "center");
      const preloadStart = Math.max(0, index - 30);
      const preloadEnd = Math.min(totalThumbnailsCountRef.current - 1, index + 30);
      throttledPreload(thumbnailBaseUrl, preloadStart, preloadEnd);
    },
    [thumbnailBaseUrl]
  );

  const onThumbnailFocus = useCallback(
    async (index) => {
      const targetTime = index * THUMBNAIL_INTERVAL;
      virtualSeekTimeRef.current = targetTime;
      isSeekingRef.current = true;
    },
    [videoRef]
  );

  const onThumbnailEnterHandler = async (index) => {
    const video = videoRef?.current;
    if (video) {
      try {
        const targetTime = index * THUMBNAIL_INTERVAL;
        seekTargetRef.current = targetTime;
        onThumbnailStripClose();
        // seekAndResume(targetTime); // from parent
        // onThumbnailStripClose(false); // close the strip but don't resume playback here as seekAndResume does it
      } catch { }
    }
  };

  const renderItem = useCallback(
    ({ index, style }) => (
      <div style={style} key={index}>
        <ThumbnailItem
          index={index < totalThumbnailsCountRef.current ? index : totalThumbnailsCountRef.current}
          parentFocusKey={currentFocusKey}
          scrollToCenter={scrollToCenter}
          baseUrl={thumbnailBaseUrl}
          onFocus={onThumbnailFocus}
          onEnterPress={onThumbnailEnterHandler}
          lastNavTimeRef={lastNavTimeRef}
          onThumbnailStripClose={onThumbnailStripClose}
          isFocusable={isThumbnailStripVisible}
          totalThumbnails = {totalThumbnailsCountRef.current}
        />
      </div>
    ),
    [
      currentFocusKey,
      scrollToCenter,
      thumbnailBaseUrl,
      onThumbnailFocus,
      onThumbnailEnterHandler,
    ]
  );

  return (
    <FocusContext.Provider value={currentFocusKey}>
      <div
        ref={ref}
        className="thumbnail-strip-container"
        style={{
          opacity: isStripVisible ? 1 : 0,
        }}
      >
        {totalThumbnailsCountRef.current > 0 && (
          <List
           key={`${thumbnailBaseUrl}-${totalThumbnailsCountRef.current}`}
            ref={listRef}
            height={THUMBNAIL_HEIGHT + 40}
            width={window.innerWidth}
            itemCount={totalThumbnailsCountRef.current}
            itemSize={ITEM_SIZE}
            layout="horizontal"
            overscanCount={OVERSCAN_COUNT}
          >
            {renderItem}
          </List>
        )}
      </div>
    </FocusContext.Provider>
  );
};

export default VirtualizedThumbnailStrip;
