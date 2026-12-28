import { SplashOverlay } from "./SplashOverlay";

/**
 * Set to `true` to show the intro splash once per browser tab session.
 * Set to `false` to show it on every home-page load.
 */
const SPLASH_ONCE_PER_SESSION = false;

const SPLASH_STORAGE_KEY = "shudhai_splash_seen";

function buildSplashInitScript(oncePerSession: boolean): string {
  return `(function(){try{var r=document.documentElement;if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches){r.setAttribute("data-splash","hidden");return;}if(${oncePerSession ? "true" : "false"}&&sessionStorage.getItem("${SPLASH_STORAGE_KEY}")==="1"){r.setAttribute("data-splash","hidden");return;}r.setAttribute("data-splash","active");}catch(e){document.documentElement.setAttribute("data-splash","active");}})();`;
}

/**
 * Home-page intro splash (Server Component wrapper).
 * The inline script runs synchronously before the feed paints so first-time
 * visitors never see the feed flash first, and returning visitors in the same
 * session never see the splash flash.
 */
export function SplashScreen() {
  const initScript = buildSplashInitScript(SPLASH_ONCE_PER_SESSION);

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: initScript }} />
      <SplashOverlay
        oncePerSession={SPLASH_ONCE_PER_SESSION}
        storageKey={SPLASH_STORAGE_KEY}
      />
    </>
  );
}
