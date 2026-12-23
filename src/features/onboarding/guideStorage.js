import {NOVICE_DEMO_FRAME} from "../../app/runtime"
// The public simulator shares the site's origin, but never the visitor's
// onboarding state. A new iframe starts with fresh memory.
const memory=()=>{const values=new Map();return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))}}
export const guideLocal=NOVICE_DEMO_FRAME?memory():{getItem:key=>window.localStorage.getItem(key),setItem:(key,value)=>window.localStorage.setItem(key,value)}
export const guideSession=NOVICE_DEMO_FRAME?memory():{getItem:key=>window.sessionStorage.getItem(key),setItem:(key,value)=>window.sessionStorage.setItem(key,value)}
