// Static decoration only: no user content, account data or authentication state.
export function christmasDecorations() {
  const lights = Array.from({ length: 28 }, (_, i) => `<i style="--bulb:${i % 4};--delay:${-(i % 7) / 2}s"></i>`).join('');
  const snow = Array.from({ length: 32 }, (_, i) => `<i style="--left:${(i * 37 + 11) % 100}%;--size:${i % 3 + 2}px;--duration:${14 + i % 13}s;--delay:${-(i * 1.7)}s;--drift:${i % 2 ? 54 : -42}px"></i>`).join('');
  return `<div class="holiday-atmosphere" aria-hidden="true"><div class="holiday-lights">${lights}</div><div class="holiday-snow">${snow}</div></div><div class="holiday-controls" role="group" aria-label="圣诞主题设置"><button type="button" data-holiday-theme aria-pressed="true"><span aria-hidden="true">✦</span> 圣诞模式</button><button type="button" data-holiday-motion aria-pressed="true" aria-label="暂停飘雪">暂停飘雪</button></div>`;
}
export function christmasBanner() {
  return '<section class="holiday-banner" aria-label="圣诞节快乐"><div class="holiday-banner-copy"><span class="holiday-kicker">THE CHRISTMAS EDITION <span aria-hidden="true">✦</span> SMA CENTER</span><h2>Merry Christmas<span aria-hidden="true">.</span></h2><p>把灵感点亮，把美好收藏。圣诞快乐！</p><span class="holiday-note"><i aria-hidden="true"></i> 愿每一份热爱，都有回响</span></div><div class="holiday-banner-art" aria-hidden="true"></div><span class="holiday-postmark" aria-hidden="true">NORTH POLE<br>25 DEC<br>WITH LOVE</span></section>';
}
export function christmasWelcome() {
  return '<section class="holiday-auth-story" aria-label="圣诞快乐"><span class="holiday-kicker">SMA CENTER · CHRISTMAS SPECIAL</span><h2>让灵感，<br>闪闪发光<span>✦</span></h2><p>所有热爱，都值得一份盛大的节日礼物。</p><div class="holiday-auth-art" aria-hidden="true"></div><span class="holiday-auth-signature">Merry everything. Happy always.</span></section>';
}
