import { useEffect, useState, useCallback, useRef } from "react";
import { fetchAppFeatures } from "../../../Service/AuthService";
import { useFocusable, setFocus } from "@noriginmedia/norigin-spatial-navigation";
// import * as MdIcons from "react-icons/md";
import * as icons from "./../../../assets/icons"
// import { RiMovie2Line, RiMovie2Fill } from "react-icons/ri";
import { useNavigate } from "react-router-dom";
import { CACHE_KEYS, getCache } from "../../../Utils/DataCache";
  const menu = [
    {
      id: 'HOME',
      text: "HOME",
      iconOutline: "MdHomeUnfilled",
      iconFill: "MdHomeFilled",
      permission: "isVODEnabled",
      redirect: "/home",
      categoryId: 5,
    },
    {
      id: 'MOVIES',
      text: "MOVIES",
      iconOutline: "RiMovieUnfilled",
      iconFill: "RiMovieFilled",
      permission: "isVODEnabled",
      redirect: "/movies",
      categoryId: 1,
    },
    {
      id: 'WEB_SERIES',
      text: "TV SHOWS",
      iconOutline: "MdWebstoriesUnfilled",
      iconFill: "MdWebstoriesFilled",
      permission: "isWebseriesEnabled",
      redirect: "/webseries",
      categoryId: 2,
    },
    {
      id: 'LIVE_TV',
      text: "LIVE TV",
      iconOutline: "IoTvUnfilled",
      iconFill: "IoTvFilled",
      permission: "isTVEnabled",
      redirect: "/liveTV",
      categoryId: 3,
    },
    {
      id: 'RADIO',
      text: "RADIO",
      iconOutline: "MdRadioUnfilled",
      iconFill: "MdRadioFilled",
      permission: "isRadioEnabled",
      redirect: "/radio",
      categoryId: 4,
    },
    {
      id: 'SEARCH',
      text: "SEARCH",
      iconOutline: "IoSearchUnfilled",
      iconFill: "IoSearchFilled",
      permission: "isVODEnabled",
      redirect: "/search",
      categoryId: 6,
    },
    {
      id: 'FAVOURITE',
      text: "FAVOURITES",
      iconOutline: "IoHeartUnfilled",
      iconFill: "IoHeartFilled",
      permission: "isVODEnabled",
      redirect: "/wishlist",
      categoryId: 7,
    },
    {
      id: 'PROFILE',
      text: "PROFILE",
      iconOutline: "MdPersonUnfilled",
      iconFill: "MdPersonFilled",
      permission: "isVODEnabled",
      redirect: "/profile",
      categoryId: 8,
    },
  ];

const useMenu = (activeTabId, focusKey) => {
  const [menuItems, setMenuItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedMenu, setSelectedMenu] = useState(1);
  const [menuFocusMap, setMenuFocusMap] = useState({});
  const navigate = useNavigate();


  const {
    ref,
    focusKey: currentFocusKey,
    hasFocusedChild,
    focusSelf,
  } = useFocusable({
    focusable: true,
    trackChildren: true,
    focusKey,
    saveLastFocusedChild: true,
  });

  const menuScrollingRef = useRef(null);

  const onMenuFocus = useCallback(
    ({ y }) => {
      menuScrollingRef.current.scrollTo({
        top: y - 20,
        behavior: "smooth",
      });
    },
    [menuScrollingRef]
  );

  const onMenuEnterPress = useCallback(
    (item) => {
      setSelectedMenu(item.id);
      navigate(item.redirect,{replace: true});
    },
    [selectedMenu]
  );

  const getAppFeatures = async () => {
    try {
      let features = {};
      const cached = getCache(CACHE_KEYS.MENU.MENU_DATA);
      if (cached) {
        features = cached;
      } else {
        const response = await fetchAppFeatures();
        if (response?.isSuccess && response?.data) {
          features = response.data;
        }
      }
      const filteredMenu = menu.filter((item) => features[item.permission]);
      setMenuItems(filteredMenu);
    } catch (error) {
      console.error("Failed to fetch app features:", error);
    } finally {
      setLoading(false);
    }
  };

  const getIconComponent = (item) => {
    const IconKey = item.id == selectedMenu ? item.iconFill : item.iconOutline;
    const IconComp = icons[IconKey];
    return IconComp ? <IconComp style={{width:'1em'}} /> : null;
  };

  useEffect(() => {
    const selectedMenuItem = menu.find(
      (item) => item.categoryId == activeTabId
    );
    if (selectedMenuItem) {
      setSelectedMenu(selectedMenuItem.id);
    }
  }, [activeTabId]);

  useEffect(() => {
    getAppFeatures();
  }, []);

  useEffect(() => {
        const newFocusMap = {};
        menu.forEach((item) => {
            newFocusMap[item.id] = `MENU_ITEM_${item.id}`;
        });
        setMenuFocusMap(newFocusMap);
    }, []);

//     useEffect(() => {
//   if (!loading && menuFocusMap[selectedMenu] && hasFocusedChild) {
//     setFocus(menuFocusMap[selectedMenu]);
//   }
// }, [loading, selectedMenu, menuFocusMap, hasFocusedChild]);

  return {
    menuItems,
    loading,
    focusSelf,
    selectedMenu,
    onMenuEnterPress,
    ref,
    currentFocusKey,
    hasFocusedChild,
    menuScrollingRef,
    onMenuFocus,
    getIconComponent,
    menuFocusMap,
    setMenuFocusMap
  };
};

export default useMenu;
