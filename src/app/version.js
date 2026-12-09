import packageInfo from "../../package.json"
export const APP_VERSION=packageInfo.version

export async function fetchDeployedVersion(fetcher=fetch){
 const response=await fetcher('/version.json',{cache:'no-store',credentials:'same-origin'})
 if(!response.ok)throw Error('Version unavailable')
 const data=await response.json()
 if(typeof data.version!=='string'||!/^\d+\.\d+\.\d+(?:-rc\.\d+)?$/.test(data.version))throw Error('Invalid version')
 return data.version
}
