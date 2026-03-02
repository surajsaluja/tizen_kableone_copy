import { FocusContext, useFocusable } from '@noriginmedia/norigin-spatial-navigation'
import React from 'react'
import FocusableButton from '../../Common/FocusableButton';
import FocusableButtonIconTooltip from '../../Common/FocusableButtonIconTooltip';
import { FaForwardFilled, FaPauseFilled, FaPlayFilled, IoHeartFilled } from '../../../assets/icons';
import { clear } from '@testing-library/user-event/dist/clear';

function LiveTvControls({
    isVisible,
    videoRef,
    togglePlayPause,
    focusKey,
    isPlaying,
    handlePlayChannelFromPlayList,
    showNextChannelButton,
    channelDirectionRef,
    NEXT_CHANNEL_FOCUS_KEY,
    PREV_CHANNEL_FOCUS_KEY,
    PLAY_PAUSE_FOCUS_KEY,
    TIMER_NEXT_CHANNEL_FOCUS_KEY,
    TIMER_CANCEL_CHANNEL_FOCUS_KEY,
    clearAutoChannelTimer
}) {
    const {
        ref,
        focusKey: currentFocusKey,
        focusSelf,
    } = useFocusable({
        focusKey,
        trackChildren: false,
    });

    return (
        <FocusContext.Provider value={currentFocusKey}>
            <div style={{
                position: 'absolute',
                top: showNextChannelButton ? '85vh' : '90vh',
                width: '100%',
                color: 'white',
                zIndex: 10,
                backgroundColor: 'transparent',
                display: 'flex',
                pointerEvents: isVisible ? 'auto' : 'none',
                flexDirection: 'column',
            }} ref={ref}>
                {showNextChannelButton && <div style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    alignItems: 'center',
                    marginBottom: '10px',
                    marginRight: '5vw',
                }}>
                    <FocusableButton
                text={`Playing ${channelDirectionRef.current === 1 ? 'Next' : 'Previous'} Channel`}
                className="next-episode-btn"
                focusClass={
                   "fill-5s"
                }
                onArrowPress={(direction)=>{
                    if(direction === 'right' || direction === 'left') {
                        return false;
                    }
                    clearAutoChannelTimer();
                }}
                onEnterPress={()=>{
                    clearAutoChannelTimer()
                    handlePlayChannelFromPlayList(channelDirectionRef.current);
                }}
                focuskey={TIMER_NEXT_CHANNEL_FOCUS_KEY}
                // onEnterPress={handleWatchNextEpisode}
              />
              {/* <FocusableButton 
              text='Cancel'
              className="skip-button"
              focusClass="skip-button-focused"
              focuskey={TIMER_CANCEL_CHANNEL_FOCUS_KEY}
              onEnterPress={()=>{}}
              /> */}
                </div>}
                {isVisible && <div style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    opacity: isVisible ? 1 : 0
                    }}>
                <FocusableButtonIconTooltip
                    icon={<FaForwardFilled />}
                    text={'Previous Channel'}
                    focuskey={PREV_CHANNEL_FOCUS_KEY}
                    onEnterPress={()=>{handlePlayChannelFromPlayList(-1)}}
                    className="round-focusable-button icon-flip"
                />
                <FocusableButtonIconTooltip
                    icon={isPlaying ? <FaPauseFilled /> : <FaPlayFilled />}
                    text={isPlaying ? 'Pause' : 'Play'}
                    onEnterPress={togglePlayPause}
                    focuskey={PLAY_PAUSE_FOCUS_KEY}
                    className="round-focusable-button"
                />
                <FocusableButtonIconTooltip
                    icon={<FaForwardFilled />}
                    text={'Next Channel'}
                    onEnterPress={()=>{handlePlayChannelFromPlayList(1)}}
                    focuskey={NEXT_CHANNEL_FOCUS_KEY}
                    className="round-focusable-button"
                />
                </div>}
            </div>
        </FocusContext.Provider>

    )
}

export default LiveTvControls