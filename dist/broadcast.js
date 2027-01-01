import {GapRecovery,FeedPoll,comparePosition,playAfterRecovery} from './broadcast-recovery.js?v=3.38';
import {nbaDynamicDemo} from './nba-demo.js?v=3.30';
import {clutchState,shotReport,momentumState,selectNbaReplay,NbaMilestoneTracker} from './nba-dynamic.js?v=3.30';
import {matchupPregameScenes,driveTracker,redZoneState} from './match-editorial.js?v=3.29';
import {schematicPlay,footballSituationEvent,footballComment,FootballMilestones,createFootballAudio} from './football-dynamic.js?v=3.28';
import {periodLabel,regulationPeriods,periodName} from './basketball-rules.js';
import {wnbaVenueProfile} from './wnba-venues.js';
import {collegeDemo} from './college-demo.js';
import {DashboardClock,broadcastCountdown,previewInstant} from './dashboard-clock.js?v=3.24';
import {displayText} from './display-text.js?v=3.12';
import {footballFeature,touchdownPath,quarterFeature} from './football-features.js?v=3.11';
import {classifyEvent,NotificationTracker} from './event-notifications.js?v=3.30';
import {initBroadcastMotion,reducedMotion} from './broadcast-motion.js?v=3.9';
import {breakLeaders,breakFeature,breakReason,breakLayout} from './break-show.js?v=3.5';
import {pregamePreset,normalizePresentation,tickerVisibility} from './pregame-presentation.js?v=3.6';
import {competition,ordered,state,record,esc as htmlEscape,img,color,dayET,fetchJson,statsFor,listRows} from './data.js?v=3.38';
import {leagueKey,leagueInfo,isBasketball,leagueLogo,leaguePhoto,leagueCode,loadLeagueBoard,loadLeagueSummary} from './leagues.js?v=3.38';
import {footballPlays,footballLeaders,footballMetrics,footballGroups,driveSituation,scoringEvents} from './football-data.js';
import {liveFootballView,playKey,compareCompetitions,comparePlays} from './football-feed.js';
import {nextCameraPreset} from './football-camera.js?v=3.3';
import {createAudioPlayer,audioSettings} from './audio.js';
import {eventVenue,getVenuePhotos} from './venue-photos.js?v=3.27';
import {homeVenueForEvent} from './venue-home.js?v=3.27';
import {collegeVenueProfile,COLLEGE_ILLUSTRATION} from './college-venues.js';
import {FieldBuffer,normalizeFieldDelay,allowedShot,statusPhase,tickerPx,timeoutPlay} from './broadcast-engine.js?v=3.25';
import {scoringHistory,scoringRun,keyMoments,driveHistory,periodMargins} from './editorial.js?v=3.25';
import {refreshCourt,recentCourtShots,reportedBasketEvent,selectCourtTrace,validCourtPosition,shotCameraFrame,TRACE_LIFETIME_MS} from './court-renderer.js?v=3.27';
import {replayCompetition,playScore,competitionScore,equalScore,summarySafeForPlay,metadataOnly,replayData,readyCheckpoint} from './replay-sync.js?v=3.25';
import {pregamePlan,phasePlan,pregameDuration,selectReportedPlayers} from './scene-plan.js?v=3.3';
import {standingsGroups,standingsPages,leaderCategory,metricGroups,visualStyle,reconcileOrder} from './pregame-editorial.js?v=3.3';
const esc=value=>htmlEscape(displayText(value));
const q=new URLSearchParams(location.search), league=leagueKey(q.get('league')), info=leagueInfo(league), football=!isBasketball(league), sample=q.get('sample'), game=q.get('game'), preview=q.has('preview'), show=document.querySelector('#show'), top=document.querySelector('#top'), stage=document.querySelector('#stage'), ticker=document.querySelector('#ticker'), alertEl=document.querySelector('#event-alert'), audioButton=document.querySelector('#audio-unlock');
initBroadcastMotion(q.get('motion'));
const presentationPreference=normalizePresentation(q.get('preStyle'));
const array=x=>Array.isArray(x)?x:[], team=x=>x?.team||{}, name=x=>team(x).displayName||team(x).shortDisplayName||team(x).name||'Team', ab=x=>leagueCode(team(x),league), logo=(x,l=league)=>{const u=extraLeagues[l]?safeExtraLogo(x):leagueLogo(x,l);const fallback=esc(x?.abbreviation||x?.shortDisplayName||String(x?.name||'TEAM').slice(0,3));return '<span class="logo-wrap">'+(u?'<img src="'+htmlEscape(u)+'" alt="'+fallback+'" onerror="this.hidden=true;this.parentElement.dataset.failed=1">':'')+'<span class="logo-fallback'+(!u?' visible':'')+'">'+fallback+'</span></span>'}, photo=a=>img(leaguePhoto(a,league),'',''), brand=()=>'<span class="brand-sign"><img class="brand-logo" src="brand-logo.webp" alt="Flagged Out"><span>FLAGGED <i>OUT</i></span></span>', pstr=x=>x?.text||x?.shortText||x?.description||x?.shortDescription||x?.type?.text||'Waiting for a reported play';
show.dataset.league=league;
const footballDynamic=football&&q.get('footballDynamic')!=='0',footballPlayers=footballDynamic&&q.get('footballPlayers')!=='0',footballChat=footballDynamic&&q.get('footballChat')!=='0';
show.dataset.footballDynamic=footballDynamic?'1':'0';
const footballVoice=football&&!preview&&q.get('footballVoice')==='1', footballCrowd=football&&!preview&&q.get('footballCrowd')==='1';
const footballAudio=createFootballAudio({voice:footballVoice,crowd:footballCrowd,volume:Math.max(0,Math.min(1,Number(q.get('footballCrowdVolume')??25)/100)),voiceVolume:Math.max(0,Math.min(1,Number(q.get('footballVoiceVolume')??85)/100))});
const footballUnlock=document.querySelector('#football-audio-unlock');
if(footballVoice||footballCrowd){footballUnlock.hidden=false;footballUnlock.onclick=()=>{footballAudio.unlock();footballAudio.phase(phase==='live');footballUnlock.hidden=true}}
const footballMilestones=new FootballMilestones();
let insightIndex=0,schematicUntil=0,schematicKey='';

let preCycle=0,preAvoid='',breakOrdinal=0;const matchSceneKey=()=>[league,game||sample||'',team(a).id,team(b).id,game?'':(event?.date||c?.date||'')].join(':');
let summary={},event=null,c=null,d={},a=null,b=null,plays=[],latest=null,sit=null,board={},news=[],leagueScores=[],standingGroups=[],sceneList=[],sceneIndex=0,variant=0,phase='',sceneStarted=Date.now(),sceneDuration=14000,lastChange=0,lastChecked=0,lastPlayKey='',lastScore='',lastSceneKey='',feedError='',tickerMode=-1,tickerShown=true,renderFingerprint='',tickLoading=false,summaryBusy=false,boardBusy=false,alertTimer=null,active=false,animation=null,venueKey='',venuePhotos=[],venuePhoto=null;
const extraLeagues={nhl:{label:'NHL',path:'hockey/nhl'},ncaaw:{label:'NCAAW',path:'basketball/womens-college-basketball'}};
const feedInfo=l=>extraLeagues[l]||leagueInfo(l);
function safeExtraLogo(t){for(const raw of [t?.logo,...array(t?.logos).map(x=>x.href)])try{const u=new URL(raw);if(u.protocol==='https:'&&u.hostname==='a.espncdn.com'&&/^\/i\/teamlogos\/[a-z-]+\/500(?:-dark)?\/(?:scoreboard\/)?[a-z0-9]+\.png$/i.test(u.pathname))return u.origin+u.pathname}catch{}return ''}
const audio=createAudioPlayer({settings:audioSettings(q),preview,sport:football?'football':'basketball',onBlocked:()=>audioButton.hidden=false,onReady:()=>audioButton.hidden=true});
audioButton.onclick=()=>audio.unlock();
const api='https://site.api.espn.com/apis/site/v2/sports/', interval=Math.max(3,Number(q.get('interval'))||5), MAX_NEWS=16;
const lim=(x,a,b)=>Math.min(b,Math.max(a,x)), num=x=>{const v=Number(String(x??'').replace('%',''));return String(x??'').trim()!==''&&Number.isFinite(v)?v:null};
function status(){return statusPhase(c,latest,league)}
function clock(){const x=c?.status;return x?.displayClock||'—'}
function quarter(){return (league==='ncaam'?periodLabel(c?.status?.period,league):c?.status?.displayPeriod)||periodLabel(c?.status?.period,league)}
function scheduled(){const time=Date.parse(event?.date||c?.date||d?.header?.competitions?.[0]?.date||'');return Number.isFinite(time)?time:null}
const broadcastClock=new DashboardClock();
let clockReady=!!sample;
const parentNow=()=>preview&&window.parent!==window?previewInstant(window.parent):null;
const broadcastNow=()=>sample?Date.now():(parentNow()??broadcastClock.now());
async function syncBroadcastClock(){
 if(sample||!game)return;
 if(parentNow()===null)await broadcastClock.sync(new URL('index.html',location.href).href,false,new URL('api/time',location.href).href);
 clockReady=true;
}
function countdown(){
 if(!clockReady&&parentNow()===null)return 'Synchronizing';
 return broadcastCountdown(scheduled(),broadcastNow());
}
const currentCollegeVenue=()=>league==='ncaam'&&!sample?collegeVenueProfile(eventVenue(event,d)||homeVenueForEvent(event,d,league),b?.team):null;
const currentWnbaVenue=()=>league==='wnba'?wnbaVenueProfile(eventVenue(event,d)||homeVenueForEvent(event,d,league)):null;
const venue=()=>{const raw=currentWnbaVenue()?.name||currentCollegeVenue()?.name||d?.gameInfo?.venue?.fullName||c?.venue?.fullName||event?.competitions?.[0]?.venue?.fullName||'Venue details pending';return displayText(raw).replace(/^crypto(?:\s+arena)?$/i,'Crypto Arena')};
const leaderEntries=x=>{let ls=football?footballLeaders(d,x):array(array(d?.leaders).find(t=>String(t.team?.id)===String(team(x).id))?.leaders||x?.leaders).map(y=>({title:y.displayName||y.name,entry:array(y.leaders)[0]}));ls=ls.filter(z=>z.entry?.athlete);if(football){const groups=footballGroups(d,team(x).id);const categories=['Passing','Rushing','Receiving'];return categories.flatMap(title=>{const direct=ls.find(z=>String(z.title).toLowerCase().includes(title.toLowerCase()));if(direct)return [direct];const g=groups.find(z=>String(z.title).toLowerCase().includes(title.toLowerCase()));if(!g)return [];const i=g.labels.findIndex(l=>/^(YDS|yards)$/i.test(l));if(i<0)return [];const r=g.rows.filter(r=>num(r.stats[i])!==null).sort((a,b)=>num(b.stats[i])-num(a.stats[i]))[0];return r?[{title,entry:{athlete:r.athlete,value:r.stats[i],displayValue:r.stats[i]+' YDS'}}]:[]})}return ls.slice(0,3)};
function findAthlete(p,participant=0){let id=p?.participants?.[participant]?.athlete?.id||(!participant?p?.athlete?.id:null);if(!id)return null;for(const t of array(d?.boxscore?.players))for(const s of array(t.statistics))for(const r of array(s.athletes))if(String(r.athlete?.id)===String(id))return r.athlete;for(const x of [a,b])for(const y of leaderEntries(x))if(String(y.entry.athlete.id)===String(id))return y.entry.athlete;return p.participants?.[participant]?.athlete||(!participant?p.athlete:null)||null}
function metrics(){if(football)return footballMetrics(d,team(a).id,team(b).id);const x=statsFor(d,team(a).id), y=statsFor(d,team(b).id), want=['fieldGoalPct','threePointFieldGoalPct','freeThrowPct','totalRebounds','assists','steals','blocks','turnovers','pointsInPaint','fastBreakPoints','fouls','largestLead'];return [...new Set([...want,...x.map(r=>r.name)])].filter(k=>x.some(r=>r.name===k)||y.some(r=>r.name===k)).slice(0,12).map(k=>({label:x.find(r=>r.name===k)?.label||y.find(r=>r.name===k)?.label||k,a:x.find(r=>r.name===k)?.displayValue??'—',b:y.find(r=>r.name===k)?.displayValue??'—'}))}
function wp(){const p=array(d.winprobability).at(-1);const v=p?.homeWinPercentage??p?.homeWinProbability;const n=num(v);if(n===null||n<0||n>100)return null;return n<=1?n*100:n}
function panel(title,html,cl=''){return '<article class="panel '+cl+'"><h2 class="panel-title">'+title+'</h2>'+html+'</article>'}
function noData(msg='Awaiting data from the game feed.'){return '<div class="empty">'+esc(msg)+'</div>'}
function leaderHtml(x,limit=3){const ls=leaderEntries(x).slice(0,limit);return ls.length?ls.map(z=>'<div class="leader">'+photo(z.entry.athlete)+'<div><small>'+esc(z.title)+'</small><b>'+esc(z.entry.athlete.displayName||z.entry.athlete.fullName)+'</b><strong>'+esc(z.entry.displayValue??z.entry.value??'—')+'</strong></div></div>').join(''):noData('Player leaders not yet available')}
function compareHtml(ms=metrics()){return ms.length?'<div class="stat-list">'+ms.map(m=>{const x=num(m.a),y=num(m.b),w=x!==null&&y!==null&&x>=0&&y>=0&&x+y>0?x/(x+y)*100:null;return '<div class="statline"><b>'+esc(m.a)+'</b><div class="stat-label">'+esc(m.label)+(w===null?'':'<div class="statbars"><i style="width:'+w+'%"></i><i style="width:'+(100-w)+'%"></i></div>')+'</div><b>'+esc(m.b)+'</b></div>'}).join('')+'</div>':noData('Team comparisons not yet reported')}
function playRows(ps=plays,limit=8){return ps.length?'<div class="list">'+ps.slice(-limit).reverse().map(p=>'<div class="list-row"><span>'+esc((p.period?.number?periodLabel(p.period.number,league)+' · ':'')+(p.clock?.displayValue||''))+'</span><b>'+esc(pstr(p))+'</b><strong>'+esc(p.awayScore!=null&&p.homeScore!=null?p.awayScore+' – '+p.homeScore:'')+'</strong></div>').join('')+'</div>':noData('No plays reported yet')}
function quarters(){const ar=array(a?.linescores),br=array(b?.linescores),n=Math.max(ar.length,br.length,regulationPeriods(league));return '<table class="quarter-table"><thead><tr><th>Team</th>'+Array.from({length:n},(_,i)=>'<th>'+periodLabel(i+1,league)+'</th>').join('')+'<th>Total</th></tr></thead><tbody>'+[a,b].map((x,i)=>'<tr><td>'+esc(ab(x))+'</td>'+Array.from({length:n},(_,j)=>'<td>'+esc((i?br:ar)[j]?.displayValue??(i?br:ar)[j]?.value??'—')+'</td>').join('')+'<td>'+esc(x?.score??'—')+'</td></tr>').join('')+'</tbody></table>'}
function recentStat(x){const rows=football?array(d?.boxscore?.players).find(z=>String(z.team?.id)===String(team(x).id))?.statistics?.flatMap(s=>array(s.athletes).slice(0,2).map(r=>({ath:r.athlete,label:s.text||s.name,stat:array(r.stats).slice(0,5).join(' · ')}))):listRows(d,team(x).id).filter(r=>r.stats?.length&&!r.didNotPlay).sort((r,s)=>(Number(s.values.PTS)||0)-(Number(r.values.PTS)||0)).slice(0,6).map(r=>({ath:r.athlete,label:'PTS · REB · AST',stat:[r.values.PTS,r.values.REB,r.values.AST].join(' · ')}));return array(rows).length?array(rows).slice(0,6).map(r=>'<div class="leader">'+photo(r.ath)+'<div><small>'+esc(r.label)+'</small><b>'+esc(r.ath?.displayName||r.ath?.shortName||'Player')+'</b><strong>'+esc(r.stat)+'</strong></div></div>').join(''):leaderHtml(x)}
function playerCards(){const ls=[...leaderEntries(a).map(z=>({...z,x:a})),...leaderEntries(b).map(z=>({...z,x:b}))];return ls.length?ls.slice(0,6).map(z=>'<article class="panel leadcard" style="--tc:'+color(team(z.x))+'">'+photo(z.entry.athlete)+'<small>'+esc(ab(z.x)+' · '+z.title)+'</small><h2>'+esc(z.entry.athlete.displayName||z.entry.athlete.fullName)+'</h2><strong>'+esc(z.entry.displayValue??z.entry.value??'—')+'</strong></article>').join(''):panel('Match leaders',noData())}
function teamHero(x){return '<article class="panel team-hero" style="--tc:'+color(team(x))+'"><div><h2>'+esc(name(x))+'</h2><div class="hero-meta">'+esc('SEASON '+record(x))+'</div></div>'+'<div class="hero-logo">'+logo(team(x))+'</div>'+'<div class="hero-meta">'+(status()==='pre'?'MATCHUP PREVIEW':'REPORTED SCORE <span class="hero-score">'+esc(x.score??'—')+'</span>')+'</div></article>'}
function recentResults(x){const sets=array(d.lastFiveGames);const set=sets.find(t=>String(t.team?.id||t.teamId)===String(team(x).id));return array(set?.events||set?.games).slice(0,5).map(z=>'<div class="list-row"><span>'+esc(z.gameDate?.slice?.(0,10)||z.date?.slice?.(0,10)||'')+'</span><b>'+esc(z.opponent?.displayName||z.opponent?.shortDisplayName||z.opponent?.abbreviation||z.name||'Opponent')+'</b><strong>'+esc(z.gameResult||z.result||z.score||'')+'</strong></div>').join('')||noData('Recent results unavailable')}
function injuryRows(x){const g=array(d.injuries).find(y=>String(y.team?.id)===String(team(x).id));return array(g?.injuries).slice(0,5).map(z=>'<div class="leader">'+photo(z.athlete)+'<div><b>'+esc(z.athlete?.displayName||z.athlete?.fullName)+'</b><small>'+esc(z.status||z.details?.type||'Reported injury')+'</small></div></div>').join('')||noData('No injury report available in the feed')}
function standingsRows(rows,offset=0){return '<div class="stand-row header"><span>#</span><span></span><span>TEAM</span><span>W–L</span><span>PCT</span><span>STRK</span></div>'+rows.map((r,i)=>{const t=typeof r.team==='string'?{id:r.id,displayName:r.team,logo:array(r.logo)[0]?.href,logos:r.logo,abbreviation:r.team.slice(0,3)}:r.team||{},s=array(r.stats),v=k=>s.find(x=>x.name===k)?.displayValue??s.find(x=>x.name===k)?.value;const wl=v('wins')!=null&&v('losses')!=null?v('wins')+'–'+v('losses')+(Number(v('ties'))>0?'–'+v('ties'):''):r.record||'—';return '<div class="stand-row '+([team(a).id,team(b).id].map(String).includes(String(t.id))?'highlight':'')+'"><span>'+esc(offset+i+1)+'</span>'+logo(t)+'<b>'+esc(t.displayName||t.name||t.abbreviation)+'</b><b>'+esc(wl)+'</b><span>'+esc(v('winPercent')??v('winPercentage')??'—')+'</span><span>'+esc(v('streak')??v('currentStreak')??'—')+'</span></div>'}).join('')}
function standingsContent(rows,i){const left=rows.slice(0,8),right=rows.slice(8,16);return panel('Standings',standingsRows(left,i*16),'standing-panel'+(right.length?'':' single-standing-panel'))+(right.length?panel('Standings continued',standingsRows(right,i*16+8),'standing-panel'):'')}
function collectStandings(x){return standingsGroups(x)}
function getStandings(){const x=collectStandings(d.standings);return standingGroups.length?standingGroups:x}
function quarterTablePanel(){return panel(league==='ncaam'?'Half by half':'Quarter by quarter',quarters())}
function newsContent(){const rows=news.slice(0,6);return rows.length?rows.map(x=>'<div class="story"><b>'+esc(x.headline)+'</b><small>'+esc(x.league)+' · '+esc(x.published?new Date(x.published).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'America/New_York'})+' ET':'News feed')+'</small></div>').join(''):noData('No current headlines available')}
function aroundGames(){const xs=leagueScores.filter(z=>String(z.event.id)!==String(game||c?.id||''));return [...xs.filter(z=>z.league===league),...xs.filter(z=>z.league!==league).slice(0,16)]}
function otherScores(offset=0){const xs=aroundGames().slice(offset,offset+8);return xs.length?'<div class="match-cards">'+xs.map(({event:e,league:l})=>{const co=competition(e),[x,y]=ordered(co);return '<div class="mini-match"><div>'+logo(team(x),l)+'<b>'+esc(leagueCode(team(x),l))+'</b><strong>'+esc(state(co)==='pre'?'—':x?.score??'—')+'</strong></div><small>'+esc(feedInfo(l).label)+'<br>'+esc(co.status?.type?.shortDetail||state(co))+'</small><div><strong>'+esc(state(co)==='pre'?'—':y?.score??'—')+'</strong><b>'+esc(leagueCode(team(y),l))+'</b>'+logo(team(y),l)+'</div></div>'}).join('')+'</div>':noData('Other scores unavailable')}
function winPanel(){const w=wp();return w===null?noData('Win probability not reported'):'<div class="detail-cards"><div class="detail-card">'+esc(ab(a))+'<b>'+Math.round(100-w)+'%</b></div><div class="detail-card">'+esc(ab(b))+'<b>'+Math.round(w)+'%</b></div></div><div class="statbars" style="height:.7cqw;margin:1cqw 0"><i style="width:'+(100-w)+'%"></i><i style="width:'+w+'%"></i></div><p class="notice">Provider-reported win probability, not a prediction from Flagged Out.</p>'}

