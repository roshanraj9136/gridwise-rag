"""Small CPU inference backend for the two cached checkpoints. Requires only NumPy."""
from pathlib import Path
import json
import os
import re
import unicodedata

os.environ["OPENBLAS_NUM_THREADS"] = "4"
os.environ["OMP_NUM_THREADS"] = "4"
import numpy as np


def checkpoint(name):
    home = Path(os.getenv("HF_HOME", Path.home() / ".cache" / "huggingface"))
    base = Path(os.getenv("HF_HUB_CACHE", home / "hub"))
    for file in (base / ("models--" + name.replace("/", "--")) / "snapshots").glob("*/model.safetensors"):
        if file.is_file():
            return file.parent
    raise FileNotFoundError("Missing local checkpoint for " + name)


def weights(folder):
    path = folder / "model.safetensors"
    with path.open("rb") as f:
        n = int.from_bytes(f.read(8), "little")
        header = json.loads(f.read(n))
    result = {}
    for key, spec in header.items():
        if key == "__metadata__" or spec["dtype"] == "I64":
            continue
        dtype = {"BF16": "<u2", "F32": "<f4"}[spec["dtype"]]
        raw = np.memmap(path, mode="r", offset=8+n+spec["data_offsets"][0],
                        dtype=dtype, shape=tuple(spec["shape"]))
        if dtype == "<u2":
            raw = (raw.astype(np.uint32) << 16).view(np.float32)
        result[key] = raw
    return result


def softmax(x):
    p = np.exp(x - x.max(axis=-1, keepdims=True))
    return p / p.sum(axis=-1, keepdims=True)


class MiniLM:
    """WordPiece, six BERT layers, mean pooling, unit-length output."""
    name = "sentence-transformers/all-MiniLM-L6-v2"

    def __init__(self):
        folder = checkpoint(self.name)
        self.w = weights(folder)
        self.vocab = {s:i for i,s in enumerate((folder / "vocab.txt").read_text("utf8").splitlines())}

    def tokenize(self, text):
        text = "".join(c for c in unicodedata.normalize("NFD", text.lower()) if unicodedata.category(c) != "Mn")
        ids = [101]
        for word in re.findall(r"[^\W_]+|[^\w\s]|_", text):
            start, parts = 0, []
            if len(word) > 100:
                ids.append(100)
                continue
            while start < len(word):
                for end in range(len(word), start, -1):
                    tok = ("##" if start else "") + word[start:end]
                    if tok in self.vocab:
                        parts.append(self.vocab[tok])
                        start = end
                        break
                else:
                    parts = [100]
                    break
            ids.extend(parts)
            if len(ids) >= 255:
                break
        return ids[:255] + [102]

    def encode(self, text):
        ids = self.tokenize(text)
        w = self.w
        def linear(x, key):
            return x @ w[key+".weight"].T + w[key+".bias"]
        def norm(x, key):
            centered = x - x.mean(axis=-1, keepdims=True)
            return centered / np.sqrt((centered**2).mean(axis=-1, keepdims=True)+1e-12) * w[key+".weight"] + w[key+".bias"]
        x = w["embeddings.word_embeddings.weight"][ids] + w["embeddings.position_embeddings.weight"][:len(ids)]
        x = norm(x + w["embeddings.token_type_embeddings.weight"][0], "embeddings.LayerNorm")
        for i in range(6):
            key = f"encoder.layer.{i}."
            q,k,v = [linear(x, key+"attention.self."+p).reshape(-1,12,32).transpose(1,0,2)
                     for p in ("query","key","value")]
            attn = softmax((q @ k.transpose(0,2,1)) / np.float32(32**0.5)) @ v
            h = linear(attn.transpose(1,0,2).reshape(-1,384), key+"attention.output.dense")
            x = norm(x + h, key+"attention.output.LayerNorm")
            z = linear(x, key+"intermediate.dense")
            z = 0.5*z*(1+np.tanh(0.79788456*(z+0.044715*z**3)))
            x = norm(x + linear(z, key+"output.dense"), key+"output.LayerNorm")
        mean = x.mean(axis=0)
        return (mean / np.linalg.norm(mean)).tolist()


