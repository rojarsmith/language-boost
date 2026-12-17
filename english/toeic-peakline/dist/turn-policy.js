'use strict';
// Transcription punctuation is unreliable during a thinking pause.
const turnPolicy = (() => {
  const profiles = {
    patient: {complete:1600, uncertain:4300},
    adaptive: {complete:720, uncertain:2600},
    quick: {complete:520, uncertain:1600}
  };
  function classify(text) {
    const words = text.toLowerCase().replace(/[’‘]/g,"'").replace(/[^a-z'0-9]+/g,' ').trim();
    if (/\b(let me (think|see|find the words)|give me (a|one) (moment|second)|hold on|how (do|can) i (put|say) (it|this|that)|what's the word|i'm still thinking|i'm not finished)( please)?$/.test(words)) return 'thinking';
    if (/\b(u+h+|u+m+|e+r+m*|h+m+|ah+|i mean|you know|how to say|i think|i guess|i was going to|i would like to|we should|i need to|i want to|the reason is)$/.test(words)) return 'thinking';
    if (/\b(because|although|unless|whether|if|but|and|which|except|instead of|in order to|such as|a|an|the|my|our|their|your|to|of|with|for|about|during|could|should|would|gonna|wanna)$/.test(words)) {
      // Short ellipses can be valid answers. Ask the contextual model in these cases.
      if (/^(yes |no )?(i|we|they|you|she|he) (would|should|could)$/.test(words) ||
          /^(i|we|you|they) (want|have|need) to$/.test(words) ||
          /^(what|who|where)\b/.test(words)) return 'uncertain';
      return 'unfinished';
    }
    if (/\b(let me rephrase|give me a second to think|let me start over|how should i say this|what i mean is|let me recall|let me put it this way|where was i)$/.test(words))return 'thinking';
    if (/\b(in order to|one of the|what we did was|my role was to|the result was that|as a result of|as well as|i was responsible for|for example|on the other hand)$/.test(words))return 'unfinished';
    if (/^(well|so|maybe|actually|probably|i|we|my|it|then|like|first|basically)$/.test(words) ||
        /\b(is|was|are|were|so|then|like|that|can|will|or|when|just|really|very|more)$/.test(words) ||
        /(?:\.{2,}|[…,:—-])\s*$/.test(text)) return 'uncertain';
    return 'complete';
  }
  function delay(kind,profile,extra=0) {
    const settings = profiles[profile] || profiles.adaptive;
    if (kind==='thinking' || kind==='unfinished') return Infinity;
    return settings[kind] + (profile==='adaptive' ? Math.min(1400,extra) : 0);
  }
  // Only remove a pause-induced period if the recognizer kept the same
  // unfinished prefix. Preserve real sentence boundaries and proper names.
  function join(text,ends) {
    for (const end of ends) {
      const prefix = end.replace(/[. …]+$/,'');
      if (!prefix || !text.toLowerCase().startsWith(prefix.toLowerCase())) continue;
      const rest = text.slice(prefix.length);
      if (!/^(?:\.+|…)\s+\S/.test(rest)) continue;
      const next = rest.replace(/^(?:\.+|…)\s+/,'');
      const verb = /\b(should|would|could|must|will|can)$/i.test(prefix);
      const continuation = verb && /^[A-Z][a-z]+\b/.test(next) && !/^I\b/.test(next)
        ? next[0].toLowerCase()+next.slice(1) : next;
      text = text.slice(0,prefix.length)+' '+continuation;
    }
    return text;
  }
  return {classify,delay,join};
})();
if (typeof module!=='undefined') module.exports=turnPolicy;
