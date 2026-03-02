import {DEVICE_TYPE, LG_DEVICE, TIZEN_DEVICE, VIDAA_DEVICE} from '../Constants'
export const getDeviceId = async () => {
    if (DEVICE_TYPE === LG_DEVICE && window.webOSDev && typeof window.webOSDev !== 'undefined' && window.webOSDev.LGUDID) {
        return new Promise((resolve) => {
            window.webOSDev.LGUDID({
                onSuccess: function (res) {
                    resolve(res.id || 'unknown-device');
                },
                onFailure: function () {
                    resolve('unknown-device');
                }
            });
        });
    } else if(DEVICE_TYPE === TIZEN_DEVICE && window.webapis && typeof window.webapis !== 'undefined' && window.webapis.appcommon) {
        return window.webapis.appcommon.getUuid();
    }else if(DEVICE_TYPE === VIDAA_DEVICE && window.vidaatv && typeof window.vidaatv !== 'undefined' && typeof window.vidaatv.getDeviceID === 'function'){
        return window.vidaatv.getDeviceID() || '0';
    }
    else {
        return 'unknown-device';
    }
};


export const getDeviceName = async () => {
    if (DEVICE_TYPE === LG_DEVICE && window.webOS && typeof window.webOS !== 'undefined' && window.webOS.deviceInfo) {
        return new Promise((resolve) => {
            window.webOS.deviceInfo(function (device) {
                resolve(device?.modelName || 'unknown-device');
            });
        });
    } else  if (DEVICE_TYPE === TIZEN_DEVICE && window.webapis && typeof window.webapis !== 'undefined' && window?.webapis?.productinfo) {
        return window.webapis.productinfo.getRealModel();
    } else if(DEVICE_TYPE === VIDAA_DEVICE && window.vidaatv && typeof window.vidaatv !== 'undefined' && typeof window.vidaatv.getModelName === 'function'){
        return window.vidaatv.getModelName();
    }else {
        return 'unknown-device';
    }
};


export const getDeviceOS = async () => {
    if (DEVICE_TYPE === LG_DEVICE && window.webOS && typeof window.webOS !== 'undefined' && window.webOS.deviceInfo) {
        return new Promise((resolve) => {
            window.webOS.deviceInfo(function (device) {
                resolve(device?.version || 'unknown-device');
            });
        });
    } else if (DEVICE_TYPE === TIZEN_DEVICE && window.webapis && typeof window.webapis !== 'undefined' && window.webapis.appcommon) {
        return window.webapis.appcommon.getVersion();
    } else if(DEVICE_TYPE === VIDAA_DEVICE && window.vidaatv && typeof window.vidaatv !== 'undefined'){
        if(typeof window.vidaatv.getOSVersion === 'function'){
            return window.vidaatv.getOSVersion();
        }else if(window.vidaatv.getFirmWareVersion === 'function'){
            return window.vidaatv.getFirmWareVersion();
        }else{
            return 'unknown-vidaa-os-version'
        }
    }else {
        return 'unknown-device';
    }
};

export const getDeviceType = () =>{
    if(DEVICE_TYPE === LG_DEVICE){
        return 6;
    }else if(DEVICE_TYPE === TIZEN_DEVICE){
        return 5
    }else if(DEVICE_TYPE === VIDAA_DEVICE){
        return 11
    }else{
        return 'unknown-device' 
    }
}

export const getDeviceUserAgent = () =>{
    return DEVICE_TYPE;
}


