import {icon,esc,button,logo,options,headlines,leads,roundNames,figure} from './ui.js'
const complete=choices=>choices.every(v=>v!==null)
function cover(invited,warning='',title='Planung öffnen') {
  const entry=document.documentElement.hasAttribute('data-visitor')
  return `<main class="cover" id="content">
    <div class="backdrop">${figure(0,0)}</div>
    ${logo}
    <section class="entry-text glass">
      <div class="eyebrow">${icon('lock',14)} Private Planung</div>
      <h1>${invited?'Wie heißt du?':entry?esc(title):'Einladung erforderlich'}</h1>
      ${invited?`<form id="join-form">
        <label class="sr" for="nickname">Dein Rufname</label>
        <input id="nickname" autocomplete="off" placeholder="Rufname oder Spitzname" maxlength="36" required>
        <button class="primary" data-action="join">Räume entdecken ${icon('arrow')}</button>
      </form>`:entry?'<a href="/" class="primary">Zur Wohnung</a>':'<p>Öffne den vollständigen Link aus deiner Einladung.</p>'}
      <p class="negative" id="sign-error" role="alert">${esc(warning)}</p>
    </section>
  </main>`
}

function pictures(state,round){
  const selected=state.choices[round]
  return `<div class="choices" role="group" aria-label="${roundNames[round]}">${options[round].map(([title,desc],i)=>`
    <button class="picture ${selected===i?'picked':''}" data-pick="${i}" aria-pressed="${selected===i}" aria-label="${esc(title+' · '+desc)}">
      ${figure(round,i)}<span class="check">${icon('check',16)}</span><strong>${title}</strong>
    </button>`).join('')}</div>`
}

export function moodDock(state,round,undo){
  const last=round===2
  const proceed=last?complete(state.choices):state.choices[round]!==null
  return `<div class="mood-controls">
    ${button('live-mood',icon('inspire',17)+' Bilder','glass')}
    ${button('undo',icon('reset',16),'glass square','aria-label="Rückgängig" title="Rückgängig" '+(undo?'':'disabled'))}
    <div class="row glass">${round>0?button('prev',icon('back',16),'square','aria-label="Zurück"'):''}
      <strong>${roundNames[round]} · ${round+1}/3</strong>
      ${button(last?'review':'next',icon(last?'check':'arrow',16),'square',`aria-label="${last?'Auswahl':'Weiter'}" ${proceed?'':'disabled'}`)}
    </div>
  </div>${pictures(state,round)}`
}

function discovery(state,round,profile,demo) {
  const choices=state.choices
  const valid=complete(choices)
  const voted=profile.matchesBallot && JSON.stringify(profile.state)===JSON.stringify(state)
  const selected=choices[round],preview=selected??0
  const guest=!demo&&profile.role==='guest'
  const next=round<2?button('next','Weiter zu '+roundNames[round+1]+' '+icon('arrow'),'primary',selected===null?'disabled':''):
    button('apply-room','In den Raum '+icon('arrow'),'primary',valid?'':'disabled')
  return `<div class="discovery">
    <div class="backdrop">${figure(round,preview)}</div>
    <div class="focus-copy">
      <div class="mood-heading"><div class="eyebrow">${roundNames[round]} <span>${round+1} / 3</span></div>
      ${button('live-mood',icon('room',16)+' Mein Raum','glass compact')}</div>
      <h1>${headlines[round]}</h1>
      <p aria-live="polite">${selected===null?leads[round]:options[round][selected][1]}</p>
      <button class="enlarge glass" data-enlarge="${preview}" aria-label="Bild vergrößern" title="Bild vergrößern">${icon('expand',18)}</button>
    </div>
    <div class="choose-area">
      ${pictures(state,round)}
      <div class="next-bar">
        ${round>0?button('prev',icon('back'),'glass square','aria-label="Zurück"'):''}
        ${valid?button('review','Auswahl','text-btn review'):''}
        ${next}
      </div>
    </div>
    ${round===2&&guest?`<div class="vote-info">
        <span>${voted?'Stimme gespeichert':profile.vote?'Änderungen sind noch nicht geteilt.':'Die Projektleitung sieht nach der Abstimmung deinen Rufnamen und Entwurf mit Korb und Budget.'}</span>
        ${profile.vote?button('withdraw','Zurückziehen','text-btn'):''}
        ${!voted?button('vote',profile.vote?'Aktualisieren':'Abstimmen','secondary',valid?'':'disabled'):''}
      </div>`:''}
    </div>`
}

const selection=choices=>`<div class="mini-grid">${choices.map((n,r)=>n===null?`<div>${roundNames[r]} offen</div>`:`<div>${figure(r,n)}<strong>${options[r][n][0]}</strong></div>`).join('')}</div>`

function results(ballots,profile) {
  return `<h2>Stimmen &amp; Entscheidung</h2>
    <p>${ballots.length===1?'Eine abgegebene Stimme':ballots.length+' abgegebene Stimmen'}. Nur du kannst die finale Fassung festlegen.</p>
    ${ballots.length?`<div class="counts">${options.map((set,r)=>`<div><strong>${roundNames[r]}</strong>${set.map(([label],i)=>`<div><span>${label}</span> <b>${ballots.filter(v=>v.state.choices[r]===i).length}</b></div>`).join('')}</div>`).join('')}</div>`:''}
    ${ballots.map((v,i)=>`<div class="ballot"><strong>${esc(v.name)}</strong><span>${v.state.choices.map((n,r)=>options[r][n][0]).join(' · ')}</span><button data-adopt="${i}" class="secondary compact">Als Entwurf laden</button></div>`).join('')}
    <h3>Dein aktueller Entwurf</h3>${selection(profile.state.choices)}
    ${button('decide','Diesen Entwurf festlegen','primary',complete(profile.state.choices)?'':'disabled')}
    ${profile.final?`<h3>Festgelegte Fassung</h3>${selection(profile.final.choices)}${button('restore-final','Als Entwurf laden','secondary')}`:''}`
}
export {cover,discovery,selection,results,complete}
