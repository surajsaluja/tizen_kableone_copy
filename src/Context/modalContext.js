import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import Modal from '../Components/Common/Modal';
import { setModalOpener } from '../Utils';
import {
  getCurrentFocusKey,
  setFocus,
} from '@noriginmedia/norigin-spatial-navigation';
import { useBackArrayContext } from './backArrayContext';
import { MESSAGE_TYPE } from '../Constants';

export const ModalContext = createContext();
const FOCUS_RESET_DELAY = 200;

export const ModalProvider = ({ children }) => {
  const [modalConfig, setModalConfig] = useState({ isOpen: false });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const previousFocusKeyRef = useRef(null);

  const {
    setBackArray,
    backHandlerClicked,
    currentArrayStack,
    setBackHandlerClicked,
    popBackArray,
  } = useBackArrayContext();

  const setFocusToPreviousElement = useCallback(() => {
    const previousKey = previousFocusKeyRef.current;
    if (previousKey) {
      setTimeout(() => {
        setFocus(previousKey);
        previousFocusKeyRef.current = null;
      }, FOCUS_RESET_DELAY);
    } else {
      setFocus('MENU_ITEM_HOME');
      console.warn('No previous focus key available. Consider setting a fallback.');
    }
  }, []);

  const closeModal = () => {
    setModalConfig({ isOpen: false });
    previousFocusKeyRef.current = null;
    const backId = currentArrayStack[currentArrayStack.length - 1];
    setIsModalOpen(true);
    if (backId === 'MODAL') {
      popBackArray();
      setBackHandlerClicked(false);
    }
  };

  const openModal = useCallback(({ title, description, buttons , showCloseButton = true, setFocusToPreviousAfterAction = false,errorType=MESSAGE_TYPE.SUCCESS, autoClose=true, isClosable=true, onBackPressed = null, onCloseAction = ()=>{}}) => {
    const currentFocusKey = getCurrentFocusKey();

    if (!previousFocusKeyRef.current && currentFocusKey) {
      previousFocusKeyRef.current = currentFocusKey;
    } else if (!currentFocusKey) {
      console.warn('Could not save focus key — no active focus.');
    }

    const updatedButtons = showCloseButton
    ? [
        ...buttons,
        {
          label: 'Close',
          className: 'secondary',
          action: ()=>{
            onCloseAction();
            setFocusToPreviousElement();
          },
        },
      ]
    : [...buttons];

    setIsModalOpen(true);

    setBackArray('MODAL', false);
    setModalConfig({
      isOpen: true,
      title,
      content: description,
      buttons:updatedButtons,
      setFocusToPreviousAfterAction,
      isClosable,
      autoClose,
      onBackPressed,
      errorType
    });
  }, [setBackArray, setFocusToPreviousElement]);

  useEffect(() => {
    setModalOpener(openModal);
  }, [openModal]);

  useEffect(() => {
    if (!modalConfig.isOpen || !backHandlerClicked  || !modalConfig.isClosable) return;

    const backId = currentArrayStack[currentArrayStack.length - 1];
    if (backId === 'MODAL') {
      if(modalConfig.onBackPressed != null){
        modalConfig.onBackPressed?.();
      }
      setFocusToPreviousElement();
      closeModal();
    }
  }, [backHandlerClicked, currentArrayStack]);

  const renderButtons = useCallback(() => {
    return modalConfig.buttons?.map((btn) => ({
      ...btn,
      action: () => {
        btn.action?.();
         if(modalConfig.setFocusToPreviousAfterAction){
          setFocusToPreviousElement();
        }
        closeModal();
      },
    }));
  }, [modalConfig.buttons]);

  return (
    <ModalContext.Provider value={{ openModal, closeModal, isModalOpen }}>
      {children}
      {modalConfig.isOpen && (
        <Modal
          isOpen={modalConfig.isOpen}
          title={modalConfig.title}
          content={modalConfig.content}
          autoClose={modalConfig.autoClose}
          onClose={() => {
            setFocusToPreviousElement();
            closeModal();
          }}
          buttons={renderButtons()}
          errorType={modalConfig.errorType}
        />
      )}
    </ModalContext.Provider>
  );
};

export const useModal = () => useContext(ModalContext);
