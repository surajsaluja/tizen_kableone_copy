import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { setFocus } from "@noriginmedia/norigin-spatial-navigation";
import { showModal, exitApplication } from "../../Utils";

import Menu_Home from "../Menu_Home";
import LiveTvHome from "../LiveTv/HomePage";
import SearchScreen from '../SearchScreen'

import './index.css';
import RadioHome from "../Radio/HomePage";
import WishlistHome from "../Wishlist/HomePage";
import ProfileHomePage from "../Profile";
import Error404 from "../Error404";
import HomeContentWithBanner from "../HomeContentWithBanner/HomeContentWithBanner";
import MovieContentWithBanner from "../HomeContentWithBanner/MovieContentWithBanner";
import WebSeriesContentWithBanner from "../HomeContentWithBanner/WebSeriesContentWithBanner";
import { SCREEN_KEYS } from "../../Utils/DataCache";

const MovieHomePage = () => {
  const { category } = useParams();

  // const [isSidebarOpen, setIsSideBarOpen] = useState(false);

  const categoryMap = {
    HOME: 5,
    MOVIES: 1,
    WEBSERIES: 2,
    LIVETV: 3,
    RADIO: 4,
    SEARCH: 6,
    WISHLIST: 7,
    PROFILE: 8,
  };

  const onBackPressHandler = () =>{
    showModal('Confirm Exit Application',
      'Are You Sure You Want To Exit The Application',
      [
        {label: 'Yes', action: exitApplication, className: 'primary'}
      ]
    )
  }

  const catId = category ? categoryMap[category.toUpperCase()] || 5 : 5;

  useEffect(() => {
    setFocus("Menu_Abc"); // Keep focus on menu after mount
  }, []);

  const renderContent = () => {
    if (category?.toUpperCase() === "HOME") {
      return <HomeContentWithBanner focusKey={SCREEN_KEYS.HOME.HOME_PAGE} />;
    }else if (category?.toUpperCase() === "MOVIES") {
      return <MovieContentWithBanner focusKey={SCREEN_KEYS.HOME.MOVIES_HOME_PAGE}/>
    }else if (category?.toUpperCase() === "WEBSERIES") {
      return <WebSeriesContentWithBanner focusKey={SCREEN_KEYS.HOME.WEBSERIES_HOME_PAGE}/>
    }else if (category?.toUpperCase() === "SEARCH") {
      return <SearchScreen focusKey={SCREEN_KEYS.HOME.SEARCH_HOME_PAGE}/>
    } else if (category?.toUpperCase() === "LIVETV") {
      return <LiveTvHome focusKey={SCREEN_KEYS.HOME.LIVE_TV_HOME_PAGE} />
    } else if (category?.toUpperCase() === "WISHLIST") {
      return <WishlistHome focusKey={SCREEN_KEYS.HOME.FAVORITES_HOME_PAGE} />;
    } else if (category?.toUpperCase() === "PROFILE") {
      return <ProfileHomePage focusKey={SCREEN_KEYS.HOME.PROFILE_HOME_PAGE} />
    } else if (category?.toUpperCase() === "RADIO") {
      return <RadioHome focusKey={SCREEN_KEYS.HOME.RADIO_HOME_PAGE}/>;
    }else {
      return <HomeContentWithBanner focusKey={SCREEN_KEYS.HOME.HOME_PAGE} />; // Default fallback
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "row", width: "100%", height: "100%", color: 'white' }}>
      <Menu_Home 
      activeTab={catId} 
      focusKey="Menu_Abc" />
      <div className={`content-area `}>
        {renderContent()}
      </div>
    </div>
  );
};

export default MovieHomePage;
