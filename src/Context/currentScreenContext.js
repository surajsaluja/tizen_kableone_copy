import { createContext, useState } from "react";

export const screenContext = createContext();
export const updateScreenContext = createContext();


export function CurrentScreenContextProvider({ children }) {

    const [currentScreen, setCurrentScreen] = useState(''); // Default screen can be set here
  return (
    <screenContext.Provider value={currentScreen}>
      <updateScreenContext.Provider value={setCurrentScreen}>
        {children}
      </updateScreenContext.Provider>
    </screenContext.Provider>
  );
}