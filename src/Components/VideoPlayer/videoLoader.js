import React, { useEffect, useState } from 'react'
import Spinner from '../Common/Spinner';

function VideoLoader(props) {

    const {videoRef,
       videoReadyRef
    } = props;
    const [isLoading,setIsLoading] = useState(true);

    useEffect(()=>{
        if (videoRef && videoRef.current) {

        const video = videoRef.current;
         const handleWaiting = () => {
        setIsLoading(true);
      };
      const handleCanPlay = () => {
        setIsLoading(false);
      };
      const handlePlaying = () => {
        videoReadyRef.current = true;
        setIsLoading(false);
      };

      video.addEventListener("waiting", handleWaiting);
      video.addEventListener("canplay", handleCanPlay);
      video.addEventListener("playing", handlePlaying);

      return ()=>{
         video.removeEventListener("waiting", handleWaiting);
          video.removeEventListener("canplay", handleCanPlay);
          video.removeEventListener("playing", handlePlaying);
      }
    }
    },[videoRef])


  return (
    <div>
     {isLoading &&  (
                        <div className="video-loader">
                          <Spinner />
                        </div>
                      )}
                      </div>
  )
}

export default VideoLoader