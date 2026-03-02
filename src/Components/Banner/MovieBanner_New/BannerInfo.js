import { BANNER_TYPE } from "./BannerContainer";

export default function BannerInfo({ activeBanner }) {

  let title = null;
  let description = null;
  let webSeriesEpisodeName = null;

  if(!activeBanner){
    return null;
  }

  if(activeBanner.bannerType === BANNER_TYPE.ASSET_TRIALER || activeBanner.bannerType === BANNER_TYPE.ASSET_IMAGE){
      title = activeBanner.title;
      description = activeBanner.description;
      webSeriesEpisodeName = activeBanner.webSeriesEpisodeName;
  }else if(activeBanner.bannerType === BANNER_TYPE.LIVE_TV){
      title = activeBanner.mediaTitle;
      description = null;
  }else {
    title = activeBanner.title;
    description = activeBanner.shortDescription;
  }
  return (
    <div className='banner-detail'>
      {title && <h2 className='banner-title'>{title}</h2>}
      {webSeriesEpisodeName && <h3 className="banner-episode-name">{webSeriesEpisodeName}</h3>}
      {description && <p className='banner-description'>{description}</p>}
    </div>
  )
}