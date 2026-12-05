import {watchWorkerUpdates} from "./utils/pwaRefresh"

let stopUpdateWatch=null

export function register(config) {
	if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
		// The URL constructor is available in all browsers that support SW.
		const publicUrl = new URL(process.env.PUBLIC_URL, window.location.href)
		if (publicUrl.origin !== window.location.origin) {
			// Our service worker won't work if PUBLIC_URL is on a different origin
			// from what our page is served on. This might happen if a CDN is used to
			// serve assets; see https://github.com/facebook/create-react-app/issues/2374
			return
		}

        const start=()=>registerValidSW(`${process.env.PUBLIC_URL}/service-worker.js`,config)
        if (document.readyState === "complete") start()
        else window.addEventListener("load", start, {once:true})
	}
}

function registerValidSW(swUrl, config) {
	navigator.serviceWorker
		.register(swUrl,{updateViaCache:"none"})
		.then((registration) => {
            // Existing registrations need update checks too, not only first installs.
            stopUpdateWatch?.()
            stopUpdateWatch=watchWorkerUpdates(registration)
            const observe=()=>{
                const worker=registration.installing
                if(!worker)return
                const changed=()=>{
                    if(worker.state==="installed"){
                        if(navigator.serviceWorker.controller)config?.onUpdate?.(registration)
                        else config?.onSuccess?.(registration)
                    }
                }
                worker.addEventListener("statechange",changed)
                changed()
            }
            registration.addEventListener("updatefound",observe)
            observe()
            if(registration.waiting&&navigator.serviceWorker.controller)config?.onUpdate?.(registration)
		})
		.catch((error) => {
			console.error("Error during service worker registration:", error)
		})
}

export function unregister() {
	if ("serviceWorker" in navigator) {
		navigator.serviceWorker.ready
			.then((registration) => {
				registration.unregister()
			})
			.catch((error) => {
				console.error(error.message)
			})
	}
}
