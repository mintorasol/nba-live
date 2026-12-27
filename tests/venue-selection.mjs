import assert from 'node:assert/strict';
import {cinematicVenue} from '../dist/youtube.js';
import {eventVenue} from '../dist/venue-photos.js';
import {HOME_VENUES,homeVenueForTeam,homeVenueForEvent} from '../dist/venue-home.js';
const fixture=(home,neutralSite=false,venue)=>({id:'example',competitions:[{neutralSite,venue,competitors:[{homeAway:'away',team:{abbreviation:'OKC',displayName:'Oklahoma City Thunder'}},{homeAway:'home',team:home}]}]});
const rocket={abbreviation:'HOU',displayName:'Houston Rockets',location:'Houston',name:'Rockets'};
for(const name of ['Toyota Center','Toyota Center (Houston)','Toyota Center - Houston','Toyota Center, Houston, TX']){
 assert.equal(cinematicVenue({name})?.file,'stadium/signage-toyota.webp',name);
}
assert.equal(cinematicVenue({name:'Toyota Center (Ontario)',city:'Ontario'}),null);
assert.equal(cinematicVenue('Toyota Center Annex'),null);
const homeFallback=homeVenueForEvent(fixture(rocket),null,'nba');
assert.equal(cinematicVenue(homeFallback)?.file,'stadium/signage-toyota.webp');
assert.equal(homeFallback.confirmedHome,true);
assert.equal(homeVenueForEvent(fixture(rocket,true),null,'nba'),null);
const missingFlag=fixture(rocket);delete missingFlag.competitions[0].neutralSite;
assert.equal(homeVenueForEvent(missingFlag,null,'nba'),null);
assert.equal(homeVenueForEvent(fixture(rocket),{header:{competitions:[{neutralSite:true}]}},'nba'),null);
assert.equal(eventVenue(fixture(rocket,false),{header:{competitions:[{venue:{fullName:'Paycom Center',address:{city:'Oklahoma City'}}}]}}).name,'Paycom Center');
const neutral=fixture(rocket,true,{fullName:'Madison Square Garden'});
assert.equal(cinematicVenue(eventVenue(neutral))?.file,'stadium/signage-msg.webp');
for(const r of HOME_VENUES){
 if(r.league!=='ncaaf')for(const abbreviation of r.codes)assert.equal(homeVenueForTeam({abbreviation},r.league)?.slug,r.slug,abbreviation);
 else if(r.team!=='Miami')assert.equal(homeVenueForTeam({location:r.team},r.league)?.slug,r.slug,r.team);
}
for(const [team,city] of [[{location:'Miami (OH)',abbreviation:'M-OH',displayName:'Miami (OH) RedHawks'},'Oxford'],[{location:'Miami',abbreviation:'MIA',displayName:'Miami Hurricanes'},'Miami Gardens']])assert.equal(homeVenueForTeam(team,'ncaaf')?.city,city);
assert.equal(homeVenueForTeam({location:'Miami'},'ncaaf'),null);
assert.equal(homeVenueForTeam({location:'Ole Miss'},'ncaaf')?.city,'University');
console.log('Home selection, official venue precedence, local qualifiers, Miami disambiguation, neutral-site protection, and all catalogued team mappings passed.');
