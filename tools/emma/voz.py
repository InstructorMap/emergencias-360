"""Generación local. Recibe el directorio de Kokoro. Ver README."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import numpy as np
import onnx
import onnxruntime as rt
from piper.phonemize_espeak import EspeakPhonemizer

root = Path(__file__).resolve().parents[2]
out = root / 'assets/compania360/voz'
directory = Path(sys.argv[1])
model = directory/'model_quantized.onnx'
for source, digest in [(model,'fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478'),
                       (directory/'ef_dora.bin','f66ec66bd295acb18372e37008533a9a3228483ccd294e7538d5d9294ac9a532'),
                       (directory/'ko.json','5abb01e2403b072bf03d04fde160443e209d7a0dad49a423be15196b9b43c17f')]:
    if hashlib.sha256(source.read_bytes()).hexdigest() != digest:
        raise ValueError(f'SHA-256 inesperado para {source}')
graph = onnx.load(model)
# Kokoro predicts the number of 600-sample frames assigned to every token.
graph.graph.output.append(onnx.helper.make_tensor_value_info('/encoder/Clip_output_0', onnx.TensorProto.FLOAT, None))
opts = rt.SessionOptions()
opts.intra_op_num_threads = 3
session = rt.InferenceSession(graph.SerializeToString(), sess_options=opts)
phonemizer = EspeakPhonemizer()
vocab = json.loads((directory/'ko.json').read_text())['vocab']
style = np.fromfile(directory/'ef_dora.bin',dtype=np.float32).reshape(-1,256)
rate = 24000
lines = json.loads(subprocess.check_output(['node','-p','JSON.stringify(require("./js/emma-dialogo.js").lines)'], cwd=root))
lines.update(json.loads(Path(__file__).with_name('operativas.json').read_text()))
output = {}
meta = out/'indice.json'
existing = json.loads(meta.read_text()) if meta.exists() else {}

def render(text, name):
    spoken = re.sub(r'\bSOS\b','ese o ese',text).replace('Emma','Ema').replace('emep','emép')
    phonemes = ' '.join(''.join(p) for p in phonemizer.phonemize('es-419', spoken)).replace('tʃ','ʧ')
    symbols = ['']+[ch for ch in phonemes if ch in vocab]+['']
    ids = [vocab.get(ch,0) for ch in symbols]
    assert 2 < len(ids) <= 511
    wav, durations = session.run(None, {
        'input_ids':np.array([ids],dtype=np.int64), 'style':style[[len(ids)-2]],
        'speed':np.array([.95],dtype=np.float32)})
    data = wav.flatten()
    assert int(durations.sum())*600==len(data) and durations.size==len(ids)
    frame, cues = 0, [[0,'m']]
    for p,n in zip(symbols,durations.flatten()):
        at = frame*25
        frame += int(n)
        if not p or p in 'pbmβ,.!?;:': shape='m'
        elif p in 'aɑɐæ': shape='a'
        elif p in 'oɔuʊw': shape='o'
        elif p in 'iɪeɛj': shape='e'
        else: continue
        if cues[-1][1]!=shape: cues.append([at,shape])
    assert np.isfinite(data).all() and np.max(np.abs(data))>.01
    data = data*(.91/np.max(np.abs(data)))
    # Close the lips during prolonged silence between words.
    for pos in range(0,len(data),int(.04*rate)):
        if np.max(np.abs(data[pos:pos+int(.075*rate)]))<.012:
            cues.append([round(pos*1000/rate),'m'])
    clean = []
    for at, shape in sorted(cues):
        if clean and clean[-1][1]==shape: continue
        if clean and at-clean[-1][0]<24:
            clean.pop()
            if clean and clean[-1][1]==shape: continue
        clean.append([at,shape])
    if clean[-1][1]!='m': clean.append([round(len(data)*1000/rate),'m'])
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(rate),'-ac','1','-i','-',
                    '-af','aresample=24000','-c:a','libopus','-b:a','40k',str(out/(name+'.ogg'))],
                   input=data.astype('<f4').tobytes(),check=True)
    return {'id':name,'ms':round(len(data)*1000/rate),'cues':clean}

for key,raw in lines.items():
    text = re.sub(r'\bEMP\b','emep',raw)
    clip = existing.get(text)
    if not clip or clip['id']!=key or not (out/(key+'.ogg')).exists() or '--force' in sys.argv:
        clip = render(text,key)
    output[text] = clip
    print(key,clip['ms'],len(clip['cues']),flush=True)
meta.write_text(json.dumps(output,ensure_ascii=False,separators=(',',':')).replace('},"','},\n"')+'\n')
