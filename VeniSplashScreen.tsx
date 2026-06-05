/**
 * VeniSplashScreen.tsx
 *
 * Animated splash screen for Veni app.
 * Uses react-native-webview to render the HTML animation.
 *
 * Install dependency:
 *   npx expo install react-native-webview
 *   # or: yarn add react-native-webview
 *
 * Usage:
 *   import VeniSplashScreen from './VeniSplashScreen';
 *
 *   function App() {
 *     const [showSplash, setShowSplash] = useState(true);
 *
 *     if (showSplash) {
 *       return <VeniSplashScreen onComplete={() => setShowSplash(false)} />;
 *     }
 *     return <MainApp />;
 *   }
 */

import React, { useRef, useCallback } from 'react';
import { View, StyleSheet, StatusBar, Platform } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

// ── Inline HTML (splash.html content) ──
const SPLASH_HTML = `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:100%;height:100%;overflow:hidden;background:#FAFBF7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif}
#splash{width:100%;height:100%;position:relative;overflow:hidden;background:#FAFBF7}
#page1{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;transition:opacity .6s ease,transform .6s ease}
#stars-container{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.star{position:absolute;border-radius:50%;animation:twinkle ease-in-out infinite}
#mascot-wrap{opacity:0;transform:scale(0) rotate(-20deg);transition:all .8s cubic-bezier(.34,1.56,.64,1)}
#mascot-svg{animation:float 2s ease-in-out infinite}
#bounce-dots{display:flex;gap:12px;margin-top:24px;opacity:0;transition:opacity .5s ease 1.2s}
.bdot{width:14px;height:14px;border-radius:50%;display:inline-block;animation:bdot-bounce .6s ease infinite}
.bdot:nth-child(1){animation-delay:0s}
.bdot:nth-child(2){animation-delay:.15s}
.bdot:nth-child(3){animation-delay:.3s}
.bdot:nth-child(4){animation-delay:.45s}
#page2{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;opacity:0;transform:translateY(40px);transition:opacity .8s ease,transform .8s ease;pointer-events:none}
#confetti-container{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.confetti-piece{position:absolute;top:-10px;animation:confetti-fall linear forwards}
#mascot2-wrap{opacity:0;transform:translateY(30px);transition:all .6s cubic-bezier(.34,1.56,.64,1) .2s}
#logo-wrap{margin-top:20px;opacity:0;transform:scale(.5);transition:all .7s cubic-bezier(.34,1.56,.64,1) .5s}
#tagline{margin-top:16px;opacity:0;transform:translateY(10px);transition:all .5s ease 1s}
#tagline span{font-size:16px;font-weight:600;color:#03594D;letter-spacing:2px}
#start-btn{margin-top:32px;opacity:0;transform:scale(.8);transition:all .5s cubic-bezier(.34,1.56,.64,1) 1.3s;padding:14px 48px;border-radius:50px;border:2.5px solid #03594D;background:#83EEA6;color:#03594D;font-size:16px;font-weight:600;cursor:pointer;letter-spacing:1px;-webkit-tap-highlight-color:transparent}
#start-btn:active{background:#FEC067;transform:scale(.95)!important}
@keyframes twinkle{0%,100%{opacity:.15;transform:scale(.5)}50%{opacity:.7;transform:scale(1.2)}}
@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
@keyframes bdot-bounce{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-16px) scale(1.2)}}
@keyframes confetti-fall{0%{transform:translateY(-20px) rotate(0deg);opacity:1}100%{transform:translateY(100vh) rotate(720deg);opacity:0}}
</style>
</head>
<body>
<div id="splash">
<div id="page1">
  <div id="stars-container"></div>
  <div id="mascot-wrap">
    <svg id="mascot-svg" width="140" height="119" viewBox="0 0 160 136" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M124 64C143.882 64 160 80.1178 160 100C160 119.882 143.882 136 124 136H36C16.1178 136 0 119.882 0 100C0 80.1178 16.1178 64 36 64H124ZM73.5996 108.8C73.5996 109.64 73.7653 110.473 74.0869 111.249C74.4085 112.026 74.8803 112.731 75.4746 113.325C76.0689 113.919 76.7744 114.391 77.5508 114.713C78.3272 115.034 79.1597 115.2 80 115.2C80.8403 115.2 81.6729 115.034 82.4492 114.713C83.2256 114.391 83.9312 113.919 84.5254 113.325C85.1196 112.731 85.5905 112.025 85.9121 111.249C86.2337 110.473 86.3994 109.64 86.3994 108.8H73.5996ZM60.8008 89.6006C57.2662 89.6006 54.4004 92.4654 54.4004 96C54.4004 99.5346 57.2662 102.4 60.8008 102.4C64.3352 102.4 67.2002 99.5345 67.2002 96C67.2001 92.4656 64.3352 89.6008 60.8008 89.6006ZM99.2002 89.6006C95.6656 89.6006 92.7999 92.4654 92.7998 96C92.7998 99.5346 95.6656 102.4 99.2002 102.4C102.735 102.4 105.6 99.5345 105.6 96C105.6 92.4656 102.735 89.6008 99.2002 89.6006Z" fill="#03594D"/>
      <rect x="34" y="24" width="40" height="40" fill="#03594D"/>
      <ellipse cx="54" cy="24" rx="20" ry="24" fill="#03594D"/>
      <rect x="86" y="24" width="40" height="40" fill="#03594D"/>
      <ellipse cx="106" cy="24" rx="20" ry="24" fill="#03594D"/>
    </svg>
  </div>
  <div id="bounce-dots">
    <span class="bdot" style="background:#FEC067"></span>
    <span class="bdot" style="background:#83EEA6"></span>
    <span class="bdot" style="background:#03594D"></span>
    <span class="bdot" style="background:#FCCDDC"></span>
  </div>
</div>
<div id="page2">
  <div id="confetti-container"></div>
  <div id="mascot2-wrap">
    <svg width="100" height="85" viewBox="0 0 160 136" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M124 64C143.882 64 160 80.1178 160 100C160 119.882 143.882 136 124 136H36C16.1178 136 0 119.882 0 100C0 80.1178 16.1178 64 36 64H124ZM73.5996 108.8C73.5996 109.64 73.7653 110.473 74.0869 111.249C74.4085 112.026 74.8803 112.731 75.4746 113.325C76.0689 113.919 76.7744 114.391 77.5508 114.713C78.3272 115.034 79.1597 115.2 80 115.2C80.8403 115.2 81.6729 115.034 82.4492 114.713C83.2256 114.391 83.9312 113.919 84.5254 113.325C85.1196 112.731 85.5905 112.025 85.9121 111.249C86.2337 110.473 86.3994 109.64 86.3994 108.8H73.5996ZM60.8008 89.6006C57.2662 89.6006 54.4004 92.4654 54.4004 96C54.4004 99.5346 57.2662 102.4 60.8008 102.4C64.3352 102.4 67.2002 99.5345 67.2002 96C67.2001 92.4656 64.3352 89.6008 60.8008 89.6006ZM99.2002 89.6006C95.6656 89.6006 92.7999 92.4654 92.7998 96C92.7998 99.5346 95.6656 102.4 99.2002 102.4C102.735 102.4 105.6 99.5345 105.6 96C105.6 92.4656 102.735 89.6008 99.2002 89.6006Z" fill="#03594D"/>
      <rect x="34" y="24" width="40" height="40" fill="#03594D"/>
      <ellipse cx="54" cy="24" rx="20" ry="24" fill="#03594D"/>
      <rect x="86" y="24" width="40" height="40" fill="#03594D"/>
      <ellipse cx="106" cy="24" rx="20" ry="24" fill="#03594D"/>
    </svg>
  </div>
  <div id="logo-wrap">
    <svg width="220" height="84" viewBox="0 0 302 115" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M93.2321 37.0719L65.0721 107.088H35.1201L6.96009 37.0719H36.6561L50.7361 74.5759L65.8401 37.0719H93.2321Z" fill="#FCCDDC"/>
      <path d="M134.832 86.9919C137.904 86.9919 140.464 86.6079 142.512 85.8399C144.645 85.0719 146.949 83.7492 149.424 81.8719L164.528 97.1039C157.531 104.613 147.333 108.368 133.936 108.368C125.488 108.368 118.064 106.832 111.664 103.76C105.264 100.603 100.315 96.2506 96.8161 90.7039C93.3174 85.1572 91.5681 78.9279 91.5681 72.0159C91.5681 65.0186 93.3174 58.7892 96.8161 53.3279C100.315 47.7812 105.093 43.4719 111.152 40.3999C117.296 37.3279 124.165 35.7919 131.76 35.7919C138.672 35.7919 145.029 37.1999 150.832 40.0159C156.635 42.7466 161.243 46.8426 164.656 52.3039C168.069 57.6799 169.776 64.1226 169.776 71.6319L121.904 80.8479C124.037 84.9439 128.347 86.9919 134.832 86.9919ZM131.888 55.5039C128.56 55.5039 125.829 56.4852 123.696 58.4479C121.648 60.4106 120.411 63.3119 119.984 67.1519L142.384 62.7999C141.616 60.5812 140.293 58.8319 138.416 57.5519C136.624 56.1866 134.448 55.5039 131.888 55.5039Z" fill="#FFFF95"/>
      <path d="M227.045 35.7919C235.664 35.7919 242.576 38.3946 247.781 43.5999C253.072 48.8052 255.717 56.6559 255.717 67.1519V107.088H226.789V72.1439C226.789 64.1226 223.93 60.1119 218.213 60.1119C214.97 60.1119 212.325 61.2639 210.277 63.5679C208.314 65.7866 207.333 69.3279 207.333 74.1919V107.088H178.405V37.0719H205.925V43.9839C208.656 41.2532 211.813 39.2052 215.397 37.8399C218.981 36.4746 222.864 35.7919 227.045 35.7919Z" fill="#FEC067"/>
      <path d="M267.78 37.0719H296.708V107.088H267.78V37.0719ZM282.244 31.4399C277.039 31.4399 272.815 30.0746 269.572 27.3439C266.415 24.5279 264.836 20.9866 264.836 16.7199C264.836 12.4532 266.415 8.95455 269.572 6.22388C272.815 3.40789 277.039 1.99989 282.244 1.99989C287.535 1.99989 291.759 3.32255 294.916 5.96789C298.073 8.61322 299.652 12.0266 299.652 16.2079C299.652 20.6452 298.073 24.3146 294.916 27.2159C291.759 30.0319 287.535 31.4399 282.244 31.4399Z" fill="#83EEA6"/>
    </svg>
  </div>
  <div id="tagline"><span>Keşfetmeye Hazır Mısın?</span></div>
  <button id="start-btn">Başla!</button>
</div>
</div>
<script>
function notifyRN(type,data){if(window.ReactNativeWebView){window.ReactNativeWebView.postMessage(JSON.stringify({type:type,data:data||{}}))}}
var starsC=document.getElementById('stars-container');var colors=['#FCCDDC','#83EEA6','#FEC067','#03594D'];
for(var i=0;i<25;i++){var s=document.createElement('div');s.className='star';var sz=4+Math.random()*6;s.style.width=sz+'px';s.style.height=sz+'px';s.style.left=Math.random()*100+'%';s.style.top=Math.random()*100+'%';s.style.background=colors[Math.floor(Math.random()*colors.length)];s.style.animationDuration=(1.5+Math.random()*2)+'s';s.style.animationDelay=(Math.random()*2)+'s';starsC.appendChild(s)}
notifyRN('splash_started');
setTimeout(function(){var mw=document.getElementById('mascot-wrap');mw.style.opacity='1';mw.style.transform='scale(1) rotate(0deg)'},300);
setTimeout(function(){document.getElementById('bounce-dots').style.opacity='1'},1000);
setTimeout(function(){var p1=document.getElementById('page1');p1.style.opacity='0';p1.style.transform='scale(0.9) translateY(-30px)';notifyRN('page_transition',{from:1,to:2})},3000);
setTimeout(function(){var p2=document.getElementById('page2');p2.style.opacity='1';p2.style.transform='translateY(0)';p2.style.pointerEvents='auto';var confC=document.getElementById('confetti-container');var cc=['#FCCDDC','#83EEA6','#FEC067','#FFFF95','#03594D'];for(var i=0;i<40;i++){var c=document.createElement('div');c.className='confetti-piece';c.style.width=(8+Math.random()*10)+'px';c.style.height=(6+Math.random()*8)+'px';c.style.left=Math.random()*100+'%';c.style.background=cc[Math.floor(Math.random()*cc.length)];c.style.borderRadius=Math.random()>.5?'50%':'2px';c.style.animationDuration=(1.5+Math.random()*2)+'s';c.style.animationDelay=(Math.random()*1)+'s';confC.appendChild(c)}},3600);
setTimeout(function(){var m2=document.getElementById('mascot2-wrap');m2.style.opacity='1';m2.style.transform='translateY(0)'},3800);
setTimeout(function(){var lw=document.getElementById('logo-wrap');lw.style.opacity='1';lw.style.transform='scale(1)'},4100);
setTimeout(function(){var tl=document.getElementById('tagline');tl.style.opacity='1';tl.style.transform='translateY(0)'},4600);
setTimeout(function(){var btn=document.getElementById('start-btn');btn.style.opacity='1';btn.style.transform='scale(1)';notifyRN('splash_ready')},5000);
setInterval(function(){var mw=document.getElementById('mascot-wrap');if(mw&&mw.style.opacity==='1'){mw.style.transition='transform 0.3s ease';mw.style.transform='scale(1) rotate(5deg)';setTimeout(function(){mw.style.transform='scale(1) rotate(-5deg)'},150);setTimeout(function(){mw.style.transform='scale(1) rotate(0deg)'},300)}},3000);
document.getElementById('start-btn').addEventListener('click',function(){notifyRN('splash_complete')});
</script>
</body>
</html>`;

