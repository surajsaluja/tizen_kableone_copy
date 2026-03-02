// BannerContainer.tsx
import { useContext, useEffect, useCallback } from "react";
import { FocusContext, useFocusable } from "@noriginmedia/norigin-spatial-navigation";

import { BannerView } from "./BannerView";
import {
  BannerDataContext,
  FocusedAssetUpdateContext
} from "../../../Context/movieBannerContext"
import './index.css'
import BannerInfo from "./BannerInfo";
import { useBannerCarousel } from "./Hooks/useBannerCarousel";
import { useUserContext } from "../../../Context/userContext";
import { getCategoryIdByCategoryName, showModal } from "../../../Utils";
import { useNavigate } from "react-router-dom";
import { getFreeLiveTvTokenizedUrl } from "./Hooks/useBannerPlayback";
import { resetStore_LiveTv_DailyLimit, DAILY_LIMIT_LIVE_TV_UNSUB_USER_MS } from "../../../Utils/liveTvDailyLimit";
import { BANNER_AUTO_CHANGE_TIME_MS, MESSAGE_TYPE } from "../../../Constants";

export const BANNER_TYPE = {
  IMAGE: "IMAGE",
  VOD: "VOD",
  LIVE_TV: "LiveTV",
  ASSET_TRIALER: "ASSET_TRAILER",
  ASSET_IMAGE: "ASSET_IMAGE",
  DO_NOTHING: "DoNothing"
};

export const AUTO_PLAY_MS = BANNER_AUTO_CHANGE_TIME_MS;

export default function BannerContainer() {
  // Contexts and Hooks
  const updateFocusedAssetContextValue = useContext(FocusedAssetUpdateContext);
  const { activeBanner, next, previous, index, total } = useBannerCarousel(); // SINGLE instance here
  const { userObjectId, isLoggedIn, isUserSubscribed } = useUserContext();
  const navigate = useNavigate();

// Handlers for Spatial Navigation

   const handleArrowPress = useCallback((direction) => {
    if (direction === "right") next();
    else if (direction === "left") {
      if (index === 0) return true;
      previous();
      return false;
    }
    return true;
  }, [index, next, previous]);

  const handleEnterPress = useCallback(() => {
    onActiveBannerEnterPress(activeBanner);
  }, [activeBanner]);

  const handleFocus = useCallback(() => {
    updateFocusedAssetContextValue(null, true);
  }, [updateFocusedAssetContextValue]);

  const redirectToLogin = () =>
    navigate("/login", { state: { from: "/" } });

  async function onActiveBannerEnterPress(banner) {

    if(banner?.bannerType === BANNER_TYPE.DO_NOTHING) {
      return;
    }

    if (isLoggedIn) {
      if (banner?.bannerType === BANNER_TYPE.LIVE_TV) {
        if (!isUserSubscribed) {
          const watchTime = resetStore_LiveTv_DailyLimit();
          if (watchTime >= DAILY_LIMIT_LIVE_TV_UNSUB_USER_MS) {
            showModal("Warning", "You have exceeded your daily watch time limit.", [],
              true,
              true,
              MESSAGE_TYPE.ERROR_NOT_SUBSCRIBED,
              false,
              true,
            );
            return;
          }
        }
        const res = await getFreeLiveTvTokenizedUrl(banner.title);
        navigate('/livetvplayer', {
          state: {
            src: res,
            title: banner.mediaTitle,
            channelId: banner.mediaID,
            isFromBanner: true
          }
        });
      } else if (banner.bannerType !== BANNER_TYPE.LIVE_TV) {
        const categoryId = getCategoryIdByCategoryName(banner.subCategory);
        navigate(`/detail/${categoryId}/${banner.mediaID}/0/1`);
      }

    } else {
      showModal("Login", "You are not logged in !!", [
        { label: "Login", action: redirectToLogin, className: "primary" }
      ]);
    }
  }

  // Spatial Navigation

  const { ref, focusKey, focused } = useFocusable({
    onFocus: handleFocus,
    onArrowPress: handleArrowPress,
    onEnterPress: handleEnterPress,
    focusKey: "HOME_BANNER"
  });

 
// Render
  if (!activeBanner) return null;

  return (
    <FocusContext.Provider value={focusKey}>
      <div ref={ref} className="banner-container" style={{ borderColor: focused ? 'white' : 'transparent' }}>
        <BannerInfo activeBanner={activeBanner} />
        <BannerView activeBanner={activeBanner} index={index} total={total} />
      </div>
    </FocusContext.Provider>
  );
}