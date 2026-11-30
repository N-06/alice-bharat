export function cleanDictation(...chunks) {
  const phrases = [];
  for (const part of chunks.flatMap(text => text.split(/(\bscratch that\b)|(?<=[.!?])\s+/i))) {
    const phrase = part?.trim().replace(/^[,;.!?]+\s*/, '');
    if (!phrase) continue;
    if (/^scratch that$/i.test(phrase)) {
      phrases.pop();
      continue;
    }
    phrases.push(phrase.replace(
      /\b(\d+|[\p{L}-]+)(\s+(?:minutes?|hours?|days?)\b[^,;.!?]*),?\s+(?:oh|actually|sorry|I mean)[, ]+(\d+|[\p{L}-]+)\2/giu,
      '$3$2'
    ));
  }
  return phrases.join(' ');
}

export async function api(url, data, mime = 'application/json') {
  const response = await fetch(url, data === undefined ? {} : {
    method:'POST',
    headers:{'Content-Type':mime},
    body: mime === 'application/json' ? JSON.stringify(data) : data
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Connection failed. Please retry or continue with text.');
  return result;
}

export function setupVoice({prefs,config,lang}) {
  const mic = document.getElementById('mic');
  const input = document.getElementById('input');
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const rates = {Calm:.92,Friendly:1,Professional:.97,Energetic:1.06};
  let capture;
  let captureId = 0;
  let talking;
  let speechId = 0;
  let capturing = false;
  let timer;
  let dictated;
  function notice(text) {
    const box = document.getElementById('voice-notice');
    box.textContent = text;
    box.hidden = !text;
  }
  function status(text) { document.getElementById('voice-state').textContent = text; }
  function pressed(value) {
    capturing = value;
    mic.setAttribute('aria-pressed',String(value));
    mic.setAttribute('aria-label',value ? 'Stop dictation' : 'Start dictation');
  }
  function finish() {
    clearTimeout(timer);
    capture = undefined;
    pressed(false);
    status('Tap to speak');
  }
  function stopCapture() {
    captureId++;
    if (capture) capture.abort();
    if (capturing) finish();
  }
  function stopSpeech() {
    speechId++;
    window.speechSynthesis?.cancel();
    talking?.pause();
    talking = undefined;
    if (!capturing) status('Tap to speak');
  }
  function fill(text,prefix) {
    input.value = (prefix + text).slice(0,input.maxLength);
  }
  function browserCapture(id,prefix) {
    if (!Recognition) {
      notice('Live dictation is unavailable in this browser. Try Chrome or Edge, your keyboard’s dictation, or type your message.');
      return finish();
    }
    let recognition;
    let stopping = false;
    let transcript = '';
    let committed = [];
    const locale = prefs().lang === 'auto' ? lang() : prefs().lang;

    function complete() {
      finish();
      if (input.value !== prefix.trimEnd()) input.focus();
    }

    function listen() {
      const session = new Recognition();
      const existing = committed;
      recognition = session;
      session.lang = locale;
      session.interimResults = true;
      session.maxAlternatives = 1;
      session.continuous = true;
      session.onstart = () => {
        if (id === captureId && !stopping) status('Listening… tap to stop');
      };
      session.onresult = event => {
        if (id !== captureId || recognition !== session) return;
        const text = Array.from(event.results,item => item[0].transcript.trim()).filter(Boolean).join(' ');
        transcript = text;
        fill(cleanDictation(...existing, transcript),prefix);
      };
      session.onerror = event => {
        if (id !== captureId || recognition !== session || event.error === 'no-speech' || stopping) return;
        const errors = {
          'not-allowed':'Microphone access was denied. Enable it in your browser or type your request.',
          network:'Browser dictation could not connect. Try again or type your request.',
          'audio-capture':'No microphone was detected. Check your audio settings or type your request.'
        };
        notice(errors[event.error] || 'Dictation failed. Try again or edit your text.');
        stopping = true;
      };
      session.onend = () => {
        if (id !== captureId || recognition !== session) return;
        recognition = undefined;
        if (stopping) return complete();
        if (transcript) committed = [...existing, transcript];
        transcript = '';
        // Browsers can end recognition after silence even in continuous mode.
        timer = setTimeout(listen, 250);
      };
      try { session.start(); }
      catch {
        notice('Could not start dictation. Try again or type your request.');
        complete();
      }
    }

    capture = {
      stop:() => {
        if (stopping) return;
        stopping = true;
        if (recognition) recognition.stop();
        else complete();
      },
      abort:() => recognition?.abort()
    };
    listen();
  }
  async function sarvamCapture(id,prefix) {
    const stream = await navigator.mediaDevices.getUserMedia({audio:true});
    if (id !== captureId) return stream.getTracks().forEach(track => track.stop());
    let recorder;
    try { recorder = new MediaRecorder(stream); }
    catch (error) { stream.getTracks().forEach(track => track.stop()); throw error; }
    const parts = [];
    const close = () => stream.getTracks().forEach(track => track.stop());
    const stop = () => { if (recorder.state !== 'inactive') recorder.stop(); };
    capture = {stop,abort:() => {stop(); close();}};
    recorder.ondataavailable = event => { if (event.data.size) parts.push(event.data); };
    recorder.onerror = () => {
      close();
      if (id !== captureId) return;
      captureId++;
      notice('Recording failed. Try again or type your request.');
      finish();
    };
    recorder.onstop = async () => {
      close();
      if (id !== captureId) return;
      clearTimeout(timer);
      capture = undefined;
      pressed(false);
      mic.disabled = true;
      status('Transcribing…');
      try {
        const audio = new Blob(parts,{type:recorder.mimeType});
        const result = await api('/api/stt?lang=' + encodeURIComponent(prefs().lang),audio,recorder.mimeType);
        if (id !== captureId) return;
        if (!result.text?.trim()) throw new Error('I couldn’t hear that clearly. Try again or type your request.');
        fill(cleanDictation(result.text),prefix);
        dictated = {text:input.value.trim(), lang:result.lang};
        input.focus();
      } catch (error) {
        if (id === captureId) notice(error.message);
      } finally {
        mic.disabled = false;
        if (id === captureId) finish();
      }
    };
    try { recorder.start(); }
    catch (error) { close(); throw error; }
    status('Listening… tap to stop');
    timer = setTimeout(stop,25000);
  }
  mic.onclick = async () => {
    if (capturing) {
      if (capture) capture.stop();
      else stopCapture();
      return;
    }
    stopSpeech();
    dictated = undefined;
    notice('');
    if (!navigator.onLine) notice('You appear to be offline. Text commands and the demo examples still work.');
    const id = ++captureId;
    const prefix = input.value.trimEnd() ? input.value.trimEnd() + ' ' : '';
    pressed(true);
    status('Starting microphone…');
    try {
      if (config().sarvam && !prefs().safe && navigator.mediaDevices && window.MediaRecorder) await sarvamCapture(id,prefix);
      else {
        if (prefs().lang === 'auto' && navigator.onLine) {
          notice(config().sarvam ? 'Turn off Safe Mode for automatic spoken-language detection.' :
            'Browser dictation uses one language. Select the language you want to speak.');
        }
        browserCapture(id,prefix);
      }
    } catch (error) {
      if (id !== captureId) return;
      notice(error.name === 'NotAllowedError' ? 'Microphone access was denied. Type your request or enable it in browser settings.' : 'Could not start dictation. Try again or type your request.');
      finish();
    }
  };
  function browserSpeak(text,locale,id) {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = locale;
    const available = window.speechSynthesis.getVoices();
    const language = locale.toLowerCase().split('-')[0];
    const matching = available.filter(voice => voice.lang.toLowerCase().split(/[-_]/)[0] === language);
    matching.sort((a,b) => Number(b.lang.replace('_','-').toLowerCase() === locale.toLowerCase()) -
      Number(a.lang.replace('_','-').toLowerCase() === locale.toLowerCase()));
    const preferences = prefs();
    const preferred = ['Friendly','Calm','Professional','Energetic'].indexOf(preferences.personality);
    if (matching.length) speech.voice = matching[Math.max(preferred,0) % matching.length];
    else if (language !== 'en' && available.length) {
      notice('A browser voice for this language is unavailable on this device.');
      return;
    }
    speech.rate = rates[preferences.personality] || rates.Friendly;
    speech.onstart = () => { if (id === speechId && !capturing) status('Speaking…'); };
    speech.onend = speech.onerror = () => { if (id === speechId && !capturing) status('Tap to speak'); };
    window.speechSynthesis.speak(speech);
  }
  async function speak(text) {
    stopSpeech();
    const id = speechId;
    const locale = lang();
    if (config().sarvam && !prefs().safe && navigator.onLine) {
      try {
        const result = await api('/api/tts',{text,lang:locale,personality:prefs().personality});
        if (id !== speechId) return;
        if (!result.audio) throw new Error('Sarvam returned no audio.');
        talking = new Audio('data:audio/wav;base64,' + result.audio);
        talking.onended = () => { if (id === speechId && !capturing) status('Tap to speak'); };
        await talking.play();
        if (id === speechId && !capturing) status('Speaking…');
        return;
      } catch {
        if (id !== speechId) return;
        notice('Sarvam voice is unavailable. Trying browser speech.');
      }
    }
    browserSpeak(text,locale,id);
  }
  window.addEventListener('offline',() => notice('You’re offline. Typed commands and demo examples still work in this open tab.'));
  window.addEventListener('online',() => notice(''));
  const transcriptLanguage = text => dictated?.text === text ? dictated.lang : undefined;
  return {notice,status,stopCapture,stopSpeech,speak,transcriptLanguage};
}
