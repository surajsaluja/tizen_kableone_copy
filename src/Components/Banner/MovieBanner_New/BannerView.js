import { useContext, useEffect, useMemo } from "react";
import { FocusedAssetDataContext } from "../../../Context/movieBannerContext";
import { useBannerCarousel } from "./Hooks/useBannerCarousel";
import { useBannerPlayback } from "./Hooks/useBannerPlayback";
import { BANNER_TYPE } from "./BannerContainer";
import BannerDots from "./BannerDots";

export function mapAssetToBanner(asset) {
  return {
    id: asset.mediaID,
    bannerType: asset.trailerUrl
      ? BANNER_TYPE.ASSET_TRIALER
      : BANNER_TYPE.ASSET_IMAGE,

    title: asset?.playListId == 0
        ? asset.title
        : asset.categoryID == 2
        ? asset.webSeriesName
        : asset.title,

    webSeriesEpisodeName:
      asset?.categoryID == 2 &&
      asset?.webSeriesName &&
      asset?.openWebSeries == false
        ? asset?.title
        : null,

    description: asset.shortDescription,
    image: asset.fullPageBanner,

    trailerUrl: asset.trailerUrl,
    liveTvUrl: asset.liveTvUrl
  };
}

export function BannerView({
  activeBanner,
  index,
  total
}) {
    const { videoRef, isPlaying } = useBannerPlayback(activeBanner);

  return (
    <div className="banner-root">
      <div className="banner-video-container">
        {activeBanner.type !== BANNER_TYPE.IMAGE && (
          <video
            ref={videoRef}
            className="banner-vid-w-70"
            style={{ visibility: isPlaying ? "visible" : "hidden" }}
          />
        )}
        {!isPlaying && (
          <img
            src={activeBanner.mobileThumbnail || activeBanner.image}
            className="banner-image"
            alt={activeBanner.title}
            loading="lazy"
          />
        )}
        <div className="banner-gradient-top" />
      </div>
      {activeBanner.bannerType != BANNER_TYPE.ASSET_IMAGE 
      && activeBanner.bannerType != BANNER_TYPE.ASSET_TRIALER 
      && (
      <BannerDots
        index={index}
        total={total}
        paused={!isPlaying}
      />)}
      </div>
  );
}