const isKnown=v=>v!=null&&String(v).trim()!==''&&String(v)!=='—';
const clockOf=p=>[p?.period?.displayValue||(p?.period?.number?periodLabel(p.period.number,league):''),p?.clock?.displayValue].filter(Boolean).join(' · ');
const teamFor=p=>[a,b].find(t=>String(team(t).id)===String(p?.team?.id));
function seasonLeader(x,title){return leaderEntries(x).find(z=>z.title===title)}
function matchupCategories(){return [...new Set([...leaderEntries(a),...leaderEntries(b)].map(z=>z.title))].filter(Boolean)}
function matchupPlayer(x,title){const z=seasonLeader(x,title),ath=z?.entry?.athlete;return '<article class="panel matchup-player" style="--tc:'+color(team(x))+'"><div class="matchup-tag">'+logo(team(x))+'<b>'+esc(name(x))+'</b></div>'+(ath?'<div class="matchup-photo">'+photo(ath)+'</div><div class="matchup-player-caption"><h2>'+esc(ath.displayName||ath.fullName||'Player')+'</h2><strong>'+esc(z.entry.displayValue??z.entry.value??'—')+'</strong><small>'+esc(title)+'</small></div>':'<div class="matchup-photo pending-player">'+logo(team(x))+'</div><div class="matchup-player-caption"><h2>Leader not reported</h2><small>'+esc(title)+'</small></div>')+'</article>'}
function seasonRows(x){const rs=statsFor(d,team(x).id);return rs.length?'<div class="season-grid">'+rs.slice(0,12).map(r=>'<div class="detail-card"><small>'+esc(r.label||r.displayName||r.name)+'</small><b>'+esc(r.displayValue??r.value??'—')+'</b></div>').join('')+'</div>':noData('Season statistics not yet available')}
function starters(x){const t=array(d.boxscore?.players).find(x1=>String(x1.team?.id)===String(team(x).id));const m=new Map();for(const g of array(t?.statistics))for(const r of array(g.athletes))if(r.athlete?.id&&r.starter===true)m.set(String(r.athlete.id),r.athlete);return [...m.values()]}
function starterCard(x){const ls=starters(x);return panel(logo(team(x))+esc(name(x)),ls.length?'<div class="starter-grid">'+ls.slice(0,football?12:5).map(ath=>'<div class="starter-card">'+photo(ath)+'<b>'+esc(ath.displayName||ath.fullName||ath.shortName)+'</b><small>'+esc(ath.position?.abbreviation||ath.position?.name||'Reported starter')+'</small></div>').join('')+'</div><p class="notice">Starting designation reported by the game feed.</p>':'<div class="lineup-pending">'+logo(team(x))+'<h3>Starting lineup pending</h3><p>Only confirmed starter designations will appear here.</p></div>')}
function seriesRows(){const groups=array(d.seasonseries||d.seasonSeries);return groups.flatMap(g=>array(g?.events)).filter(e=>String(e.id)!==String(game)&&e.status==='post'||String(e.id)!==String(game)&&e.statusType?.state==='post')}
function seriesHtml(){const groups=array(d.seasonseries||d.seasonSeries);const rows=seriesRows().slice(-6);return '<div class="series-summary">'+esc(groups[0]?.summary||groups[0]?.shortSummary||'Season matchup')+'</div>'+(rows.length?rows.map(e=>{const [x,y]=ordered(e);return '<div class="series-row"><small>'+esc(e.date?.slice(0,10)||'')+'</small><div>'+logo(team(x))+'<b>'+esc(ab(x))+' '+esc(x?.score??'—')+'</b></div><div><b>'+esc(y?.score??'—')+' '+esc(ab(y))+'</b>'+logo(team(y))+'</div></div>'}).join(''):noData('No completed head-to-head games in this feed'))}
function venueCard(){const v=d.gameInfo?.venue||c?.venue||{},city=[v.address?.city,v.address?.state].filter(Boolean).join(', '),date=scheduled();return '<article class="panel venue-card"><div class="venue-image"></div><div class="venue-caption"><small>GAME VENUE'+(venuePhoto?' · VENUE PHOTO':' · ILLUSTRATIVE IMAGE')+'</small><h2>'+esc(venue())+'</h2><p>'+esc(city)+'</p></div></article>'+panel('Game information','<div class="game-information"><div><small>Scheduled start</small><b>'+esc(date==null?'Awaiting schedule':new Date(date).toLocaleString('en-US',{timeZone:'America/New_York',weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' ET')+'</b></div><div><small>League</small><b>'+esc(info.label)+'</b></div>'+((v.capacity!=null)?'<div><small>Venue capacity</small><b>'+esc(Number(v.capacity).toLocaleString('en-US'))+'</b></div>':'')+((v.indoor!=null)?'<div><small>Venue type</small><b>'+esc(v.indoor?'Indoor':'Outdoor')+'</b></div>':'')+'</div>'+ (array(d.gameInfo?.officials).length?'<h3 class="block-head">Game officials</h3>'+array(d.gameInfo.officials).slice(0,6).map(o=>'<div class="list-row officials-row"><span>'+esc(o.position?.displayName||'Official')+'</span><b>'+esc(o.displayName||o.fullName||'')+'</b></div>').join(''):'') )}
function playerGameStats(ath,x){if(!ath?.id)return [];if(football){const groups=footballGroups(d,team(x).id);return groups.flatMap(g=>{const r=g.rows.find(r=>String(r.athlete.id)===String(ath.id));return r?g.labels.map((l,i)=>({label:g.title+' '+l,value:r.stats[i]})).filter(k=>isKnown(k.value)):[]}).slice(0,6)}const r=listRows(d,team(x).id).find(r=>String(r.athlete.id)===String(ath.id));return ['PTS','REB','AST','FG','3PT','STL','BLK'].map(k=>({label:k,value:r?.values?.[k]})).filter(k=>isKnown(k.value)).slice(0,6)}
function playDetail(p,{compact=false}={}){if(!p)return noData('No play reported yet');const x=teamFor(p),ath=findAthlete(p),ath2=findAthlete(p,1),stats=ath&&x?playerGameStats(ath,x):[],type=p.type?.text||p.shortDescription||'Reported play';const y=football&&p===latest?sit?.gain:null;return '<div class="play-detail '+(compact?'compact':'')+'" style="--play-team:'+color(team(x),'#52768e')+'"><div class="play-detail-label">'+(x?logo(team(x)):'')+'<span>'+esc(type)+(y!=null?' · '+(y>0?'+':'')+y+' YDS':'')+'</span><small>'+esc(clockOf(p))+'</small></div><div class="play-detail-body">'+(ath?'<div class="play-portrait">'+photo(ath)+'</div>':'')+'<div><h3>'+esc(ath?.displayName||ath?.fullName||type)+'</h3>'+(ath2&&String(ath2.id)!==String(ath?.id)?'<small>Also involved: '+esc(ath2.displayName||ath2.fullName||'Player')+'</small>':'')+'<p>'+esc(pstr(p))+'</p></div></div>'+(stats.length?'<div class="play-stat-strip">'+stats.slice(0,compact?3:6).map(r=>'<div><b>'+esc(r.value)+'</b><small>'+esc(r.label)+'</small></div>').join('')+'</div>':'')+(p.awayScore!=null&&p.homeScore!=null?'<div class="play-score">'+esc(ab(a))+' '+esc(p.awayScore)+' &nbsp;–&nbsp; '+esc(p.homeScore)+' '+esc(ab(b))+'</div>':'')+'</div>'}
const driveCount=drive=>drive?.playCount??num(String(drive?.description||'').match(/^(\d+)\s+plays?/i)?.[1])??drive?.plays?.length;
function driveReport(){const all=array(d.drives?.previous),cur=d.drives?.current,drive=cur||all.at(-1);if(!drive)return noData('Drive details not reported');const t=[a,b].find(x=>String(team(x).id)===String(drive.team?.id));const stats=[['Possession',t?ab(t):null],['Plays',driveCount(drive)],['Yards',drive.yards],['Duration',drive.timeElapsed?.displayValue],['Start',drive.start?.yardLineText],['End',drive.end?.yardLineText],['Result',drive.result]].filter(x=>isKnown(x[1]));return '<h3 class="block-head">'+esc(drive.description||'Last reported drive')+'</h3><div class="season-grid">'+stats.map(([label,value])=>'<div class="detail-card"><small>'+esc(label)+'</small><b>'+esc(value)+'</b></div>').join('')+'</div>'}
function allScoring(){return football?scoringEvents(d):plays.filter(p=>p.scoringPlay)}
function resultHero(){const final=phase==='final',scoreA=num(a.score),scoreB=num(b.score),winner=scoreA===null||scoreB===null||scoreA===scoreB?null:scoreA>scoreB?a:b;const label=final?(winner?name(winner)+' win':scoreA===scoreB&&scoreA!==null?'Final · tie game':'Final score'):'Halftime report';return '<article class="panel report-hero"><div class="report-title"><small>'+esc(final?'FINAL RESULT':'END OF FIRST HALF')+'</small><h2>'+esc(label)+'</h2></div><div class="report-score"><div>'+logo(team(a))+'<strong>'+esc(a.score??'—')+'</strong><b>'+esc(name(a))+'</b></div><span>–</span><div>'+logo(team(b))+'<strong>'+esc(b.score??'—')+'</strong><b>'+esc(name(b))+'</b></div></div><div class="report-bottom">'+quarters()+'<p>'+esc(final?'Game complete · final reported statistics':'Second-half game coverage resumes automatically when reported by the feed')+'</p></div></article>'}
function gameStory(){const m=metrics();return m.length?'<div class="story-metrics">'+m.slice(0,8).map(r=>{const x=num(r.a),y=num(r.b);return '<div class="story-metric"><small>'+esc(r.label)+'</small><div><strong>'+esc(r.a)+'</strong><span>'+esc(x!==null&&y!==null&&x!==y?'vs':'—')+'</span><strong>'+esc(r.b)+'</strong></div></div>'}).join('')+'</div>':noData('Team statistics pending')}
const fieldDelay=normalizeFieldDelay(q.get('fieldDelay'),football?10:0);
const fieldBuffer=new FieldBuffer(fieldDelay,true);const gapRecovery=new GapRecovery();let recoveryFloor=null,recoveryNotice=false;let replayCheckpoints=[],displayView=null,scoringBadge=null,lastCheckpointFingerprint='';let atmosphereIndex=0,fieldCurrent=null,popupUntil=0,fieldInitialized=false,fieldHistoryPrimed=false,fieldNewest=null,fieldLastKey='',leagueLeaders=[],tickerDirty=true;
const fieldPlay=()=>fieldCurrent?.play||null, fieldSit=()=>fieldCurrent?.sit||null;
const captureView=()=>({c,d,plays,latest,sit});
function restoreView(v){if(!v)return;({c,d,plays,latest,sit}=v);[a,b]=ordered(c)}
function scoringFor(p){const n=Number(p?.scoreValue);return p?.scoringPlay&&[1,2,3,6].includes(n)&&p?.team?.id?{key:playKey(p),teamId:String(p.team.id),points:n,until:Date.now()+(football?3000:TRACE_LIFETIME_MS)}:null}
function makeReplayView(p,history,m,previous){
 if(!p)return captureView();
 const co=replayCompetition(c,p,history,previous?.c,league),summaryLatest=(football?footballPlays(summary):array(summary.plays)).at(-1);
 const safe=summarySafeForPlay(summary,summaryLatest,history),base=safe?summary:previous?.d||metadataOnly(summary);
 const data=replayData(base,co,history,m?{lastPlay:p,possession:m.possession,downDistanceText:m.down,possessionText:m.yard}:null);
 return {c:co,d:data,plays:history,latest:p,sit:m};
}
function fieldSnapshot(p,index,now,previous=null){
 const isLatest=playKey(p)===playKey(latest);
 const m=football?(isLatest?sit:driveSituation({plays:[p],situation:{lastPlay:p,possession:p.end?.team?.id||p.team?.id,downDistanceText:p.end?.downDistanceText||p.end?.shortDownDistanceText,yardLineText:p.end?.yardLineText,yardsToEndzone:p.end?.yardsToEndzone}},null,team(a),team(b))):null;
 const history=plays.slice(0,index+1);return {key:playKey(p),play:p,sit:m,shots:football?[]:history.filter(allowedShot),locations:football?[]:history.filter(validCourtPosition),received:now,drive:isLatest?d?.drives?.current||null:null,view:makeReplayView(p,history,m,previous)}
}
function syncField(){
 const now=Date.now(),keys=plays.map((p,i)=>({key:playKey(p),p,i})),last=keys.at(-1);
 if(latest&&(!last||last.key!==playKey(latest)))keys.push({key:playKey(latest),p:latest,i:plays.length});
 const previous=fieldBuffer.queue.at(-1)?.view||fieldCurrent?.view||displayView;const snap=latest?fieldSnapshot(latest,plays.length,now,previous):{key:'',play:null,sit,shots:[],received:now,drive:d.drives?.current||null,view:captureView()};
 const summaryReady=!!competition(summary)&&(state(c)==='pre'||array(summary.plays).length>0||!!summary.drives?.current||array(summary.drives?.previous).length>0);
 if(!fieldInitialized||!fieldHistoryPrimed&&summaryReady){
  fieldCurrent=fieldBuffer.reset(keys,snap,now);displayView=snap.view||captureView();if(!latest||equalScore(competitionScore(c),playScore(latest))||state(c)==='post'||sample&&sample!=='sync')displayView={...displayView,c,latest,plays,sit,d:replayData(d,c,plays,sit)};fieldCurrent.view=displayView;replayCheckpoints=[];fieldInitialized=true;fieldHistoryPrimed=summaryReady||!!sample;fieldNewest=latest;if(sample&&sample!=='pre')popupUntil=now+8500;return
 }
 // When the first full summary follows a board-only fetch, historical plays
 // seed the queue instead of replaying the entire first quarter.
 const anchor=keys.findIndex(x=>x.key===playKey(fieldNewest));
 const fresh=keys.filter((x,i)=>!fieldBuffer.seen.has(x.key)&&(anchor>=0?i>anchor:!fieldNewest||comparePlays(x.p,fieldNewest)>0)&&playAfterRecovery(x.p,recoveryFloor));
 let prior=previous;fieldBuffer.ingest(fresh.map(x=>{const f=fieldSnapshot(x.p,x.i,now,prior);prior=f.view||prior;return f}),now);
 for(const x of keys)fieldBuffer.seen.add(x.key);
 if(fresh.length)fieldNewest=fresh.at(-1).p;
 // Same-event enrichment (coordinates, down/drive data) is not a new play.
 // The scoreboard may be ahead of the play feed. Gate checkpoints on a matching official score.
 const pair=playScore(latest)||competitionScore(snap.view?.c),official=competitionScore(c);
 const aligned=!latest?state(c)==='pre':equalScore(pair,official);
 const complete=state(c)==='post'&&state(competition(summary))==='post';
 const reachable=snap.key===fieldCurrent?.key||fieldBuffer.queue.some(x=>x.key===snap.key);
 if((aligned||complete)&&reachable&&(!recoveryFloor||comparePosition(c,recoveryFloor)>=0)){
   gapRecovery.clear();
   const sp=(football?footballPlays(summary):array(summary.plays)).at(-1);
   const statsSafe=summarySafeForPlay(summary,sp,plays)||state(c)==='pre'||complete;
   const view={...captureView(),d:replayData(statsSafe?summary:snap.view?.d||metadataOnly(summary),c,plays,sit)};
   const fingerprint=JSON.stringify([snap.key,c.status,official,view.d.boxscore,view.d.leaders,latest?.text,sit]);
   if(lastCheckpointFingerprint!==fingerprint){lastCheckpointFingerprint=fingerprint;replayCheckpoints.push({anchor:snap.key,releaseAt:now+fieldBuffer.delay,fingerprint,view,snap});if(replayCheckpoints.length>250)replayCheckpoints.shift()}
 }else if(!sample&&official&&(!recoveryFloor||comparePosition(c,recoveryFloor)>=0)){
   // The scoreboard may advance without matching play data (including a
   // board-only feed or final with missing summary). Preserve the selected
   // delay and allow the verified official score through after a short grace.
   const statsSafe=equalScore(competitionScore(competition(summary)),official)&&comparePosition(competition(summary),c)>=0;
   const view={...captureView(),sit:null,d:replayData(statsSafe?summary:metadataOnly(summary),c,plays,null)};
   const fingerprint=JSON.stringify([snap.key,c.status,official]);
   gapRecovery.observe({fingerprint,view,snap:{...snap,sit:null,drive:null,view},keys},now,fieldBuffer.delay);
 }
}
function releaseField(next,now=Date.now()){
 fieldCurrent=next;popupUntil=now+Math.min(6800,fieldBuffer.queue.length>2?2400:6800);fieldLastKey=next.key;schematicKey=next.key;schematicUntil=now+Math.min(3500,fieldBuffer.queue.length>2?2400:3500);
 const badge=scoringFor(next.play);if(badge)scoringBadge=badge;
 if(next.view){displayView=next.view;restoreView(displayView);presentView();if(phase==='live'&&activeScene().id==='field')animateField()}
}
function releaseCheckpoint(now){
 const check=replayCheckpoints.slice().reverse().find(x=>readyCheckpoint(x,fieldCurrent,now,fieldBuffer.readyAt)&&(!recoveryFloor||comparePosition(x.view.c,recoveryFloor)>=0));if(!check)return false;
 recoveryNotice=false;recoveryFloor=null;
 replayCheckpoints=replayCheckpoints.filter(x=>x.releaseAt>check.releaseAt);
 displayView=check.view;restoreView(displayView);
 fieldCurrent={...check.snap,view:displayView,received:fieldCurrent.received};
 fieldBuffer.current=fieldCurrent;presentView();return true;
}
function releaseRecovery(now){
 if(sample)return false;
 const next=gapRecovery.take(now,fieldBuffer,displayView?.c);if(!next)return false;
 recoveryFloor=next.view.c;recoveryNotice=true;
 displayView=next.view;fieldCurrent=fieldBuffer.reset(next.keys,next.snap,now);
 fieldNewest=next.view.latest;replayCheckpoints=[];lastCheckpointFingerprint='';
 popupUntil=0;schematicUntil=0;scoringBadge=null;lastPlayKey=playKey(next.view.latest);
 clearNotifications();hideFootballFeature();restoreView(displayView);presentView();
 return true;
}
function posForPlay(){if(football)return fieldSit()?.position;const shot=fieldCurrent?.shots?.at(-1);if(!shot)return null;return String(shot.team?.id)===String(team(a).id)?shot.coordinate.y:100-shot.coordinate.y}
function eventPopup(){
 const p=fieldPlay();if(!p||Date.now()>popupUntil||footballDynamic&&!alertEl.hidden||timeoutPlay(p)||(classifyEvent(p,true)&&!footballFeature(p)))return '';
 const x=teamFor(p),ambiguous=footballDynamic&&/penalty|incomplete|punt|kickoff/i.test(p.type?.text||''),ath=ambiguous?null:findAthlete(p),other=ambiguous?null:findAthlete(p,1),st=ath&&x?playerGameStats(ath,x).slice(0,3):[],scorePoints=p.scoringPlay&&[1,2,3,6].includes(Number(p.scoreValue))?Number(p.scoreValue):null,gain=football?fieldSit()?.gain:null;
 const routine=footballDynamic?footballSituationEvent(p,fieldSit()):null;
 const title=routine?.title||(scorePoints!==null?'+'+scorePoints+' PTS':gain!=null?(gain>0?'+':'')+gain+' YDS':(p.shortDescription||p.type?.text||'Game update'));
 const side=(posForPlay()??50)>50?'left':'right';
 return '<div class="field-popup '+side+'" data-play="'+htmlEscape(playKey(p))+'" style="--pc:'+color(team(x),'#5594bc')+'"><div class="fp-title"><span>'+esc(title)+'</span>'+(routine?.value?'<b class="fo-gain">'+esc(routine.value)+'</b>':'')+'<small>'+esc(clockOf(p))+'</small></div><div class="fp-body">'+(ath?photo(ath):x?logo(team(x)):'')+'<div><b>'+esc(ath?.displayName||ath?.fullName||p.type?.text||'Game update')+'</b><small>'+esc(other?'Also involved: '+(other.displayName||other.fullName||'Player'):x?name(x):'Reported play')+'</small></div></div>'+(st.length?'<div class="fp-stats">'+st.map(x=>'<div><b>'+esc(x.value)+'</b><small>'+esc(x.label)+'</small></div>').join('')+'</div>':'')+'<p>'+esc(pstr(p))+'</p></div>'
}
function schematicMarkup(path,p){
 if(!footballPlayers||!path)return '';
 const off=path.side==='away'?a:b,def=off===a?b:a, yz=v=>8.333+lim(v,0,100)*.83334;
 const token=(side,lane,offset,cls='')=>'<i class="fo-player '+cls+'" style="--lane:'+lane+'%;--offset:'+offset+';--jersey:'+color(team(side))+'"><i class="helmet"></i><i class="pads"></i><i class="legs"></i></i>';
 const group=(side,sign)=>[25,38,63,76].map((lane,i)=>token(side,lane,(sign*(.8+(i%2)*.55))+'cqw')).join('');
 return '<div class="fo-schematic" data-kind="'+path.kind+'" data-key="'+htmlEscape(playKey(p))+'" style="--from:'+yz(path.from)+'%;--to:'+yz(path.to)+'%;--offense:'+color(team(off))+'"><div class="fo-formation">'+group(off,-path.dir)+group(def,path.dir)+'</div>'+token(off,50,'0px','fo-runner')+'<i class="fo-flight"></i><i class="fo-marker"></i><span class="fo-schematic-note"><b>'+esc(path.kind==='pass'?'PASS':'RUN')+'</b> · schematic illustration · not player tracking</span></div>';
}
function liveSchematic(){
 if(!footballPlayers||Date.now()>schematicUntil||fieldCurrent?.key!==schematicKey)return '';
 return schematicMarkup(schematicPlay(fieldPlay(),fieldSit(),team(a),team(b)),fieldPlay());
}
function footballInsight(){
 if(!footballDynamic||Date.now()<popupUntil||featureKey||!alertEl.hidden)return '';
 const f=fieldSit(),cards=[],off=[a,b].find(x=>String(team(x).id)===String(f?.possession));
 if(off&&f?.down)cards.push(['ON OFFENSE',name(off),f.down]);
 const rz=redZoneState(f),drive=driveTracker(fieldCurrent?.drive,fieldPlay(),f);
 if(off&&rz)cards.unshift(['RED ZONE',rz.distance+' YARDS TO GOAL',name(off)]);
 if(off&&drive)cards.push(['DRIVE TRACKER',drive.count+' PLAYS'+(drive.yards!==null?' · '+drive.yards+' YDS':''),name(off)+(drive.elapsed?' · '+drive.elapsed+' elapsed':'')]);
 const run=scoringRun(scoreHistory());
 if(run){const x=run.side==='away'?a:b;cards.push(['SCORING MOMENTUM',ab(x)+' '+run.points+'–0',name(x)+' · latest observed scoring run']);}
 const stats=metrics().filter(m=>m.a!=='—'&&m.b!=='—');
 for(const k of ['totalYards','netPassingYards','rushingYards','thirdDownEff','turnovers','possessionTime']){const m=stats.find(x=>x.k===k);if(m)cards.push([m.label,ab(a)+' '+m.a+'  ·  '+m.b+' '+ab(b),'Reported game statistics']);}
 const qbs=[a,b].map(x=>leaderEntries(x).find(z=>/passing/i.test(z.title))?.entry);
 if(qbs.every(Boolean)&&qbs.every(x=>x.displayValue||x.value!=null))cards.push(['PASSING LEADERS',String(qbs[0].displayValue??qbs[0].value)+'  ·  '+String(qbs[1].displayValue??qbs[1].value),ab(a)+' '+(qbs[0].athlete?.shortName||qbs[0].athlete?.displayName||'')+'  /  '+ab(b)+' '+(qbs[1].athlete?.shortName||qbs[1].athlete?.displayName||'')]);
 if(footballChat)cards.push(['FAN DISCUSSION','Who takes this game?',ab(a)+' or '+ab(b)+' · Tell us in chat']);
 const card=cards[insightIndex%Math.max(1,cards.length)];if(!card)return '';
 return '<div class="fo-live-insight" data-kind="'+esc(card[0].toLowerCase().replaceAll(' ','-'))+'"><small>'+esc(card[0])+'</small><strong>'+esc(card[1])+'</strong><span>'+esc(card[2])+'</span></div>';
}
function fieldMarkup(){
 const f=fieldSit(),yz=p=>8.333+lim(p,0,100)*.83334,pos=f?.position,target=f?.target,red=footballDynamic?redZoneState(f):f?.distance!=null&&f.distance<=20&&f.distance>=0&&f.direction,trail=footballDynamic&&/penalty|no play|nullified|overturned/i.test(pstr(fieldPlay()))?null:f?.trail;
 const zones=[a,b];
 return '<div class="field"><div class="goal-post left"></div><div class="goal-post right"></div>'+zones.map((x,i)=>'<div class="endzone '+(i?'right':'left')+'" style="--tc:'+color(team(x))+'">'+logo(team(x))+'<b>'+esc(ab(x))+'</b></div>').join('')+Array.from({length:11},(_,i)=>'<div class="yardline" style="left:'+yz(i*10)+'%"><span>'+(i===0||i===10?'':Math.min(i*10,100-i*10))+'</span><span>'+(i===0||i===10?'':Math.min(i*10,100-i*10))+'</span></div>').join('')+'<div class="hashes top-hash"></div><div class="hashes bottom-hash"></div><img class="center-logo" src="'+htmlEscape(leagueLogo(team(b),league))+'" alt="">'+(red?'<div class="redzone'+(footballDynamic?' fo-redzone-active':'')+'" style="'+(f.direction===1?'right:8.333%':'left:8.333%')+'"><b>RED ZONE'+(footballDynamic?' · '+esc(red.distance)+' YDS':'')+'</b></div>':'')+(target!=null?'<div class="targetline" style="left:'+yz(target)+'%"></div>':'')+(trail?'<div class="trail '+((trail.to>trail.from)?'forward':'backward')+'" style="left:'+yz(Math.min(trail.from,trail.to))+'%;width:'+Math.abs(trail.to-trail.from)*.83334+'%">'+esc(f.gain!=null?(f.gain>0?'+':'')+f.gain+' YDS':'')+'</div><i class="trail-point" style="left:'+yz(trail.from)+'%"></i><i class="trail-point finish" style="left:'+yz(trail.to)+'%"></i>':'')+(pos!=null?'<div class="scrimline" style="left:'+yz(pos)+'%"></div><div class="football-ball" aria-label="Last reported ball position" data-position="'+pos+'" style="left:'+yz(pos)+'%"><i></i></div><div class="ball-chip" style="left:'+yz(pos)+'%">'+esc(f.yard||'Yard '+Math.min(pos,100-pos))+'</div>':'')+liveSchematic()+'</div>'
}
let courtTraceClock={key:null,startedAt:0};
let cameraIndex=0;const cameraAngles=["sideline","high","overhead"];const cameraAngle=()=>cameraAngles.includes(q.get("camera"))?q.get("camera"):cameraAngles[(cameraIndex+Number(show.dataset.skin||0))%cameraAngles.length];
const nbaDynamic=league==='nba';
let nbaInsightIndex=sample==='dynamic'?-1:0,nbaInsightUntil=0,nbaReplay=null;
const replaySeen=new Set(),nbaMilestones=new NbaMilestoneTracker();
const nbaShots=()=>shotReport(plays,team(a).id,team(b).id,playKey);
const nbaClutch=()=>nbaDynamic&&['live','timeout'].includes(phase)?clutchState(c?.status?.period,clock(),a?.score,b?.score):null;
function nbaInsight(){
 if(!nbaDynamic||phase!=='live'||Date.now()>=nbaInsightUntil||!alertEl.hidden||courtCameraAnimation||performance.now()-courtTraceClock.startedAt<TRACE_LIFETIME_MS)return '';
 const m=momentumState(plays),report=nbaShots(),cards=[];
 if(m?.run){const x=m.run.side==='away'?a:b;cards.push(['SCORING MOMENTUM',ab(x)+' '+m.run.points+'–0',name(x)+' · unanswered points',x]);}
 else if(m){const x=m.margin>0?a:m.margin<0?b:null;cards.push(['SCORING MOMENTUM',scoreLead(),'Reported scoring progression',x]);}
 if(report.shots.length)cards.push(['LOCATED SHOT CHART',ab(a)+' '+report.away.made+'/'+report.away.attempts+' · '+ab(b)+' '+report.home.made+'/'+report.home.attempts,'Made / located attempts only',null]);
 const card=cards[nbaInsightIndex%Math.max(1,cards.length)];if(!card)return '';
 const margins=card[0]==='SCORING MOMENTUM'&&m?m.history.slice(-8):[],max=Math.max(1,...margins.map(z=>Math.abs(z.diff)));
 const mini=margins.length?'<div class="nba-momentum-mini" aria-label="Recent recorded score margins">'+margins.map(z=>'<i data-sign="'+(z.diff>=0?'away':'home')+'" style="--bar:'+Math.max(4,Math.abs(z.diff)/max*46)+'%;--bar-color:'+color(team(z.diff>=0?a:b))+'"></i>').join('')+'</div>':'';
 return '<div class="nba-dynamic-insight" style="--insight-team:'+color(team(card[3]),'#69b9ef')+'"><small>'+esc(card[0])+'</small><strong>'+esc(card[1])+'</strong><span>'+esc(card[2])+'</span>'+mini+'</div>';
}
function nbaBreakCourt(replay=false){
 const z=replay?nbaReplay:null,report=nbaShots(),p=z?.play,x=p?teamFor(p):null,ath=p?findAthlete(p):null;
 const summary=replay?'<div class="nba-replay-copy">'+(ath?photo(ath):x?logo(team(x)):'')+'<div><small>'+esc(clockOf(p))+' · '+esc(ab(x))+'</small><b>'+esc(ath?.displayName||ath?.fullName||p.type?.text||'Made basket')+'</b><span>'+esc(pstr(p))+'</span></div><strong>+'+esc(z.event.points)+'</strong></div>':'<div class="nba-chart-counts">'+[a,b].map((t,i)=>{const r=i?report.home:report.away;return '<div>'+logo(team(t))+'<b>'+esc(ab(t))+'</b><strong>'+r.made+'/'+r.attempts+'</strong><small>'+r.missed+' missed · located attempts</small></div>'}).join('')+'</div>';
 return '<article class="panel nba-break-court"><div class="nba-break-arena">'+courtMarkup()+'<span class="nba-break-label">'+(replay?'ILLUSTRATED REPLAY · NOT LIVE ACTION':'REPORTED SHOTS · <i class="nba-made-dot"></i> MADE · <i class="nba-missed-dot"></i> MISSED')+'</span></div>'+summary+'</article>';
}
function nbaBreakModel(replay){
 const model={camera:'overhead',a:color(team(a)),b:color(team(b)),logo:leagueLogo(team(b),league),home:ab(b),homeName:name(b)};
 if(replay&&nbaReplay){const z=nbaReplay,e={...z.event,key:'replay:'+z.key,color:color(team(teamFor(z.play)),'#28598d'),startedAt:z.startedAt};return {...model,shots:recentCourtShots([z.play],team(a).id,1),traceEvent:e,scoreEvent:e};}
 const report=nbaShots();return {...model,shots:recentCourtShots(report.shots,team(a).id,report.shots.length||1)};
}
function updateNbaReplay(oldPhase,brandNew){
 if(!nbaDynamic)return;
 if(phase!==oldPhase||brandNew){nbaReplay=null;nbaInsightUntil=0;}
 if(phase!==oldPhase&&['timeout','half'].includes(phase)&&(active||sample)){
  const candidate=selectNbaReplay(plays,team(a).id,team(b).id,playKey,replaySeen);
  if(candidate){replaySeen.add(candidate.key);nbaReplay={...candidate,startedAt:performance.now()};}
 }
}
function courtModel(){
 const history=fieldCurrent?.shots||[],away=team(a).id,home=team(b).id,mode=q.get('shotTrace')==='0'?'off':q.get('shotTraceMode')||'made';
 const event=selectCourtTrace(fieldCurrent?.locations||history,mode,away,home,playKey);
 if(event?.key!==courtTraceClock.key){courtTraceClock={key:event?.key,startedAt:performance.now()}}
 const traceEvent=event?{...event,color:color(team(String(event.teamId)===String(away)?a:b)),startedAt:courtTraceClock.startedAt}:null;
 return {college:league==='ncaam',wnba:league==='wnba',camera:cameraAngle(),a:color(team(a)),b:color(team(b)),logo:leagueLogo(team(b),league),home:ab(b),homeName:name(b),shots:recentCourtShots(nbaDynamic?nbaShots().shots:history,away),traceEvent,scoreEvent:reportedBasketEvent(fieldPlay(),away,home,fieldCurrent?.key)};
}
let courtCameraKey=null,courtCameraAnimation=null,courtCameraHost=null;
function renderCourtCamera(host){
 if(!host||q.get('shotZoom')==='0'||reducedMotion())return;
 const event=selectCourtTrace(fieldCurrent?.shots||[],'shots',team(a).id,team(b).id,playKey);
 if(!event?.start||event.key===courtCameraKey)return;
 courtCameraKey=event.key;if(!event.made){courtCameraAnimation?.cancel();delete host.parentElement.dataset.cameraFocus;return;}
 const frame=shotCameraFrame(event,cameraAngle());if(!frame||!host.animate)return;
 const arena=host.parentElement,from=courtCameraHost===host?getComputedStyle(host).transform:'none';
 courtCameraAnimation?.cancel();
 host.style.transformOrigin='50% 50%';
 const target='translate('+frame.tx*100+'%,'+frame.ty*100+'%) scale('+frame.scale+')',home='translate(0%,0%) scale(1)';
 arena.dataset.cameraFocus='made';
 const anim=host.animate([{transform:from==='none'?home:from,offset:0,easing:'cubic-bezier(.2,.75,.27,1)'},{transform:target,offset:.20},{transform:target,offset:.73,easing:'ease-in-out'},{transform:home,offset:1}],{duration:TRACE_LIFETIME_MS,fill:'none'});
 courtCameraAnimation=anim;courtCameraHost=host;
 const clear=()=>{if(courtCameraAnimation===anim){delete arena.dataset.cameraFocus;courtCameraAnimation=null}};
 anim.onfinish=clear;anim.oncancel=clear;
}
function courtMarkup(){
 return '<div class="court-model" role="img" aria-label="Illustrated basketball court with two baskets and recent reported shot locations"><canvas class="court-base"></canvas><canvas class="court-trace" aria-hidden="true"></canvas><span class="trace-label" aria-hidden="true"></span></div>';
}
function nbaEventRibbon(){
 const p=fieldPlay(),x=teamFor(p),ath=p&&findAthlete(p),st=ath&&x?playerGameStats(ath,x).slice(0,3):[];
 return '<div class="nba-event-ribbon" style="--pc:'+color(team(x),'#5578a6')+'"><div class="nba-ribbon-portrait">'+(ath?photo(ath):x?logo(team(x)):'')+'</div><div class="nba-ribbon-main"><small>'+esc(p?clockOf(p):'WAITING FOR PLAY')+' · '+esc(p?(p.type?.text||'REPORTED EVENT'):'REPORTED DATA')+'</small><b>'+esc(p?pstr(p):'Waiting for a reported play')+'</b></div><div class="nba-ribbon-stats">'+st.map(m=>'<span><strong>'+esc(m.value)+'</strong><small>'+esc(m.label)+'</small></span>').join('')+'</div></div>';
}
function activeLineup(x){
 const rows=listRows(d,team(x).id).filter(r=>(r.active===true||r.onCourt===true||r.isOnCourt===true)&&!r.didNotPlay&&!r.ejected);
 return '<div class="lineup-block"><div class="mini-team">'+logo(team(x))+'<b>'+esc(name(x))+'</b><small>'+rows.length+' / 5 reported</small></div>'+rows.slice(0,5).map(r=>'<div class="lineup-row">'+photo(r.athlete)+'<div><b>'+esc(r.athlete.shortName||r.athlete.displayName)+'</b><small>#'+esc(r.athlete.jersey??'—')+' · '+esc(r.athlete.position?.abbreviation||'')+'</small></div>'+['PTS','REB','AST'].map(k=>'<span>'+esc(r.values[k]??'—')+'<small>'+k+'</small></span>').join('')+'</div>').join('')+(!rows.length?'<p class="notice">On-court lineup not reported.</p>':rows.length<5?'<small class="lineup-pending-note">Waiting for remaining players</small>':'')+'</div>'
}
// Editorial cards share actual game data, independently of the field replay queue.
let sideMode=0;
function scoreLead(){const av=num(a?.score),bv=num(b?.score);return av===null||bv===null?'Score pending':av===bv?'Tied game':ab(av>bv?a:b)+' leads by '+Math.abs(av-bv)}
function scoreHistory(){return scoringHistory(plays)}
function momentumHtml(compact=false){
 const history=scoreHistory(),rows=history.slice(compact?-9:-17),run=scoringRun(history);
 if(rows.length<2)return noData('Scoring history grows as reported plays arrive.');
 const max=Math.max(1,...rows.map(r=>Math.abs(r.diff)));
 const bars=rows.map((r,i)=>'<div class="momentum-col" title="'+esc((r.period?periodLabel(r.period,league)+' ':'')+r.clock+' · '+r.a+'–'+r.b)+'"><div class="margin-plot"><span class="margin-value '+(r.diff>=0?'positive':'negative')+'">'+esc(r.diff>0?'+'+r.diff:r.diff<0?'−'+Math.abs(r.diff):'0')+'</span><i class="margin-bar '+(r.diff>0?'positive':r.diff<0?'negative':'zero')+'" style="--bar-height:'+Math.max(2,Math.abs(r.diff)/max*43)+'%"></i></div><small>'+esc(i===0||i===rows.length-1?periodLabel(r.period,league):'')+'</small></div>').join('');
 return '<div class="momentum-module '+(compact?'compact':'')+'"><div class="analytics-team-axis"><span>'+logo(team(a))+'<b>'+esc(ab(a))+'</b></span><strong>'+esc(scoreLead())+'</strong><span><b>'+esc(ab(b))+'</b>'+logo(team(b))+'</span></div><div class="momentum-chart"><div class="margin-zero"><span>TIED</span></div>'+bars+'</div><div class="margin-caption"><span>↑ '+esc(ab(a))+' ahead</span><span>↓ '+esc(ab(b))+' ahead</span></div><div class="momentum-run">'+(run?logo(team(run.side==='away'?a:b))+'<div><strong>'+esc(ab(run.side==='away'?a:b))+' '+run.points+'–0</strong><small>Latest observed scoring run</small></div>':'<div><strong>'+esc(rows.at(-1).a+'–'+rows.at(-1).b)+'</strong><small>Latest score in recorded play history</small></div>')+'</div><p class="analytics-source">Score margin at each reported score change'+(rows.length<history.length?' · recent changes':'')+' · not a prediction</p></div>'
}
function periodReport(compact=false){
 const rows=periodMargins(a,b,league);
 if(!rows.length)return noData(periodName(league)+' scores not reported yet');
 const max=Math.max(1,...rows.flatMap(r=>[r.a,r.b]));
 return '<div class="period-report '+(compact?'compact':'')+'"><div class="analytics-team-axis"><span>'+logo(team(a))+'<b>'+esc(ab(a))+'</b></span><span><b>'+esc(ab(b))+'</b>'+logo(team(b))+'</span></div>'+rows.map(r=>'<div class="period-row"><strong>'+esc(r.a)+'</strong><div class="period-bar away"><i style="width:'+r.a/max*100+'%"></i></div><b>'+esc(r.period)+'</b><div class="period-bar home"><i style="width:'+r.b/max*100+'%"></i></div><strong>'+esc(r.b)+'</strong></div>').join('')+'</div>'
}
function momentRows(limit=4){
 const rows=keyMoments(plays,football).slice(0,limit);
 if(!rows.length)return noData('Key moments will appear as they are reported.');
 return '<div class="moment-rows">'+rows.map(({p,kind})=>{const x=teamFor(p);return '<div class="moment-row" style="--mc:'+color(team(x),'#54768b')+'"><div class="moment-mark">'+(x?logo(team(x)):'<span>◆</span>')+'</div><div><div class="moment-meta"><strong>'+esc(kind)+'</strong><small>'+esc(clockOf(p))+'</small></div><b>'+esc(pstr(p))+'</b></div>'+(p.awayScore!=null&&p.homeScore!=null?'<span class="moment-score">'+esc(p.awayScore+'–'+p.homeScore)+'</span>':'')+'</div>'}).join('')+'</div>'
}
function driveHistoryHtml(limit=4){
 const rows=driveHistory(d).slice(0,limit);
 if(!rows.length)return noData('Drive history not reported yet.');
 return '<div class="drive-history">'+rows.map(r=>{const x=[a,b].find(z=>String(team(z).id)===String(r.team?.id)),label=r.result||r.shortResult||r.description||'Drive result pending',yard=num(r.yards),stats=[driveCount(r)!=null?driveCount(r)+' plays':'',yard!==null?yard+' yds':'',r.timeElapsed?.displayValue||''].filter(Boolean).join(' · ');return '<div class="history-drive" style="--dc:'+color(team(x),'#4b6684')+'"><div class="drive-ident">'+(x?logo(team(x)):'')+'<b>'+esc(x?ab(x):r.team?.abbreviation||'Drive')+'</b><small>'+esc(r.active?'CURRENT DRIVE':label)+'</small></div><div class="drive-stats"><strong>'+esc(yard!==null?(yard>0?'+':'')+yard+' YDS':label)+'</strong><span>'+esc(stats)+'</span></div>'+(yard!==null?'<div class="drive-yard-bar"><i style="width:'+Math.min(100,Math.abs(yard))+'%"></i></div>':'')+'<div class="drive-endpoints">'+esc([r.start?.yardLineText,r.end?.yardLineText].filter(Boolean).join(' → ')||r.description||(!r.active?label:''))+'</div></div>'}).join('')+'</div>'
}
function allSpotlights(){return [a,b].flatMap(x=>leaderEntries(x).map(z=>({...z,x})))}
function spotlightFor(x){const rows=leaderEntries(x);if(rows.length)return {...rows[atmosphereIndex%rows.length],x};return null}
function liveSpotlight(){
 const actual=teamFor(latest),ath=findAthlete(latest);
 if(actual&&ath?.id)return {x:actual,title:latest.type?.text||latest.shortDescription||'Latest play',entry:{athlete:ath,displayValue:null},play:latest};
 const rows=allSpotlights();return rows.length?rows[(sideMode+atmosphereIndex)%rows.length]:null
}
function spotlightHtml(z,compact=false){
 if(!z?.entry?.athlete)return noData('Player spotlight awaits reported player statistics.');
 const ath=z.entry.athlete,x=z.x,stats=playerGameStats(ath,x).slice(0,compact?3:5);
 return '<div class="feature-player '+(compact?'compact':'')+'" style="--feature-color:'+color(team(x),'#356c94')+'"><div class="feature-team">'+logo(team(x))+'<b>'+esc(name(x))+'</b></div><div class="feature-photo">'+photo(ath)+'<div class="feature-watermark">'+logo(team(x))+'</div></div><div class="feature-text"><small>'+esc(z.title)+'</small><h2>'+esc(ath.displayName||ath.fullName||ath.shortName||'Player')+'</h2>'+(isKnown(z.entry.displayValue??z.entry.value)?'<strong>'+esc(z.entry.displayValue??z.entry.value)+'</strong>':'')+'</div>'+(stats.length?'<div class="feature-stats">'+stats.map(r=>'<div><strong>'+esc(r.value)+'</strong><small>'+esc(r.label)+'</small></div>').join('')+'</div>':'')+(z.play?'<p>'+esc(pstr(z.play))+'</p>':'')+'</div>'
}
function takeaways(limit=5){
 const out=[],av=num(a.score),bv=num(b.score),history=scoreHistory(),run=scoringRun(history),m=metrics();
 if(av!==null&&bv!==null)out.push({label:phase==='final'?'FINAL RESULT':'SCORELINE',text:av===bv?'The game is tied at '+av+'.':name(av>bv?a:b)+' '+(phase==='final'?'win':'lead')+' '+Math.max(av,bv)+'–'+Math.min(av,bv)+', a '+Math.abs(av-bv)+'-point '+(phase==='final'?'margin.':'advantage.')});
 const periods=periodMargins(a,b,league);if(periods.length){const last=periods.at(-1);out.push({label:'LATEST '+periodName(league).toUpperCase(),text:last.diff===0?last.period+' is level at '+last.a+'–'+last.b+'.':ab(last.diff>0?a:b)+' outscored '+ab(last.diff>0?b:a)+' '+Math.max(last.a,last.b)+'–'+Math.min(last.a,last.b)+' in '+last.period+'.'})}
 if(run)out.push({label:'SCORING RUN',text:ab(run.side==='away'?a:b)+' have scored '+run.points+' unanswered points in the latest observed scoring sequence.'});
 const preferred=m.filter(z=>/total yards|passing yards|rushing yards|rebounds|assists|field goal|turnover/i.test(z.label)).slice(0,4);
 for(const r of preferred){if(!isKnown(r.a)||!isKnown(r.b))continue;out.push({label:r.label.toUpperCase(),text:ab(a)+' '+r.a+' · '+ab(b)+' '+r.b+'.'})}
 return '<div class="insight-list">'+out.slice(0,limit).map(r=>'<div><small>'+esc(r.label)+'</small><b>'+esc(r.text)+'</b></div>').join('')+'</div>'
}
function plainFootballSide(){
 const xs=[a,b];
 if(!xs.some(x=>leaderEntries(x).length)&&metrics().length)return '<div class="side-comparison"><div class="side-matchup">'+logo(team(a))+'<b>'+esc(ab(a))+' • '+esc(ab(b))+'</b>'+logo(team(b))+'</div>'+compareHtml(metrics().slice(0,8))+'</div>';
 return xs.map(x=>'<div class="football-leaders"><div class="mini-team" style="--tc:'+color(team(x))+'">'+logo(team(x))+'<b>'+esc(name(x))+'</b></div>'+leaderHtml(x,3)+'</div>').join('')
}
function liveEditorialCard(){
 const ms=metrics(),spot=liveSpotlight(),modes=[{id:'leaders',title:football?(allSpotlights().length?'Game leaders':'Team comparison'):'On-court lineups',make:()=>football?plainFootballSide():activeLineup(a)+activeLineup(b)}];
 if(ms.length)modes.push({id:'comparison',title:'Team comparison',make:()=>'<div class="side-comparison"><div class="side-matchup">'+logo(team(a))+'<b>'+esc(ab(a))+' • '+esc(ab(b))+'</b>'+logo(team(b))+'</div>'+compareHtml(ms.slice(0,7))+'</div>'});
 if(scoreHistory().length>=2)modes.push({id:'momentum',title:'Scoring momentum',make:()=>momentumHtml(true)});
 if(spot)modes.push({id:'spotlight',title:'Player spotlight',make:()=>spotlightHtml(spot,true)});
 if(football&&driveHistory(d).length)modes.push({id:'drives',title:'Drive history',make:()=>driveHistoryHtml(3)});
 if(keyMoments(plays,football).length)modes.push({id:'moments',title:'Key moments',make:()=>momentRows(3)});
 if(plays.length)modes.push({id:'plays',title:'Recent play-by-play',make:()=>'<div class="side-drive">'+playRows(plays,4)+'</div>'});
 const card=modes[sideMode%modes.length];
 return {title:card.title,html:'<div class="editorial-side" data-editorial="'+card.id+'">'+card.make()+'</div>'}
}
function latestPlaysBar(){return '<div class="recent-play-bar">'+(plays.length?plays.slice(-3).reverse().map((p,i)=>'<div><small>'+esc((i===0?'LATEST · ':'')+clockOf(p)+' · '+(p.shortDescription||p.type?.text||'PLAY'))+'</small><b>'+esc(pstr(p))+'</b></div>').join(''):noData('Awaiting reported plays'))+'</div>'}
function probabilityMini(){const v=wp();return v==null?'':'<div class="wp-mini"><small>WIN PROBABILITY · PROVIDER</small><b>'+esc(ab(a))+' '+Math.round(100-v)+'%</b><div><i style="width:'+(100-v)+'%"></i><i style="width:'+v+'%"></i></div><b>'+esc(ab(b))+' '+Math.round(v)+'%</b></div>'}
function nbaPlayerCard(r,i){
 const ath=r.athlete||{},values=r.values||{},n=ath.displayName||ath.fullName||ath.shortName||'Player';
 return '<article class="nba-player-card" data-athlete="'+htmlEscape(ath.id||i)+'" style="--card-i:'+i+'"><div class="nba-player-portrait">'+photo(ath)+'<span class="nba-player-number">'+esc(ath.position?.abbreviation||'')+(ath.jersey?' · #'+esc(ath.jersey):'')+'</span></div><b class="nba-player-name">'+esc(n)+'</b><div class="nba-player-stats">'+['PTS','REB','AST'].map(k=>'<span><strong>'+esc(values[k]??'—')+'</strong><small>'+k+'</small></span>').join('')+'</div></article>'
}
function nbaTeamRail(x){
 const selected=selectReportedPlayers(listRows(d,team(x).id)),rows=selected.rows,active=selected.kind==='on-court';
 const title=active?'ON COURT · '+selected.total+'/5 reported':rows.length?'GAME STATS · lineup pending':'LINEUP PENDING';
 return '<section class="nba-team-rail" style="--tc:'+color(team(x))+'"><header>'+logo(team(x))+'<b>'+esc(name(x))+'</b><span>'+esc(title)+'</span></header><div class="nba-player-grid" style="--players:'+Math.max(1,rows.length)+'">'+(rows.length?rows.map(nbaPlayerCard).join(''):'<div class="nba-lineup-empty">'+logo(team(x))+'<b>Waiting for player stats</b><small>Confirmed data will appear automatically.</small></div>')+'</div></section>'
}
function nbaRecentPlays(){
 const rows=plays.slice(-3).reverse(),context=rows.length<3?metrics().filter(m=>m.a!=='—'&&m.b!=='—').slice(0,3-rows.length):[];
 return '<div class="nba-recent-plays">'+(rows.length?rows.map((p,i)=>{const x=teamFor(p);return '<article class="nba-play-card" style="--pc:'+color(team(x),'#4c7198')+';--card-i:'+i+'"><div>'+ (x?logo(team(x)):'')+'<small>'+esc(clockOf(p))+'</small>'+(i===0?'<span class="nba-latest">LATEST</span>':'')+'</div><b>'+esc(p.type?.text||p.shortDescription||'Game update')+'</b><p>'+esc(pstr(p))+'</p></article>'}).join(''):'<p class="nba-plays-pending">Waiting for reported plays</p>')+context.map(m=>'<article class="nba-play-card play-context" style="--pc:#6489ab"><small>TEAM COMPARISON</small><b>'+esc(m.label)+'</b><div><strong>'+esc(ab(a))+' '+esc(m.a)+'</strong><strong>'+esc(ab(b))+' '+esc(m.b)+'</strong></div></article>').join('')+'</div>'
}
function nbaCourtContent(){
 const p=fieldPlay(),shots=nbaDynamic?nbaShots().shots.length:fieldCurrent?.shots?.length||0,shown=Math.min(shots,24);
 return '<article class="panel field-panel nba-court-panel nba-court-expanded"><div class="field-scene basketball nba-arena-view"><div class="arena-light-glow"></div><div class="arena-rail back"><span>'+esc(name(a))+'</span><span>'+esc(venue())+'</span><span>'+esc(name(b))+'</span></div>'+courtMarkup()+nbaInsight()+'<div class="shot-legend"><i></i> Made <i></i> Missed · Last '+shown+' of '+shots+' located shots'+(p?.shootingPlay&&!allowedShot(p)?' · Latest location unavailable':'')+'</div><span class="arena-illustration">ILLUSTRATED COURT · NOT PLAYER TRACKING</span></div><div class="field-bottom nba-court-bottom">'+nbaEventRibbon()+'</div></article><aside class="nba-livefeed"><header><b>PLAY-BY-PLAY</b><span>REPORTED EVENTS</span></header>'+nbaRecentPlays()+'<section class="nba-quarter-panel"><h2>'+ (league==='ncaam'?'HALF SCORES':'QUARTER SCORES') +'</h2>'+quarters()+'<div class="nba-lead-note">'+esc(scoreLead())+'</div></section></aside><div class="nba-lineups">'+nbaTeamRail(a)+nbaTeamRail(b)+'</div>'
}
function matchupStanding(x){
 const groups=getStandings().map(g=>({...g,rows:sortRows(g.rows)})).filter(g=>g.rows.some(r=>String(r.team?.id||r.id)===String(team(x).id))).sort((u,v)=>u.rows.length-v.rows.length);
 const group=groups[0];if(!group)return null;const index=group.rows.findIndex(r=>String(r.team?.id||r.id)===String(team(x).id));
 return {group,index,start:Math.max(0,Math.min(group.rows.length-5,index-2)),rows:group.rows};
}
function matchupStandingPanel(x){
 const z=matchupStanding(x);return panel(logo(team(x))+esc(name(x)),z?'<div class="match-record-rank"><b>#'+(z.index+1)+'</b><small>'+esc(z.group.title)+'</small></div>'+standingsRows(z.rows.slice(z.start,z.start+5),z.start):noData('Standings not reported for this team'))
}
function recordProfile(x){
 const r=record(x),m=String(r).match(/^(\d+)-(\d+)(?:-(\d+))?$/),win=m?+m[1]:null,loss=m?+m[2]:null,tie=m?+(m[3]||0):0,percentage=win!==null&&win+loss+tie?Math.round((win+tie*.5)/(win+loss+tie)*100):null,z=matchupStanding(x),st=z?.rows[z.index];
 return '<article class="panel pre-record-card" style="--tc:'+color(team(x))+'"><div class="matchup-tag">'+logo(team(x))+'<b>'+esc(name(x))+'</b></div><div class="pre-record-hero">'+logo(team(x))+'<div><small>SEASON RECORD</small><strong>'+esc(r)+'</strong></div></div><div class="pre-record-stats"><div><small>WIN RATE</small><b>'+esc(percentage==null?'—':percentage+'%')+'</b></div><div><small>GROUP RANK</small><b>'+esc(z?'#'+(z.index+1):'—')+'</b></div><div><small>STREAK</small><b>'+esc(rawStat(st,'streak')??rawStat(st,'currentStreak')??'—')+'</b></div></div><div class="pre-record-footer">'+esc(z?.group.title||'Season record · provider feed')+'</div></article>'
}

function footballTeamRail(x,index){
 const all=leaderEntries(x),showTeamStats=!all.length||sideMode%4===2,ms=metrics().filter(m=>m[index===0?'a':'b']!=='—').slice(0,5);
 const body=showTeamStats?ms.map((m,i)=>'<article class="nba-player-card football-stat-card" data-athlete="stat-'+i+'" style="--card-i:'+i+'"><small>'+esc(m.label)+'</small><strong>'+esc(index===0?m.a:m.b)+'</strong></article>').join(''):all.map((z,i)=>'<article class="nba-player-card football-leader-card" data-athlete="'+htmlEscape((z.entry.athlete?.id||i)+'-'+z.title)+'" style="--card-i:'+i+'"><div class="nba-player-portrait">'+photo(z.entry.athlete)+'</div><div class="football-leader-info"><small>'+esc(z.title)+'</small><b>'+esc(z.entry.athlete?.displayName||z.entry.athlete?.fullName||'Player')+'</b><strong>'+esc(z.entry.displayValue??z.entry.value??'—')+'</strong></div></article>').join('');
 return '<section class="nba-team-rail football-team-rail" style="--tc:'+color(team(x))+'"><header>'+logo(team(x))+'<b>'+esc(name(x))+'</b><span>'+esc(showTeamStats?'TEAM STATISTICS':'REPORTED GAME LEADERS')+'</span></header><div class="nba-player-grid" style="--players:'+Math.max(1,showTeamStats?ms.length:all.length)+'">'+(body||'<div class="nba-lineup-empty">'+logo(team(x))+'<b>Waiting for game statistics</b></div>')+'</div></section>'
}
function footballStadiumContent(){
 const f=fieldSit(),p=fieldPlay(),cur=fieldCurrent?.drive||{},off=[a,b].find(x=>String(team(x).id)===String(f?.possession)),down=f?.down||'Waiting for down & distance';
 return '<article class="panel field-panel nba-court-panel stadium-field-panel"><div class="field-top"><div class="nba-court-title"><strong>'+esc(down)+'</strong><small>'+esc(venue())+'</small></div>'+probabilityMini()+'<div class="nba-court-tag">REPORTED FIELD POSITION</div></div><div class="field-scene stadium-arena-view"><div class="arena-light-glow"></div><div class="arena-rail back"><span>'+esc(name(a))+'</span><span>'+esc(venue())+'</span><span>'+esc(name(b))+'</span></div>'+fieldMarkup()+(off?'<div class="offense-tag" style="--pc:'+color(team(off))+'">'+logo(team(off))+'<b>'+esc(name(off))+' OFFENSE '+(f.direction===1?'➜':'←')+'</b></div>':'')+eventPopup()+footballInsight()+(f?.position==null?'<div class="field-unavailable">Reported position unavailable</div>':'')+'<div class="arena-rail front"><span>'+esc(ab(a))+'</span><span>FLAGGED OUT · FIELD VIEW</span><span>'+esc(ab(b))+'</span></div></div><div class="field-bottom nba-court-bottom"><span><b>'+esc(f?.yard||'Game position')+'</b> · '+esc(cur.description||p?.type?.text||'Awaiting play')+'</span><span>'+esc(driveCount(cur)!=null?driveCount(cur)+' plays · ':'')+esc(cur.yards!=null?cur.yards+' yds · ':'')+esc(cur.timeElapsed?.displayValue||'')+'</span></div></article><aside class="nba-livefeed football-livefeed"><header><b>PLAY-BY-PLAY</b><span>REPORTED EVENTS</span></header>'+nbaRecentPlays()+'<section class="nba-quarter-panel"><h2>QUARTER SCORES</h2>'+quarters()+'<div class="nba-lead-note">'+esc(scoreLead())+'</div></section></aside><div class="nba-lineups football-leader-rails">'+footballTeamRail(a,0)+footballTeamRail(b,1)+'</div>'
}

function fieldContent(){return football?footballStadiumContent():nbaCourtContent()}
function flatStandings(groups=getStandings()){
 const m=new Map();for(const g of groups)for(const r of g.rows){const k=String(r.team?.id||r.id||r.team?.displayName||r.team);if(k&&k!=='undefined')m.set(k,r)}return sortRows([...m.values()])
}
const statOf=(r,k)=>array(r?.stats).find(x=>x.name===k);
const rawStat=(r,k)=>statOf(r,k)?.value??statOf(r,k)?.displayValue;
function sortRows(rows){return [...rows].sort((x,y)=>(num(rawStat(y,'winPercent')??rawStat(y,'winPercentage'))??-1)-(num(rawStat(x,'winPercent')??rawStat(x,'winPercentage'))??-1)||(num(rawStat(y,'wins'))??0)-(num(rawStat(x,'wins'))??0))}
function standingScenes(){
 const groups=getStandings();
 return standingsPages(groups,league,sortRows,standingGroups.length>0).map(g=>({id:g.id,group:g.group,order:g.order,title:g.title,sub:'Rank '+(g.start+1)+'–'+(g.start+g.rows.length)+' of '+g.total+' · reported standings',look:'analysis',layout:'duel standings-board'+(g.rows.length<=8?' standings-single':''),make:()=>standingsContent(g.rows,g.start/16)}));
}
function injuryList(x){return array(array(d.injuries).find(y=>String(y.team?.id)===String(team(x).id))?.injuries)}
function injuryPage(x,index){
 const rows=injuryList(x),z=rows[index],ath=z?.athlete,details=z?.details||{};
 return '<article class="panel injury-card" style="--tc:'+color(team(x))+'"><div class="matchup-tag">'+logo(team(x))+'<b>'+esc(name(x))+'</b><small>'+rows.length+' listed</small></div>'+(z?'<div class="injury-photo">'+photo(ath)+'</div><div class="injury-info"><small>'+esc([ath?.position?.displayName||ath?.position?.abbreviation,ath?.jersey?'#'+ath.jersey:null].filter(Boolean).join(' · '))+'</small><h2>'+esc(ath?.displayName||ath?.fullName||'Player')+'</h2><strong>'+esc(z.status||'Reported injury')+'</strong><p>'+esc([details.type,details.location,details.detail,details.side].filter(Boolean).join(' · ')||z.type?.description||'Injury detail not reported')+'</p><small>'+esc(z.date?new Date(z.date).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'Report date not provided')+'</small></div>':'<div class="lineup-pending"><h3>'+esc(rows.length?'Report continues on the other team':'No injury report available')+'</h3></div>')+'</article>'
}
function injuryScenes(){const n=Math.max(injuryList(a).length,injuryList(b).length);return Array.from({length:n},(_,i)=>({id:'injury-'+i,title:'Player availability',sub:'Injury report · '+(i+1)+' of '+n,look:'arena',layout:'duel spotlight-layout',make:()=>injuryPage(a,i)+injuryPage(b,i)}))}
function leaderCard(entry,title,rank,x){
 const ath=entry.athlete||{},t=entry.team||x?.team||ath.team||{},tc=color(t,'#25759c');
 return '<article class="panel league-leader-card" style="--tc:'+tc+'"><div class="leader-rank"><span>#'+rank+'</span>'+logo(t)+'<small>'+esc(t.abbreviation||t.displayName||'')+'</small></div><div class="league-leader-photo">'+photo(ath)+'</div><div class="league-leader-caption"><small>'+esc(title)+'</small><h2>'+esc(ath.displayName||ath.fullName||ath.shortName||'Player')+'</h2><b>'+esc(entry.displayValue??entry.value??'—')+'</b><p>'+esc(entry.summary||'')+'</p></div></article>'
}
function globalLeaderScenes(){return leagueLeaders.filter(z=>z.rows.length).map((z,i)=>({id:'league-leader-'+i,title:z.title+' leaders',sub:info.label+' · League-wide season leaders',look:'focus',layout:'leaders league-leaders-layout league-leaders-count-'+Math.min(3,z.rows.length),make:()=>z.rows.slice(0,3).map((x,j)=>leaderCard(x,z.title,j+1)).join('')}))}
function metricLeaderScenes(){
 return matchupCategories().flatMap((title,i)=>{
 const choices=[a,b].flatMap(x=>{const z=seasonLeader(x,title);return z?[{...z.entry,team:team(x)}]:[]});return choices.length?[{id:'game-category-'+i,title:title+' leaders',sub:phase==='pre'?'Season statistics · reported team leaders':'Current game · reported team leaders',look:'focus',layout:'duel spotlight-layout',make:()=>matchupPlayer(a,title)+matchupPlayer(b,title)}]:[]
 })
}
function playoffScenes(){
 if(league!=='nfl')return [];
 const rows=flatStandings(),seeded=rows.filter(r=>num(rawStat(r,'playoffSeed'))>0&&num(rawStat(r,'playoffSeed'))<=7),inHunt=rows.filter(r=>/in the hunt|in hunt/i.test([r.playoffStatus,r.playoffPicture,r.status?.description,rawStat(r,'playoffStatus')].filter(Boolean).join(' ')));
 if(!seeded.length&&!inHunt.length)return [];
 const groups=getStandings(),confs=['AFC','NFC'].map(l=>({l,rows:flatStandings(groups.filter(g=>g.title.toUpperCase().includes(l))).filter(r=>num(rawStat(r,'playoffSeed'))>0&&num(rawStat(r,'playoffSeed'))<=7).sort((x,y)=>num(rawStat(x,'playoffSeed'))-num(rawStat(y,'playoffSeed')))}));
 const seedRows=xs=>xs.length?xs.map(r=>'<div class="playoff-row"><strong>#'+esc(rawStat(r,'playoffSeed'))+'</strong>'+logo(r.team)+'<b>'+esc(r.team?.displayName||r.team?.name||'Team')+'</b><span>'+esc(rawStat(r,'wins')??'—')+'–'+esc(rawStat(r,'losses')??'—')+'</span></div>').join(''):noData('Conference seeds not reported');
 const scenes=confs.some(x=>x.rows.length)?[{id:'playoffs',title:'Playoff picture',sub:'Provider-reported conference seeds',look:'arena',layout:'duel',make:()=>confs.map(g=>panel(g.l+' · Playoff seeds',seedRows(g.rows))).join('')}]:seeded.length?[{id:'playoffs',title:'Reported playoff seeds',sub:'Conference assignment not available in feed',look:'arena',layout:'duel',make:()=>panel('Seeded teams',seedRows(seeded.slice(0,7)))+panel('More teams',seedRows(seeded.slice(7,14)))}]:[];
 if(inHunt.length)scenes.push({id:'playoff-hunt',title:'In the hunt',sub:'Provider-reported playoff status',look:'focus',layout:'duel',make:()=>standingsContent(inHunt.slice(0,16),0)});return scenes
}
function breakSides(){return [breakLeaders(d,team(a).id,football),breakLeaders(d,team(b).id,football)]}
function breakStatHTML(stats){return stats.map(r=>'<div class="break-stat"><strong>'+esc(r.value)+'</strong><small>'+esc(r.label)+'</small></div>').join('')}
function breakPortrait(z,x,cl=''){const portrait=photo(z.athlete);return '<div class="break-portrait '+cl+'"><div class="break-portrait-fallback">'+logo(team(x))+'</div>'+portrait+'</div>'}
function breakLeaderRail(x,rows){
 return '<section class="break-rail" style="--tc:'+color(team(x))+'"><header>'+logo(team(x))+'<div><b>'+esc(name(x))+'</b><small>GAME LEADERS</small></div></header><div class="break-rail-body">'+(rows.length?rows.map(z=>'<article class="break-leader-row">'+breakPortrait(z,x)+'<div class="break-leader-info"><small>'+esc(z.category)+'</small><b>'+esc(z.athlete.displayName||z.athlete.fullName||z.athlete.shortName||'Player')+'</b><div class="break-leader-number"><strong>'+esc(z.value)+'</strong><small>'+esc(z.unit)+'</small></div></div></article>').join(''):'<div class="break-pending">'+logo(team(x))+'<strong>Game leaders pending</strong><small>Confirmed player statistics appear here.</small></div>')+'</div></section>'
}
function timeoutFeature(){
 const [ar,br]=breakSides(),z=breakFeature(ar,br,matchSceneKey(),Math.max(0,breakOrdinal-1)+preCycle),x=z&&String(z.teamId)===String(team(a).id)?a:b;
 if(!z)return '<section class="break-summary-card"><div class="break-score-duel">'+[a,b].map(t=>'<div style="--tc:'+color(team(t))+'">'+logo(team(t))+'<b>'+esc(name(t))+'</b><strong>'+esc(t.score??'—')+'</strong></div>').join('')+'</div><div class="break-summary-numbers">'+quarters()+'</div></section>'+panel('Team comparison',compareHtml(metrics().slice(0,7)),'break-fallback');
 const ath=z.athlete,details=[ath.position?.abbreviation,ath.jersey?'#'+ath.jersey:null].filter(Boolean).join(' · ');
 return breakLeaderRail(a,ar)+'<article class="break-feature-hero" style="--tc:'+color(team(x))+'"><div class="break-hero-watermark" aria-hidden="true">'+logo(team(x))+'</div><div class="break-hero-top"><span>'+esc(z.category)+'</span>'+logo(team(x))+'</div>'+breakPortrait(z,x,'hero-portrait')+'<div class="break-hero-info"><small>'+esc([name(x),details].filter(Boolean).join(' · '))+'</small><h2>'+esc(ath.displayName||ath.fullName||ath.shortName||'Player')+'</h2><div class="break-feature-stats">'+breakStatHTML(z.stats.length?z.stats:[{label:z.unit,value:z.value}])+'</div></div></article>'+breakLeaderRail(b,br)
}
function breakComparison(){const m=metrics().filter(r=>r.a!=='—'&&r.b!=='—').slice(0,8);return panel('Team comparison',compareHtml(m),'break-comparison-panel')+panel('Score by period',periodReport()+takeaways(3),'break-comparison-panel')}
function breakLeadersDuel(){const [ar,br]=breakSides();return breakLeaderRail(a,ar)+breakLeaderRail(b,br)}
function finalContent(){return panel('Final score',quarters()+'<div class="final-winner">'+esc(Number(a.score)===Number(b.score)?'Final · tie':name(Number(a.score)>Number(b.score)?a:b)+' win')+'</div>'+compareHtml(metrics().slice(0,9)),'final-col')+panel('Game leaders',leaderHtml(a,3)+leaderHtml(b,3),'final-col')+panel('Key moments',momentRows(4)+takeaways(4),'final-col final-editorial')}
function otherScorePages(){const xs=aroundGames(),n=Math.ceil(xs.length/8);return Array.from({length:n},(_,i)=>({id:'around-page-'+i,title:'Around the leagues',sub:'Scores '+(i*8+1)+'–'+Math.min((i+1)*8,xs.length)+' of '+xs.length,look:'arena',layout:'duel',make:()=>panel('Other games',otherScores(i*8))+panel('This match',quarters()+leaderHtml(a,1)+leaderHtml(b,1))}))}
const desc={
 nbaReplay:{title:'Smart replay',sub:'Illustrated shot from confirmed location · no player tracking',look:'arena',layout:'single nba-break-layout',make:()=>nbaBreakCourt(true)},
 nbaShotChart:{title:'Shot chart',sub:'All available reported shot locations · not total field goal attempts',look:'analysis',layout:'single nba-break-layout',make:()=>nbaBreakCourt(false)},
 momentum:{title:'Scoring momentum',sub:'Reported score changes · margin by scoring event',look:'analysis',layout:'duel editorial-layout',make:()=>panel('Score differential',momentumHtml())+panel(periodName(league)+' breakdown',periodReport()+takeaways())},
 starfocus:{title:'Player spotlight',sub:'Individual game statistics · reported leaders',look:'arena',layout:'duel editorial-layout',make:()=>panel(esc(name(a)),spotlightHtml(spotlightFor(a)))+panel(esc(name(b)),spotlightHtml(spotlightFor(b)))},
 drivehistory:{title:'Drive history',sub:'Possessions, yards, results and duration',look:'analysis',layout:'duel editorial-layout',make:()=>panel('Recent drives',driveHistoryHtml(5))+panel('Latest drive and play',driveReport()+playDetail(latest,{compact:true}))},
 keymoments:{title:'Key game moments',sub:'Reported scoring, turnovers and impact plays',look:'arena',layout:'duel editorial-layout',make:()=>panel('Key moments',momentRows(5))+panel('Latest scoring play',playDetail(allScoring().at(-1))+periodReport(true))},
 halfanalysis:{title:'Halftime analysis',sub:'Scoreline, '+(league==='ncaam'?'half':'quarter')+' performance and statistical takeaways',look:'analysis',layout:'duel editorial-layout',make:()=>panel('First-half takeaways',takeaways())+panel(periodName(league)+' breakdown',periodReport()+compareHtml(metrics().slice(0,6)))},
 recapanalysis:{title:'Game recap',sub:'Final score, decisive moments and confirmed statistics',look:'focus',layout:'duel editorial-layout',make:()=>panel('Game summary',takeaways()+periodReport(true))+panel('Key game moments',momentRows(5))},

 timeout:{title:'Game break · spotlight',sub:'Current game performance',look:'arena',layout:'break-feature-layout',make:timeoutFeature},
 breakleaders:{title:'Game leader board',sub:'Current game category leaders',look:'focus',layout:'duel break-duel-layout',make:breakLeadersDuel},
 breakcompare:{title:'Matchup in numbers',sub:'Current game statistics',look:'analysis',layout:'duel editorial-layout break-compare-layout',make:breakComparison},
 finaldesk:{title:'Final game center',sub:'Result · leaders · statistics · closing plays',look:'arena',layout:'final-layout',make:finalContent},
 venue:{title:'Inside the venue',sub:'Game information',look:'arena',layout:'duel venue-layout',make:venueCard},
 season:{title:'Season profiles',sub:'Team statistics supplied by the feed',look:'focus',layout:'duel',make:()=>panel(logo(team(a))+esc(name(a)),seasonRows(a))+panel(logo(team(b))+esc(name(b)),seasonRows(b))},
 lineups:{title:'Starting lineups',sub:'Confirmed starters only',look:'arena',layout:'duel',make:()=>starterCard(a)+starterCard(b)},
 series:{title:'Head to head',sub:'Reported season meetings',look:'analysis',layout:'duel',make:()=>panel('Season series',seriesHtml())+panel('Matchup records', '<div class="report-score series-score"><div>'+logo(team(a))+'<b>'+esc(record(a))+'</b></div><span>vs</span><div>'+logo(team(b))+'<b>'+esc(record(b))+'</b></div></div>')},
 detail:{title:'Play spotlight',sub:'Latest reported event · player statistics',look:'focus',layout:'duel play-layout',make:()=>panel('Latest play',playDetail(latest))+panel('Last scoring play',playDetail(allScoring().at(-1)))},
 drive:{title:'Drive report',sub:'Reported possession, field position and result',look:'analysis',layout:'duel',make:()=>panel('Drive summary',driveReport())+panel('Most recent play',playDetail(latest))},
 halfhero:{title:'Halftime studio',sub:'First-half score and breakdown',look:'arena',layout:'single report-layout',make:resultHero},
 finalhero:{title:'Final report',sub:'Completed game · full result',look:'arena',layout:'single report-layout',make:resultHero},
 halfstats:{title:'First-half numbers',sub:'Team statistics at the break',look:'analysis',layout:'duel',make:()=>panel('Team comparison',compareHtml(metrics().slice(0,8)))+panel('First-half game leaders',leaderHtml(a)+leaderHtml(b))},
 story:{title:'Game analysis',sub:'Reported team statistics',look:'focus',layout:'duel',make:()=>panel('Statistical summary',gameStory())+panel('Scoring breakdown',quarters()+ '<div class="story-last">'+playDetail(allScoring().at(-1),{compact:true})+'</div>')},

 matchup:{title:'The matchup',sub:'Team matchup · season records',look:'arena',layout:'duel',make:()=>teamHero(a)+teamHero(b)},
 leaders:{title:'Players to watch',sub:'Reported player leaders',look:'focus',layout:'leaders',make:playerCards},
 roster:{title:'Player performance',sub:'Individual game statistics',look:'analysis',layout:'duel',make:()=>panel(logo(team(a))+esc(name(a)),recentStat(a))+panel(logo(team(b))+esc(name(b)),recentStat(b))},
 compare:{title:'Inside the numbers',sub:'Team comparison',look:'analysis',layout:'duel',make:()=>panel(esc(ab(a))+' vs '+esc(ab(b)),compareHtml(metrics().slice(0,6)))+panel('More team stats',compareHtml(metrics().slice(6,12)))},
 recent:{title:'Recent form',sub:'Last games reported',look:'focus',layout:'duel',make:()=>panel(logo(team(a))+esc(name(a)),recentResults(a))+panel(logo(team(b))+esc(name(b)),recentResults(b))},
 injuries:{title:'Availability report',sub:'Injuries · source reports',look:'arena',layout:'duel',make:()=>panel(logo(team(a))+esc(name(a)),injuryRows(a))+panel(logo(team(b))+esc(name(b)),injuryRows(b))},
 field:{title:football?'On the field':'Courtside live',sub:football?'Reported game position · illustrated view':'Live lineup, shot chart and play-by-play',look:'arena',layout:football?'nba-courtside-layout stadium-live-layout':'nba-courtside-layout',make:fieldContent},
 timeline:{title:'Game timeline',sub:'Latest plays · newest first',look:'focus',layout:'duel',make:()=>panel('Play by play',playRows(plays,8))+panel('Scoring plays',playRows(plays.filter(p=>p.scoringPlay),7))},
 score:{title:'Score breakdown',sub:league==='ncaam'?'Half-by-half':'Quarter-by-quarter',look:'analysis',layout:'duel',make:()=>quarterTablePanel()+panel('Game leaders',leaderHtml(a)+leaderHtml(b))},
 chances:{title:'Game outlook',sub:'Provider-reported probability',look:'focus',layout:'duel',make:()=>panel('Win probability',winPanel())+panel('Score by period',quarters())},
 around:{title:'Around the leagues',sub:'Latest reported scores',look:'arena',layout:'duel',make:()=>panel('Scores around the leagues',otherScores())+panel('Current matchup',quarters()+ '<p class="notice">'+esc(venue())+'</p>')},
 headlines:{title:'Sports news desk',sub:'Latest headlines from the feed',look:'focus',layout:'duel',make:()=>panel('Headlines',newsContent())+panel('Around the leagues',otherScores())},
 final:{title:'Final whistle',sub:'Final score · game report',look:'arena',layout:'duel',make:()=>panel('Final result',quarters()+ '<p class="score-pop">'+esc(Number(a.score)===Number(b.score)?'Tied game':name(Number(a.score)>Number(b.score)?a:b)+' win')+'</p>')+panel('Final leaders',leaderHtml(a)+leaderHtml(b))}
};
function seasonMatchMetrics(){
 const x=statsFor(d,team(a).id),y=statsFor(d,team(b).id);
 return [...new Set([...x,...y].map(r=>r.name))].filter(Boolean).map(k=>{const r=x.find(v=>v.name===k),t=y.find(v=>v.name===k);return {label:r?.label||r?.displayName||t?.label||t?.displayName||k,a:r?.displayValue??r?.value??'—',b:t?.displayValue??t?.value??'—'}}).filter(r=>r.a!=='—'&&r.b!=='—')
}
function splitRecord(x,kind){
 const r=array(x.records).find(z=>new RegExp(kind,'i').test([z.type,z.name,z.abbreviation].join(' ')));
 return r?.summary||r?.displayValue||null;
}
function trendGames(x){
 const g=array(d.lastFiveGames).find(t=>String(t.team?.id||t.teamId)===String(team(x).id));
 return array(g?.events||g?.games).filter(z=>/^[WLT]$/i.test(z.gameResult||z.result||'')).slice(0,5);
}
function formPanel(x){
 const rows=trendGames(x),wins=rows.filter(r=>String(r.gameResult||r.result).toUpperCase()==='W').length;
 return panel(logo(team(x))+esc(name(x)),rows.length?'<div class="form-hero"><strong>'+wins+' / '+rows.length+'</strong><span>WINS · RECENT REPORTED GAMES</span></div><div class="form-chips">'+rows.map(r=>'<span data-result="'+esc(r.gameResult||r.result)+'">'+logo(r.opponent||{})+'<b>'+esc(r.gameResult||r.result)+'</b><small>'+esc(r.score||'—')+'</small></span>').join('')+'</div>'+recentResults(x):noData('Recent results not reported'),'form-panel');
}
function recordSplitPanel(x){
 const splits=[['Home',splitRecord(x,'home')],['Away',splitRecord(x,'away|road')],['Overall',record(x)]];
 return panel(logo(team(x))+esc(name(x)),'<div class="split-records">'+splits.map(([k,v])=>'<div><small>'+k+'</small><b>'+esc(v||'—')+'</b></div>').join('')+'</div>','split-panel')
}
function additionalPreScenes(){
 const out=metricGroups(seasonMatchMetrics(),football).map(g=>({id:'season-'+g.id,title:g.title,sub:'Reported season statistics · '+ab(a)+' vs '+ab(b),look:'analysis',layout:'single stat-feature-layout',make:()=>panel(logo(team(a))+' '+esc(ab(a))+'  ·  '+esc(ab(b))+' '+logo(team(b)),compareHtml(g.rows),'stat-feature')}));
 if(trendGames(a).length||trendGames(b).length)out.push({id:'form-trend',title:'Recent form tracker',sub:'Last five reported results',look:'focus',layout:'duel form-layout',make:()=>formPanel(a)+formPanel(b)});
 if([a,b].some(x=>splitRecord(x,'home')||splitRecord(x,'away|road')))out.push({id:'record-splits',title:'Home & road records',sub:'Season records by venue · reported splits',look:'arena',layout:'duel split-layout',make:()=>recordSplitPanel(a)+recordSplitPanel(b)});
 if(league!=='nba'&&news.length)out.push({id:'headlines',...desc.headlines});
 if(league!=='nba'&&aroundGames().length)out.push({id:'around-pre',title:'Around the leagues',sub:'Other games · live and scheduled scores',look:'arena',layout:'single',make:()=>panel('Scores and schedules',otherScores())});
 return out;
}
function buildScenes(){
 const add=id=>({id,...desc[id]}),hasLeaders=leaderEntries(a).length||leaderEntries(b).length,hasRoster=array(d.boxscore?.players).length,hasStats=metrics().length;
 if(phase==='pre'){
  const scenes=[add('matchup'),{id:'record-form',title:'Matchup form',sub:'Current season records · reported data',look:'focus',layout:'duel match-record-layout',make:()=>recordProfile(a)+recordProfile(b)}];
  if(presentationPreference==='auto')scenes.push({id:'kickoff-focus',title:'Game countdown',sub:'Scheduled start',look:'arena',layout:'single kickoff-layout',make:kickoffFeature});
  if(venue()!=='Venue details pending')scenes.push(add('venue'));
  if(starters(a).length||starters(b).length)scenes.push(add('lineups'));
  if(hasLeaders)scenes.push(add('leaders'),...metricLeaderScenes());
  if(hasStats)scenes.push(add('season'),add('compare'));
  if(array(d.lastFiveGames).some(g=>array(g.events||g.games).length))scenes.push(add('recent'));
  if(seriesRows().length)scenes.push(add('series'));
  if(matchupStanding(a)||matchupStanding(b))scenes.push({id:'match-standings',title:'Standings context',sub:'The two teams and their nearest group rivals',look:'analysis',layout:'duel',make:()=>matchupStandingPanel(a)+matchupStandingPanel(b)});
  scenes.push(...injuryScenes(),...additionalPreScenes());
  if(league!=='nba')scenes.push(...standingScenes(),...globalLeaderScenes(),...playoffScenes());
  return pregamePlan(matchupPregameScenes(scenes,league),matchSceneKey(),preCycle,preAvoid)
 }
 if(phase==='timeout'){
 const out=[add('timeout')],bs=breakSides();if(bs.some(x=>x.length))out.push(add('breakleaders'));if(hasStats)out.push(add('breakcompare'));if(scoreHistory().length>=2)out.push(add('momentum'));if(football&&driveHistory(d).length)out.push(add('drivehistory'));if(keyMoments(plays,football).length)out.push(add('keymoments'));if(nbaDynamic&&nbaShots().shots.length)out.push(add('nbaShotChart'));if(nbaDynamic&&nbaReplay)out.push(add('nbaReplay'));return phasePlan(out,matchSceneKey()+'|break-'+breakOrdinal,phase,preCycle,preAvoid)
 }
 // During actual play the field is always present, even on legacy OBS URLs with court=0.
 if(phase==='live')return [add('field')];
 let ids=phase==='final'?['finaldesk','finalhero','recapanalysis','momentum','keymoments','starfocus','story','roster','compare','detail',...(football?['drivehistory','drive']:[]),'leaders','timeline','headlines']:phase==='half'?['halfhero','halfanalysis','momentum','starfocus','keymoments','halfstats','leaders','roster','compare','story','detail',...(football?['drivehistory','drive']:[]),'timeline','score','chances','headlines']:['detail','momentum','starfocus','keymoments','roster','compare',...(football?['drivehistory','drive']:[]),'timeline','score','chances','around'];
 const result=ids.filter(id=>!['compare','story','halfstats'].includes(id)||hasStats||id==='halfstats')
 .filter(id=>id!=='leaders'&&id!=='roster'||hasLeaders||hasRoster).filter(id=>!['timeline','detail'].includes(id)||plays.length)
 .filter(id=>id!=='momentum'||scoreHistory().length>=2).filter(id=>id!=='starfocus'||hasLeaders).filter(id=>id!=='keymoments'||keyMoments(plays,football).length).filter(id=>!['drive','drivehistory'].includes(id)||driveHistory(d).length).filter(id=>id!=='chances'||wp()!==null)
 .filter(id=>id!=='around'||leagueScores.length).filter(id=>id!=='headlines'||news.length).map(add);
 if(phase==='half'){result.push(...metricLeaderScenes());if(nbaDynamic&&nbaShots().shots.length)result.push(add('nbaShotChart'));if(nbaDynamic&&nbaReplay)result.push(add('nbaReplay'));}
 if(phase==='final')result.push(...otherScorePages());
 return result.length?(phase==='final'&&q.get('recap')!=='1'?result:phasePlan(result,matchSceneKey(),phase,preCycle,preAvoid)):[add('score')]
}
function updateVenue(){if(sample)return;const v=league==='wnba'?currentWnbaVenue():league==='ncaam'?currentCollegeVenue():eventVenue(event,d);if(!v)return;const key=[v.name,v.city,v.state].join('|');if(key===venueKey)return;venueKey=key;if(league==='ncaam'||league==='wnba'){venuePhotos=[];venuePhoto=null;show.classList.remove('venue-photo');show.style.removeProperty('--venue-interior');show.style.setProperty('--stadium','url('+JSON.stringify(v.file||(league==='wnba'?'stadium/basketball-interior.webp':COLLEGE_ILLUSTRATION))+')')}getVenuePhotos(v).then(list=>{if(venueKey!==key)return;venuePhotos=list.filter(x=>!x.shareAlike).slice(0,8);pickVenue()}).catch(()=>{})}function pickVenue(){if(!venuePhotos.length)return;const inside=x=>x.interior||/\b(interior|inside|court|field|arena bowl|stadium bowl)\b/i.test((x.name||'')+' '+(x.id||'').replace(/[_-]/g,' '))&&!/\b(exterior|outside|facade|entrance|aerial)\b/i.test((x.name||'')+' '+(x.id||''));const interiors=venuePhotos.filter(inside);const eligible=phase==='live'&&interiors.length?interiors:venuePhotos;const p=eligible[(Number(show.dataset.skin||0)+Math.floor(variant/2)+atmosphereIndex)%eligible.length];if(venuePhoto?.url===p.url)return;const selectedVenue=venueKey;const pic=new Image();pic.onload=()=>{if(selectedVenue!==venueKey)return;venuePhoto=p;show.style.setProperty('--stadium','url('+JSON.stringify(p.url)+')');if(inside(p)){show.style.setProperty('--venue-interior','url('+JSON.stringify(p.url)+')')}else{show.style.removeProperty('--venue-interior')}show.classList.add('venue-photo');if(active)renderCoverageNotice()};pic.src=p.url}function setTheme(){show.dataset.sport=football?'football':'basketball';const key=[league,game||team(a).id,team(b).id,c?.date||''].join(':');let seed=0;for(const ch of key)seed=(Math.imul(seed,31)+ch.charCodeAt(0))>>>0;show.dataset.skin=String(seed%6);show.style.setProperty('--beam-duration',(13+seed%12)+'s');show.style.setProperty('--bg-motion-duration',(33+seed%23)+'s');show.style.setProperty('--bg-drift-x',((seed%2?1:-1)*(1.4+seed%4*.4))+'%');show.style.setProperty('--bg-drift-y',((seed%3-1)*1.6)+'%');show.style.setProperty('--bg-anchor',(42+seed%17)+'% '+(46+seed%9)+'%');show.style.setProperty('--beam-angle',(-34+seed%23)+'deg');const theme=q.get('theme');show.dataset.theme=theme||'auto';const aColor=color(team(a),'#346e9d'),bColor=color(team(b),'#d2494b');show.style.setProperty('--a',aColor);show.style.setProperty('--b',bColor);if(!venuePhoto)show.style.setProperty('--stadium','url('+JSON.stringify(league==='wnba'?(currentWnbaVenue()?.file||'stadium/basketball-interior.webp'):league==='ncaam'?COLLEGE_ILLUSTRATION:'stadium/'+(football?'football.jpg':'basketball-clash.jpg'))+')');show.dataset.phase=phase;show.classList.toggle('phase-final',phase==='final')}
function paintClock(el,label){if(!el)return;el.textContent=label;el.classList.toggle('clock-status',/[A-Za-z]/.test(label));}
function pregameTeam(x,i){const t=team(x);return '<div class="pre-team pre-team-'+i+'" style="--tc:'+color(t)+'"><div class="pre-watermark" aria-hidden="true">'+logo(t)+'</div>'+logo(t)+'<div class="pre-identity"><small>'+esc(t.location||ab(x))+'</small><b>'+esc(t.name||name(x))+'</b><span>'+esc(record(x))+'</span></div></div>'}
function pregameClock(){return '<div class="pre-clock"><small>'+esc(info.label+' · '+(sample?'DEMO':'PREGAME'))+'</small><strong id="clock-value">'+esc(countdown())+'</strong><span>'+esc(football?'KICKOFF IN':'TIPOFF IN')+'</span></div>'}
function kickoffFeature(){return '<article class="kickoff-feature">'+pregameTeam(a,0)+'<div class="kickoff-center">'+pregameClock()+'<b class="kickoff-venue">'+esc(venue())+'</b></div>'+pregameTeam(b,1)+'</article>'}
function renderPregameTop(){
 top.dataset.mode='pregame';
 if(show.dataset.prePosition==='feature'){if(top.childElementCount)top.replaceChildren();delete top.dataset.headerKey;paintClock(stage.querySelector('#clock-value'),countdown());return}
 const key=JSON.stringify([team(a),team(b),record(a),record(b)]);
 if(top.dataset.headerKey!==key||!top.querySelector('#clock-value')){top.innerHTML=pregameTeam(a,0)+pregameClock()+pregameTeam(b,1);top.dataset.headerKey=key}
 paintClock(top.querySelector('#clock-value'),countdown());
}
function applyPregamePresentation(scene,fresh){
 if(phase!=='pre'){for(const k of ['prePosition','preClock','preFrame','prePreset'])delete show.dataset[k];return}
 if(fresh||!show.dataset.prePreset||show.dataset.scene!==scene.id){
  const p=pregamePreset(matchSceneKey(),Math.max(variant-1,0),presentationPreference);
  Object.assign(show.dataset,{prePosition:scene.id==='kickoff-focus'?'feature':p.position,preClock:p.clock,preFrame:p.frame,prePreset:String(p.index)});
 }
}
function renderTop(){
 show.dataset.nbaClutch=nbaClutch()?'1':'0';if(phase==='pre'){renderPregameTop();return}
 if(top.dataset.mode==='pregame'){top.replaceChildren();delete top.dataset.mode;delete top.dataset.headerKey}
 const av=num(a?.score),bv=num(b?.score),leading=phase!=='pre'&&av!==null&&bv!==null&&av!==bv?(av>bv?a:b):null;
 function scorebox(x,i){const lead=x===leading,leadChip=lead?'<span class="lead-chip"><i class="lead-crown"></i>'+ (phase==='final'?'WINNER':'LEADS')+'</span>':'';const isPoss=football&&(phase==='live'||phase==='timeout')&&String(sit?.possession)===String(team(x).id);const t=team(x),badge=scoringBadge&&scoringBadge.until>Date.now()&&String(t.id)===scoringBadge.teamId?'<span class="score-event-badge" data-play="'+htmlEscape(scoringBadge.key)+'">+'+scoringBadge.points+' PTS</span>':'',city=t.location||t.shortDisplayName||t.abbreviation||'',nick=t.name||name(x);return '<div class="team-score '+(i?'home':'away')+(isPoss?' poss':'')+(lead?' scoreboard-leading':'')+'" style="--tc:'+color(t)+'"><span class="score-watermark">'+logo(t)+'</span>'+logo(t)+'<div class="team-identity"><small class="team-city"><span>'+esc(city)+'</span>'+leadChip+'</small><div class="name">'+esc(nick)+'</div><div class="record">'+esc(record(x))+(isPoss?' <span class="poss-chip">◆ BALL</span>':'')+'</div></div><div class="score">'+esc(phase==='pre'?'–':x?.score??'—')+'</div>'+badge+'</div>'}
 const k=phase==='pre'?countdown():phase==='half'?'HALFTIME':phase==='final'?'FINAL':clock(), sub=phase==='pre'?'KICKOFF / TIPOFF':phase==='half'?'INTERMISSION':phase==='timeout'?'TIMEOUT · '+quarter():phase==='final'?'MATCH COMPLETE':quarter()+(!football&&phase==='live'?' · '+(nbaClutch()?'CLUTCH · '+(nbaClutch().margin===0?'TIED':ab(nbaClutch().side==='away'?a:b)+' +'+nbaClutch().margin):scoreLead()):'');
 const html=scorebox(a,0)+'<div class="clock-area"><small><i class="live-dot"></i>'+esc(info.label+' · '+(sample==='dynamic'?'SIMULATED DEMO':sample?'DEMO':phase==='live'||phase==='timeout'?'LIVE':phase==='pre'?'PREGAME':'GAME REPORT'))+'</small><strong id="clock-value">'+esc(k)+'</strong><span>'+esc(sub)+(phase==='live'&&football&&sit?.distance!=null&&sit.distance<=20?' · RED ZONE':'')+'</span></div>'+scorebox(b,1);
 const tmp=document.createElement('template');tmp.innerHTML=html;
 if(top.children.length!==3){top.innerHTML=html;paintClock(top.querySelector('#clock-value'),k);return}
 [...tmp.content.children].forEach((n,i)=>{const old=top.children[i];if(old.outerHTML!==n.outerHTML){if(i===1){for(let j=0;j<3;j++)if(old.children[j]&&n.children[j]&&old.children[j].innerHTML!==n.children[j].innerHTML)old.children[j].innerHTML=n.children[j].innerHTML}else {const prev=old.querySelector('.score')?.textContent,next=n.querySelector('.score')?.textContent;old.replaceWith(n);if(prev!==next&&num(prev)!==null&&num(next)!==null&&!reducedMotion()){n.querySelector(':scope > .logo-wrap')?.animate([{transform:'scale(1) translateY(0)'},{transform:'scale(1.14) translateY(-5px)',offset:.32},{transform:'scale(.97) translateY(2px)',offset:.65},{transform:'scale(1) translateY(0)'}],{duration:660,easing:'ease-out'});n.querySelector('.score')?.animate([{color:'#fff'},{color:'#ffe195',offset:.3},{color:'#fff'}],{duration:780,easing:'ease-out'})}}}});paintClock(top.querySelector('#clock-value'),k)
}
function coverageNotice(){
 const credit=venuePhoto?' · Venue: '+htmlEscape(venuePhoto.author)+' ('+htmlEscape(venuePhoto.license)+', Commons)':'';
 return '<span class="scene-source">Sports data'+credit+'</span>'+(!sample&&feedError?'<span class="scene-feed-warning">FEED RETRYING · LAST RECEIVED DATA</span>':'')+(!sample&&recoveryNotice?'<span class="scene-feed-warning">PLAY-BY-PLAY DELAYED · REPORTED SCORE</span>':'');
}
function renderCoverageNotice(){
 const notice=stage.querySelector('.scene-coverage');if(notice){const html=coverageNotice();if(notice.innerHTML!==html)notice.innerHTML=html}
}

function activeScene(){return sceneList[sceneIndex%Math.max(1,sceneList.length)]||{id:'matchup',...desc.matchup}}
function renderScene(fresh=false){try{return renderSceneInternal(fresh)}catch(e){if(fresh)throw e;console.warn('Scene patch failed; rebuilding:',e);return renderSceneInternal(true)}}
function renderSceneInternal(fresh=false){if(!a||!b)return;const s=activeScene();if(fresh){sceneStarted=Date.now();variant++;pickVenue();const visual=visualStyle(matchSceneKey(),s.id,preCycle,variant);show.dataset.visual=String(visual.look);show.style.setProperty('--scene-speed',visual.duration+'s');show.style.setProperty('--scene-angle',visual.angle+'deg');sceneDuration=(phase==='live'&&s.id==='field'||phase==='final'&&s.id==='finaldesk'&&q.get('recap')!=='1')?Infinity:s.id==='nbaReplay'?4700:phase==='timeout'?(s.id==='timeout'?11000:10000):phase==='pre'?pregameDuration(s.id,matchSceneKey(),preCycle):17000}show.dataset.camera=cameraAngle();show.dataset.look=s.look;show.dataset.variant=String((variant+Number(show.dataset.skin||0))%6);const cl=s.layout+(football&&s.id==='field'&&Number(show.dataset.skin||0)%3===2?' alt':'');applyPregamePresentation(s,fresh);show.dataset.scene=s.id;show.dataset.breakLayout=phase==='timeout'&&s.id==='timeout'?breakLayout(matchSceneKey(),Math.max(0,breakOrdinal-1)+preCycle):'';show.dataset.ticker=tickerVisibility(phase,s.id,q.get('ticker')!=='0');const mark=brand();const label=sample?'<span class="demo-label">'+(sample==='dynamic'?'SIMULATED DEMO • NOT LIVE':'DEMO • NOT LIVE')+'</span>':'';const html='<div class="scene"><div class="scene-head"><div><h1>'+esc(s.title)+'</h1><div class="sub">'+esc(phase==='timeout'?breakReason(c,latest).toUpperCase()+' · '+s.sub+' · PLAY-BY-PLAY RESUMES AUTOMATICALLY':s.sub)+'</div></div><div class="scene-brand">'+label+mark+'<div class="scene-coverage">'+coverageNotice()+'</div></div></div><div class="scene-content '+cl+'">'+s.make()+'</div></div>';if(fresh||lastSceneKey!==s.id||!stage.firstElementChild?.classList.contains('scene')){stage.innerHTML=html;lastSceneKey=s.id}else {const freshNode=document.createElement('div');freshNode.innerHTML=html;const newContent=freshNode.querySelector('.scene-content'),oldContent=stage.querySelector('.scene-content'),nh=freshNode.querySelector('.scene-head'),oh=stage.querySelector('.scene-head');if(nh&&oh&&nh.innerHTML!==oh.innerHTML)oh.innerHTML=nh.innerHTML;if(oldContent&&oldContent.innerHTML!==newContent.innerHTML){if(s.id==='field'){patchField(oldContent,newContent)}else{oldContent.innerHTML=newContent.innerHTML;oldContent.className=newContent.className}}}if(!football&&s.id==='field'){const court=stage.querySelector('.court-model');refreshCourt(court,courtModel());renderCourtCamera(court)}else if(nbaDynamic&&['nbaReplay','nbaShotChart'].includes(s.id)){refreshCourt(stage.querySelector('.court-model'),nbaBreakModel(s.id==='nbaReplay'))}renderTop();renderCoverageNotice();renderTicker(false)}
function patchField(oldContent,newContent){
 const old=oldContent.querySelector('.field-panel'),fresh=newContent.querySelector('.field-panel');
 if(!old||!fresh){oldContent.innerHTML=newContent.innerHTML;return}
 for(const k of ['.field-top','.last-play-banner','.field-bottom','.recent-play-bar','.sidebar','.nba-livefeed']){
  const x=oldContent.querySelector(k),y=newContent.querySelector(k);if(x&&y&&x.innerHTML!==y.innerHTML)x.innerHTML=y.innerHTML
 }
 const rails=oldContent.querySelectorAll('.nba-team-rail'),newRails=newContent.querySelectorAll('.nba-team-rail');if(rails.length===newRails.length)rails.forEach((rail,i)=>{const next=newRails[i],header=rail.querySelector('header'),nh=next.querySelector('header');if(header.innerHTML!==nh.innerHTML)header.innerHTML=nh.innerHTML;const grid=rail.querySelector('.nba-player-grid'),ng=next.querySelector('.nba-player-grid');if(grid.innerHTML!==ng.innerHTML){const before=new Map([...grid.children].map(x=>[x.dataset.athlete,x]));const after=[...ng.children].map(n=>{const prev=before.get(n.dataset.athlete);return prev&&prev.outerHTML===n.outerHTML?prev:n.cloneNode(true)});grid.style.cssText=ng.style.cssText;grid.replaceChildren(...after)}})
 const x=old.querySelector('.field-scene'),y=fresh.querySelector('.field-scene');if(x&&y){
  const a=x.querySelector('.field,.court'),b=y.querySelector('.field,.court');
  if(a&&b&&a.innerHTML!==b.innerHTML){
   const oldModel=a.querySelector('.fo-schematic'), newModel=b.querySelector('.fo-schematic');
   if(oldModel&&newModel&&oldModel.outerHTML===newModel.outerHTML){const copy=b.cloneNode(true);copy.querySelector('.fo-schematic').remove();[...a.children].filter(el=>el!==oldModel).forEach(el=>el.remove());a.prepend(...copy.children)}else a.innerHTML=b.innerHTML
  }
  for(const k of ['.offense-tag','.field-popup','.field-unavailable','.shot-legend','.arena-rail.back','.fo-live-insight','.nba-dynamic-insight']){const m=x.querySelector(k),n=y.querySelector(k);if(m&&!n)m.remove();else if(!m&&n)x.append(n.cloneNode(true));else if(m&&n&&m.outerHTML!==n.outerHTML)m.replaceWith(n.cloneNode(true))}
 }
}
function animateField(){if(!football||activeScene().id!=='field'||reducedMotion())return;const el=stage.querySelector('.field,.court-model');if(!el||!el.animate)return;const preset=nextCameraPreset(football?(fieldSit()?.position??50):(posForPlay()??50),Math.random,cameraAngle()==='overhead'?0:cameraAngle()==='high'?8:18);animation?.cancel();const kf=football?preset.keyframes:[{transform:'scale(1)'},{transform:'scale(1.012)',offset:.48},{transform:'scale(1)'}];if(!footballDynamic||!cameraAngles.includes(q.get('camera')))animation=el.animate(kf,{duration:preset.duration,easing:preset.easing});el.querySelector('.trail')?.animate([{opacity:.2,scale:'0 1'},{opacity:1,scale:'1 1'}],{duration:950,easing:'ease-out'});const f=fieldSit(),ball=el.querySelector('.football-ball');if(football&&ball&&f?.trail&&f.position===f.trail.to&&(!footballPlayers||!schematicPlay(fieldPlay(),f,team(a),team(b)))&&!/penalty|no play|nullified|overturned/i.test(pstr(fieldPlay()))){const delta=(f.trail.from-f.trail.to)*.83334/100*el.clientWidth;ball.animate([{translate:delta+'px 0'},{translate:'0 0'}],{duration:1100,easing:'cubic-bezier(.25,.72,.4,1)'})}}
// Major football events occupy the main stage while the live clock and crawl
// remain visible. Any newly released play or phase change dismisses stale graphics.
const featureEl=document.querySelector('#football-feature');
let featureTimer=null,featureKey='',featureSeen=new Set(),priorGameStatus=null;
function hideFootballFeature(){clearTimeout(featureTimer);featureKey='';if(featureEl){featureEl.hidden=true;featureEl.innerHTML=''}}
function featureShell(html,kind,x){
 featureEl.dataset.kind=kind;featureEl.style.setProperty('--feature-team',color(team(x),'#315d81'));
 featureEl.innerHTML=html+(sample?'<span class="feature-demo">DEMO · NOT LIVE</span>':'');featureEl.hidden=false;
 if(!reducedMotion()&&featureEl.animate)featureEl.animate([{opacity:.25,transform:'scale(.99)'},{opacity:1,transform:'none'}],{duration:260,easing:'ease-out'});
}
function yardLabel(position){if(position===0)return ab(a)+' GOAL';if(position===100)return ab(b)+' GOAL';if(position===50)return 'MIDFIELD';return (position<50?ab(a):ab(b))+' '+Math.round(Math.min(position,100-position))}
function illustratedFootballReplay(path,event,p,x){
 const pos=v=>8.333+v*.83334,from=pos(path.from),to=pos(path.to),model=schematicPlay(p,{trail:path},team(a),team(b));
 return '<div class="football-feature-head"><div><small>PLAY RECONSTRUCTION · REPORTED YARD POSITIONS</small><h1>'+esc(event.title)+'</h1></div><div class="football-feature-points">'+esc(event.value||'')+'</div></div><div class="feature-replay-field" style="--replay-focus:'+((from+to)/2)+'%"><div class="replay-endzone replay-away" style="--tc:'+color(team(a))+'">'+logo(team(a))+'<b>'+esc(ab(a))+'</b></div><div class="replay-endzone replay-home" style="--tc:'+color(team(b))+'">'+logo(team(b))+'<b>'+esc(ab(b))+'</b></div>'+Array.from({length:11},(_,i)=>'<div class="replay-yard" style="left:'+pos(i*10)+'%"><span>'+ (i===0||i===10?'':Math.min(i*10,100-i*10))+'</span><span>'+ (i===0||i===10?'':Math.min(i*10,100-i*10))+'</span></div>').join('')+'<div class="replay-center">'+logo(team(b))+'</div>'+schematicMarkup(model,p)+'<div class="replay-path" style="--from:'+from+'%;--to:'+to+'%;--path-left:'+Math.min(from,to)+'%;--path-width:'+Math.abs(to-from)+'%;--path-origin:'+(path.direction===1?'left':'right')+'"><i class="replay-line"></i>'+(footballPlayers&&model?'':'<i class="replay-ball"><span></span></i>')+'<span class="replay-start" style="left:'+from+'%">START</span><span class="replay-end" style="left:'+to+'%">TD</span></div></div><div class="football-feature-summary"><strong>'+esc(path.yards!=null?path.yards+' YDS':yardLabel(path.from)+' → '+yardLabel(path.to))+'</strong><span>'+esc(pstr(p))+'</span><small>Illustrated yard-axis movement · not player tracking</small></div>';
}
function majorFootballSpotlight(p,event,x,ath){
 const rawName=ath?.displayName||ath?.fullName||ath?.shortName||'';
 const stats=ath&&x?playerGameStats(ath,x).slice(0,6):[];
 return '<div class="football-feature-head"><div><small>FLAGGED OUT · '+(event.kind==='score'?'SCORING MOMENT':'GAME CHANGER')+'</small><h1>'+esc(event.title)+'</h1></div><div class="football-feature-points">'+esc(event.value||'')+'</div></div><div class="football-feature-hero"><div class="football-feature-info"><div class="football-feature-team">'+(x?logo(team(x)):'')+'<span>'+esc(x?name(x):'Reported play')+'</span></div><h2>'+esc(rawName||event.title)+'</h2><p>'+esc(pstr(p))+'</p><div class="football-feature-stats">'+stats.map(st=>'<div><b>'+esc(st.value)+'</b><span>'+esc(st.label)+'</span></div>').join('')+'</div>'+(stats.length?'<small>Reported game statistics</small>':'')+'</div><div class="football-feature-athlete">'+(x?'<div class="football-feature-watermark">'+logo(team(x))+'</div>':'')+(ath?photo(ath):x?logo(team(x)):'')+'</div></div>';
}
function startFootballFeature(p,key,event){
 if(!event||featureSeen.has(key))return;
 featureSeen.add(key);hideFootballFeature();featureKey=key;clearNotifications();
 let x=teamFor(p);
 // For turnover plays the first participant may be the passer or ball carrier.
 // Show the confirmed action text rather than mislabel their photo/team.
 const ath=event.kind==='defense'?null:findAthlete(p);
 if(event.kind==='defense')x=null;
 const spotlight=()=>{if(featureKey!==key)return;featureShell(majorFootballSpotlight(p,event,x,ath),'spotlight',x);featureTimer=setTimeout(hideFootballFeature,3500)};
 const path=touchdownPath(p,team(a),team(b));
 if(path){
  featureShell(illustratedFootballReplay(path,event,p,x),'replay',x);
  featureTimer=setTimeout(spotlight,2100);
 }else spotlight();
}
function showQuarterFeature(z){
 hideFootballFeature();featureKey=z.key;featureSeen.add(z.key);clearNotifications();
 featureShell('<div class="football-quarter-kicker">'+esc(z.kicker)+'</div><div class="football-quarter-match"><div style="--tc:'+color(team(a))+'">'+logo(team(a))+'<strong>'+esc(ab(a))+'</strong></div><div class="football-quarter-score"><b>'+esc(a.score??'—')+' – '+esc(b.score??'—')+'</b><span>'+esc(z.title)+'</span></div><div style="--tc:'+color(team(b))+'">'+logo(team(b))+'<strong>'+esc(ab(b))+'</strong></div></div>','quarter',null);
 featureTimer=setTimeout(hideFootballFeature,3000);
}
function observeFootballFeature(oldPhase,oldKey,brandNew){
 if(!football||!featureEl)return;
 const newStatus={...c.status};const before=priorGameStatus;priorGameStatus=newStatus;
 if(phase==='final'||phase==='half'||phase==='pre'){hideFootballFeature();return}
 if(brandNew&&featureKey||oldPhase!==phase&&featureKey)hideFootballFeature();
 const quarter=quarterFeature(before,newStatus,latest,phase);
 const event=brandNew&&phase==='live'?footballFeature(latest):null;
 if(event){startFootballFeature(latest,lastPlayKey,event);return}
 if(quarter&&!featureSeen.has(quarter.key))showQuarterFeature(quarter);
}
// Only events released by the replay buffer can trigger these overlays.
const notificationTracker=new NotificationTracker();
let notificationQueue=[],notificationBusy=false;
function clearNotifications(){clearTimeout(alertTimer);alertEl.hidden=true;notificationQueue=[];notificationBusy=false}
function nextNotification(){
 if(phase!=='live'||football&&featureKey){clearNotifications();return}
 const now=Date.now();notificationQueue=notificationQueue.filter(x=>now-x.received<8500);
 const item=notificationQueue.shift();
 if(!item){notificationBusy=false;alertEl.hidden=true;return}
 notificationBusy=true;
 const p=item.play;let x=item.teamId?[a,b].find(t=>String(team(t).id)===String(item.teamId)):item.side?(item.side==='away'?a:b):teamFor(p);
 // A blocked attempt or turnover can name the shooter/ball handler first.
 // Avoid attaching a misleading portrait unless the event identifies the actor.
 const explicitActor=!p||item.kind!=='defense'||!football&&/^(block|steal|sack|interception)$/i.test(String(p.type?.text||''));
 const ath=item.athlete||(item.secondary?findAthlete(p,1):explicitActor?findAthlete(p):null);
 if(football&&item.kind==='defense'&&!explicitActor)x=null;
 if(item.kind==='defense'&&!football){const confirmed=ath&&[a,b].find(t=>listRows(d,team(t).id).some(r=>String(r.athlete.id)===String(ath.id)));x=confirmed||(explicitActor?x:null)}
 const assister=item.assisted?findAthlete(p,1):null;
 const assistName=assister?.displayName||assister?.fullName||assister?.shortName||'';
 const person=ath?.displayName||ath?.fullName||ath?.shortName||'';
 const detail=item.stats||(p?pstr(p):'');
 const stats=ath&&x&&p?playerGameStats(ath,x).slice(0,3):[];
 alertEl.dataset.side=(posForPlay()??50)>50?'left':'right';
 alertEl.dataset.kind=item.kind;
 alertEl.style.setProperty('--event-color',color(team(x),'#173640'));
 alertEl.innerHTML='<div class="event-notification-accent"></div><div class="event-notification-top"><span>'+esc(item.title)+'</span>'+(item.value?'<b>'+esc(item.value)+'</b>':'')+'</div><div class="event-notification-body">'+(ath?'<div class="alert-portrait">'+photo(ath)+'</div>':x?'<div class="alert-portrait">'+logo(team(x))+'</div>':'')+'<div class="event-notification-copy">'+(person?'<strong>'+esc(person)+'</strong>':'')+(x?'<small>'+esc(name(x))+'</small>':'')+(item.assisted?'<span class="event-notification-assist">ASSIST'+(assistName?' · '+esc(assistName):'')+'</span>':'')+(detail?'<p>'+esc(detail)+'</p>':'')+'</div></div>'+(stats.length?'<div class="event-notification-stats">'+stats.map(st=>'<span><b>'+esc(st.value)+'</b> '+esc(st.label)+'</span>').join('')+'</div>':'');
 if(footballDynamic){stage.querySelector('.field-popup')?.remove();stage.querySelector('.fo-live-insight')?.remove()}
 if(nbaDynamic){nbaInsightUntil=0;stage.querySelector('.nba-dynamic-insight')?.remove()}
 alertEl.hidden=false;
 // Restart the entrance even if the next event replaces the previous event.
 alertEl.getAnimations?.().forEach(a=>a.cancel());
 if(!reducedMotion()&&alertEl.animate)alertEl.animate([{opacity:0,transform:'translateX('+ (alertEl.dataset.side==='left'?'-12px':'12px')+') scale(.97)'},{opacity:1,transform:'none',offset:.12},{opacity:1,transform:'none',offset:.91},{opacity:0,transform:'translateY(-5px)'}],{duration:3900,fill:'none',easing:'ease-out'});
 clearTimeout(alertTimer);alertTimer=setTimeout(()=>{alertEl.hidden=true;notificationBusy=false;nextNotification()},3900);
}
function observeNotifications(){
 const rows=football?[]:[a,b].flatMap(t=>listRows(d,team(t).id).map(r=>({...r,teamId:team(t).id})));
 const output=notificationTracker.observe({rows,history:plays,play:latest,key:playKey(latest),football,nba:nbaDynamic,allowPlay:phase==='live'?(sample&&!active?'demo':true):false});
 if(nbaDynamic)output.push(...nbaMilestones.observe(rows,phase==='live'));
 if(footballDynamic&&phase==='live'){
  const groups=[a,b].flatMap(t=>footballGroups(d,team(t).id).map(g=>({...g,teamId:team(t).id})));
  output.push(...footballMilestones.observe(groups));
 }
 if(phase!=='live')return;
 const now=Date.now();
 for(const item of output){
  if(football&&featureKey)continue;
  // Keep each actual event once, rather than repeatedly announcing stale feed rows.
  notificationQueue.push({...item,received:now});
 }
 notificationQueue=notificationQueue.slice(-3);
 if(!notificationBusy&&notificationQueue.length)nextNotification();
}
function refreshSceneList(keep=true){const key=activeScene()?.key;const counts={};const next=buildScenes().map(s=>({...s,key:s.id+'-'+(counts[s.id]=(counts[s.id]||0)+1)}));sceneList=keep&&(phase==='pre'||phase==='timeout')?reconcileOrder(sceneList,next):next;const i=keep?sceneList.findIndex(x=>x.key===key):-1;sceneIndex=i>=0?i:0}
function applyData(){const priorDisplayed=displayView;if(football){const v=liveFootballView(summary,event);c=v.competition;d=v.data;plays=footballPlays(d);latest=v.latest||plays.at(-1)}else {const sc=competition(summary),bc=competition(event);c=sc||bc;d=summary;if(sc&&bc){if(compareCompetitions(bc,sc)>0)c={...sc,...bc,competitors:bc.competitors.map(t=>({...sc.competitors.find(x=>String(x.team?.id)===String(t.team?.id)),...t}))};}plays=array(summary.plays);latest=plays.at(-1)}if(!c)return;[a,b]=ordered(c);if(!a?.team||!b?.team)return;sit=football?driveSituation(d,event,team(a),team(b)):null;
 syncField();
 if(!displayView)displayView=priorDisplayed||captureView();
 restoreView(displayView);
 const next=fieldBuffer.take(Date.now());if(next){releaseField(next);return}
 if(releaseCheckpoint(Date.now())||releaseRecovery(Date.now()))return;
 presentView();
}
function presentView(){const oldPhase=phase,oldKey=lastPlayKey,oldScore=lastScore;phase=status();lastPlayKey=playKey(latest);lastScore=String(a.score)+'-'+String(b.score);const fp=JSON.stringify([phase,c.status,lastScore,lastPlayKey,latest?.text,sit?.position,sit?.down,d.boxscore?.teams,d.leaders]);if(fp!==renderFingerprint){lastChange=Date.now();renderFingerprint=fp}
setTheme();updateVenue();const phaseChanged=oldPhase!==phase;if(phaseChanged){preCycle=0;preAvoid='';if(phase==='timeout')breakOrdinal++;clearNotifications()}const brandNew=oldKey&&lastPlayKey&&oldKey!==lastPlayKey;const wasNbaReplay=nbaDynamic&&activeScene().id==='nbaReplay';updateNbaReplay(oldPhase,brandNew);refreshSceneList(!phaseChanged);if(phaseChanged){sceneIndex=0;if(sample&&q.has('side')&&Number.isFinite(Number(q.get('side'))))sideMode=Math.max(0,Math.floor(Number(q.get('side'))));if(sample&&q.has('scene')){const chosen=sceneList.findIndex(s=>s.id===q.get('scene')||s.id.startsWith(q.get('scene')+'-'));if(chosen>=0)sceneIndex=chosen}else if(nbaReplay){const replayIndex=sceneList.findIndex(s=>s.id==='nbaReplay');if(replayIndex>=0)sceneIndex=replayIndex}renderScene(true)}else renderScene(wasNbaReplay&&!nbaReplay);observeFootballFeature(oldPhase,oldKey,brandNew);observeNotifications();if(footballVoice||footballCrowd){footballAudio.phase(phase==='live');if(brandNew&&phase==='live')footballAudio.announce(footballComment(latest,teamFor(latest),[a.score,b.score]),Boolean(footballFeature(latest)))}if(!sample)audio.observe({...d,competitions:[c],plays});active=true}
function rotateScene(){if(!active||!sceneList.length)return;if(nbaDynamic&&activeScene().id==='nbaReplay'){nbaReplay=null;refreshSceneList(false);sceneIndex=0;renderScene(true);return}if(sceneList.length>1&&sceneIndex+1>=sceneList.length){preAvoid=activeScene().id;preCycle++;refreshSceneList(false);sceneIndex=0}else sceneIndex=(sceneIndex+1)%sceneList.length;renderScene(true)}
let scoresOffset=0,newsOffset=0;const tickerBatch=(rows,offset,count)=>rows.length<=count?rows:Array.from({length:count},(_,i)=>rows[(offset+i)%rows.length]);
function tickerScores(){const cards=tickerBatch(leagueScores.filter(z=>String(z.event.id)!==String(game||c?.id||'')),scoresOffset,6).map(({event:e,league:l})=>{const cc=competition(e),[x,y]=ordered(cc);if(!x?.team||!y?.team)return '';const st=state(cc),score=z=>st==='pre'?'—':z.score??'—',sx=num(x.score),sy=num(y.score),lead=st!=='pre'&&sx!==null&&sy!==null&&sx!==sy?(sx>sy?x:y):null;return '<div class="ticker-card" data-status="'+esc(st)+'" style="--ta:'+color(team(x))+';--tb:'+color(team(y))+'"><header><small>'+esc(feedInfo(l).label)+'</small><span class="tstatus">'+esc(cc.status?.type?.shortDetail||cc.status?.type?.description||'')+'</span></header><section><div class="ticker-team'+(lead===x?' ticker-leading':'')+'">'+logo(team(x),l)+'<b>'+esc(leagueCode(team(x),l))+'</b><strong>'+esc(score(x))+'</strong></div><div class="ticker-team'+(lead===y?' ticker-leading':'')+'">'+logo(team(y),l)+'<b>'+esc(leagueCode(team(y),l))+'</b><strong>'+esc(score(y))+'</strong></div></section></div>'}).filter(Boolean);return cards.length?cards.join(''):'<div class="ticker-news"><b>League scores · awaiting feed</b></div>'}
function tickerNews(){return tickerBatch(news,newsOffset,3).map(x=>'<article class="ticker-news"><div><small>'+esc(x.league)+'</small><small>NEWS'+(x.published?' · '+esc(new Date(x.published).toLocaleDateString('en-US',{month:'short',day:'numeric'})):'')+'</small></div><b>'+esc(x.headline)+'</b></article>').join('')||'<article class="ticker-news"><b>Headlines · awaiting verified reports</b></article>'}

let tickerOffset=0,tickerLast=0,tickerWidth=0,tickerRevision='',tickerLoopStarted=false;
const tickerChoice=['scores','headlines','both'].includes(q.get('tickerMode'))?q.get('tickerMode'):'both';
function renderTicker(force=false){
 if(q.get('ticker')==='0'){ticker.innerHTML='';show.dataset.ticker='hidden';return}
 if(force)tickerDirty=true;if(tickerLoopStarted){if(force&&tickerMode===0&&leagueScores.length&&!ticker.querySelector('.ticker-card'))mountTicker(0);return;}
 tickerLoopStarted=true;mountTicker(tickerChoice==='headlines'?1:0);
 requestAnimationFrame(tickerFrame)
}
function mountTicker(mode){
 tickerMode=mode;const content=mode===1?tickerNews():tickerScores(),label=mode===1?'NEWS':'SCORES';
 ticker.innerHTML='<div class="ticker-label">'+label+(mode===1?'':'<small>'+esc(sample?'RECORDED SAMPLE':'AROUND THE LEAGUES')+'</small>')+'</div><div class="ticker-track"><div class="ticker-lane stable-ticker"><div class="ticker-unit">'+content+'</div><div class="ticker-unit" aria-hidden="true">'+content+'</div></div></div><div class="ticker-brand">'+brand()+'</div>';
 const lane=ticker.querySelector('.ticker-lane'),unit=lane.firstElementChild;tickerWidth=unit.getBoundingClientRect().width||1;const track=ticker.querySelector('.ticker-track');
 for(let i=2;i<Math.ceil((track.clientWidth||1)/tickerWidth)+2&&i<12;i++)lane.append(unit.cloneNode(true));tickerOffset=0;tickerDirty=false
}
function tickerFrame(now){
 const lane=ticker.querySelector('.ticker-lane');if(lane&&tickerLast&&show.dataset.ticker!=='hidden'&&ticker.clientHeight){
  const width=lane.firstElementChild?.getBoundingClientRect().width||tickerWidth||1;
  if(width>0){tickerWidth=width;const speed=(tickerPx[q.get('tickerSpeed')]||50)*show.clientWidth/1920;tickerOffset+=Math.min(100,now-tickerLast)*speed/1000;
   if(tickerOffset>=tickerWidth){tickerOffset%=tickerWidth;if(tickerMode===0)scoresOffset+=6;else newsOffset+=3;mountTicker(tickerChoice==='both'&&news.length?1-tickerMode:tickerMode)}
   const current=ticker.querySelector('.ticker-lane');if(current)current.style.transform='translate3d('+(-tickerOffset)+'px,0,0)'
  }
 }tickerLast=now;requestAnimationFrame(tickerFrame)
}
const feedFailures={board:false,summary:false};
function feedHealth(kind,error){
 feedFailures[kind]=!!error;feedError=Object.values(feedFailures).some(Boolean)?'Feed retrying':'';
 if(error)console.warn(kind+' update:',error?.message||error);
 if(active)try{renderCoverageNotice()}catch(e){console.warn('Coverage notice:',e)}
 else if(error&&!competition(summary)&&!competition(event))stage.innerHTML='<div class="loading-card"><b>FLAGGED <em>OUT</em></b><p>Waiting for game data. Retrying automatically.</p></div>';
}
function feedInterval(kind){
 const live=phase==='live'||phase==='timeout'||phase==='half';
 return live?(kind==='board'?Math.max(3000,(interval===5?3:interval)*1000):Math.max(5000,interval*1000)):phase==='final'?30000:10000;
}
const boardPoll=new FeedPoll({load:()=>loadLeagueBoard(q.get('date')||dayET(),league),accept:value=>{
 const e=array(value?.events).find(e=>String(e.id)===String(game));if(!competition(e))throw Error('Selected game not in scoreboard');
 board=value;event=e;lastChecked=Date.now();applyData();feedHealth('board',null);
},fail:e=>feedHealth('board',e),interval:()=>feedInterval('board')});
const summaryPoll=new FeedPoll({load:()=>loadLeagueSummary(game,league),accept:value=>{
 if(!competition(value))throw Error('Incomplete game summary');
 summary=value;lastChecked=Date.now();applyData();feedHealth('summary',null);
},fail:e=>feedHealth('summary',e),interval:()=>feedInterval('summary')});
function getBoard(){return boardPoll.start()}
function getSummary(){return summaryPoll.start()}
function resumeFeeds(){if(sample||!game)return;boardPoll.wake();summaryPoll.wake()}
addEventListener('online',resumeFeeds);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeFeeds()});
addEventListener('pageshow',e=>{if(e.persisted)resumeFeeds()});
async function refreshAround(){if(tickLoading||sample)return;tickLoading=true;let changed=false;try{
 const ls=['nba','wnba','nfl','ncaaf','ncaam',...Object.keys(extraLeagues)],scores=await Promise.allSettled(ls.map(async l=>({league:l,board:extraLeagues[l]||(l==='ncaam'&&league!=='ncaam')?await fetchJson(api+feedInfo(l).path+'/scoreboard?dates='+dayET().replaceAll('-','')+'&limit=50',10000):await loadLeagueBoard(dayET(),l)})));
 // Preserve last good results per league during partial failures.
 const m=new Map(leagueScores.map(x=>[x.league+':'+x.event.id,x]));for(const r of scores)if(r.status==='fulfilled'){const l=r.value.league;for(const [k,x] of m)if(x.league===l)m.delete(k);for(const event of array(r.value.board.events))if(ordered(competition(event)).every(t=>t?.team))m.set(l+':'+event.id,{event,league:l})}
 const combined=[...m.values()].sort((x,y)=>({in:0,pre:1,post:2}[state(competition(x.event))]??3)-({in:0,pre:1,post:2}[state(competition(y.event))]??3));leagueScores=combined;changed=true;
 const articles=await Promise.allSettled(ls.map(async l=>({l,data:await fetchJson(api+feedInfo(l).path+'/news?limit=5',10000)})));const ns=articles.flatMap(r=>r.status==='fulfilled'?array(r.value.data.articles).filter(x=>typeof x.headline==='string'&&x.headline.trim()).map(x=>({league:feedInfo(r.value.l).label,headline:x.headline,published:x.published||x.lastModified})):[]).sort((x,y)=>Date.parse(y.published||0)-Date.parse(x.published||0));
 if(ns.length){news=[...new Map(ns.map(x=>[x.headline,x])).values()].slice(0,MAX_NEWS);changed=true}
 if(active&&changed){refreshSceneList(true);renderTicker(true)}
 }catch{}finally{tickLoading=false;setTimeout(refreshAround,phase==='live'?60000:120000)}}
