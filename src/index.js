import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import App from "./App";
import reportWebVitals from "./reportWebVitals";
import { UserProvider } from "./Context/userContext";
import { ModalProvider } from "./Context/modalContext";
import { HashRouter as Router } from "react-router-dom";
import { BackArrayProvider } from "./Context/backArrayContext";
import BannerContextProvider from "./Context/movieBannerContext";
import { NetworkProvider } from "./Context/NetworkContext";
import { RetryModalProvider } from "./Context/RetryModalContext";
import ThumbnailStripContextProvider from "./Context/thumbnailStripContext";
import { CurrentScreenContextProvider } from "./Context/currentScreenContext";

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
    <Router>
      <UserProvider>
        
        <NetworkProvider>
            <BackArrayProvider>
              <ModalProvider>
                <RetryModalProvider>
                  <BannerContextProvider>
                    <ThumbnailStripContextProvider>
                    <CurrentScreenContextProvider>
                    <App />
                    </CurrentScreenContextProvider>
                    </ThumbnailStripContextProvider>
                  </BannerContextProvider>
                </RetryModalProvider>
              </ModalProvider>
            </BackArrayProvider>
        </NetworkProvider>
        
      </UserProvider>
    </Router>
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
