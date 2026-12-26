// Display only: leave the exact minutes and all payroll logic untouched.
export function compactCalendarHours(hours){
 const value=Number(hours)
 return Number.isFinite(value)?String(value)+"h":"0h"
}
export function calendarGestureAxis(dx,dy){
 const x=Math.abs(dx),y=Math.abs(dy)
 if(Math.max(x,y)<10)return null
 if(x>y*1.3)return "horizontal"
 if(y>x*1.2)return "vertical"
 return null
}
export function calendarSwipeDirection(dx,dy,width){
 const threshold=Math.max(48,Math.min(84,width*.18))
 if(Math.abs(dx)<threshold||Math.abs(dx)<Math.abs(dy)*1.3)return 0
 return dx<0?1:-1
}
export function calendarDragOffset(dx,width){
 const limit=Math.min(96,width*.27)
 return Math.max(-limit,Math.min(limit,dx*.72))
}
