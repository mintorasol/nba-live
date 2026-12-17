import {scheduledMatchStart} from "./data.js?v=29";

export function pregameCountdown(date) {
 const start = scheduledMatchStart(date);
 if (start === null) return "—";

 const remaining = Math.ceil((start - Date.now()) / 1000);
 if (remaining <= 0) return "AWAITING TIP-OFF";

 const days = Math.floor(remaining / 86400);
 const hours = Math.floor(remaining % 86400 / 3600);
 const minutes = Math.floor(remaining % 3600 / 60);
 const seconds = remaining % 60;
 const clock = [hours, minutes, seconds].map(value => String(value).padStart(2, "0")).join(":");
 return days ? `${days}d ${clock}` : clock;
}
