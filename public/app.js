import {languages, classes, contacts, examples, detect, interpret, clock, mask, day} from './engine.js';
import {copy, riskCopy} from './copy.js';
import {setupVoice, api} from './voice.js';

const $ = id => document.getElementById(id);
const defaults = {lang:'auto', personality:'Friendly', speak:true, safe:true, large:false, motion:false};
const blank = () => ({prefs:{...defaults}, reminders:[], actions:[], chat:[]});
const storageKey = 'alice-demo-v1';
let state;
try { state = JSON.parse(localStorage.getItem(storageKey)) || blank(); } catch { state = blank(); }
if (!state.prefs || !Array.isArray(state.chat) || !Array.isArray(state.actions) || !Array.isArray(state.reminders)) state = blank();
state.prefs = {...defaults,...state.prefs};
let context = {};
let plan = null;
let risk = null;
let editing = false;
let busy = false;
let lang = state.prefs.lang === 'auto' ? 'en-IN' : state.prefs.lang;
let config = {sarvam:false,wispr:'windows'};
const voice = setupVoice({prefs:() => state.prefs, config:() => config, lang:() => lang});
function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(state)); }
  catch { voice.notice('This browser could not save your demo data. Changes remain available in this tab.'); }
}
function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function button(label, onClick, style = 'quiet') {
  const node = el('button',label,style);
  node.type = 'button';
  node.addEventListener('click',onClick);
  return node;
}
function setLanguage(value) {
  if (!Object.hasOwn(languages,value)) return;
  state.prefs.lang = value;
  $('language').value = value;
  if (value !== 'auto') lang = value;
  save();
  renderDecision();
}
for (const [code,label] of Object.entries(languages)) $('language').append(new Option(label,code));
$('language').value = state.prefs.lang;
$('language').onchange = event => setLanguage(event.target.value);
function route() {
  const requested = location.hash.slice(1);
  const page = ['home','schedule','activity','settings'].includes(requested) ? requested : 'home';
  for (const view of document.querySelectorAll('.view')) view.hidden = view.id !== page;
  for (const anchor of document.querySelectorAll('nav a')) {
    anchor.removeAttribute('aria-current');
    if (anchor.hash === '#' + page) {
      anchor.setAttribute('aria-current','page');
      $('location').textContent = anchor.textContent.replace(/^[⌂◷☷⚙]/u,'');
    }
  }
  if (page !== 'home') voice.stopCapture();
  renderLists();
}
window.addEventListener('hashchange',route);
function setInput(text) {
  if ($('home').hidden) {
    location.hash = 'home';
    route();
  }
  $('input').value = text;
  $('input').focus();
  $('input').setSelectionRange(text.length,text.length);
}
document.querySelectorAll('[data-fill]').forEach(item => item.onclick = () => setInput(item.dataset.fill));
for (const [label,text] of examples) {
  const item = button('',() => setInput(text),'example');
  item.append(el('strong',label),el('span',text.replace(/https?:\/\/\S+/g,'[sample link]')));
  $('examples').append(item);
}
function addMessage(role,text,locale = lang) {
  state.chat.push({role,text,locale});
  state.chat = state.chat.slice(-100);
  save();
  renderChat();
}
function showText(text) { return state.prefs.safe ? mask(text) : text; }
function renderChat() {
  const messages = state.chat.length ? state.chat : [{role:'assistant',text:copy('hello',lang),locale:lang}];
  const make = message => {
    const item = el('div',undefined,'bubble ' + message.role);
    item.append(el('strong',message.role === 'assistant' ? 'Alice' : 'You'),el('span',showText(message.text)));
    if (message.locale) item.lang = message.locale;
    return item;
  };
  $('feed').replaceChildren(...messages.slice(-20).map(make));
  $('feed').scrollTop = $('feed').scrollHeight;
  $('chat-history').replaceChildren(...(state.chat.length ? [...state.chat].reverse().map(make) : [el('p','No conversations yet.','subtle')]));
}
function say(key) {
  const message = copy(key,lang);
  addMessage('assistant',message);
  if (state.prefs.speak) voice.speak(message);
}
function describe(row) {
  if (row.kind === 'message') return 'Draft to ' + row.contact;
  return (row.kind === 'alarm' ? 'Alarm' : 'Reminder') + (row.replace ? ' update' : '') +
    ' · ' + clock(row.time) + ' · ' + row.date + (row.repeat === 'once' ? '' : ' · ' + row.repeat);
}
function field(form,label,name,value,options) {
  const wrapper = el('label',label);
  const control = el(options ? 'select' : 'input');
  control.name = name;
  if (options) for (const option of options) control.append(new Option(option,option));
  else {
    control.type = ['date','time'].includes(name.split('-')[0]) ? name.split('-')[0] : 'text';
    control.maxLength = 500;
    control.required = true;
  }
  control.value = value;
  wrapper.append(control);
  form.append(wrapper);
}
function renderDecision() {
  const container = $('decision');
  container.replaceChildren();
  if (risk) {
    const details = riskCopy(risk,lang);
    const card = el('section',undefined,'decision' + (risk.level === 'high' ? ' risk' : ''));
    card.lang = lang;
    card.append(el('h3',details.title));
    if (details.tips.length) {
      const list = el('ul');
      for (const tip of details.tips) list.append(el('li',tip));
      card.append(list);
    }
    card.append(el('p',details.footer,'subtle'));
    container.append(card);
  }
  if (!plan) return;
  const card = el('section',undefined,'decision');
  card.append(el('h3','Review action plan'),el('p','Changes and drafts are saved in Demo Mode.'));
  if (editing) {
    const form = el('form');
    form.id = 'plan-form';
    plan.forEach((row,i) => {
      form.append(el('strong',describe(row)));
      field(form,row.kind === 'message' ? 'Message' : 'Title','title-'+i,row.title);
      if (row.kind === 'message') field(form,'Contact','contact-'+i,row.contact,contacts);
      else {
        field(form,'Date','date-'+i,row.date);
        field(form,'Time','time-'+i,row.time);
        field(form,'Repeat','repeat-'+i,row.repeat,['once','daily','weekdays']);
      }
    });
    const submit = el('button','Save edits','primary');
    form.append(submit,button('Cancel edits',() => { editing = false; renderDecision(); }));
    form.onsubmit = event => {
      event.preventDefault();
      const values = new FormData(form);
      const updated = plan.map((row,i) => Object.fromEntries(Object.entries(row).map(([key,val]) => [key,values.get(key+'-'+i)?.trim() ?? val])));
      if (updated.some(row => !row.title)) return;
      plan = updated;
      editing = false;
      renderDecision();
      $('decision').querySelector('.primary')?.focus();
    };
    card.append(form);
  } else {
    for (const row of plan) {
      const line = el('div',undefined,'row');
      line.append(el('strong',describe(row)),el('p',showText(row.title)));
      card.append(line);
    }
    const actions = el('div',undefined,'actions');
    actions.append(button('Confirm',execute,'primary'),button('Edit',() => {
      editing = true;
      renderDecision();
      $('plan-form').querySelector('input')?.focus();
    }),button('Discard',() => { plan = null; renderDecision(); $('input').focus(); }));
    card.append(actions);
  }
  container.append(card);
}
function execute() {
  if (!plan || busy) return;
  const result = el('section',undefined,'decision');
  result.append(el('h3','Demo action results'));
  let anySaved = false;
  for (const item of plan) {
    const old = item.replace ? state.reminders.find(row => row.id === item.id) : undefined;
    if (item.replace && !old) {
      result.append(el('p','Could not update ' + showText(item.title) + ' because the original was removed.'));
      continue;
    }
    const next = {...item,id:old?.id || crypto.randomUUID(),version:crypto.randomUUID()};
    delete next.replace;
    if (item.kind !== 'message') {
      state.reminders = [...state.reminders.filter(row => row.id !== next.id),next];
      context.lastReminder = next;
    }
    state.actions.push({id:crypto.randomUUID(),next,old,status:'saved'});
    anySaved = true;
    result.append(el('p',item.kind === 'message' ? 'Draft saved locally · ' + next.contact : 'Saved · ' + showText(next.title) + ' · ' + clock(next.time)));
  }
  plan = null;
  save();
  renderLists();
  $('decision').replaceChildren(result);
  if (anySaved) say('done');
  $('input').focus();
}
function undo(action) {
  if (action.next.kind !== 'message') {
    const current = state.reminders.find(row => row.id === action.next.id);
    if (current?.version !== action.next.version) return;
    state.reminders = state.reminders.filter(row => row.id !== action.next.id);
    if (action.old) state.reminders.push(action.old);
    if (context.lastReminder?.id === current.id) context.lastReminder = state.reminders.at(-1);
  }
  action.status = 'undone';
  save();
  renderLists();
}
function renderLists() {
  const reminders = [...state.reminders].sort((a,b) => (a.date+a.time).localeCompare(b.date+b.time));
  $('reminders').replaceChildren(...(reminders.length ? reminders.map(row => {
    const item = el('div',undefined,'row');
    item.append(el('strong',showText(row.title)),el('p',describe(row),'subtle'));
    return item;
  }) : [el('p','No reminders yet. Ask Alice to add one.','subtle')]));
  $('classes').replaceChildren(...classes.map(row => {
    const item = el('div',undefined,'row');
    item.append(el('strong',row.name),el('p',clock(row.time) + ' · ' + row.room,'subtle'));
    return item;
  }));
  $('history').replaceChildren(...(state.actions.length ? [...state.actions].reverse().map(action => {
    const line = el('div',undefined,'row');
    line.append(el('strong',showText(action.next.title)),el('p',describe(action.next) + ' · ' + (action.status === 'saved' ? 'Saved locally' : 'Undone'),'subtle'));
    const undoable = action.next.kind === 'message' || state.reminders.some(row => row.version === action.next.version);
    if (action.status === 'saved' && undoable) line.append(button('Undo',() => undo(action)));
    return line;
  }) : [el('p','Approved actions will appear here.','subtle')]));
  renderChat();
}
$('composer').onsubmit = async event => {
  event.preventDefault();
  const text = $('input').value.trim();
  if (!text || busy) return;
  if (editing) { voice.notice('Save or cancel your edits before sending a new request.'); return; }
  busy = true;
  $('input').value = '';
  voice.stopCapture();
  voice.notice('');
  const selected = state.prefs.lang;
  const detected = detect(text);
  if (selected !== 'auto') lang = selected;
  else if (detected !== 'en-IN' || !/^\s*(?:at\s+)?\d/i.test(text)) lang = detected;
  voice.status('Understanding…');
  addMessage('user',text,lang);
  try {
    const recent = context.lastReminder || state.reminders.at(-1);
    const active = {...context,lastReminder:recent};
    let result = interpret(text,active);
    if (config.sarvam && detected !== 'en-IN' && result.reply === 'unknown' && !state.prefs.safe) {
      try {
        const translated = await api('/api/translate',{text});
        if (translated.text) result = interpret(translated.text,active);
      } catch (error) { voice.notice(error.message); }
    }
    context = {lastReminder:recent, pending:result.pending, awaitingRisk:result.awaitingRisk, contact:result.contact, draft:result.draft};
    if (result.plan) plan = result.plan;
    risk = result.risk || null;
    renderDecision();
    voice.status('Tap to speak');
    say(result.reply);
    if (risk && state.prefs.speak) {
      const details = riskCopy(risk,lang);
      voice.speak([details.title,...details.tips.slice(0,3),details.footer].join(' '));
    }
  } finally {
    busy = false;
  }
};
$('input').addEventListener('keydown',event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    $('composer').requestSubmit();
  }
});
function preferences() {
  const form = $('preferences').elements;
  form.personality.value = state.prefs.personality;
  for (const key of ['speak','safe','large','motion']) form[key].checked = state.prefs[key];
  document.documentElement.classList.toggle('large',state.prefs.large);
  document.documentElement.classList.toggle('reduce-motion',state.prefs.motion);
  $('sound').setAttribute('aria-pressed',String(state.prefs.speak));
  $('sound').textContent = state.prefs.speak ? 'Voice on' : 'Voice off';
}
$('preferences').onchange = event => {
  const target = event.target;
  state.prefs[target.name] = target.type === 'checkbox' ? target.checked : target.value;
  if (!state.prefs.speak) voice.stopSpeech();
  preferences();
  save();
  renderLists();
  renderDecision();
};
$('sound').onclick = () => {
  state.prefs.speak = !state.prefs.speak;
  if (!state.prefs.speak) voice.stopSpeech();
  preferences();
  save();
};
$('preview-voice').onclick = () => voice.speak(copy('hello',lang));
$('clear').onclick = () => {
  if (!confirm('Clear all demo conversations, reminders and settings from this browser?')) return;
  voice.stopSpeech();
  state = blank();
  plan = risk = null;
  editing = false;
  context = {};
  lang = 'en-IN';
  $('language').value = 'auto';
  save();
  preferences();
  renderLists();
  renderDecision();
};
api('/api/config').then(value => {config = value;}).catch(() => {}).finally(() => {
  $('provider').textContent = config.sarvam ? 'Sarvam configured. Turn off Safe Mode to enable Sarvam recording, translation and spoken replies.' : 'Sarvam key not set. Browser speech and local demo planning are available.';
  const hints = {windows:'Ctrl + Win',mac:'Fn on Apple keyboards, or Ctrl + Option',mobile:'the Flow keyboard or bubble'};
  $('wispr').textContent = hints[config.wispr] ? 'With Wispr Flow installed, focus the message field and use ' + hints[config.wispr] + ' to dictate.' : 'You can use browser dictation or type your message.';
});
preferences();
route();
