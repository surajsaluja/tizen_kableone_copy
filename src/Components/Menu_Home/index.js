import React, { useCallback, useEffect, useRef } from 'react'
import { FocusContext, setFocus } from '@noriginmedia/norigin-spatial-navigation'
import FocusableButton from '../Common/FocusableButton'
import useMenu from './Hooks/useMenu';
import './index.css';
import { kableOneLogo } from '../../assets';
import { CACHE_KEYS, getCache } from '../../Utils/DataCache';

function Menu_Home({ activeTab, focusKey, setIsSideBarOpen = () =>{} }) {

    const {
        menuItems,
        loading,
        focusSelf,
        selectedMenu,
        onMenuEnterPress,
        ref,
        currentFocusKey,
        hasFocusedChild,
        menuScrollingRef,
        onMenuFocus,
        getIconComponent,
    } = useMenu(activeTab, focusKey);

    const onMenuArrowPress = (direction) =>{
       if(direction === 'right'){
        setFocus(getCache(CACHE_KEYS.CURRENT_SCREEN));
        return false;
       }else{
        return true;
       }
    }

    // useEffect(() => {
    //     setIsSideBarOpen(hasFocusedChild);
    // }, [hasFocusedChild])

    useEffect(()=>{
        if(!loading){
        setFocus(`MENU_ITEM_${selectedMenu}`)
        }
    },[focusSelf,loading])

    return (
        <FocusContext.Provider value={currentFocusKey}>
            <div ref={ref} className={`menuContainer ${hasFocusedChild ? 'menuContainer_focused' : ''}`}>
                <div className='menu-wrapper' 
                onMouseLeave={()=>{onMenuArrowPress('right')}}
                >
                <div className='menu-logo-container'>
                    <img src={kableOneLogo} className={hasFocusedChild ?'menu-logo' : 'menu-logo-small'}></img>
                </div>
                <div className={`menuScrollingWrapper`} ref={menuScrollingRef}>
                    {menuItems.map((item) => (
                        <FocusableButton
                            key={item.id}
                            text={hasFocusedChild ? item.text : ''}
                            focuskey={`MENU_ITEM_${item.id}`}
                            className={`menuItem ${selectedMenu == item.id ? 'menu-item-selected' : ''}`}
                            onArrowPress={onMenuArrowPress}
                            focusClass='menuItem_focused'
                            onFocus={onMenuFocus}
                            icon={getIconComponent(item)}
                            onEnterPress={() => onMenuEnterPress(item)}
                        />
                    ))}
                </div>
                </div>
            </div>
        </FocusContext.Provider>
    )
}

export default Menu_Home