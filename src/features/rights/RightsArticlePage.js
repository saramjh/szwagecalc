import {COMMUNITY_ENABLED} from "../../app/runtime"
import React from "react"
import {rightsTips} from "./rightsTips"
import {RightsIndex,RightsArticle} from "./RightsEditorial"
import {ArticleDiscussion} from "../community/RightsCommunity"

export default function RightsArticlePage({route,navigate,store,setStore,userId,readOnly=false,onLogin}){
 const tip=rightsTips.find(t=>t.id===route.split("/")[1])
 if(!tip)return <RightsIndex navigate={navigate} guest={readOnly} onStart={readOnly?onLogin:undefined}/>
 const discussion=COMMUNITY_ENABLED&&(readOnly?<section className="rights-discussion public-discussion-gate"><h2>질문과 의견</h2><button type="button" className="sigub-secondary" onClick={onLogin}>로그인하고 커뮤니티 이용하기</button></section>:<ArticleDiscussion userId={userId} key={tip.id} articleId={tip.id} store={store} setStore={setStore} navigate={navigate}/>)
 return <RightsArticle tip={tip} navigate={navigate} discussion={discussion} guest={readOnly} onStart={readOnly?onLogin:undefined}/>
}
