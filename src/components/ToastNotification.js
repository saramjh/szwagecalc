import React from 'react';
import {ChevronRight,X} from 'lucide-react';
import AchievementSeal from '../features/badges/AchievementSeal';

const ToastNotification = ({ message, type, options, onDismiss }) => {
  if(type==="achievement"&&options?.badges?.length){
    const [badge,...rest]=options.badges
    return <div className="ledger-toast achievement-toast fixed left-1/2 z-layer-toast" data-toast-type="achievement">
      <div role="status" className="achievement-toast-content"><AchievementSeal badge={badge} earned compact/><div><small>새로운 뱃지 획득</small><strong>{badge.title}{rest.length?" 외 "+rest.length+"개":""}</strong><span>{badge.description}</span></div></div>
      <button type="button" className="achievement-toast-open" aria-label="획득 뱃지 보기" onClick={()=>{onDismiss();options.onOpen?.()}}><ChevronRight size={20}/></button><button type="button" className="achievement-toast-close" aria-label="획득 알림 닫기" onClick={onDismiss}><X size={16}/></button>
    </div>
  }
  let bgColorClass = '';
  switch (type) {
    case 'success':
      bgColorClass = 'bg-mint-green';
      break;
    case 'error':
      bgColorClass = 'bg-coral-pink';
      break;
    case 'info':
    default:
      bgColorClass = 'bg-medium-gray';
      break;
  }

  return (
    <div role={type==="error"?"alert":"status"} data-toast-type={type||"info"} className={`ledger-toast fixed bottom-4 left-1/2 transform -translate-x-1/2 px-6 py-3 rounded-lg shadow-lg text-white text-center z-layer-toast transition-all duration-300 ease-out ${bgColorClass}`}>
      {message}
    </div>
  );
};

export default ToastNotification;
