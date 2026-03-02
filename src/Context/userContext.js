import React, { createContext, useContext, useState, useEffect, useRef } from "react";
import {
    loginTv,
    logoutTv,
    fetchUserProfile,
    fetchUserSubscriptionStatus,
    getUserAppSession,
    getUserAccountStatusV2
} from '../Service/AuthService'
import { CACHE_KEYS, getCache } from "../Utils/DataCache";
import { getDeviceId, getDeviceName, getDeviceOS, getDeviceType, getDeviceUserAgent } from "../Utils/deviceInfo";

const UserContext = createContext();

export const UserProvider = ({ children }) => {
    const [isLoggedIn, setIsLoggedIn] = useState(() => !!localStorage.getItem('jwttoken')); 
    const [jwtToken, setJwtToken] = useState(localStorage.getItem('jwttoken') || null);
    const [userObjectId, setUserObjectId] = useState(localStorage.getItem('userObjectId') || null);
    const [uid, setUid] = useState(localStorage.getItem('uid') || null);
    const [sessionStartTime, setSessionStartTime] = useState(null);
    const [sessionId, setSessionId] = useState(null);
    const [profileInfo, setProfileInfo] = useState(() => {
        const saved = localStorage.getItem('profileData');
        return saved ? JSON.parse(saved) : null;
    });
    const [isUserSubscribed, setIsUserSubscribed] = useState(
        localStorage.getItem('isUserSubscribed') === 'true'
    );

    useEffect(()=>{
        localStorage.setItem('isUserSubscribed',isUserSubscribed);
    },[isUserSubscribed])

    const handleOTPLogin = async (inputOTP) => {
        let message = null;
        let loginStatus = false;
        try {
            const deviceId  = await getDeviceId();
            const deviceName = await getDeviceName();
            const deviceOs = await getDeviceOS();
            const deviceUserAgent  = getDeviceUserAgent();
            const data = {
                "OTPToken": inputOTP,
                "deviceID": deviceId,
                "deviceName": deviceName,
                "deviceOS": deviceOs,
                "deviceType": deviceUserAgent
            }
            const response = await loginTv(data);
            if (response && response.status) {
                const data = response.data;
                loginStatus = true;
                setIsLoggedIn(true);
                setJwtToken(data.token);
                setUserObjectId(data.tokenId);
                setUid(data.id);
                localStorage.setItem('jwttoken', data.token);
                localStorage.setItem('userObjectId', data.tokenId);
                localStorage.setItem('uid', data.id);
                message = 'User Logged In Successfully'
                await fetchUserProfileData(data.tokenId, data.id);
                startAppSession();
            } else {
                setIsLoggedIn(false);
                setJwtToken(null);
                setUserObjectId(null);
                message = response.message || "Login failed!";
            }
        } catch (error) {
            console.error("Login Error", error);
        }
        finally {
            return {
                isLoggedIn: loginStatus,
                message,
            };
        }
    };

    const fetchUserProfileData = async (userObjectIdParam, uidParam) => {
        const userObjectId = userObjectIdParam || localStorage.getItem('userObjectId');
        const userId = uidParam || localStorage.getItem('uid');
        if (!userObjectId || !userId) {
            return false;
        }

        try {
            const data = {
                "TokenId": userObjectId
            };
            const response = await fetchUserProfile(data);
            if (response && response.status) {
                const data = response.data;
                const profile = {
                    username: data.name,
                    email: data.emailId,
                    mobile: data.phoneNumber,
                    planname: data.subscriptionName,
                    expiredate: data.expireOn,
                    countryDialCode: data.countryDialCode,
                    mobileWithDialCode: `${data.countryDialCode}-${data.phoneNumber}`,
                    userId: uidParam
                };
                setProfileInfo(profile);
                getUserSubscriptionStatus();

                localStorage.setItem('profileData', JSON.stringify(profile));
            }
        } catch (error) {
            console.error("Profile fetch error", error);
        }
    };

    const getUserSubscriptionStatus = async () => {
        const response = await fetchUserSubscriptionStatus();
        if (response && response.statusCode == 200 && (response.isUserSubscribed || response.isUserSubscribed == 'true')) {
            setIsUserSubscribed(true);
        }
        else if (response && response.statusCode == 401){
            saveAppSession();
            setIsUserSubscribed(false);
        }
        else {
            setIsUserSubscribed(false);
        }
        return response;
    }



const startAppSession = async () => {

    const appStartTime = new Date();
    const data = {
        "TokenId": localStorage.getItem('userObjectId'),
        "StartTime": appStartTime,
        "DeviceId": await getDeviceId(),
        "DeviceName": await getDeviceName(),
        "DeviceType": getDeviceType(),
        
    };

    const appSessionData = await getUserAppSession(data);
    if (appSessionData && appSessionData.appSessionId) {
         localStorage.setItem('appSessionId', appSessionData.appSessionId);
        setSessionStartTime(appStartTime);
        setSessionId(appSessionData.appSessionId);
    }
};

const saveAppSession = async () => {

    if (sessionId && sessionStartTime) {
        const sessionEndTime = new Date();
        const data = {
            "TokenId": localStorage.getItem('userObjectId'),
            "StartTime": sessionStartTime,
            "EndTime": sessionEndTime,
            "DeviceId": await getDeviceId(),
            "DeviceName": await getDeviceName(),
            "AppSessionId": sessionId,
            "DeviceType": getDeviceType(),
        };

        const appSessionData = await getUserAppSession(data);
        if (appSessionData && appSessionData.appSessionId) {
            localStorage.setItem('appSessionId', appSessionData.appSessionId);
            setSessionId(appSessionData.appSessionId);
        }
    }
};

const getUserAccountStatus = async () => {
    try {
        const response = await getUserAccountStatusV2();

        const responseData = response?.data;
        if (responseData?.token) {
            localStorage.setItem('jwttoken', JSON.stringify(responseData.token));
            setJwtToken(responseData.token);
        }

        if (!responseData?.isactive) {
            logout();
            return false;
        }
        else{
            return true;
        }
    } catch (error) {
        console.error(error);
    }
};


const logout = async () => {
    let token = localStorage.getItem('jwttoken');
    // debugger;
    if (token) {
        const data = {
            "deviceId": await getDeviceId(),
            "TokenAuthId": jwtToken,
            "tokenId": userObjectId
        }

        const response = await logoutTv(data);
        if (response && response.isSuccess) {
            saveAppSession();
        }
    }

    setIsLoggedIn(false);
    setJwtToken(null);
    setUserObjectId(null);
    setProfileInfo(null);
    setUid(null);
    setIsUserSubscribed(false);
    localStorage.removeItem('userObjectId');
    localStorage.removeItem('appSessionId');
    localStorage.removeItem('isUserSubscribed');
    localStorage.removeItem('jwttoken');
    localStorage.removeItem('uid');
    localStorage.removeItem('profileData');
};

return (
    <UserContext.Provider
        value={{
            isLoggedIn,
            jwtToken,
            userObjectId,
            uid,
            profileInfo,
            isUserSubscribed,
            startAppSession,
            fetchUserProfileData,
            saveAppSession,
            handleOTPLogin,
            logout,
            getUserSubscriptionStatus,
            getUserAccountStatus
        }}
    >
        {children}
    </UserContext.Provider>
);
};

export const useUserContext = () => useContext(UserContext);
