import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import React, { useState, useRef, useEffect, useContext } from 'react'
import FocusableButton from '../Common/FocusableButton';
import { ThumbnialStripGetValueContext } from '../../Context/thumbnailStripContext';

const SKIP_BTN_FOCUS_KEY = "SKIP_BUTTON";
const SKIP_INTRO_TEXT = "Skip Intro";
const SKIP_RECAP_TEXT = "Skip Recap";
const SKIP_NEXT_EPISODE_TEXT = "Watch Credits";

function SkipIntoButtons({ videoRef, 
    skipInfo, 
    onScreenInfo, 
    doesNextEpisodeExistRef, 
    isSideBarOpenRef, 
    handleSetIsUserActive, 
    nextEpisodeTimeOutIdRef, 
    handleWatchNextEpisode, 
    handleSidebarOpen }) {

    const [showSkipButtons, setShowSkipButtons] = useState(false);
    const [skipButtonText, setSkipButtonText] = useState("");
    const [showDescriptionDialogue, setShowDescriptionDialogue] = useState(false);
    const [showdescriptionDialoguetext, setShowDescriptionDialogueText] = useState("");
    const isThumbnailStripVisible = useContext(ThumbnialStripGetValueContext);

    const [isNextEpidodeFirstFocus, setIsNextEpisodeFirstFocus] = useState(true);

    const showSkipButtonsRef = useRef(false);
    const skipButtonTextRef = useRef("");
    const showDescriptionDialogueRef = useRef(false);
    const showDescriptionDialogueTextRef = useRef("");

     const onNextEpisodeArrowPress = () => {
    setIsNextEpisodeFirstFocus(false);
    clearTimeout(nextEpisodeTimeOutIdRef.current);
  };

        const skipButtonEnterPress = () => {
            const currentSkipLabel = skipButtonTextRef.current;
            let endTime = null;
            let handleNextEpisode = false;

            if (!currentSkipLabel || !skipInfo || !showSkipButtonsRef.current) return;

            switch (currentSkipLabel) {
                case SKIP_INTRO_TEXT:
                    endTime = skipInfo.skipIntroET;
                    break;
                case SKIP_RECAP_TEXT:
                    endTime = skipInfo.skipRecapET;
                    break;
                case SKIP_NEXT_EPISODE_TEXT:
                    handleNextEpisode = true;
                    break;
                default:
                    return;
            }

            if (handleNextEpisode && doesNextEpisodeExistRef.current) {
                if (skipInfo) {
                    skipInfo.nextEpisodeST = null;
                }
                //handleWatchNextEpisode();
            }

            if (endTime !== null && !isNaN(endTime) && Number(endTime) > 0) {
                videoRef.current.currentTime = Number(endTime);
                setShowSkipButtons(false);
                handleSetIsUserActive(true);
            }
        };

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        const handleTimeUpdate = () => {
            const currentTime = video.currentTime;
            let newShowSkipButtons = false;
            let newSkipButtonText = "";
            let newShowDescriptionDialogue = false;
            let newShowDescriptionDialogueText = "";

            if (
                skipInfo?.skipIntroST &&
                currentTime >= skipInfo.skipIntroST &&
                currentTime <= skipInfo.skipIntroET
            ) {
                newShowSkipButtons = true;
                newSkipButtonText = SKIP_INTRO_TEXT;
            } else if (
                skipInfo?.skipRecapST &&
                currentTime >= skipInfo.skipRecapST &&
                currentTime <= skipInfo.skipRecapET
            ) {
                newShowSkipButtons = true;
                newSkipButtonText = SKIP_RECAP_TEXT;
            } else if (
                skipInfo?.nextEpisodeST &&
                currentTime >= skipInfo.nextEpisodeST &&
                doesNextEpisodeExistRef.current
            ) {
                newShowSkipButtons = true;
                newSkipButtonText = SKIP_NEXT_EPISODE_TEXT;
            }

            if (
                onScreenInfo?.onScreenDescription &&
                currentTime >= onScreenInfo.onScreenDescriptionST &&
                currentTime <= onScreenInfo.onScreenDescriptionET
            ) {
                newShowDescriptionDialogue = true;
                newShowDescriptionDialogueText = onScreenInfo.onScreenDescription;
            } else if (
                onScreenInfo?.onScreenDescription2 &&
                currentTime >= onScreenInfo.onScreenDescription2ST &&
                currentTime <= onScreenInfo.onScreenDescription2ET
            ) {
                newShowDescriptionDialogue = true;
                newShowDescriptionDialogueText = onScreenInfo.onScreenDescription2;
            } else {
                newShowDescriptionDialogue = false;
                newShowDescriptionDialogueText = "";
            }

            // Update state only if changed
            if (newShowDescriptionDialogue !== showDescriptionDialogueRef.current) {
                setShowDescriptionDialogue(newShowDescriptionDialogue);
                showDescriptionDialogueRef.current = newShowDescriptionDialogue;
            }

            if (
                newShowDescriptionDialogueText !==
                showDescriptionDialogueTextRef.current
            ) {
                setShowDescriptionDialogueText(newShowDescriptionDialogueText);
                showDescriptionDialogueTextRef.current = newShowDescriptionDialogueText;
            }

            if (newShowSkipButtons !== showSkipButtonsRef.current) {
                setShowSkipButtons(newShowSkipButtons);
                setIsNextEpisodeFirstFocus(true);
                showSkipButtonsRef.current = newShowSkipButtons;
                if (!isSideBarOpenRef.current) {
                    handleSetIsUserActive(true);
                }
            }

            if (newSkipButtonText !== skipButtonTextRef.current) {
                setSkipButtonText(newSkipButtonText);
                skipButtonTextRef.current = newSkipButtonText;
            }
        };

        video.addEventListener("timeupdate", handleTimeUpdate);

        return () => {
            video.removeEventListener("timeupdate", handleTimeUpdate);
        };
    }, [skipInfo, onScreenInfo]);

    useEffect(() => {
        if (
            showSkipButtons === true &&
            skipButtonText === SKIP_NEXT_EPISODE_TEXT &&
            isThumbnailStripVisible === false &&
            videoRef.current.currentTime < videoRef.current.duration-10
        ) {
            handleSidebarOpen(false);
            setTimeout(() => {
                setFocus("btnNextEpisode_Skip");
                if (nextEpisodeTimeOutIdRef.current) {
                    clearTimeout(nextEpisodeTimeOutIdRef.current);
                }
                handleSetIsUserActive(true);
                nextEpisodeTimeOutIdRef.current = setTimeout(() => {
                    handleWatchNextEpisode();
                }, 5000);
            }, 500);
        }
    }, [skipButtonText]);

    return (
        <>
        {showDescriptionDialogue && (
          <div className="movie-description-box">
            <div style={{ fontWeight: "700" }}>{onScreenInfo.ageRatedText}</div>
            <div>{showdescriptionDialoguetext}</div>
          </div>
        )}

         {showSkipButtons && !isThumbnailStripVisible && (
          <div className="skip-buttons-container">
            <FocusableButton
              text={skipButtonText}
              className="skip-button"
              focusClass="skip-button-focused"
              focuskey={SKIP_BTN_FOCUS_KEY}
              focusable={showSkipButtons && !isThumbnailStripVisible}
              onEnterPress={skipButtonEnterPress}
            />
            {skipButtonText === "Watch Credits" && (
              <FocusableButton
                text="Next Episode"
                className="next-episode-btn"
                focusClass={
                  isNextEpidodeFirstFocus ? "fill-5s" : "skip-button-focused"
                }
                onArrowPress={onNextEpisodeArrowPress}
                focuskey={"btnNextEpisode_Skip"}
                onEnterPress={handleWatchNextEpisode}
              />
            )}
          </div>
        )}
        </>
    )
}

export default SkipIntoButtons