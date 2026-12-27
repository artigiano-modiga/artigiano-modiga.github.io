const $=s=>document.querySelector(s)
const modal=$('dialog'), hero=$('#home')
titles.forEach((title,i)=>{
 const src='mini'+i+'.webp'
 if(i<4){
 const image=new Image()
 image.src='opera'+i+'.webp'
 image.alt=title
 $('.photos').append(image)
 }
 const card=document.createElement('button')
 card.dataset.category=categories[i]
 card.className='reveal'
 card.innerHTML='<span><img loading="lazy" src="'+src+'" alt=""></span>'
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
let slide=0, photo=0
const slides=document.querySelectorAll('.photos img')
$('#total').textContent=String(slides.length).padStart(2,'0')
change(0)
function change(n){
 slides[slide].classList.remove('active')
 slide=(n+slides.length)%slides.length
 slides[slide].classList.add('active')
 $('#current').textContent='0'+(slide+1)
 $('.track div').style.width=(slide+1)*100/slides.length+'%'
}
function show(n){
 photo=n
 $('dialog img').src='opera'+photo+'.webp'
 $('dialog img').alt=titles[photo]
 $('.caption').textContent=titles[photo]+' · '+(filtered.indexOf(photo)+1)+' / '+filtered.length
}
for(const area of [hero,modal]){
 const move=d=>area===hero?change(slide+d):show(filtered[(filtered.indexOf(photo)+d+filtered.length)%filtered.length])
 area.querySelector('.prev').onclick=()=>move(-1)
 area.querySelector('.next').onclick=()=>move(1)
 area.onkeydown=e=>{if(e.key==='ArrowRight')move(1);if(e.key==='ArrowLeft')move(-1)}
 let start
 area.ontouchstart=e=>start=e.touches[0]
 area.ontouchend=e=>{
 const end=e.changedTouches[0], dx=start.clientX-end.clientX
 if(Math.abs(dx)>Math.max(55,Math.abs(start.clientY-end.clientY)))move(Math.sign(dx))
 }
}
$('.close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.target===modal)modal.close()}
const toggle=$('#toggle'),menu=$('nav')
function expand(open){menu.classList.toggle('open',open);toggle.setAttribute('aria-expanded',open)}
toggle.onclick=()=>expand(!menu.classList.contains('open'))
document.addEventListener('click',e=>{if(!toggle.contains(e.target))expand(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape' && menu.classList.contains('open')){expand(false);toggle.focus()}})
const observer=new IntersectionObserver(items=>items.forEach(item=>{
 if(item.isIntersecting){item.target.classList.add('show');observer.unobserve(item.target)}
}))
document.querySelectorAll('.reveal').forEach(el=>observer.observe(el))
