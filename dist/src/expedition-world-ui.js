import {regionNames} from './expedition-regional-ui.js';

const compactNumber=new Intl.NumberFormat('zh-CN',{notation:'compact',maximumFractionDigits:1});
export const mapNumber=n=>n>=100000?compactNumber.format(n):n.toLocaleString('zh-CN');

export function worldHud(region,overview,paused){
 return `<canvas class="exp-world" aria-label="垂直俯视探索地图，点击地面行军"></canvas>
 <div class="exp-map-info">
  <header class="exp-wallet">
   <button data-exp="region-menu" aria-label="查看地区通路">${regionNames[region]} <i>⌄</i></button>
   <span id="exp-food"></span><span id="exp-gold"></span><span id="exp-army"></span>
   <button class="exp-day-clock" data-exp="clock-help" aria-label="查看一天时间与日结说明">
    <b id="exp-day"></b> <strong id="exp-time"></strong>
    <progress id="exp-day-progress" max="120" value="0" aria-label="当天已过时间"></progress>
   </button>
  </header>
  <details class="map-goal" name="map-disclosure">
   <summary><span id="exp-goal"></span></summary>
   <div><p id="exp-goal-detail"></p><small id="exp-progress"></small></div>
  </details>
  <output id="exp-day-result" class="exp-day-result" role="status"></output>
 </div>
 <aside class="map-controls">
  <button data-exp="overview" aria-label="${overview?'跟随队伍':'地图总览'}" title="${overview?'跟随队伍':'地图总览'}" aria-pressed="${overview}">⌖</button>
  <button data-exp="pause" aria-label="${paused?'继续':'暂停'}" title="${paused?'继续':'暂停'}" aria-pressed="${paused}">${paused?'▶':'Ⅱ'}</button>
  <details class="map-tools" name="map-disclosure"><summary aria-label="指引与设置" title="指引与设置">?</summary>
   <div><button data-exp="briefing">远征指引</button><button data-exp="settings">设置与存档</button>
    <button data-exp="end-day">结束今日</button><small id="exp-day-preview"></small>
    <small id="exp-clock-status"></small><small id="exp-save"></small></div>
  </details>
 </aside>
 <div class="exp-joystick" role="group" aria-label="拖动摇杆移动队伍"><span></span></div>
 <div class="exp-near" id="exp-near"></div>
 <nav class="exp-nav" aria-label="远征功能">
  <button data-exp="army">军队</button><button data-exp="camp">营地</button>
  <button data-exp="growth">成长</button><button data-exp="regions">地区</button>
 </nav>`;
}