class Qwen:
    """Greedy decoding with rotary positions and a per-request key/value cache."""
    name = "Qwen/Qwen2.5-0.5B-Instruct"

    def __init__(self):
        folder = checkpoint(self.name)
        tokenizer = json.loads((folder/"tokenizer.json").read_text("utf8"))["model"]
        self.vocab = tokenizer["vocab"]
        self.rev = {v:k for k,v in self.vocab.items()}
        self.ranks = {tuple(m.split() if isinstance(m,str) else m):i for i,m in enumerate(tokenizer["merges"])}
        printable = [*range(33,127), *range(161,173), *range(174,256)]
        missing = [b for b in range(256) if b not in printable]
        self.byte = {b:chr(b) for b in printable}
        self.byte.update({b:chr(i+256) for i,b in enumerate(missing)})
        self.unbyte = {c:b for b,c in self.byte.items()}
        self.freq = 1.0 / (1000000 ** (np.arange(0,64,2,dtype=np.float32)/64))
        self.w = weights(folder)

    def tokens(self, text):
        ids = []
        for word in re.findall(r"'(?:s|t|re|ve|m|ll|d)|[^\r\n\w]?[^\W\d_]+|\d| ?(?:[^\w\s]|_)+[\r\n]*|\s*[\r\n]+|\s+(?!\S)|\s+", text, re.I):
            parts = [self.byte[b] for b in word.encode()]
            while len(parts) > 1:
                pairs = zip(parts,parts[1:])
                rank, idx = min((self.ranks.get(pair, 10**9),i) for i,pair in enumerate(pairs))
                if rank == 10**9:
                    break
                parts[idx:idx+2] = [parts[idx]+parts[idx+1]]
            ids.extend(self.vocab[p] for p in parts)
        return ids

    def next_token(self, ids, cache, position):
        w = self.w
        x = w["model.embed_tokens.weight"][ids]
        def norm(x, key):
            return x / np.sqrt((x*x).mean(axis=-1,keepdims=True)+1e-6) * w[key+".weight"]
        angles = np.arange(position, position+len(ids), dtype=np.float32)[:,None]*self.freq
        cs, sn = np.cos(angles), np.sin(angles)
        def rotate(t):
            a,b = np.split(t,2,axis=-1)
            return np.concatenate([a*cs-b*sn, b*cs+a*sn],axis=-1)
        if len(ids)>1:
            mask = np.triu(np.full((len(ids),len(ids)), -np.inf, dtype=np.float32),k=1)
        for i in range(24):
            key = f"model.layers.{i}."
            h = norm(x, key+"input_layernorm")
            def proj(p):
                name = key+"self_attn."+p+"_proj"
                return (h @ w[name+".weight"].T + w[name+".bias"]).reshape(len(ids),-1,64).transpose(1,0,2)
            q,k,v = rotate(proj("q")),rotate(proj("k")),proj("v")
            if i in cache:
                k = np.concatenate([cache[i][0],k],axis=1)
                v = np.concatenate([cache[i][1],v],axis=1)
            cache[i] = k,v
            # Two key/value heads shared between fourteen attention heads.
            scores = (q.reshape(2,7,len(ids),64) @ k[:,None].swapaxes(-1,-2)) * 0.125
            if len(ids)>1:
                scores += mask
            attn = (softmax(scores) @ v[:,None]).reshape(14,len(ids),64)
            x += attn.transpose(1,0,2).reshape(-1,896) @ w[key+"self_attn.o_proj.weight"].T
            h = norm(x,key+"post_attention_layernorm")
            gate = h @ w[key+"mlp.gate_proj.weight"].T
            silu = gate / (1+np.exp(-np.clip(gate,-80,80)))
            x += (silu * (h @ w[key+"mlp.up_proj.weight"].T)) @ w[key+"mlp.down_proj.weight"].T
        last = norm(x[-1], "model.norm")
        return int((w["model.embed_tokens.weight"] @ last).argmax())

    def generate(self, system, user):
        ids = []
        for role, content in [("system",system), ("user",user)]:
            ids += [151644] + self.tokens(role+"\n"+content) + [151645,198]
        ids += [151644] + self.tokens("assistant\n")
        if len(ids)>1300:
            raise ValueError("Context too long")
        cache, pos, output = {}, 0, bytearray()
        for _ in range(100):
            token = self.next_token(ids,cache,pos)
            if token >= 151643 or token not in self.rev:
                break
            output.extend(self.unbyte[c] for c in self.rev[token])
            pos += len(ids)
            ids = [token]
            if output.count(b". ") >= 2 and output.endswith(b"."):
                break
        return output.decode(errors="replace").strip()
