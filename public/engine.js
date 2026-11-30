export const languages = {
  auto: 'Auto detect', 'en-IN': 'English', 'hi-IN': 'हिन्दी', 'te-IN': 'తెలుగు',
  'ta-IN': 'தமிழ்', 'kn-IN': 'ಕನ್ನಡ', 'bn-IN': 'বাংলা'
};
export const classes = [
  { time: '09:00', name: 'Data Structures', room: 'Room B-204' },
  { time: '11:30', name: 'Design Studio', room: 'Innovation Lab' },
  { time: '14:00', name: 'Project Seminar', room: 'Room A-103' }
];
export const contacts = ['Project Group', 'Amma', 'Professor Sharma'];
export const examples = [
  ['Plan my morning', 'Check my timetable tomorrow, remind me 30 minutes before my first class, and tell my group I’ll be late.'],
  ['Set a reminder', 'Remind me to call my professor tomorrow.'],
  ['WhatsApp attachment', 'Check this WhatsApp message: Urgent KYC update. Open verify-account.pdf and enter your PIN at http://kyc-check.example.'],
  ['Courier SMS', 'Check this courier SMS: Your parcel is held. Pay ₹25 now to release it at http://parcel-fee.example.'],
  ['UPI collect request', 'Check this UPI collect request: An unknown number asks me to enter my UPI PIN to receive ₹500.']
];
const numeralSets = ['०१२३४५६७८९','౦౧౨౩౪౫౬౭౮౯','௦௧௨௩௪௫௬௭௮௯','೦೧೨೩೪೫೬೭೮೯','০১২৩৪৫৬৭৮৯'];
const wordLanguages = [
  [/\p{Script=Devanagari}|^(?:kal|mujhe|baje|karo)$/iu,'hi-IN'],
  [/\p{Script=Telugu}|^(?:repu|gurtu|cheppu)$/iu,'te-IN'],
  [/\p{Script=Tamil}/u,'ta-IN'],
  [/\p{Script=Kannada}/u,'kn-IN'],
  [/\p{Script=Bengali}/u,'bn-IN'],
  [/\p{Script=Latin}/u,'en-IN']
];
export function detect(text, preferred) {
  const counts = new Map();
  for (const word of text.match(/\p{L}[\p{L}\p{M}]*/gu) || []) {
    if (/^(?:am|pm)$/i.test(word)) continue;
    const match = wordLanguages.find(([pattern]) => pattern.test(word));
    if (match) counts.set(match[1], (counts.get(match[1]) || 0) + 1);
  }
  const ranked = [...counts].sort((a,b) => b[1] - a[1]);
  const top = ranked[0]?.[1];
  if (top && counts.get(preferred) === top) return preferred;
  return ranked[0]?.[0] || preferred || 'en-IN';
}
export function normalize(text) {
  for (const digits of numeralSets) text = text.replace(new RegExp('[' + digits + ']', 'gu'), digit => digits.indexOf(digit));
  for (const [pattern, replacement] of [
    [/कल|రేపు|நாளை|ನಾಳೆ|আগামীকাল|\b(?:kal|repu)\b/giu,' tomorrow '],
    [/आज|ఈరోజు|இன்று|ಇಂದು|আজ/gu,' today '],
    [/याद दिला(?:ना|ओ)?|రిమైండర్|గుర్తు చేయి|நினைவூட்டு|ನೆನಪಿಸು|মনে করিয়ে|\bgurtu\b/giu,' remind me to '],
    [/समय सारणी|టైమ్.?టేబుల్|அட்டவணை|ವೇಳಾಪಟ್ಟಿ|সময়সূচি/gu,' timetable '],
    [/मैसेज|సందేశం|செய்தி|ಸಂದೇಶ|বার্তা/gu,' message '],
    [/धोखा|घोटाला|మోసం|மோசடி|ವಂಚನೆ|প্রতারণা/gu,' scam '],
    [/मिनट|నిమిషాలు|நிமிடங்கள்|ನಿಮಿಷ|মিনিট/gu,' minutes '],
    [/पहले|ముందు|முன்னதாக|ಮೊದಲು|আগে/gu,' earlier '],
    [/बजे|గంటలకు|மணிக்கு|ಗಂಟೆಗೆ|টায়|\bbaje\b/giu,' '],
    [/सुबह|ఉదయం|காலை|ಬೆಳಿಗ್ಗೆ|সকাল/gu,' am '],
    [/शाम|సాయంత్రం|மாலை|ಸಂಜೆ|সন্ধ্যা/gu,' pm ']
  ]) text = text.replace(pattern,replacement);
  return text.replace(/\s+/g,' ').trim().replace(/^((?:(?:tomorrow|today|am|pm|\d{1,2}(?::\d{2})?)\s+)+)(remind me to)\s*/i,'$'+'2 $'+'1');
}
export function clock(time) {
  const [hour, minute] = time.split(':').map(Number);
  return (hour % 12 || 12) + ':' + String(minute).padStart(2,'0') + (hour < 12 ? ' AM' : ' PM');
}
function localDate(date) {
  return [date.getFullYear(), date.getMonth()+1, date.getDate()].map(n => String(n).padStart(2,'0')).join('-');
}
export function day(offset = 0, now = new Date()) {
  const date = new Date(now);
  date.setDate(date.getDate() + offset);
  return localDate(date);
}
export function parseTime(text, allowBare = false) {
  const input = text.toLowerCase().replace(/\./g,'');
  const match = input.match(/\b(?:at\s*)?(?:(am|pm)\s*)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/gi) || [];
  for (const token of match) {
    const parts = token.match(/(\d{1,2})(?::(\d{2}))?/);
    const suffix = token.match(/(?:am|pm)/i)?.[0].toLowerCase() ||
      input.match(/\b(am|pm)\b/)?.[0];
    let h = Number(parts[1]);
    const m = Number(parts[2] || 0);
    if (!allowBare && !suffix && !token.includes(':') && !token.startsWith('at')) continue;
    if (h > 23 || m > 59 || (suffix && (h < 1 || h > 12))) continue;
    if (suffix) h = h % 12 + (suffix === 'pm' ? 12 : 0);
    return String(h).padStart(2,'0') + ':' + String(m).padStart(2,'0');
  }
  return null;
}
function shift(date, time, minutes) {
  const updated = new Date(date + 'T' + time);
  updated.setMinutes(updated.getMinutes() + minutes);
  return { date: localDate(updated), time: String(updated.getHours()).padStart(2,'0') + ':' + String(updated.getMinutes()).padStart(2,'0') };
}
export function mask(text) {
  return text.replace(/https?:\/\/[^\s]+|\b(?:[\w-]+\.)+(?:com|in|org|net|example|xyz|top|click|shop)(?:\/[^\s]*)?/gi,'[link hidden]')
    .replace(/\b(?:\d[ -]?){4,18}\b/g,'[number hidden]');
}
export function assess(text) {
  const evidence = [];
  if (/\bupi\b|collect request/i.test(text)) evidence.push('upi');
  if (/\b(?:pin|otp|password|kyc)\b/i.test(text)) evidence.push('credentials');
  if (/\.(?:apk|exe|zip)\b|(?:install|download).{0,35}\b(?:apk|app)\b/i.test(text)) evidence.push('attachment');
  if (/\.pdf\b/i.test(text)) evidence.push('pdf');
  if (/(?:https?:\/\/|www\.|\b[\w-]+\.(?:com|in|net|example|xyz|top)\/)/i.test(text)) evidence.push('link');
  if (/courier|parcel|delivery|job offer|recruiter|registration fee|impersonat/i.test(text)) evidence.push('identity');
  if (/urgent|pay now|pay.{0,15}\d|fee|account (?:will be )?blocked|unknown number/i.test(text)) evidence.push('pressure');
  const high = evidence.some(item => ['upi','credentials','attachment','pressure'].includes(item));
  return { level: high ? 'high' : evidence.length ? 'caution' : 'unknown', evidence };
}
export function interpret(text, context = {}, now = new Date()) {
  const command = normalize(text);
  if (/\b(scam|suspicious|phishing|safe|upi|fraud)\b|^check this/i.test(command) || context.awaitingRisk) {
    const details = command.replace(/^(?:check this suspicious message|is this a scam|scam)\s*:?\s*/i,'');
    if (details.replace(/[^\p{L}\p{N}]/gu,'').length < 8) return { reply: 'needRisk', awaitingRisk: true };
    return { reply: 'risk', risk: assess(command) };
  }
  const difference = command.match(/(\d+)\s*(minutes?|mins?|hours?|hrs?)\s*(earlier|before|later)/i);
  if (difference && !/first class|timetable/i.test(command) && context.lastReminder) {
    const old = context.lastReminder;
    const amount = Number(difference[1]) * (/^(h)/i.test(difference[2]) ? 60 : 1);
    const adjustment = difference[3].toLowerCase() === 'later' ? amount : -amount;
    if (amount > 10080) return { reply: 'unknown' };
    return { reply: 'review', plan: [{ ...old, ...shift(old.date,old.time,adjustment), replace: true }] };
  }
  if (/timetable|first class|class schedule/i.test(command)) {
    const first = classes[0];
    const date = day(1,now);
    const rows = [];
    const minutes = difference && /^(h)/i.test(difference[2]) ? Number(difference[1])*60 : Number(difference?.[1] ?? 30);
    if (/remind|reminder/i.test(command)) {
      if (minutes > 1440) return { reply: 'unknown' };
      rows.push({ kind:'reminder', title:first.name, ...shift(date,first.time,-minutes), repeat:'once' });
    }
    if (/tell|message|text|send/i.test(command)) {
      const detected = findContact(command) || 'Project Group';
      const draft = text.match(/(?:tell|message|text)\s+(?:my\s+group|the\s+group|project\s+group|amma|professor(?:\s+sharma)?)\s*[:,]?\s*(.+)$/i)?.[1];
      rows.push({ kind:'message', contact:detected, title:draft || 'I’ll be late.' });
    }
    return { reply: rows.length ? 'found' : 'timetable', plan: rows.length ? rows : undefined };
  }
  if (context.pending || /remind|reminder|\balarm\b/i.test(command)) {
    const existing = /remind|reminder|\balarm\b/i.test(command) ? null : context.pending;
    const kind = existing?.kind ?? (/\balarm\b/i.test(command) ? 'alarm' : 'reminder');
    const repeat = existing?.repeat ?? (/every weekday/i.test(command) ? 'weekdays' : /every day|daily/i.test(command) ? 'daily' : 'once');
    const date = existing?.date ?? day(/tomorrow/i.test(command) ? 1 : 0, now);
    const title = existing?.title ?? (command.replace(/^(?:please\s+)?(?:remind me to|remind me|reminder|set (?:an? )?alarm|alarm)\s*/i,'')
      .replace(/\b(?:today|tomorrow|every day|every weekday|daily)\b/gi,'')
      .replace(/\b(?:at\s+|(?=\d{1,2}(?::\d\d)?\s*(?:am|pm)\b))\d{1,2}(?::\d{2})?\s*(?:am|pm)?/gi,'').replace(/[.!?]\s*$/,'').trim() || (kind === 'alarm' ? 'Alarm' : 'Reminder'));
    const time = parseTime(command, Boolean(existing) || /\balarm\b/i.test(command) || detect(text) !== 'en-IN');
    if (!time) return { reply:'askTime', pending:{kind, repeat, date, title} };
    return { reply:'review', plan:[{kind,repeat,date,time,title}] };
  }
  if (/\b(tell|text|message|send)\b/i.test(command)) {
    const contact = findContact(command) || context.contact;
    if (!contact) return { reply:'askContact', draft:command };
    const title = (context.draft || command).replace(/^(?:please\s+)?(?:tell|text|message|send(?:\s+(?:a\s+)?message\s+to)?)\s*/i,'')
      .replace(/^(?:my group|the group|project group|amma|(?:(?:my\s+)?professor(?: sharma)?))\s*[:,]?\s*/i,'').trim();
    if (!title || title.toLowerCase() === contact.toLowerCase()) return { reply:'askMessage', contact };
    return { reply:'review', plan:[{kind:'message',contact,title}] };
  }
  if (context.contact) {
    return { reply:'review', plan:[{kind:'message',contact:context.contact,title:text}] };
  }
  if (context.draft && findContact(command)) return interpret(context.draft,{contact:findContact(command)},now);
  return { reply:'unknown' };
}
function findContact(command) {
  if (/project group|my group|the group/i.test(command)) return contacts[0];
  if (/\bamma\b|अम्मा|అమ్మ|அம்மா|ಅಮ್ಮ|আম্মা/i.test(command)) return contacts[1];
  if (/professor|sharma/i.test(command)) return contacts[2];
  return null;
}
