import React from 'react'
import ReactDOM from 'react-dom'
import {RightsIndex} from '../../src/features/rights/RightsEditorial'
const root=document.getElementById('rights-index-root')
if(root){ReactDOM.hydrate(<RightsIndex publicLinks featuredId={root.dataset.featuredId}/>,root);root.dataset.hydrated='true'}
