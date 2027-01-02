import {createClient} from './vendor/supabase.js'
import {url,key} from './live-project.js'

const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}})
const wins=new Map()
const table='shadrop_live_wins'
const giftsByImage=new Map()
for(const box of Object.values(window.SHADROP_CASES||{})){
 for(const reward of box.rewards)giftsByImage.set(new URL(reward.image,document.baseURI).href,{price:reward.value,collection:reward.collection,name:reward.name})
}
let loadingGifts=false
function loadGifts(){
 if(loadingGifts||!window.ShadropGifts)return
 loadingGifts=true
 window.ShadropGifts.load().then(gifts=>{
  for(const gift of gifts){
   if(!gift.image)continue
   const url=gift.image.split('?')[0]
   if(gift.price!=null||!giftsByImage.has(url))giftsByImage.set(url,gift)
  }
  draw()
 }).catch(()=>{loadingGifts=false})
}
const shared=document.getElementById('sharedWins')
const feed=shared.querySelector('.sd-live')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')

function edges(){
 const left=feed.scrollLeft
 const right=feed.scrollWidth-feed.clientWidth-left
 feed.style.setProperty('--left',Math.min(24,Math.max(0,left))+'px')
 feed.style.setProperty('--right',Math.min(36,Math.max(0,right))+'px')
}
// Touch and trackpad use the browser's native scrolling.
let dragX
feed.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='mouse'||e.button!==0)return
 feed.setPointerCapture(e.pointerId)
 dragX=e.clientX
})
feed.addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse'||!feed.hasPointerCapture(e.pointerId))return
 feed.scrollLeft+=dragX-e.clientX
 dragX=e.clientX
})
feed.addEventListener('scroll',edges,{passive:true})
new ResizeObserver(edges).observe(feed)

const giftLights={
 'Gift Box':'#ff922f','Birthday Cake':'#ff699f','Teddy Bear':'#ffa733',
 Heart:'#ff547a',Rose:'#fa485e',Champagne:'#66cd7e',Bouquet:'#eb73f6',
 Rocket:'#fc844a',Trophy:'#ffbd36',Diamond:'#29afff','Diamond Ring':'#a791ff'
}
function updateCard(item,win){
 const caption=item.querySelector('small')
 const art=item.querySelector('.sd-live-prize img')
 const gift=win.image&&giftsByImage.get(art.src.split('?')[0])
 if(win.image&&!gift)loadGifts()
 const amount=win.amount_thirds!=null?win.amount_thirds/3:gift?.price
 if(gift){
  const rarity=window.ShadropGifts?.getRarityInfo(gift.price)
  if(rarity){
   item.dataset.rarity=rarity.key
   item.style.setProperty('--win-color',(!gift.collection&&giftLights[gift.name])||rarity.color)
  }
  if(gift.name)art.alt=[gift.collection,gift.name].filter(Boolean).join(' · ')
  if(amount==null&&gift.collection)caption.textContent=gift.collection
 }
 const c=window.ShadropCurrency
 if(!c||!Number.isFinite(amount)||Number(caption.dataset.amount)===amount&&caption.dataset.unit===c.code)return
 caption.dataset.amount=amount
 caption.dataset.unit=c.code
 const value=document.createElement('span')
 if(c.convert(amount)<.1)value.dataset.precise=''
 c.bind(value,amount)
 caption.toggleAttribute("data-wide",value.textContent.length>=7)
 const icon=new Image()
 icon.src=c.icon()
 icon.dataset.unit=c.code
 icon.alt=c.name
 caption.replaceChildren(value,icon)
}
function card(win){
 const item=document.createElement('article')
 item.className='sd-live-card'
 item.dataset.win=win.id
 item.toggleAttribute('data-balance',!win.image)
 item.innerHTML='<span class="sd-avatar"></span><b></b><small></small><span class="sd-live-prize"><img alt=""><i aria-hidden="true"></i></span>'
 const avatar=item.firstElementChild
 const name=win.player_name?.trim()||'Игрок'
 avatar.setAttribute('aria-hidden','true')
 avatar.textContent=Array.from(name)[0].toUpperCase()
 if(win.avatar){
  const img=new Image()
  img.alt='';img.referrerPolicy='no-referrer'
  img.onload=()=>avatar.replaceChildren(img)
  img.src=win.avatar
 }
 item.querySelector('b').textContent=name
 const isCase=!win.image&&win.game==='case'
 const isRocket=win.game==='rocket'
 if(isRocket)item.dataset.game='rocket'
 const box=isCase&&window.SHADROP_CASES?.[win.case_slug]
 const label=win.image?'Подарок':isCase?box?.name||'Кейс':isRocket?'Ракета':'Апгрейд'
 item.querySelector('small').textContent=label
 const art=item.querySelector('.sd-live-prize img')
 art.alt=label
 art.onerror=()=>{art.onerror=null;art.src='assets/icons/shadrop-3d/gift.png'}
 const gameIcon=isRocket?'assets/icons/games/redo-rocket.webp':'assets/icons/shadrop-3d/upgrade.png'
 art.src=win.image||(isCase?box?.image||'assets/icons/shadrop-3d/gift.png':gameIcon)
 updateCard(item,win)
 return item
}
function draw(freshOnly=false){
 const first=feed.firstElementChild
 const scroll=feed.scrollLeft
 const before=first?.offsetLeft
 for(const node of [...feed.children])if(!wins.has(Number(node.dataset.win)))node.remove()
 let cursor=feed.firstElementChild
 for(const win of wins.values()){
  if(Number(cursor?.dataset.win)===win.id){
   if(!freshOnly)updateCard(cursor,win)
   cursor=cursor.nextElementSibling
  }else feed.insertBefore(card(win),cursor)
 }
 // Keep older wins in place when someone is reading back.
 if(first?.isConnected && first!==feed.firstElementChild && feed.clientWidth){
  const shift=first.offsetLeft-before
  if(scroll>1)feed.scrollLeft=scroll+shift
  else if(!reduced.matches){
   const fresh=feed.firstElementChild
   fresh.querySelector(".sd-live-prize img").animate([{transform:"scale(.6) rotate(-12deg)"},{transform:"scale(1.1) rotate(4deg)",offset:.65},{transform:"none"}],{duration:480,easing:"ease-out"})
   for(const node of feed.children){
    if(node.offsetLeft-fresh.offsetLeft>feed.clientWidth+shift)break
    node.animate([{transform:'translateX(-'+shift+'px)'},{transform:'none'}],
     {duration:420,easing:'cubic-bezier(.2,.8,.25,1)'})
   }
  }
 }
 edges()
}
function merge(rows){
 const all=[...wins.values(),...rows].sort((a,b)=>b.id-a.id)
 wins.clear()
 for(const win of all){wins.set(win.id,win);if(wins.size===20)break}
 draw(rows.length===1)
}
let refreshing=false
async function refresh(){
 if(document.hidden||refreshing)return
 refreshing=true
 try{
  const {data}=await client.from(table).select('*').order('id',{ascending:false}).limit(20)
  feed.dataset.empty=data?'Пока нет побед':'Лента временно недоступна'
  if(data)merge(data)
 }finally{refreshing=false}
}
let connected=false
client.channel('shadrop-wins').on('postgres_changes',{event:'INSERT',schema:'public',table},({new:win})=>merge([win]))
 .subscribe(status=>{connected=status==='SUBSCRIBED';shared.toggleAttribute('data-connected',connected);if(connected)refresh()})
refresh()
setInterval(()=>{if(!connected)refresh()},15000)
document.addEventListener('visibilitychange',refresh)
document.addEventListener('currency:changed',()=>draw())