async function refreshStandings(){if(sample)return;try{const data=await fetchJson('https://site.api.espn.com/apis/v2/sports/'+info.path+'/standings?region=us&lang=en&contentorigin=espn&type=0&level=2',12000);const rows=collectStandings(data);if(rows.length){standingGroups=rows;if(active){refreshSceneList();if(phase==='pre')renderScene(false)}}}catch{}finally{if(phase!=='final')setTimeout(refreshStandings,300000)}}
function getLeaderCategories(data){const out=[];const visit=(o)=>{if(!o||typeof o!=='object')return;if(Array.isArray(o.leaders)&&o.leaders.some(r=>r.athlete&&(r.athlete.displayName||r.athlete.fullName||r.athlete.$ref||r.athlete.id))){out.push({title:o.displayName||o.shortDisplayName||o.name||'Season',rows:o.leaders})}for(const k of ['categories','leaders','sports','leagues','groups','items'])for(const x of array(o[k]))visit(x)};visit(data);return out}
function publicRef(ref){try{const u=new URL(ref);if(!/^sports\.core\.api\.espn(?:\.pvt|\.com)$/.test(u.hostname))return null;u.protocol='https:';u.hostname='sports.core.api.espn.com';return u.href}catch{return null}}
async function hydrateLeader(r){let ath=r.athlete,t=r.team||ath?.team;try{if(!ath?.displayName&&!ath?.fullName&&ath?.$ref){const ref=publicRef(ath.$ref);if(ref)ath=await fetchJson(ref,7000)}if(!t?.abbreviation&&t?.$ref){const ref=publicRef(t.$ref);if(ref)t=await fetchJson(ref,7000)}}catch{}return {...r,athlete:ath,team:t}}
async function refreshLeagueLeaders(){if(sample||league==='nba')return;
 try{const urls=['https://site.web.api.espn.com/apis/site/v3/sports/'+info.path+'/leaders?region=us&lang=en&contentorigin=espn','https://sports.core.api.espn.com/v2/sports/'+info.sport+'/leagues/'+info.path.split('/').at(-1)+'/leaders?lang=en&region=us'];let cats=[];
 for(const u of urls){try{cats=getLeaderCategories(await fetchJson(u,10000));if(cats.length)break}catch{}}
 const relevant=[...new Map(cats.filter(x=>leaderCategory(x.title,football)).map(x=>[leaderCategory(x.title,football),x])).values()].slice(0,8);const resolved=await Promise.all(relevant.map(async z=>({title:z.title,rows:(await Promise.all(z.rows.slice(0,3).map(hydrateLeader))).filter(r=>r.athlete?.displayName||r.athlete?.fullName)})));if(resolved.some(z=>z.rows.length)){leagueLeaders=resolved;if(active){refreshSceneList();if(phase!=='live')renderScene(false)}}}catch{}finally{if(phase!=='final')setTimeout(refreshLeagueLeaders,900000)}
}
function demoFootball(){const away=league==='nfl'?{id:'12',abbreviation:'KC',displayName:'Kansas City Chiefs',name:'Chiefs',color:'e31837'}:{id:'26',abbreviation:'UCLA',displayName:'UCLA Bruins',name:'Bruins',color:'2774AE'},home=league==='nfl'?{id:'6',abbreviation:'DAL',displayName:'Dallas Cowboys',name:'Cowboys',color:'003594'}:{id:'84',abbreviation:'IU',displayName:'Indiana Hoosiers',name:'Hoosiers',color:'990000'};const now=Date.now();const make=(t,i)=>({team:t,homeAway:i?'home':'away',score:sample==='pre'?'0':i?'17':'21',records:[{type:'total',summary:'8-3'}],linescores:[{value:7},{value:7},{value:i?3:7}]});const pre=sample==='pre',p={id:'demo-1',type:{text:'Rush'},text:'Demo: 12-yard run to the '+home.abbreviation+' 18.',period:{number:3},clock:{displayValue:'7:17'},statYardage:12,team:{id:away.id},start:{team:{id:away.id},yardLineText:home.abbreviation+' 30'},end:{team:{id:away.id},yardLineText:home.abbreviation+' 18',yardsToEndzone:18},awayScore:21,homeScore:17};const stats=(i)=>['totalYards','netPassingYards','rushingYards','firstDowns','turnovers','thirdDownEff','possessionTime','sacksYardsLost','redZoneAttempts'].map((n,j)=>({name:n,label:['Total yards','Passing yards','Rushing yards','First downs','Turnovers','Third downs','Possession','Sacks','Red zone'][j],displayValue:String((i?[250,171,79,13,1,'4-9','17:09',2,'2-3']:[289,205,84,15,0,'5-9','20:12',1,'3-4'])[j])}));summary={header:{competitions:[{date:new Date(now+600000).toISOString(),competitors:[make(away,0),make(home,1)],status:{displayClock:'7:17',period:3,type:{state:pre?'pre':'in',name:pre?'STATUS_SCHEDULED':'STATUS_IN_PROGRESS',description:pre?'Scheduled':'In Progress'}},situation:{possession:away.id,downDistanceText:'2nd & 5 at '+home.abbreviation+' 18',possessionText:home.abbreviation+' 18',yardsToEndzone:18,distance:5,lastPlay:p}}]},gameInfo:{venue:{fullName:'Illustrative stadium · demo'}},plays:pre?[]:[p],winprobability:[{homeWinPercentage:.38}],boxscore:{teams:[{team:away,statistics:stats(0)},{team:home,statistics:stats(1)}],players:[away,home].map((t,i)=>({team:t,statistics:[['Passing',['C/ATT','YDS','TD','INT'],['14/21',i?'171':'205','1','0'],'QB'],['Rushing',['CAR','YDS','TD','AVG'],['12',i?'79':'84','1',i?'6.6':'7.0'],'RB'],['Receiving',['REC','YDS','TD','AVG'],['5',i?'63':'72','1',i?'12.6':'14.4'],'WR']].map(([name,labels,values,pos])=>({name,labels,athletes:[{athlete:{id:'demo-'+t.id+'-'+pos,displayName:'Sample '+pos,position:{abbreviation:pos}},stats:values}]}))}))},drives:{current:{description:'Demo drive · 1 play, 12 yards',yards:12,timeElapsed:{displayValue:'2:32'},plays:[p]}}};}
const syncDemo=sample==='sync'&&!football;
async function init(){if(sample){if(football)demoFootball();else if(league==='ncaam'||league==='wnba')summary=collegeDemo(sample,league);else summary=await fetch('samples/'+(sample==='pre'?'pre':'live')+'.json').then(r=>r.json());if(sample==='pre'&&!football){const cc=competition(summary);cc.date=new Date(Date.now()+(q.get('waiting')==='1'?-60000:600000)).toISOString()}if((sample==='live'||syncDemo)&&!football){summary.plays=array(summary.plays).filter((p,i,all)=>i<all.length-1||!timeoutPlay(p));const cc=competition(summary),p=summary.plays.at(-1);if(p){cc.status.displayClock=p.clock?.displayValue||cc.status.displayClock}}if(sample==='timeout'){const cc=competition(summary);cc.status={...cc.status,type:{state:'in',name:'STATUS_TIMEOUT',description:'Timeout'}}}if(['half','final'].includes(sample)){const cc=competition(summary);cc.status={...cc.status,period:sample==='half'?(league==='ncaam'?1:2):regulationPeriods(league),displayClock:'0:00',type:{name:sample==='half'?'STATUS_HALFTIME':'STATUS_FINAL',state:sample==='half'?'in':'post',description:sample==='half'?'Halftime':'Final',completed:sample==='final'}};if(sample==='final'&&football){for(const t of cc.competitors)t.linescores=[...array(t.linescores),{value:0}]}if(sample==='half'){summary.plays=array(summary.plays).filter(p=>(p.period?.number||0)<=(league==='ncaam'?1:2));for(const t of cc.competitors){t.linescores=array(t.linescores).slice(0,league==='ncaam'?1:2);if(t.linescores.length)t.score=String(t.linescores.reduce((n,r)=>n+(num(r.value??r.displayValue)??0),0))}}}if(syncDemo){
 const recorded=summary,slice=recorded.plays.slice(0,recorded.plays.findIndex(p=>p.id.endsWith('225'))),p=slice.at(-1);
 const baseline=replayCompetition(competition(recorded),p,slice,null,league);
 summary={...metadataOnly(recorded),header:{...recorded.header,competitions:[baseline]},plays:slice};
 setTimeout(()=>{summary=recorded;lastChecked=Date.now();applyData()},1500);
 }if(sample==='dynamic'&&league==='nba'){const frames=nbaDynamicDemo(summary);summary=frames[0].data;for(const frame of frames.slice(1))setTimeout(()=>{summary=frame.data;lastChecked=Date.now();applyData()},frame.time);}
 if(sample==='shot'&&!football){
 const recorded=summary,index=recorded.plays.findIndex(p=>p.id.endsWith('225'));
 if(index>0){const before=recorded.plays.slice(0,index),after=recorded.plays.slice(0,index+1);const snap=rows=>({...metadataOnly(recorded),header:{...recorded.header,competitions:[replayCompetition(competition(recorded),rows.at(-1),rows,null,league)]},plays:rows});
 summary=snap(before);setTimeout(()=>{summary=snap(after);lastChecked=Date.now();applyData()},4500)}
 }lastChecked=Date.now();applyData();if(sample==='feature'&&football){
 const demoPlay=(id,type,text,from,to,clock,yards)=>{const co=competition(summary),[away,home]=ordered(co),p={id,type:{text:type},text:'Demo: '+text,period:{number:3},clock:{displayValue:clock},statYardage:yards,team:{id:away.team.id},start:{team:{id:away.team.id},yardLineText:home.team.abbreviation+' '+from},end:{team:{id:away.team.id},yardLineText:home.team.abbreviation+' '+to,yardsToEndzone:to},awayScore:Number(away.score),homeScore:Number(home.score),participants:[{athlete:{id:'demo-'+away.team.id+'-QB'}}]};co.status={...co.status,displayClock:clock};co.situation={possession:away.team.id,downDistanceText:'1st & 10 at '+home.team.abbreviation+' '+to,possessionText:home.team.abbreviation+' '+to,yardsToEndzone:to,distance:10,lastPlay:p};summary.plays=[...summary.plays,p];summary.drives.current.plays=summary.plays;lastChecked=Date.now();applyData()};
 setTimeout(()=>demoPlay('demo-pass','Pass Reception','Completed pass for 8 yards',18,10,'7:01',8),2500);
 setTimeout(()=>demoPlay('demo-penalty','Penalty','Penalty, no play',10,18,'6:58',0),8500);
 setTimeout(()=>{const co=competition(summary),[away,home]=ordered(co);const prior=summary.plays.at(-1);const p={...prior,id:'demo-td',type:{text:'Rushing Touchdown'},text:'Demo: 18-yard rushing touchdown.',clock:{displayValue:'6:42'},scoringPlay:true,scoreValue:6,statYardage:18,start:{team:{id:away.team.id},yardLineText:home.team.abbreviation+' 18'},end:{team:{id:away.team.id},yardsToEndzone:0},participants:[{athlete:{id:'demo-'+away.team.id+'-RB'}}],awayScore:Number(away.score)+6,homeScore:Number(home.score)};away.score=String(p.awayScore);co.status={...co.status,displayClock:p.clock.displayValue};co.situation={lastPlay:p,possession:away.team.id,yardsToEndzone:0};summary.plays=[...summary.plays,p];summary.drives.current.plays=summary.plays;lastChecked=Date.now();applyData()},15500)}try{const sb=await fetch('samples/scoreboard.json').then(r=>r.json());leagueScores=array(sb.events).map(event=>({event,league:'nba'}));if(active){refreshSceneList();renderTicker(true)}}catch{}}else if(game){syncBroadcastClock();getBoard();getSummary();refreshAround();refreshStandings();refreshLeagueLeaders()}else stage.innerHTML='<div class="loading-card"><b>FLAGGED <em>OUT</em></b><p>Select a match in the control room first.</p></div>';if(!preview&&!sample)audio.start()}
