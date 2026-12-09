import {RIGHTS_ENABLED,COMMUNITY_ENABLED,BADGES_ENABLED,COMMUNITY_SQL_QA,SERVER_COMMUNITY_ENABLED} from "./runtime"
import {useCallback,useEffect,useLayoutEffect,useRef,useState} from "react"

export const isPageWorkspace=()=>document.documentElement.dataset.refinement==="v03"
export const isLegacyAddShortcut=hash=>/^#\/?add-record$/.test(String(hash||""))
export function parseWorkspaceRoute(hash){
 const value=String(hash||"").replace(/^#\/?/,"").replace(/^rights\/questions(?=\/|$)/,"community").replace(/^monthly-report$/,"payroll")
 return /^(calendar|payroll|analytics|guide|badges|tools(?:\/(?:hourly-pay|work-time|weekly-holiday-pay|night-pay|overtime-pay|holiday-pay|net-pay|withholding-tax|social-insurance))?|rights(?:\/[a-z0-9-]+)?|community(?:\/(?:new(?:\/[a-z0-9-]+)?|[a-z0-9-]+(?:\/[a-z0-9-]+)?))?)$/.test(value)?value:"calendar"
}
export const allowedRoute=hash=>{const r=parseWorkspaceRoute(hash);if(["community/mine","community/moderation","community/activity"].includes(r)&&!COMMUNITY_SQL_QA&&!SERVER_COMMUNITY_ENABLED)return COMMUNITY_ENABLED?"community":"calendar";return r==="badges"?(BADGES_ENABLED?r:"calendar"):/^rights(?:\/|$)/.test(r)?(RIGHTS_ENABLED?r:"calendar"):/^community(?:\/|$)/.test(r)?(COMMUNITY_ENABLED?r:"calendar"):r}
export function useWorkspaceRoute(){
 const [route,setRoute]=useState(()=>isPageWorkspace()?allowedRoute(window.location.hash):"calendar")
 const current=useRef(route), previousRoute=useRef(route), positions=useRef({}), initial=useRef(true)
 const update=useCallback(next=>{
  if(!isPageWorkspace()||current.current===next)return
  positions.current[current.current]=window.scrollY
  previousRoute.current=current.current
  current.current=next
  setRoute(next)
 },[])
 const navigate=useCallback(next=>{
  if(!isPageWorkspace())return
  next=allowedRoute(next)
  if(current.current===next)return
  window.history.pushState(null,"",window.location.pathname+window.location.search+"#/"+next)
  update(next)
 },[update])
 useEffect(()=>{
  if(!isPageWorkspace())return
  const previous=window.history.scrollRestoration
  window.history.scrollRestoration="manual"
  const sync=()=>update(allowedRoute(window.location.hash))
  const event=e=>navigate(e.detail)
  window.addEventListener("popstate",sync);window.addEventListener("hashchange",sync);window.addEventListener("sigub-route",event)
  return()=>{window.history.scrollRestoration=previous;window.removeEventListener("popstate",sync);window.removeEventListener("hashchange",sync);window.removeEventListener("sigub-route",event)}
 },[update,navigate])
 useLayoutEffect(()=>{
  if(initial.current){initial.current=false;return}
  const frame=requestAnimationFrame(()=>{
   window.scrollTo(0,positions.current[route]||0)
   const heading=document.querySelector(".v03-route-page:not([hidden]) h1,.v03-route-page:not([hidden]) h2")
   if(heading&&route!=="calendar"){heading.tabIndex=-1;heading.focus({preventScroll:true})}
   if(route==="calendar")document.querySelector(previousRoute.current.startsWith("rights/")?".rights-link":".v02-nav [aria-current=page]")?.focus({preventScroll:true})
  })
  return()=>cancelAnimationFrame(frame)
 },[route])
 return {route,navigate}
}
