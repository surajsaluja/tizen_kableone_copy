import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";

import MovieHomePage from "../Components/MovieHomePage";
import Movie_Detail from "../Components/Movie_Detail";
import LoginScreen from "../Components/Login";
import TestComp from "../Components/TestComp";
import Error404 from "../Components/Error404";
import PrivateRoute from "./PrivateRoute";
import LiveTvChannelPage from "../Components/LiveTv/ChannelPage";
import RadioPlayer from "../Components/Radio/Player";
import SeeAllPlaylistContentHomePage from "../Components/SeeAll/HomePage";
import Screensaver from "../Components/ScreenSaver";
import StreamLimitModal from "../Components/VideoPlayer/StreamLimitError";
import LiveTvPlayerRoute from "./LiveTvPlayerRoute";
import VideoPlayerRoute from "./VideoPlayerRoute";
import StarCastPage from "../Components/StarCastPage";

const AppNavigation = () => {
  return (
    <Routes>
      <Route path="/login" element={<LoginScreen />} />
      <Route path="/test" element={<TestComp />} />
      <Route path="/screensaver" element={<Screensaver />} />

      {/* Protected Routes */}
      <Route
        path="/detail/:categoryId/:mediaId/:webSeriesId/:openWebSeries"
        element={
          <PrivateRoute>
            <Movie_Detail />
          </PrivateRoute>
        }
      />
      <Route
        path="/livetvschedule"
        element={
          <PrivateRoute>
            <LiveTvChannelPage />
          </PrivateRoute>
        }
      />
      <Route
        path="/play"
        element={
          <PrivateRoute>
            <VideoPlayerRoute />
          </PrivateRoute>
        }
      />
      <Route
        path="/livetvplayer"
        element={
          <PrivateRoute>
            <LiveTvPlayerRoute />
          </PrivateRoute>
        }
      />
      <Route
        path="/playRadio"
        element={
          <PrivateRoute>
            <RadioPlayer />
          </PrivateRoute>
        }
      />
      <Route
        path="/seeAll"
        element={
          <PrivateRoute>
            <SeeAllPlaylistContentHomePage />
          </PrivateRoute>
        }
      />

      <Route path="/starCastDetail/:artistId" element={<StarCastPage/>} />

      <Route path="/streamLimitError" element={<StreamLimitModal />} />

      {/* Default route */}
      <Route path="/" element={<Navigate to="/home" replace />} />

      {/* Public route for dynamic categories */}
      <Route path="/:category" element={<MovieHomePage />} />

      {/* Catch-all 404 */}
      <Route path="*" element={<Error404 />} />
    </Routes>
  );
};

export default AppNavigation;
