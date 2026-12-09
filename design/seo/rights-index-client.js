import React from 'react'
import ReactDOM from 'react-dom'
import {RightsIndex} from '../../src/features/rights/RightsEditorial'
const root=document.getElementById('rights-index-root')
if(root){ReactDOM.hydrate(<RightsIndex publicLinks featuredId={root.dataset.featuredId} initialPage={Number(root.dataset.initialPage)||1}/>,root);root.dataset.hydrated='true'}
