# Reads lines aloud with Kyutai Pocket TTS (CC BY 4.0) for narrate.mjs, and listens back to each one.
# In: JSON on stdin, [{"out", "text", "voice", "lang"}]. A line whose recording does not come back as the words it was
# given is read again, up to five times, and the closest reading is kept. Out: one line of JSON per recording.
import json, re, sys
from difflib import SequenceMatcher
import numpy as np, scipy.io.wavfile, scipy.signal, torch
from faster_whisper import WhisperModel
from pocket_tts import TTSModel

torch.set_num_threads(3)
LANGUAGE = {'en': sys.argv[1], 'es': 'spanish_24l'}
SMALL = {str(n): w for n, w in enumerate('zero one two three four five six seven eight nine ten eleven twelve'.split())}
asr = WhisperModel('small', device='cpu', compute_type='int8', cpu_threads=3)

def words(s):
    s = re.sub(r"[^\w\s]", '', s.lower().replace('-', ' ').replace('—', ' ').replace('…', ' '))
    return [SMALL.get(w, w) for w in s.split()]

def heard(audio, rate, text, lang):
    y = scipy.signal.resample_poly(audio, 16000, rate).astype(np.float32)
    got = words(' '.join(s.text for s in asr.transcribe(y, language=lang, beam_size=3)[0]))
    # Letters, not whole words: a name spelled another way is still the right sound.
    return SequenceMatcher(None, ''.join(words(text)), ''.join(got), autojunk=False).ratio()

models, states = {}, {}
for job in sorted(json.load(sys.stdin), key=lambda j: (j['lang'], j['voice'])):
    lang, voice = job['lang'], job['voice']
    if lang not in models:
        models[lang] = TTSModel.load_model(language=LANGUAGE[lang])
    model = models[lang]
    if (lang, voice) not in states:
        states[lang, voice] = model.get_state_for_audio_prompt(voice)
    best = (-1, None)
    for take in range(5):
        torch.manual_seed(take + 1)
        audio = model.generate_audio(states[lang, voice], job['text']).numpy()
        score = heard(audio, model.sample_rate, job['text'], lang)
        if score > best[0]:
            best = (score, audio)
        if score > 0.96:
            break
    scipy.io.wavfile.write(job['out'], model.sample_rate, best[1])
    print(json.dumps({'out': job['out'], 'match': round(best[0], 3), 'takes': take + 1}), flush=True)
