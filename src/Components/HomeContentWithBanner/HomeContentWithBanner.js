    import LoadingSkeleton from "../Common/MovieHomeSkeleton/LoadingSkeleton";
    import { useContentWithBanner } from "./Hooks";
    import { FocusContext } from '@noriginmedia/norigin-spatial-navigation';
    import Banner from "../Banner/MovieBanner";
    import Content from "../HomePageContent/Content";
import { IsFocusedAssetEmptyContext, useMovieBannerContext } from "../../Context/movieBannerContext";
import { useContext, useEffect } from "react";
import BannerContainer from "../Banner/MovieBanner_New/BannerContainer";

    const HomeContentWithBanner = ({focusKey}) =>{
    
      const {
        ref,
        currentFocusKey,
        hasFocusedChild,
        handleAssetFocus,
        // focusedAssetData,
        data,
        setData,
        isLoading,
        setIsLoading,
        banners,
        loadMoreRows,
        onAssetPress,
        isBannerLoadedRef,
        categoryState,
        hasMoreRows
      } = useContentWithBanner(5,focusKey);
  

      // const isFocusedAssetEmpty = useContext(IsFocusedAssetEmptyContext);
  
      if(isLoading || data.length == 0)
      {
        return (
          <LoadingSkeleton />
        )
      }

      return (
      <FocusContext.Provider value={currentFocusKey} key={categoryState}>
      <div ref = {ref} className="content-with-banner" style={{position:'absolute', width: '95vw', height: '100%'}}>

        {/* <Banner focusKey={'BANNER_FOCUS_KEY'} isBannerLoadedRef={isBannerLoadedRef} /> */}
        <BannerContainer />
        <div className="assetContent" style={{position: 'absolute', height:  `45vh`, bottom: 0, width: '100%', transition: 'all 0.3s ease'}}>
        <Content 
          data={data} 
          setData={setData} 
          isLoading={isLoading} 
          setIsLoading={setIsLoading}
          loadMoreRows={loadMoreRows}
          handleAssetFocus = {handleAssetFocus} 
          onAssetPress={onAssetPress}
          focusKey={'PLAYLIST_DATA_CONTENT_WITH_BANNER'}
          isPagination = {true}
          hasMoreRows = {hasMoreRows}
          changeBanner = {true}
          />
        </div>
        </div>
        </FocusContext.Provider>)
    }

    export default HomeContentWithBanner
