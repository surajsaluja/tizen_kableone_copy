import { API_BASE_URL } from "../Api/constants"

export const TIZEN_DEVICE = 'Tizen';
export const LG_DEVICE = 'lg'
export const VIDAA_DEVICE  = 'Vidaa'
export const NOT_SUPPORTED_DEVICE = 'not-supported'

let DEVICE_AGENT = TIZEN_DEVICE;

// export const build = 'LIVE';
export const build = 'TEST';

// export const DEVICE_TYPE = TIZEN_DEVICE;
// export const DEVICE_TYPE = LG_DEVICE;
const userAgent = window.navigator.userAgent.toLowerCase();

if(userAgent.indexOf('tizen') !== -1 || userAgent.indexOf('samsung') !== -1){
     DEVICE_AGENT = TIZEN_DEVICE;
} else if(userAgent.indexOf('lg') !== -1 || userAgent.indexOf('webos') !== -1 || userAgent.indexOf('web0s') !== -1){
     DEVICE_AGENT = LG_DEVICE;
} else if(userAgent.indexOf('vidaa') !== -1 || userAgent.indexOf('hisense') !== -1){
     DEVICE_AGENT = VIDAA_DEVICE;
} else{
      DEVICE_AGENT = NOT_SUPPORTED_DEVICE; // defaulting to LG device
}

export const DEVICE_TYPE = DEVICE_AGENT;

// export const DEVICE_TYPE = VIDAA_DEVICE;

const signupPage  = DEVICE_TYPE === TIZEN_DEVICE ? 'tizentv' : DEVICE_TYPE === VIDAA_DEVICE ? 'vidaa' : 'lgtv';


export const KEYCODES = {
  BACK_KEY_CODE: DEVICE_TYPE === TIZEN_DEVICE ?  10009: DEVICE_TYPE === VIDAA_DEVICE ? 8 : 461,
  LEFT_KEY_CODE: 37,
  UP_KEY_CODE: 38,
  RIGHT_KEY_CODE: 39,
  DOWN_KEY_CODE: 40,
  ENTER_KEY_CODE: 13,

  // player controls key codes
  PLAY_KEY_CODE: 415,
  PAUSE_KEY_CODE: 19,
  STOP_KEY_CODE: 413,
  PLAY_PAUSE: 463,
  FORWARD: 70,
  REWIND: 82,

  // color key codes
  RED_KEY_CODE: 403,
  GREEN_KEY_CODE: 404,
  YELLOW_KEY_CODE: 405,
  BLUE_KEY_CODE: 406,

  // info key code
  INFO_KEY_CODE: 457,
}


export const BASE_URLS ={
    API_BASE_URL: build === 'TEST' ? 'https://testapi.kableone.com/api/' : 'https://liveapi.kableone.com/api/',
    SIGNUP_QR_URL : build === 'TEST' ? `https://test.kableone.com/Auth/Reg?source${signupPage}=&page=${signupPage}` : `https://kableone.com/Auth/Reg?source=${signupPage}&page=${signupPage}`,
}

export const MESSAGE_TYPE = {
  SUCCESS:0,
  ERROR_NOT_SUBSCRIBED: 1,
  ERROR_MEDIA_NOT_FOUND: 2,
  ERROR_USER_OBJ_NOT_FOUND: 3,
  ERROR_FIELDS_MISSING: 4,
  ERROR_INVALID_TOKEN: 5
}

// analytics constants
export const VIDAA_AUTO_ANALYTICS_INTERVAL_MINS = 1; // 1 minute

// banner constants
export const BANNER_AUTO_CHANGE_TIME_MS = 30000; // 30 seconds in milliseconds