// ── Props ──
interface VeniSplashScreenProps {
  /** Called when the user taps "Başla!" */
  onComplete: () => void;
  /** Called at each animation milestone (optional) */
  onEvent?: (event: SplashEvent) => void;
}

type SplashEvent = {
  type: 'splash_started' | 'page_transition' | 'splash_ready' | 'splash_complete';
  data?: Record<string, unknown>;
};

export default function VeniSplashScreen({ onComplete, onEvent }: VeniSplashScreenProps) {
  const webViewRef = useRef<WebView>(null);

  const handleMessage = useCallback(
    (event: WebViewMessageEvent) => {
      try {
        const msg: SplashEvent = JSON.parse(event.nativeEvent.data);

        // Notify parent of all events
        onEvent?.(msg);

        // "Başla!" button tapped → dismiss splash
        if (msg.type === 'splash_complete') {
          onComplete();
        }
      } catch {
        // Ignore non-JSON messages
      }
    },
    [onComplete, onEvent],
  );

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor="#FAFBF7"
        translucent={false}
      />
      <WebView
        ref={webViewRef}
        source={{ html: SPLASH_HTML }}
        style={styles.webview}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled={false}
        scrollEnabled={false}
        bounces={false}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        onMessage={handleMessage}
        // Prevents white flash on Android
        androidLayerType="hardware"
        // Transparent background to match
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        overScrollMode="never"
        contentMode="mobile"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFBF7',
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});
