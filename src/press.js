import { issues, rooms } from './issues.js'
import { locations } from './locations.js'

const stock = import.meta.glob(['./previews/*.jpg','./maps/cover*.webp'],{eager:true,import:'default'})
const front = i => i<3 ? stock['./previews/'+['pipe','rooftop','rainbow'][i]+'.jpg'] : stock['./maps/cover'+i+'.webp']
export function rack(press, bonus) {
  return `<div class="rack ${bonus?'annual':''}">${issues.map(([title],i) => (i>=6)!==bonus?'':`
    <button data-action="issue" data-idx="${i}">
      <span class="issueImage"><img alt="" src="${press.covers[i] || front(i)}">${press.covers[i]?'':`
        <b>HARD FLIP</b><em>${title}</em>`}</span>
      <strong>${press.covers[i]?'✓':String(i+1).padStart(2,'0')} &nbsp; ${locations[i].name}</strong>
    </button>`).join('')}</div>
    <div class="options volumes">
    <button class="option" data-action="volume">${bonus?'Original six':'Bonus issues'} <small>${bonus?'01–06':'07–'+issues.length} →</small></button>
    <button class="option" data-action="unlocks">Darkroom &amp; unlocks <small>${press.negatives.filter(Boolean).length}/6 negatives</small></button>
    </div>${press.temporary?'<p>Storage full or blocked. New progress is temporary.</p>':''}`
}
export function briefing(press,i,home){
  const [title,spot,index,task] = issues[i]
  return `<div class="briefing">
    <img src="${press.covers[i]||front(i)}" alt="${title}">
    <div><h3>Spot ${String(index+1).padStart(2,'0')} &nbsp; / &nbsp; ${spot}</h3>
    <p>${task}</p><p>${press.covers[i] ? 'In print. Use Pocket Filmer here to change your cover.' : 'Land it and your photo goes straight to print.'}</p>
    ${i<6?`<h3>${press.negatives[i]?'✓ Negative found':'Find the negative'}</h3>
    <p>Look inside ${rooms[i]}, behind the lightning crates ${i===1||i===4?'west':'east'} of spot 13.</p>`:i===9 && !press.foldout?'<p>Print issues 01–06 to unlock this park.</p>':''}
    <div class="options">
    ${home && !press.locked(1,i)?'<button class="option active" data-action="assignment" data-idx="'+i+'">Skate this spot <small>Free skate</small></button>':''}
    ${press.covers[i]?'<button class="option" data-action="saveIssue" data-idx="'+i+'">Save cover</button>':''}
    <button class="option" data-action="press">All issues</button>
    </div></div></div>`
}
