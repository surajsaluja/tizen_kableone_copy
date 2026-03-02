import React from 'react';
import FocusableButton from '../Common/FocusableButton';
import {
  FocusContext,
} from '@noriginmedia/norigin-spatial-navigation';
import useLoginScreen from './Hooks/useLoginSceen'
import './index.css';
import { kableOneLogo } from '../../assets'
import { FaDeleteLeftFilled, MdDeleteFilled } from '../../assets/icons';
import Spinner from '../Common/Spinner';
// import { FaDeleteLeft } from 'react-icons/fa6';
// import { MdDelete } from 'react-icons/md';

const LoginScreen = () => {

  const {
    inputRefs,
    otpValues,
    alertMsg,
    ref,
    setSelectedInputIndex,
    handlePaste,
    handleDigitInput,
    qrDataUrl,
    isloadingQR
  } = useLoginScreen();

  return (
    
      <div className='login-wrapper'>
    <div className="login-container">
      <div className='existing-user-container'>
        <p className='block_title'>Existing User</p>
        <div className='existing_user-wrapper'>
      <div className='logo-container'>
        <div className='image-container'>
          <img src={kableOneLogo} />
        </div>
        <div className='info-container'>
          <>
          <p>Launch the KableOne App on Your Phone.</p>
          <p>Now Select the Mobile App's Profile.</p>
          <p>Next, select Login To TV and then generate code.</p>
          <p>In Your TV, enter generated Code</p>
          </>
        </div>
      </div>
      <div className='otp-container'>
        <h2 className="login-title">Enter OTP</h2>
        <div className="otp-group">
          {otpValues.map((digit, index) => (
            <input
              key={index}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength="1"
              value={digit}
              ref={(ref) => (inputRefs.current[index] = ref)}
              onFocus={() => setSelectedInputIndex(index)}
              onPaste={index === 0 ? handlePaste : undefined}
              className="otp-input"
              readOnly
            />
          ))}
        </div>

        <p className="alert-msg">{alertMsg}</p>
        <FocusContext.Provider value="LOGIN_KEYPAD"> 
          <div className="keypad" ref={ref}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 'clear', 0, 'delete'].map((num) => (
              <FocusableButton
                key={num}
                className="keypad-key"
                focusClass='keypad-key-focus'
                text={num == 'delete' || num == 'clear' ? '' : num}
                icon={((num == 'delete' && <FaDeleteLeftFilled />) || (num == 'clear' && <MdDeleteFilled />))}
                onEnterPress={() => handleDigitInput(num.toString())}
              />
            ))}
          </div>
        </FocusContext.Provider>
      </div>
      </div>
      </div>
      <div className='new_user_container'>
        <p className='block_title'>New User</p>
         <div style={{ textAlign: "center", display: 'flex', width: '100%', justifyContent: 'center', alignItems: 'center', height: '100%', position: 'relative' }}>
      {isloadingQR && <Spinner loadingMessage='Generating QR Code' />}
      {!isloadingQR && qrDataUrl && (<div className='qr-container'>
        <img src={qrDataUrl} alt="QR Code" style={{ width: 350, borderRadius: '30px' }} />
        <span>Scan this QR code through the camera app in your phone and complete signup process</span>
      </div>)}
    </div>
      </div>
      </div>
      </div>
     
  );
};

export default LoginScreen;
