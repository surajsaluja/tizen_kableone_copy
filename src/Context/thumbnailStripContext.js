// BannerContext.js
import { createContext, useState, useCallback, useMemo, useReducer, useRef } from "react";

export const ThumbnailStripUpdateValueContext = createContext();
export const ThumbnialStripGetValueContext = createContext();
export const UserActiveUpdateValueContext = createContext();
export const UserActiveGetValueContext = createContext();

export default function ThumbnailStripContextProvider({ children }) {
  const [isThumbnailStripVisible, setIsThumbnailStripVisible] = useState(false);
  const [isUserActive, setIsUserActive] = useState(false);

  const updateThumbnailStripValue = useCallback((data) => {
    setIsThumbnailStripVisible(data);
  }, []);


  const updateIsThumbnailStripVisible = useMemo(
    () => updateThumbnailStripValue,
    [updateThumbnailStripValue]
  );

  const updateUserActiveValue = useCallback((data) => {
    setIsUserActive(data);
  }, []);


  const updateIsUserActive = useMemo(
    () => updateUserActiveValue,
    [updateUserActiveValue]
  );

  return (
    <ThumbnailStripUpdateValueContext.Provider value={updateIsThumbnailStripVisible}>
      <ThumbnialStripGetValueContext.Provider value={isThumbnailStripVisible}>
        <UserActiveUpdateValueContext.Provider value={updateIsUserActive}>
          <UserActiveGetValueContext.Provider value={isUserActive}>
            {children}
          </UserActiveGetValueContext.Provider>
        </UserActiveUpdateValueContext.Provider>
      </ThumbnialStripGetValueContext.Provider>
    </ThumbnailStripUpdateValueContext.Provider>
  );
}
