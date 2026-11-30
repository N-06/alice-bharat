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
  const styles = {Calm:[.82,.88],Friendly:[1,1.13],Professional:[.95,.95],Energetic:[1.16,1.24]};
  let capture;
  let captureId = 0;
  let talking;
  let speechId = 0;
  let capturing = false;
  let timer;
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
    const recognition = new Recognition();
    recognition.lang = prefs().lang === 'auto' ? lang() : prefs().lang;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;
    capture = {stop:() => recognition.stop(),abort:() => recognition.abort()};
    recognition.onstart = () => { if (id === captureId) status('Listening…'); };
    recognition.onresult = event => {
      if (id !== captureId) return;
      fill(Array.from(event.results,item => item[0].transcript).join(' '),prefix);
    };
    recognition.onerror = event => {
      if (id !== captureId || event.error === 'aborted') return;
      const errors = {
        'not-allowed':'Microphone access was denied. Enable it in your browser or type your request.',
        'no-speech':'I couldn’t hear that clearly. Try again closer to the microphone, or type your request.',
        network:'Browser dictation could not connect. Try again or type your request.',
        'audio-capture':'No microphone was detected. Check your audio settings or type your request.'
      };
      notice(errors[event.error] || 'Dictation failed. Try again or edit your text.');
    };
    recognition.onend = () => {
      if (id !== captureId) return;
      finish();
      if (input.value !== prefix.trimEnd()) input.focus();
    };
    recognition.start();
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
      status('Understanding…');
      try {
        const audio = new Blob(parts,{type:recorder.mimeType});
        const result = await api('/api/stt?lang=' + encodeURIComponent(prefs().lang),audio,recorder.mimeType);
        if (id !== captureId) return;
        if (!result.text?.trim()) throw new Error('I couldn’t hear that clearly. Try again or type your request.');
        fill(result.text,prefix);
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
    notice('');
    if (!navigator.onLine) notice('You appear to be offline. Text commands and the demo examples still work.');
    const id = ++captureId;
    const prefix = input.value.trimEnd() ? input.value.trimEnd() + ' ' : '';
    pressed(true);
    status('Starting microphone…');
    try {
      if (config().sarvam && !prefs().safe && navigator.mediaDevices && window.MediaRecorder) await sarvamCapture(id,prefix);
      else browserCapture(id,prefix);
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
    const named = available.find(voice => voice.lang.replace('_','-').toLowerCase() === locale.toLowerCase()) ||
      available.find(voice => voice.lang.startsWith(locale.split('-')[0]));
    if (named) speech.voice = named;
    [speech.rate,speech.pitch] = styles[prefs().personality];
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
  return {notice,status,stopCapture,stopSpeech,speak};
}
