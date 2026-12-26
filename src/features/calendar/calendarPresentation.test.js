import {compactCalendarHours,calendarGestureAxis,calendarSwipeDirection,calendarDragOffset} from "./calendarPresentation"
test("compact hours drop only an unnecessary trailing decimal",()=>{
 expect(compactCalendarHours("10.0")).toBe("10h")
 expect(compactCalendarHours("10.5")).toBe("10.5h")
 expect(compactCalendarHours("103.2")).toBe("103.2h")
})
test("intent locks only deliberate horizontal motion, otherwise scrolling or undecided",()=>{
 expect(calendarGestureAxis(4,6)).toBeNull()
 expect(calendarGestureAxis(30,7)).toBe("horizontal")
 expect(calendarGestureAxis(8,30)).toBe("vertical")
 expect(calendarGestureAxis(18,17)).toBeNull()
})
test("month commit is one deliberate horizontal direction, not a tap or diagonal",()=>{
 expect(calendarSwipeDirection(-90,12,350)).toBe(1)
 expect(calendarSwipeDirection(90,12,350)).toBe(-1)
 expect(calendarSwipeDirection(40,0,350)).toBe(0)
 expect(calendarSwipeDirection(100,90,350)).toBe(0)
 expect(calendarDragOffset(300,350)).toBeLessThan(100)
 expect(calendarDragOffset(-300,350)).toBeGreaterThan(-100)
})
