// Presentation only. Never pass request URLs, asset URLs, IDs or license credits here.
const tld='(?:co\\.uk|com\\.au|co\\.nz|com|net|org|edu|gov|io|co|tv|ltd|edl|biz|info|app|sports|news|xyz|online|live|site|store|tech|uk|us|ca|de|fr|au|nyc|me|gg|ai|ma)';
const domain=new RegExp('(?<![\\w@])(?:https?://)?(?:www\\.)?([a-z0-9][a-z0-9-]*(?:\\.[a-z0-9][a-z0-9-]*)*?)\\.'+tld+'(?![a-z0-9-]|\\.[a-z0-9])(?:/[^\\s<>]*)?','gi');
export function displayText(value){
 return String(value??'').replace(domain,(_,host)=>host.replace(/\./g,' ')).replace(/\bESPN(?:\s*\+|\s*2\b|\s*U\b|\s*NEWS\b|\s*Deportes\b|\b)/gi,'Sports');
}
