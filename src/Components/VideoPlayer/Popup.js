import { FocusContext, setFocus, useFocusable } from "@noriginmedia/norigin-spatial-navigation";
import FocusableButton from "../Common/FocusableButton";
import { MdArrowBackFilled, MdSubtitlesUnfilled, MdSettingsUnfilled } from "../../assets/icons";
import "./Popup.css";
import { useContext, useEffect } from "react";
import { UserActiveGetValueContext } from "../../Context/thumbnailStripContext";

const Popup = ({
  focusKey,
  onVideoSettingsPressed =() =>{},
  onAudioSubtitlesSettingsPressed = () =>{},
  onBackPress = () =>{},
  videoRef,
  title = '',
  isVisible,
  handleBackButtonPressed = () =>{},
  isAudioSubtitlesSettingsAvailable = true,
  isVideoSettingsAvailable  = true,
  parent = 'VideoPlayer',
}) => {
  const {
    ref,
    focusKey: currentFocusKey,
    focusSelf,
  } = useFocusable({
    focusKey,
    trackChildren: false,
  });

  const isUserActive = useContext(UserActiveGetValueContext);
  
  // useEffect(()=>{
  //   if(isVisible){
  //     setTimeout(()=>{
  //       setFocus('settingsBtn');
  //     },0);
  // }
  // },[focusSelf, isVisible])


  return (
    <FocusContext.Provider value={currentFocusKey}>
    <div
      style={{
        display: "flex",
        flexDirection: "row",
        width: "100%",
        height: "200px",
        zIndex: 10,
        opacity: parent == 'VideoPlayer' ? (isUserActive ? 1 : 0) : (isVisible ? 1 : 0),
        pointerEvents: "none",
        transition: "opacity 0.3s ease-in-out",
      }}
      ref={ref}
    >
      <div>
        <FocusableButton
          focuskey={"backBtn"}
          onEnterPress={handleBackButtonPressed}
          key={1}
          className={`popup_backButton`}
          focusClass={`popup_backButton_focus`}
          icon={<MdArrowBackFilled />}
        />
        <p className={"popup_title"}>{title}</p>
        <div className={"settings_icons"}>
          {isVideoSettingsAvailable && <FocusableButton
            key={2}
            focuskey={"settingsBtn"}
            onEnterPress={onVideoSettingsPressed}
            icon={<MdSettingsUnfilled />}
            className={`popup_settingButton`}
            focusClass={`popup_settingButton_focus`}
            text={"Quality"}
          />}
          {isAudioSubtitlesSettingsAvailable && <FocusableButton
            key={3}
            focuskey={"subtitlesBtn"}
            onEnterPress={onAudioSubtitlesSettingsPressed}
            icon={<MdSubtitlesUnfilled />}
            className={`popup_settingButton`}
            focusClass={`popup_settingButton_focus`}
            text={"Audio & Subtitles"}
          />}
        </div>
      </div>
    </div>
    </FocusContext.Provider>
  );
};

export default Popup;
