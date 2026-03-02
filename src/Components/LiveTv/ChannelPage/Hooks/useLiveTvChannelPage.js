import { useFocusable } from '@noriginmedia/norigin-spatial-navigation'
import { convertUTCDateToLocalDate, getTodayMidnightDate, showModal, timeformat } from '../../../../Utils'
import { useContext, useEffect, useState } from 'react';
import { fetchAllLiveTvSchedule } from '../../../../Service/LiveTVService';
import { useNavigate, useLocation } from 'react-router-dom';
import { getTokenisedTvMedia } from '../../../../Utils/MediaDetails';
import { CACHE_KEYS, SCREEN_KEYS, setCache } from '../../../../Utils/DataCache';
import { useBackArrayContext } from '../../../../Context/backArrayContext';
import { updateScreenContext } from '../../../../Context/currentScreenContext';

const useLiveTvChannelPage = (focusKey,) => {

  const { ref, focusKey: currentFocusKey, focusSelf } = useFocusable({ focusKey });
  const { setBackArray, backHandlerClicked, currentArrayStack, setBackHandlerClicked, popBackArray } = useBackArrayContext();
  const [scheduledContentData, setScheduledContentData] = useState([]);
  const setCurrentScreen = useContext(updateScreenContext);

  const navigate = useNavigate();
  const location = useLocation();
  const channelData = location.state || {};

  const channelInfo = {
    channelImage: channelData.image,
    channelTitle: channelData.title,
    channelDescription: channelData.description,
    channelId: channelData.id,
    channelName: channelData.name,
    channelHandle: channelData.channelHandle
  };


  const getScheduledPrograms = (scheduledPrograms) => {

    const midnightDate = getTodayMidnightDate();
    const currentDate = new Date();
    const nextDay = new Date(midnightDate);
    nextDay.setDate(midnightDate.getDate() + 1);

    const todayItems = [];
    const nextDayItems = [];
    let i = 0;

    scheduledPrograms.forEach(item => {
      const fromDate = convertUTCDateToLocalDate(item.fromDate);
      const toDate = convertUTCDateToLocalDate(item.toDate);

      const isNowPlaying = currentDate >= fromDate && currentDate < toDate;
      const isUpcoming = fromDate > currentDate;

      if (isNowPlaying || isUpcoming) {
        const updatedItem = {
          ...item,
          fromDate,
          toDate,
          timeSlot: timeformat(fromDate),
          isNowPlaying,
          webThumbnail: item.url,
          category: "LiveTvSchedule",
          playListId: fromDate < midnightDate ? 1 : 2,
          mediaID: i++
        };

        if (fromDate < midnightDate) {
          todayItems.push(updatedItem);
        } else if (fromDate >= midnightDate && fromDate <= nextDay) {
          nextDayItems.push(updatedItem);
        }
      }
    });

    todayItems.sort((a, b) => new Date(a.fromDate) - new Date(b.fromDate));
    nextDayItems.sort((a, b) => new Date(a.fromDate) - new Date(b.fromDate));

    const result = [];

    if (todayItems.length > 0) {
      result.push({
        playListId: 1,
        playlistName: "Today",
        playlistItems: todayItems
      });
    }

    if (nextDayItems.length > 0) {
      result.push({
        playListId: 2,
        playlistName: "Tomorrow",
        playlistItems: nextDayItems
      });
    }

    return result;
  }

  useEffect(() => {
    setCache(CACHE_KEYS.CURRENT_SCREEN, SCREEN_KEYS.DETAILS.LIVE_TV_DETAIL_PAGE);
    setCurrentScreen(SCREEN_KEYS.DETAILS.LIVE_TV_DETAIL_PAGE);
    const loadProgrammesFromServer = async () => {
      const data = {
        "TvId": channelInfo.channelId,
        "FromDate": new Date(),
      }
      const response = await fetchAllLiveTvSchedule(data);
      setScheduledContentData(getScheduledPrograms(response.data));
    };

    loadProgrammesFromServer();
  }, []);

  useEffect(() => {
    setBackArray(SCREEN_KEYS.DETAILS.LIVE_TV_DETAIL_PAGE, true);
  }, []);

  useEffect(() => {
    if (backHandlerClicked && currentArrayStack.length > 0) {
      const backId = currentArrayStack[currentArrayStack.length - 1];

      if (backId === SCREEN_KEYS.DETAILS.LIVE_TV_DETAIL_PAGE) {
        navigate(-1);
        popBackArray();
        setBackHandlerClicked(false);
      }
    }
  }, [backHandlerClicked, currentArrayStack]);

  const onPlayLiveTvEnterPress = async () => {
    try {
      const response = await getTokenisedTvMedia(channelInfo.channelHandle);
      if (response && response.isSuccess) {
        navigate('/livetvplayer', {
          state: {
            src: response.data.tvUrl,
            title: channelInfo.channelName,
            channelId: channelInfo.channelId,
            isFromBanner: false
          }
        })
      } else {
        showModal('Warning', response.message,
          [],
        true,
      true,
    response.errorType);
      }
    } catch (error) {
      console.error('error playing Live Tv');
    }

  }


  return {
    scheduledContentData,
    currentFocusKey,
    ref,
    channelInfo,
    onPlayLiveTvEnterPress
  }

}

export default useLiveTvChannelPage;