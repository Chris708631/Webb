/**
 * The loader + emerge trigger, as a tiny inline script placed right after the page markup (layout.tsx).
 * It runs while the HTML is parsed, so the intro never waits for React to hydrate:
 *
 *  - repeat visit in this session (html.intro-seen) or reduced motion: hand over at once;
 *  - otherwise the bone counter (00–100) and hairline run until the hero still has decoded,
 *    then fade (0.3s) and html gets `intro-go`: the loader disappears (same ink as the hero, no cut)
 *    and the CSS emerge plays. The whole thing never outlasts CAP ms after navigation start.
 *
 * React picks it up through html.intro-go / the "mtm:intro" event (Loader.tsx).
 */
const CAP = 1800;
const FADE = 300;

export const INTRO_SCRIPT = `(function(){
var d=document.documentElement,w=window;
function go(){d.classList.add("intro-go");d.classList.remove("is-loading");try{sessionStorage.setItem("mtm-intro","1")}catch(e){}w.dispatchEvent(new Event("mtm:intro"))}
if(!d.classList.contains("js-motion")||d.classList.contains("intro-seen")){go();return}
try{if("scrollRestoration" in history)history.scrollRestoration="manual";if(w.scrollY<50)w.scrollTo(0,0)}catch(e){}
var c=document.querySelector(".loader__count span"),l=document.querySelector(".loader__line"),L=document.querySelector(".loader"),img=document.querySelector(".hero__still img");
var t0=performance.now(),fadeAt=Math.max(${CAP - FADE},t0+350),ready=false,v=0;
if(img&&img.decode){img.decode().then(function(){ready=true},function(){ready=true})}else ready=true;
function draw(x){var p=Math.min(100,Math.round(x*100));if(c)c.textContent=p>99?"100":("0"+p).slice(-2);if(l)l.style.transform="scaleX("+x+")"}
function tick(){var n=performance.now(),tg=ready?1:Math.min(.9,(n-t0)/1100);v+=(tg-v)*(ready?.22:.12);if(ready&&v>.995)v=1;
if((ready&&v>=1&&n-t0>450)||n>=fadeAt){draw(1);if(L)L.classList.add("loader--out");setTimeout(function(){if(L)L.style.display="none";go()},${FADE});return}
draw(v);requestAnimationFrame(tick)}
requestAnimationFrame(tick);
})()`;