setInterval(()=>{if(!sample&&game&&(!phase||phase==='pre'))syncBroadcastClock()},30000);
setInterval(()=>{if(!active)return;if(phase==='pre'){const el=document.querySelector('#clock-value');paintClock(el,countdown())}const now=Date.now(),next=fieldBuffer.take(now);if(next)releaseField(next,now);if(!releaseCheckpoint(now))releaseRecovery(now);if(scoringBadge&&now>=scoringBadge.until){scoringBadge=null;top.querySelectorAll('.score-event-badge').forEach(el=>el.remove())}if(now>popupUntil){stage.querySelector('.field-popup')?.remove()}if(nbaDynamic&&now>=nbaInsightUntil)stage.querySelector('.nba-dynamic-insight')?.remove();if(footballDynamic&&now>schematicUntil)stage.querySelector('.field .fo-schematic')?.remove();if(Number.isFinite(sceneDuration)&&now-sceneStarted>=sceneDuration)rotateScene();const p=document.querySelector('#scene-progress');if(p)p.style.width=Number.isFinite(sceneDuration)?lim((now-sceneStarted)/sceneDuration*100,0,100)+'%':'100%'},500);setInterval(()=>{if(active&&phase==='live'){atmosphereIndex++;show.dataset.atmosphere=String(atmosphereIndex%4);pickVenue()}},65000);setInterval(()=>{if(active&&phase==='live'&&activeScene().id==='field'){sideMode++;renderScene(false)}},23000);
setInterval(()=>{if(!nbaDynamic||!active||phase!=='live'||activeScene().id!=='field'||!alertEl.hidden||courtCameraAnimation||Date.now()<popupUntil)return;nbaInsightIndex++;nbaInsightUntil=Date.now()+5000;renderScene(false)},12000);
setInterval(()=>{if(!footballDynamic||!active||phase!=='live'||activeScene().id!=='field'||featureKey||Date.now()<popupUntil||!alertEl.hidden)return;insightIndex++;renderScene(false)},6500);
setInterval(()=>{if(!footballDynamic||!active||phase!=='live'||activeScene().id!=='field'||featureKey||Date.now()<popupUntil||cameraAngles.includes(q.get('camera'))||reducedMotion()||animation?.playState==='running')return;cameraIndex++;show.dataset.camera=cameraAngle();renderScene(false)},15000);
setInterval(()=>{if(footballDynamic||!active||phase!=='live'||activeScene().id!=='field'||cameraAngles.includes(q.get('camera'))||reducedMotion())return;if(courtCameraAnimation||animation?.playState==='running'||performance.now()-courtTraceClock.startedAt<TRACE_LIFETIME_MS||Date.now()<popupUntil)return;cameraIndex++;show.dataset.camera=cameraAngle();renderScene(false)},43000);addEventListener('pagehide',()=>{audio.stop();footballAudio.stop()});init().catch(e=>{stage.innerHTML='<div class="loading-card"><b>FLAGGED <em>OUT</em></b><p>Data could not be loaded. Reopen the match page.</p></div>';console.error(e)});
