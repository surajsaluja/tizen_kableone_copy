import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import FocusableButton from '../FocusableButton';
import { useFocusable, setFocus, FocusContext } from '@noriginmedia/norigin-spatial-navigation';
import './index.css';
import { useBackArrayContext } from '../../../Context/backArrayContext';
import { MESSAGE_TYPE } from '../../../Constants';
import { kableOneLogo } from '../../../assets';
import QRCode from 'qrcode'
import { getVidaaUserPaymentPage } from '../../../Service/AuthService';
import Spinner from '../Spinner';

const autoCloseTimeout = 30000;
const Modal = ({ isOpen, onClose, title, content, buttons = [], autoClose = true ,errorType }) => {
  const { ref, focusSelf, focusKey: currentFocusKey } = useFocusable({ 
    focusKey: 'MODAL_BUTTONS' ,
    isFocusBoundary: true
  });
  const { setBackArray } = useBackArrayContext();
  const inactivityTimerRef = useRef(null);
   const [qrDataUrl, setQrDataUrl] = useState(null);
    const [isloadingQR, setIsLoadingQR] = useState(false);
    const [qrError,setIsQrError] = useState(false);

     const generateQRCode = useCallback(async (link) => {
        // console.log('generating qr code');
        const opts = {
        errorCorrectionLevel: 'M',
        with: 800,
        scale: 10,
        margin: 2,
        color:{
          dark: '#000000ff',
          light: '#f7f7f7ff'
        }
      };
            try {
              const dataUrl = await QRCode.toDataURL(link, opts);
              setQrDataUrl(dataUrl);
            } catch (err) {
              console.error("Error generating QR code:", err);
              setQrDataUrl(null);
            } finally {
              setIsLoadingQR(false);
            }
          },[]);

          const loadPaymentLinkForVidaaUser = async () =>{
            setIsLoadingQR(true);
            setQrDataUrl(null);
            setIsQrError(false);
            try{
            const paymentLinkRes  = await getVidaaUserPaymentPage();
            if(paymentLinkRes && paymentLinkRes.isSuccess){
              generateQRCode(paymentLinkRes.data.url);
            }else{
              throw new Error(paymentLinkRes.message)
            }
          }catch(error){
            setIsQrError(true);
            setQrDataUrl(null);
            console.error('error generating QR for payment page',error || error.message)
          }
          finally{
            setIsLoadingQR(false);
            focusSelf();
          }
          }


  // Focus modal on open
  useEffect(() => {
    if (isOpen && buttons.length > 0 && errorType != MESSAGE_TYPE.ERROR_NOT_SUBSCRIBED) {
      setTimeout(()=>{
      focusSelf();
      },50);
        if(autoClose){
      startInactivityTimer();
      window.addEventListener('keydown', resetInactivityTimer);
        }
    }

    if(errorType === MESSAGE_TYPE.ERROR_NOT_SUBSCRIBED){
      setTimeout(()=>{
      focusSelf();
      },50);
      loadPaymentLinkForVidaaUser();
        if(autoClose){
      startInactivityTimer();
      window.addEventListener('keydown', resetInactivityTimer);
        }
      // setIsLoadingQR(true);
    }
    return () => {
      clearInactivityTimer();
      window.removeEventListener('keydown', resetInactivityTimer);
    };
  }, [isOpen, focusSelf]);


  // Timer logic
  const startInactivityTimer = () => {
    const closeTimer  =  errorType === MESSAGE_TYPE.ERROR_NOT_SUBSCRIBED ? 180000 : autoCloseTimeout;
    clearInactivityTimer(); // Clear any existing timer
    inactivityTimerRef.current = setTimeout(() => {
      onClose?.(); // Auto-close modal
    },closeTimer);
  };

  const resetInactivityTimer = () => {
    if (!isOpen) return;
    startInactivityTimer();
  };

  const clearInactivityTimer = () => {
    if (inactivityTimerRef.current) {
      clearTimeout(inactivityTimerRef.current);
      inactivityTimerRef.current = null;
    }
  };

  return createPortal(
    <FocusContext.Provider value={currentFocusKey}>
      <div className="modal-overlay" ref={ref}>
        <div className="modal-box">
          {title && <h2 className="modal-title">{errorType === MESSAGE_TYPE.ERROR_NOT_SUBSCRIBED ? 'Activate Your Plan' : title}</h2>}
          <div className="modal-content">{content}</div>
          {errorType === MESSAGE_TYPE.ERROR_NOT_SUBSCRIBED && 
          <div className='modal-qr-container'>
            {isloadingQR && <Spinner loadingMessage='Generating Payment QR Code'/>}
            {!isloadingQR && qrDataUrl && <img className="modal-qr-image" src={qrDataUrl}/>}
            {qrError && <p>Error Loading Payment Qr Code, Please Retry Again</p>}
            </div>}
          <div className="modal-buttons">
            {qrError && 
            <FocusableButton
            key={'Reload Payment Qr Code'}
            text={'Reload Qr Code'}
           className={'modal-button primary'}
                focusClass="madal-button-focused"
                focuskey={`MODAL_RELOAD_QR`}
                onEnterPress={loadPaymentLinkForVidaaUser}
             />
            }
            {buttons.map(({ label, action, className = '' }, index) => (
              <FocusableButton
                key={`${label}_${index}`}
                text={label}
                onEnterPress={action}
                className={'modal-button primary'}
                focusClass="madal-button-focused"
                focuskey={`MODAL_${label}_${index}`}
              />
            ))}
          </div>
        </div>
      </div>
    </FocusContext.Provider>,
    document.body
  );
};

export default Modal;