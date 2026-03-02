import { memo } from "react";
import FocusableButton from "../../Common/FocusableButton";
import { getEclipsedTrimmedText, isStringNullorEmpty } from "../../../Utils";
import { FocusContext } from "@noriginmedia/norigin-spatial-navigation";
import useBanner from "./Hooks/useBanner";
import "./index.css";
import { FaPlayFilled } from "../../../assets/icons";

const SHOW_DETAIL_BTN_FOCUS_KEY = "SHOW_DETAIL_BTN_FOCUS_KEY";
const WATCH_MOVIE_BANNER_BTN_FOCUS_KEY = "WATCH_MOVIE_BANNER_BTN_FOCUS_KEY";

const Banner = () => {
  const {
    showBanner,
    videoRef,
    showOverlay = true,
    watchMediaVOD,
    isVideoLoaded,
    handleImageLoaded,
    isImageLoaded,
    showMediaDetail,
    asset,
    isTransitioning,
    transitionClass,
    displayAsset,
    focusKey,
    ref,
    prevAsset,
    prevBanners,
    isLiveTvBannerAvailableRef,
    liveTvBannerObjRef,
    watchTimeRef,
    LIMIT_MS,
    fullPageBanner
  } = useBanner();

  const showBannerOnly = !asset && fullPageBanner;
  const currentAsset = isTransitioning ? prevAsset.current : displayAsset;
  const currentBanners = isTransitioning ? prevBanners.current : fullPageBanner;
  const isLiveTvAvailable = asset == null && isLiveTvBannerAvailableRef.current && liveTvBannerObjRef.current && watchTimeRef.current < LIMIT_MS;
  // console.log('isLiveTvAvailable',isLiveTvAvailable);
  // console.log('watchTimeRef',watchTimeRef.current);
  // console.log('watchTimeRef < LIMIT',watchTimeRef.current < LIMIT_MS);
  // console.log('SHOWBANNERONLE',showBannerOnly);

  if (!currentAsset && currentBanners.length === 0) return null;

  // -----------------------------------------------------
  // RENDER: Media (Video or Image)
  // -----------------------------------------------------
  const renderMedia = () => {

    if(isLiveTvAvailable){
      // Live TV banner
       return (
        <>
        {/* {console.log('live tv banner')} */}
          {!isVideoLoaded && (
             <img
          src={liveTvBannerObjRef.current.mobileThumbnail}
          className={`banner-video-w-70 ${transitionClass}`}
          onLoad={handleImageLoaded}
          style={{ opacity: isImageLoaded ? 1 : 0 }}
        />
          )}

          <video
            ref={videoRef}
            className={`banner-video-w-70 ${transitionClass}`}
            autoPlay={false}
            poster={liveTvBannerObjRef.current.mobileThumbnail}
            playsInline
            style={{
              opacity: isVideoLoaded ? 1 : 0,
              transition: "opacity 0.3s ease-in-out"
            }}
          />
        </>
      );
    }else if (showBannerOnly && fullPageBanner) {
      // console.log("showing banner only image",fullPageBanner);
      // Banner-only image
      return (
        <img
          src={fullPageBanner.mobileThumbnail || fullPageBanner.fullPageBanner}
          className={`banner-video-w-100 ${transitionClass}`}
          onLoad={handleImageLoaded}
          style={{ opacity: isImageLoaded ? 1 : 0 }}
        />
      );
    }

    // Trailer video
    if (currentAsset?.trailerUrl) {
      return (
        <>
          {!isVideoLoaded && (
            <img
              src={currentAsset.fullPageBanner}
              className={`banner-video-w-70 ${transitionClass}`}
              onLoad={handleImageLoaded}
              style={{ opacity: isImageLoaded ? 1 : 0 }}
            />
          )}

          <video
            ref={videoRef}
            className={`banner-video-w-70 ${transitionClass}`}
            autoPlay={false}
            poster={currentAsset.fullPageBanner}
            playsInline
            style={{
              opacity: isVideoLoaded ? 1 : 0,
              transition: "opacity 0.3s ease-in-out"
            }}
          />
        </>
      );
    }

    // Static image
    return (
      <img
        src={currentAsset?.fullPageBanner}
        className={`banner-video-w-70 ${transitionClass}`}
        onLoad={handleImageLoaded}
        style={{ opacity: isImageLoaded ? 1 : 0 }}
      />
    );
  };

  // -----------------------------------------------------
  // RENDER: Details section
  // -----------------------------------------------------
  const renderDetails = () => {
    let title = "";
    let episodeName = null;
    let shortDescription = "";
    let genre = "";

    if(isLiveTvAvailable) {
      // Live TV playing
      const lb = liveTvBannerObjRef.current;
      title = lb.mediaTitle;
      shortDescription = null;
    } else if (showBannerOnly) {
      // Banner-only
      const b = fullPageBanner;
      title = b.mediaTitle;
      shortDescription = b.shortDescription;
    } else if (displayAsset) {
      const a = displayAsset;

      title = a.playListId == 0
        ? a.title
        : a.categoryID == 2
        ? a.webSeriesName
        : a.title;

      episodeName =
        a.categoryID == 2 &&
        a.webSeriesName &&
        a.openWebSeries == false
          ? a.title
          : null;

      shortDescription = a.shortDescription;
      genre = a.genre;
    }

    return (
      <div className={`asset-info ${transitionClass}`}>
        <h1 className="asset-title" style={{marginTop: isLiveTvAvailable ? '15vh' : 0, marginLeft: isLiveTvAvailable ? '3vw' : 0}}>{title}</h1>

        {episodeName && (
          <p className="banner-episode-name">{episodeName}</p>
        )}

        {shortDescription && <p className="asset-description">
          {getEclipsedTrimmedText(shortDescription, 120)}
        </p>}

        <div
          className="asset-genres"
          style={{ bottom: displayAsset ? "0" : "22%" }}
        >
          {!isStringNullorEmpty(genre) &&
            genre.split(",").map((g, idx) => (
              <span key={idx} className="asset-genre">
                {g}
              </span>
            ))}
        </div>
      </div>
    );
  };

  // -----------------------------------------------------
  // RENDER: Buttons
  // -----------------------------------------------------
  const renderButtons = () => {
  const banner = fullPageBanner;
  // const buttonStyle = {
  //   visibility: asset == null ? 'visible' : 'hidden'
  // };
  return (
    <>
      {((banner && (banner.isPlayButton || banner.isWatchTrailerButton) && banner.bannerType != 'DoNothing') || isLiveTvAvailable) && <FocusableButton
        className="banner-play-btn"
        focusClass="play-btn-focus"
        icon={<FaPlayFilled />}
        text="Watch"
        focuskey={WATCH_MOVIE_BANNER_BTN_FOCUS_KEY}
        onEnterPress={() => watchMediaVOD(!banner.isPlayButton)}
        customStyles={{ display: (banner && (banner.isPlayButton || banner.isWatchTrailerButton) == true) || isLiveTvAvailable ? 'flex' : 'none' }}
      />}
      {((banner && banner.bannerType != 'DoNothing') || isLiveTvAvailable) && <FocusableButton
        className="banner-play-btn"
        focusClass="play-btn-focus"
        text={"More Details"}
        focuskey={SHOW_DETAIL_BTN_FOCUS_KEY}
        onEnterPress={showMediaDetail}
      />}
    </>
  );
  };

  // -----------------------------------------------------
  // COMPONENT RETURN
  // -----------------------------------------------------
  return (
    <FocusContext.Provider value={focusKey}>
      <div
        className="top-banner"
        style={{ height: asset == null && !isLiveTvAvailable ? "100vh" : "61vh" }}
      >
        <div className="banner-video-container">
          {renderMedia()}

          {showOverlay && (
            <div className="banner-overlay">
              <div
                className={`overlay ${
                  showBannerOnly && !isLiveTvAvailable
                    ? "banner-overlay-bottom-gradient"
                    : "overlay-ltr"
                }`}
              />
              {renderDetails()}
            </div>
          )}

          <div
            className="asset-buttons"
            ref={ref}
            style={{ visibility: asset == null ? "visible" : "hidden" }}
          >
            {renderButtons()}
          </div>
        </div>
      </div>
    </FocusContext.Provider>
  );
};

export default memo(Banner);
