import {createClient} from './vendor/supabase.js'
import {url,key} from './live-project.js'

const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}})
const wins=new Map()
const table='shadrop_live_wins'
const giftsByImage=new Map()
for(const box of Object.values(window.SHADROP_CASES||{})){
 for(const reward of box.rewards)giftsByImage.set(new URL(reward.image,document.baseURI).href,{price:reward.value})
}
let loadingGifts=false
function loadGifts(){
 if(loadingGifts||!window.ShadropGifts||![...wins.values()].some(win=>win.image))return
 loadingGifts=true
 window.ShadropGifts.load().then(gifts=>{
  for(const gift of gifts)if(gift.image)giftsByImage.set(gift.image.split('?')[0],gift)
  draw()
 }).catch(()=>{loadingGifts=false})
}
function updateCard(item,win){
 const caption=item.querySelector('small')
 const gift=win.image&&giftsByImage.get(item.lastElementChild.src.split('?')[0])
 if(gift?.rarity)item.dataset.rarity=gift.rarity
 if(gift?.rarity_color)item.style.setProperty('--win-color',gift.rarity_color)
 const amount=win.amount_thirds!=null?win.amount_thirds/3:gift?.price
 const c=window.ShadropCurrency
 if(!c||!Number.isFinite(amount)||caption.dataset.currency===c.code)return
 caption.dataset.currency=c.code
 const icon=new Image()
 icon.src=c.icon()
 icon.alt=c.units[c.code][0]
 caption.replaceChildren('+'+c.funds(amount),icon)
}
function card(win){
 const item=document.createElement('article')
 item.className='sd-live-card'
 item.dataset.win=win.id
 item.innerHTML='<span class="sd-avatar"></span><div><b></b><small></small></div><img alt="">'
 const avatar=item.firstElementChild
 avatar.textContent=Array.from(win.player_name)[0].toUpperCase()
 if(win.avatar){
  const img=new Image()
  img.alt='';img.referrerPolicy='no-referrer'
  img.onload=()=>avatar.replaceChildren(img)
  img.src=win.avatar
 }
 item.querySelector('b').textContent=win.player_name
 const art=item.lastElementChild
 art.src=win.image||'assets/icons/light/games/upgrade.webp'
 art.alt=win.image?'Подарок':'Апгрейд'
 updateCard(item,win)
 return item
}
function draw(){
 loadGifts()
 for(const feed of document.querySelectorAll('.sd-live')){
  for(const node of feed.children)if(!wins.has(Number(node.dataset.win)))node.remove()
  let cursor=feed.firstElementChild
  for(const win of wins.values()){
   if(Number(cursor?.dataset.win)===win.id){
    updateCard(cursor,win)
    cursor=cursor.nextElementSibling
   }else{
    const node=card(win)
    feed.insertBefore(node,cursor)
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
     node.animate([{opacity:0,transform:'translateX(-10px)'},{opacity:1,transform:'none'}],{duration:280})
   }
  }
 }
}
function merge(rows){
 const all=[...wins.values(),...rows].sort((a,b)=>b.id-a.id)
 wins.clear()
 for(const win of all){wins.set(win.id,win);if(wins.size===20)break}
 draw()
}
async function refresh(){
 if(document.hidden)return
 const {data}=await client.from(table).select('*').order('id',{ascending:false}).limit(20)
 if(data)merge(data)
}
let connected=false
client.channel('shadrop-wins').on('postgres_changes',{event:'INSERT',schema:'public',table},({new:win})=>merge([win]))
 .subscribe(status=>{connected=status==='SUBSCRIBED';if(connected)refresh()})
refresh()
setInterval(()=>{if(!document.hidden){draw();if(!connected)refresh()}},15000)
document.addEventListener('visibilitychange',refresh)
document.addEventListener('currency:changed',draw)
new MutationObserver(records=>{
 if(records.some(r=>Array.from(r.addedNodes).some(n=>n.nodeType===1&&(n.matches('.sd-live')||n.querySelector('.sd-live')))))draw()
}).observe(document.body,{childList:true,subtree:true})
