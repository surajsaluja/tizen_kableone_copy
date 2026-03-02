import { useLocation } from "react-router-dom";
import VideoPlayer from "../Components/VideoPlayer/player1";

const VideoPlayerRoute = () => {
  const location = useLocation();

  return (
    <VideoPlayer
      key={location.state?.mediaId ?? "video-player"}
    />
  );
};

export default VideoPlayerRoute;
