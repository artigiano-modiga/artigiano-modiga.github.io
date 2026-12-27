const $=s=>document.querySelector(s)
const modal=$('dialog'), hero=$('#home')
titles.forEach((title,i)=>{
 const src='mini'+i+'.webp'
 const card=document.createElement('button')
 card.dataset.category=categories[i]
 card.className='reveal'
 card.innerHTML='<span><img loading="lazy" src="'+src+'" alt=""><svg class="expand" aria-hidden="true"><use href="#expand"/></svg></span>'
 card.append(title)
 card.onclick=()=>{show(i);modal.showModal()}
 $('#grid').append(card)
})
let filtered=titles.map((_,i)=>i)
for(const name of ['Tutti',...new Set(categories)]){
 const button=document.createElement('button')
 button.textContent=name
 button.setAttribute('aria-pressed',String(name==='Tutti'))
 button.onclick=()=>{
  for(const other of $('#filters').children)other.setAttribute('aria-pressed',String(other===button))
  filtered=[]
  Array.from($('#grid').children).forEach((item,i)=>{
   item.hidden=name!=='Tutti' && item.dataset.category!==name
   if(!item.hidden)filtered.push(i)
  })
 }
 $('#filters').append(button)
}
// Il cambio di foto parte solo quando l’immagine successiva è pronta.
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const backdrop = $('.photos')
const sequence = [0, 1, 2, 3, 4]
let photo = 0
let visible = false
let index = 0
let timer
let generation = 0

function schedule(){
  clearTimeout(timer)
  const run = ++generation
  if(!visible || document.hidden || motion.matches) return

  timer = setTimeout(async () => {
    const id = sequence[index]
    const frame = document.createElement('picture')
    if(id === 4){
      const source = document.createElement('source')
      source.media = '(max-width:600px)'
      source.srcset = 'opera5.webp'
      frame.append(source)
    }
    const image = new Image()
    image.alt = ''
    frame.append(image)
    image.src = 'opera' + id + '.webp'
    try {
      await image.decode()
    } catch {
      if(run === generation){
        index = (index+1) % sequence.length
        schedule()
      }
      return
    }
    if(run !== generation) return
    index = (index+1) % sequence.length
    const old = backdrop.firstElementChild
    frame.className = 'incoming'
    backdrop.append(frame)
    setTimeout(() => {
      old.remove()
      frame.className = 'active'
    }, 1900)
    schedule()
  }, 6800)
}
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting
  schedule()
}).observe(hero)
document.addEventListener('visibilitychange', schedule)
motion.addEventListener('change', schedule)

function show(n){
 photo=n
 $('dialog img').src='opera'+photo+'.webp'
 $('dialog img').alt=titles[photo]
 $('.caption').textContent=titles[photo]+' · '+(filtered.indexOf(photo)+1)+' / '+filtered.length
}
function move(d){
  show(filtered[(filtered.indexOf(photo)+d+filtered.length)%filtered.length])
}
modal.querySelector('.prev').onclick=()=>move(-1)
modal.querySelector('.next').onclick=()=>move(1)
modal.onkeydown=e=>{
  if(e.key==='ArrowRight')move(1)
  if(e.key==='ArrowLeft')move(-1)
}
let start
modal.ontouchstart=e=>start=e.touches[0]
modal.ontouchend=e=>{
  if(!start)return
  const end=e.changedTouches[0], dx=start.clientX-end.clientX
  if(Math.abs(dx)>Math.max(55,Math.abs(start.clientY-end.clientY)))move(Math.sign(dx))
  start=null
}
$('.close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.target===modal)modal.close()}
const toggle=$('#toggle'),menu=$('nav')
function expand(open){menu.classList.toggle('open',open);toggle.setAttribute('aria-expanded',open)}
toggle.onclick=()=>expand(!menu.classList.contains('open'))
document.addEventListener('click',e=>{if(!toggle.contains(e.target))expand(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape' && menu.classList.contains('open')){expand(false);toggle.focus()}})
document.querySelectorAll('.service button').forEach(button=>{
  const description=document.getElementById(button.getAttribute('aria-controls'))
  button.addEventListener('click',()=>{
    const expanded=button.getAttribute('aria-expanded')==='true'
    button.setAttribute('aria-expanded',String(!expanded))
    description.setAttribute('aria-hidden',String(expanded))
  })
})
const observer=new IntersectionObserver(items=>items.forEach(item=>{
 if(item.isIntersecting){item.target.classList.add('show');observer.unobserve(item.target)}
}))
document.querySelectorAll('.reveal').forEach(el=>observer.observe(el))
