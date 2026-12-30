// Count normalised text the same way on the HUD and in the room.
export function chatText(raw){
  if(typeof raw!=='string'||raw.length>1400)return ''
  const text=raw.normalize('NFC').replace(/\s+/gu,' ')
    .replace(/[\p{Cc}\p{Cf}\p{Cs}]/gu,c=>c==='\u200d'?c:'').replace(/ +/g,' ').trim()
  if(!/[^\p{M}\p{Cf}\s]/u.test(text))return ''
  return text
}
