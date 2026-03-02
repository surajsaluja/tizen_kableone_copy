import { useEffect, useState, useRef, useCallback, useContext } from 'react';
import './App.css';
import { init, setKeyMap } from '@noriginmedia/norigin-spatial-navigation';
import useAuth from './Hooks/useAuth';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import AppNavigation from './Navigation';
import { getCache, CACHE_KEYS, SCREEN_KEYS } from './Utils/DataCache';
import { useNavigate } from 'react-router-dom';
import { kableOneLogo } from './assets';
import { useBackArrayContext } from './Context/backArrayContext';
import { exitApplication, showExitApplicationModal, showModal } from './Utils';
import { useModal } from './Context/modalContext';
import { DEVICE_TYPE, KEYCODES, TIZEN_DEVICE } from './Constants';
import { screenContext } from './Context/currentScreenContext';

init({
  debug: false,
  visualDebug: false,
  distanceCalculationMethod: 'center',
});

function App() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [sessionError, setSessionError] = useState(null);
  const idleTimer = useRef(null);
  const idleTimeoutRef = useRef(null);
  const screenSaverContentRef = useRef([]);
  const hasInitializedSession = useRef(false);
  const naviagte = useNavigate();
  const { currentArrayStack,
    setBackArray,
    setBackHandlerClicked,
    backHandlerClicked,
    popBackArray, } = useBackArrayContext();
  const debounceRef = useRef(null);
  const { closeModal } = useModal();
  const currentScreen = useContext(screenContext);
  const isPlayerScreenRef = useRef(false);

  const { fetchApiKeyAndSetSession, isLoadingSession } = useAuth();

  const isPlayerScreen = useCallback(() => {
    const currentScreen = getCache(CACHE_KEYS.CURRENT_SCREEN);
    return Object.values(SCREEN_KEYS.PLAYER).includes(currentScreen) || getCache(CACHE_KEYS.HOME_PAGE.IS_LIVE_TV_PLAYING_BANNER);
  }, []);

  const isScreensaverScreen = useCallback(() => {
    const currentScreen = getCache(CACHE_KEYS.CURRENT_SCREEN);
    return currentScreen === SCREEN_KEYS.SCREEN_SAVER;
  }, []);

  const resetIdleTimer = useCallback(() => {
    if (!idleTimeoutRef.current || screenSaverContentRef.current.length === 0) return;

    clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => {
      if (!isPlayerScreen() && !isScreensaverScreen() && isOnline) {
        naviagte('/screenSaver');
      }
    }, idleTimeoutRef.current);
  }, [isPlayerScreen, isScreensaverScreen]);

  const initialiseSession = useCallback(async () => {
    try {
      const sessionRes = await fetchApiKeyAndSetSession();
      if (sessionRes?.isSuccess) {
        setSessionError(null);
        hasInitializedSession.current = true;
        idleTimeoutRef.current = getCache(CACHE_KEYS.API_KEY.APP_IDLE_TIME) || 300000; // 5 mins fallback
        // idleTimeoutRef.current = 20000;
        screenSaverContentRef.current = getCache(CACHE_KEYS.SCREENSAVER_CONTENT.SCREENSAVER_DATA) || [];
        resetIdleTimer();
      } else {
        throw new Error(sessionRes.message);
      }
    } catch (err) {
      const msg = `Session initialization failed: ${err.message || err}`;
      setSessionError(msg);
      // toast.error(msg);
      hasInitializedSession.current = false;
    }
  }, [fetchApiKeyAndSetSession, resetIdleTimer]);

  useEffect(() => {
    if (isOnline && !hasInitializedSession.current) {
      initialiseSession();
    }
  }, []);

  useEffect(() => {

    if (Object.values(SCREEN_KEYS.PLAYER).includes(currentScreen) && !isPlayerScreenRef.current) {
      isPlayerScreenRef.current = true;
      setKeyMap({
        up: [KEYCODES.UP_KEY_CODE],
        left: [KEYCODES.LEFT_KEY_CODE, KEYCODES.REWIND],
        right: [KEYCODES.RIGHT_KEY_CODE, KEYCODES.FORWARD],
        down: [KEYCODES.DOWN_KEY_CODE],
        enter: [KEYCODES.ENTER_KEY_CODE]
      });
    } else if (!Object.values(SCREEN_KEYS.PLAYER).includes(currentScreen) && isPlayerScreenRef.current) {
      isPlayerScreenRef.current = false;
      setKeyMap({
        up: [KEYCODES.UP_KEY_CODE],
        left: [KEYCODES.LEFT_KEY_CODE],
        right: [KEYCODES.RIGHT_KEY_CODE],
        down: [KEYCODES.DOWN_KEY_CODE],
        enter: [KEYCODES.ENTER_KEY_CODE]
      });
    } else {
      isPlayerScreenRef.current = false;
    }
  }, [currentScreen]);

  useEffect(() => {
    setBackArray('SPLASH', true);
  }, [])

  useEffect(() => {
    if (backHandlerClicked && currentArrayStack.length > 0) {
      const backId = currentArrayStack[currentArrayStack.length - 1];

      if (backId === 'SPLASH') {
        exitApplication();
        popBackArray();
        setBackHandlerClicked(false);
      }
    }
  }, [backHandlerClicked]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setBackArray(getCache(CACHE_KEYS.CURRENT_SCREEN), true);
      closeModal();
      // if (!isPlayerScreen()) toast.success('You are online !!');
    };
    const handleOffline = () => {
      showModal('', 'No Internet Connection', [], false);
      setIsOnline(false);
      // if (!isPlayerScreen()) toast.warn('No Internet Connection');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    function deepLink() {
  var requestedAppControl = window.tizen.application.getCurrentApplication().getRequestedAppControl();
  var appControlData;
  var actionData;

  var videoIdx;
  var pictureIdx;
  var webServiceIdx;

  if (requestedAppControl) {
    appControlData = requestedAppControl.appControl.data; // get appcontrol data. action_data is in it.
    for (var i = 0; i < appControlData.length; i++) {
      if (appControlData[i].key == 'PAYLOAD') { // find PAYLOAD property.
        actionData = JSON.parse(appControlData[i].value[0]).values; // Get action_data

        if (JSON.parse(actionData).videoIdx) { // in case Tile is video.
          videoIdx = JSON.parse(actionData).videoIdx;
          webServiceIdx = JSON.parse(actionData).webseriesId;
          console.log('WebSeries , videoIdx : ' + webServiceIdx + ' ' + videoIdx);
          naviagte(`/detail/${webServiceIdx ? 2 : 1}/${videoIdx}/${webServiceIdx ?? 0}/1`); // navigate to detail page with videoIdx and webseriesId.
          // play(videoIdx); // play the video.
        }
        else if (JSON.parse(actionData).pictureIdx) { // in case Tile is picture.
          pictureIdx = JSON.parse(actionData).pictureIdx

         // paint(pictureIdx); // paint the picture.
        }
      }
    }
  } else {
    console.log("no req app control");
  }
}
    if (DEVICE_TYPE === TIZEN_DEVICE && window.tizen && window.tizen.application) {
      window.addEventListener('appcontrol', deepLink);
      deepLink();
    }
  }, []);


  useEffect(() => {
    const onKeyDown = (e) => {
      resetIdleTimer();

      const isBackKey = ['Backspace', 'Escape'].includes(e.key) || e.keyCode === KEYCODES.BACK_KEY_CODE;
      if (!isBackKey) return;

      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation?.();

      if (debounceRef.current) return; // Ignore if still in debounce window

      setBackHandlerClicked(true);

      // Block further presses for 600ms
      debounceRef.current = setTimeout(() => {
        debounceRef.current = null;
      }, 600);
    };

    window.addEventListener('keydown', onKeyDown, true);
    resetIdleTimer();

    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      clearTimeout(idleTimer.current);
    };
  }, []);

  // Render Splash
  if (isLoadingSession || sessionError) {
    return (
      <div className="App">
        <div className="loading-splash-screen">
          <img className="loading" src={kableOneLogo} alt="Loading..." />
          {sessionError && <div>{sessionError}</div>}
        </div>
        <ToastContainer position="top-right" autoClose={3000} />
      </div>
    );
  }

  // // Offline screen
  // if (!isOnline && hasInitializedSession.current && !isPlayerScreen()) {
  //   return (
  //     <div className="App">
  //       <div className="error-container">
  //         <div className="error-icon"><MdError /></div>
  //         <div className="error-message">No Internet Connection</div>
  //       </div>
  //     </div>
  //   );
  // }

  return (
    <div className="App">
      <AppNavigation />
      <ToastContainer position="top-right" autoClose={3000} />
    </div>
  );
}

export default App;
