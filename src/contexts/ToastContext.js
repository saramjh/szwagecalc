import React, { createContext, useState, useContext, useCallback, useRef, useEffect } from 'react';
import ToastNotification from '../components/ToastNotification'; // ToastNotification 컴포넌트 경로

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toast, setToast] = useState(null); // { message: '', type: 'success' | 'error' | 'info' }

  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const showToast = useCallback((message, type = 'info', options=null) => {
    setToast({ message, type, options });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setToast(null);
    }, type==="achievement"?6500:3000); // 3초 후 자동으로 사라짐
  }, []);

  useEffect(()=>{const clear=()=>setToast(t=>t?.type==="achievement"?null:t);window.addEventListener("sigub-clear-achievement-toast",clear);return()=>window.removeEventListener("sigub-clear-achievement-toast",clear)},[]);
  useEffect(()=>{
    const notice=event=>{if(typeof event.detail==="string")showToast(event.detail,"info")}
    window.addEventListener("sigub-pwa-notice",notice)
    return()=>window.removeEventListener("sigub-pwa-notice",notice)
  },[showToast])
  return (
    <ToastContext.Provider value={showToast}>
      {children}
      {toast && <ToastNotification message={toast.message} type={toast.type} options={toast.options} onDismiss={()=>{clearTimeout(timer.current);setToast(null)}} />}
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
