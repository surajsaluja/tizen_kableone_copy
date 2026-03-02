import { useLocation } from "react-router-dom";
import LiveTvPlayer from "../Components/LiveTv/Player";

const LiveTvPlayerRoute = () => {
  const location = useLocation();

  return (
    <LiveTvPlayer
      key={location.state?.channelId ?? "livetv-player"}
    />
  );
};

export default LiveTvPlayerRoute;
