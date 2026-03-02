import React, { useCallback, useRef } from 'react';
import './index.css';
import ContentScroller from '../Common/ContentScroller';
import { FocusContext, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { useNavigate } from 'react-router-dom';

const flattenCast = (data) => {
  const combined = [];

  Object.entries(data).forEach(([role, members]) => {
    members.forEach((member) => {
      combined.push({
        ...member,
        role
      });
    });
  });

  return combined;
};

const StarCastCard = ({focusKey, person, onCardFocus, onCardEnterPress})=>{

  const {ref, focused} = useFocusable({
    focusKey,
    onFocus: onCardFocus,
    onEnterPress: () => {
      onCardEnterPress(person);
    }
  });

  return(<div className="credits-card" ref={ref}>
              
              <img
                src={person.profileImage}
                alt={person.displayName}
                className="credits-image"
                style={{borderWidth: '4px', borderStyle: 'solid', borderColor: focused ? 'white' : 'transparent'}}
              />
              <div className="credits-role">{person.role}</div>
              <div className="credits-name">{person.displayName}</div>
            </div>);

}

const StarCastContainer = ({ data, isLoading=false, focusKey }) => {
  const navigate = useNavigate();
  const allMembers = flattenCast(data);
    const { ref, focusKey: currentFocusKey } = useFocusable({
      focusable: true,
      focusKey,
      saveLastFocusedChild: true,
    });

    const castContainerScrollingRef = useRef(null);

     const onCardFocus = useCallback(
        (el, data) => {
          castContainerScrollingRef.current.scrollTo({
            top: el?.top - castContainerScrollingRef?.current?.offsetTop - 20,
            behavior: "smooth",
          });
        },
        [castContainerScrollingRef]
      );

      const onCardEnterPress = useCallback((assetData) => {
        console.log(assetData);
       navigate(`/starCastDetail/${assetData?.starcastID}`,
                        {
                            replace: false
                        }
                    );
      }, []);

  return (
    <FocusContext.Provider value={currentFocusKey}>
      <div ref={ref} className="credits-container">
        <div className={"credits-scrolling-wrapper"} ref={castContainerScrollingRef}
        onWheel={(e) => {
            // Prevent default browser vertical scroll
            if (castContainerScrollingRef.current) {
              castContainerScrollingRef.current.scrollTop += e.deltaY; // horizontal scroll
            }
          }}>
        {/* <div className="credits-row"> */}
          {allMembers.map((person, index) => (
            <StarCastCard
            focusKey={`${person.displayName}_${index}`}
            person={person}
            onCardFocus={onCardFocus} 
            onCardEnterPress={onCardEnterPress}
            />
          ))}
          </div>
        {/* </div> */}
      </div>
    </FocusContext.Provider>
  );
};

export default StarCastContainer;