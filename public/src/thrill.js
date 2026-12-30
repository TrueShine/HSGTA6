import {dropRide} from './drop-tower.js'
import {hurricaneRide} from './hurricane.js'
import {slingshotRide} from './slingshot.js'

export const thrillRides=[dropRide,hurricaneRide,slingshotRide]

// A late passenger joins the ride in progress. Ignore stale packets from
// completed cycles, including those of a player paused on the platform.
export function rideStart(ride,time,active,guests){
  let start=active?.id===ride.id?active.start:time
  for(const guest of guests){
    if(guest.id===ride.id&&guest.start>time-ride.duration&&guest.start<start)start=guest.start
  }
  return start
}

export function drawThrills(actors,w,player,time,active=null,guests=[]){
  if(Math.abs(player.x-1048)>720||Math.abs(player.z-1420)>720)return
  for(const ride of thrillRides){
    const riders=guests.filter(p=>p.id===ride.id)
    if(active?.id===ride.id)riders.push(active)
    ride.draw(actors,w,player,time-rideStart(ride,time,active,guests),riders)
  }
}
