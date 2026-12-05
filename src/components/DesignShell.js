import React from "react"

export function IncubatorBrand({onClick}){return <button type="button" className="sigub-brand" onClick={onClick}><img src={process.env.PUBLIC_URL+"/brand-mark.svg"} alt="" className="sigub-mark" width="36" height="36"/><span>시급이요</span></button>}
