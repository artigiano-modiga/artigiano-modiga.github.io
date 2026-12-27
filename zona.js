(() => {
  'use strict'
  const center = [41.6693, 12.5014]
  const radius = 30000
  const earth = 6371000
  const rad = Math.PI / 180
  const get = id => document.getElementById('zone-' + id)
  const form = get('form')
  const query = get('query')
  const feedback = get('feedback')
  const result = get('result')
  const options = get('options')
  const canvas = get('map')
  const tools = document.querySelector('.zone-tools')
  let map, marker, circle, selection, pending, revision = 0
  let fullView = true

  // Il cerchio e il calcolo usano lo stesso modello sferico.
  function distance([lat, lon]) {
    const a = Math.sin((lat-center[0])*rad/2)**2 +
      Math.cos(center[0]*rad)*Math.cos(lat*rad)*Math.sin((lon-center[1])*rad/2)**2
    return 2*earth*Math.asin(Math.sqrt(Math.min(1,a)))
  }
  function perimeter() {
    const d = radius/earth, lat = center[0]*rad
    return Array.from({length:360}, (_, i) => {
      const bearing = i*rad
      const y = Math.asin(Math.sin(lat)*Math.cos(d) + Math.cos(lat)*Math.sin(d)*Math.cos(bearing))
      const x = Math.atan2(Math.sin(bearing)*Math.sin(d)*Math.cos(lat), Math.cos(d)-Math.sin(lat)*Math.sin(y))
      return [y/rad,center[1]+x/rad]
    })
  }
  function clearSearch() {
    revision++
    if (pending) pending.abort()
    pending = null
    options.replaceChildren()
    options.hidden = true
    feedback.textContent = ''
  }
  function overview() {
    if (!map || !circle) return
    const bounds = circle.getBounds()
    if (selection && distance(selection.point)<150000) bounds.extend(selection.point)
    map.fitBounds(bounds, {padding:[24,30],animate:false})
    fullView = true
  }
  function mark() {
    if (!map || !selection) return
    const L = window.L
    const {point,zoom} = selection
    fullView = false
    if (!marker) {
      marker = L.marker(point, {
        interactive:false, keyboard:false, zIndexOffset:1000,
        icon:L.divIcon({className:'zone-point',iconSize:[22,22],html:''})
      }).addTo(map)
    } else marker.setLatLng(point)
    if (zoom) map.setView(point,zoom,{animate:false})
  }
  function select(point, name, zoom, accuracy = 0) {
    clearSearch()
    const meters = distance(point)
    const inside = meters <= radius + 1e-6
    const uncertain = accuracy > 0 && Math.abs(meters-radius) <= accuracy
    selection = {point,zoom}
    result.hidden = false
    result.dataset.state = uncertain ? 'edge' : inside ? 'in' : 'out'
    get('outcome').textContent = uncertain ? 'Posizione vicina al limite' :
      inside ? 'Dentro il raggio di 30 km' : 'Fuori dal raggio di 30 km'
    const digits = Math.abs(meters-radius) < 100 ? 3 : 1
    const km = (meters/1000).toLocaleString('it-IT',{minimumFractionDigits:1,maximumFractionDigits:digits})
    get('distance').textContent = km + ' km dal centro di Pomezia'
    get('place').textContent = name + (uncertain ? '. Tocca il cantiere sulla mappa per essere più preciso.' : '')
    get('google').href = 'https://www.google.com/maps/search/?api=1&query=' +
      encodeURIComponent(point.map(v=>v.toFixed(7)).join(','))
    mark()
    if (result.getBoundingClientRect().bottom > window.innerHeight || result.getBoundingClientRect().top < 0) {
      result.scrollIntoView({block:'nearest'})
    }
  }
  function useFeature(item) {
    const [lon,lat] = item.geometry.coordinates
    const p = item.properties
    const address = [[p.street,p.housenumber].filter(Boolean).join(' '),p.city,p.county,p.state]
    const label = [...new Set([p.name,...address].filter(Boolean))].join(', ')
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = label || [lat,lon].join(', ')
    button.addEventListener('click',()=>{
      query.value = button.textContent
      select([lat,lon],button.textContent,p.housenumber ? 17 : 14)
      get('google').focus({preventScroll:true})
    })
    options.append(button)
  }
  function clearSelection() {
    clearSearch()
    result.hidden = true
    selection = null
    if (marker) marker.remove()
    marker = null
  }
  query.addEventListener('input',clearSelection)
  form.addEventListener('submit',async event=>{
    event.preventDefault()
    const value = query.value.trim()
    clearSelection()
    if (!value) return
    const coords = value.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/)
    if (coords && Math.abs(+coords[1])<=85 && Math.abs(+coords[2])<=180) {
      select([+coords[1],+coords[2]],'Coordinate selezionate',16)
      return
    }
    const turn = revision
    const controller = new AbortController()
    pending = controller
    const timeout = setTimeout(()=>controller.abort(),9500)
    feedback.textContent = 'Cerco l’indirizzo…'
    const url = new URL('https://photon.komoot.io/api/')
    url.searchParams.set('q',value)
    url.searchParams.set('lat',center[0])
    url.searchParams.set('lon',center[1])
    url.searchParams.set('limit','6')
    try {
      const response = await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'})
      if (!response.ok) throw new Error('search')
      const data = await response.json()
      if (turn !== revision) return
      const matches = data.features.filter(item=>item.properties?.countrycode?.toUpperCase()==='IT' &&
        item.geometry?.type==='Point' && item.geometry.coordinates.slice(0,2).every(Number.isFinite))
      if (!matches.length) {
        feedback.textContent = 'Nessun risultato. Prova con via e comune, oppure tocca il punto sulla mappa.'
        return
      }
      matches.forEach(useFeature)
      feedback.textContent = 'Scegli il risultato corretto. Se manca il civico, precisa il punto sulla mappa.'
      options.hidden = false
    } catch {
      if (turn === revision) feedback.textContent = 'Ricerca non disponibile. Tocca la mappa, usa la tua posizione o inserisci latitudine, longitudine.'
    } finally {
      clearTimeout(timeout)
      if (turn === revision) pending = null
    }
  })

  get('locate').addEventListener('click',()=>{
    clearSelection()
    const turn = revision
    const denied = ()=>{
      if (turn === revision) feedback.textContent = 'Posizione non disponibile. Cerca l’indirizzo o seleziona un punto sulla mappa.'
    }
    if (!navigator.geolocation) return denied()
    feedback.textContent = 'Rilevo la posizione…'
    navigator.geolocation.getCurrentPosition(({coords})=>{
      if (turn !== revision) return
      query.value = ''
      select([coords.latitude,coords.longitude],'La tua posizione · precisione stimata ' + Math.ceil(coords.accuracy) + ' m',16,coords.accuracy)
    },denied,{timeout:12000,maximumAge:30000,enableHighAccuracy:true})
  })

  function fallback() {
    if (map) map.remove()
    map = marker = circle = null
    get('static').hidden = false
    canvas.hidden = tools.hidden = true
    get('note').textContent = 'Mappa interattiva non disponibile. Puoi comunque verificare la distanza con la ricerca o le coordinate.'
  }
  function init() {
    const L = window.L
    canvas.hidden = false
    map = L.map(canvas,{
      preferCanvas:true,zoomControl:false,scrollWheelZoom:false,
      minZoom:5,maxZoom:19,zoomSnap:0.1,zoomDelta:1,
      zoomAnimation:!matchMedia('(prefers-reduced-motion: reduce)').matches
    })
    map.attributionControl.setPrefix(false)
    circle = L.polygon(perimeter(),{
      color:'#a44416',weight:3,fillColor:'#d38331',fillOpacity:0.15,interactive:false
    }).addTo(map)
    overview()
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
      maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>'
    })
    let loaded = false
    tiles.on('tileload',()=>{loaded = true})
    tiles.on('load',()=>{if (!loaded) fallback()})
    tiles.addTo(map)
    L.marker(center,{
      interactive:false,keyboard:false,
      icon:L.divIcon({className:'zone-pin',iconSize:[34,34],iconAnchor:[17,40],
        html:'<i></i><b>Pomezia</b>'})
    }).addTo(map)
    get('static').hidden = true
    tools.hidden = false
    map.on('dragstart zoomstart',()=>{fullView=false})
    function pick(ll) {
      query.value=''
      select([ll.lat,ll.wrap().lng],'Punto sulla mappa',null)
    }
    map.on('click',event=>pick(event.latlng))
    canvas.addEventListener('keydown',e=>{
      if (e.key==='Enter' && e.target===canvas) pick(map.getCenter())
    })
    get('reset').onclick=overview
    get('in').onclick=()=>map.zoomIn()
    get('out').onclick=()=>map.zoomOut()
    if (window.ResizeObserver) new ResizeObserver(()=>{
      if (!map) return
      map.invalidateSize()
      if (fullView) overview()
    }).observe(canvas)
    mark()
  }

  function loadMap() {
    const script = document.createElement('script')
    script.src = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js'
    script.integrity = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='
    script.crossOrigin = 'anonymous'
    script.onerror = fallback
    script.onload = ()=>{try {init()} catch {fallback()}}
    document.head.append(script)
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry])=>{
      if (!entry.isIntersecting) return
      observer.disconnect()
      loadMap()
    },{rootMargin:'350px'})
    observer.observe(document.getElementById('zona'))
  } else loadMap()
})()
