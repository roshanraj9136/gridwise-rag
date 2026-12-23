# Gridwise

**[Open Gridwise on Vercel](https://gridwise-rag.vercel.app/)**

Gridwise is a retrieval-augmented question answering app for building energy data. It searches meter reports, maintenance logs, solar records and HVAC policies, then shows the passages behind each answer.

The app includes four fictional Lakeview Campus documents. Users can add TXT, Markdown, CSV and text-based PDF files, restrict a search to selected sources and inspect retrieval scores.

## How it works

Gridwise splits uploaded documents by paragraph, using 90-word windows with a 15-word overlap for longer passages. BM25 ranks keyword matches. In Qwen mode, the app also compares 384-dimensional MiniLM embeddings using cosine similarity. It combines the scores with 48% weight on keyword relevance and 52% on vector similarity.

Up to three matching passages go to Qwen2.5 0.5B Instruct. When evidence is weak, Gridwise reports that it could not find enough information. If generation fails or the answer introduces unsupported numbers, the app displays the source text. Citations let readers check the original wording, units and dates.

## Run locally

With Node.js 20 or later, run `npm start` and open [localhost](http://127.0.0.1:4173/). The static app starts in **Source excerpts** mode. Select **Browser Qwen** in the answer menu to enable generation. The first use downloads approximately 550 MB of model assets.

For local CPU inference, use Python 3.12 with the following packages and checkpoints.

```sh
python -m pip install "numpy>=2,<3" huggingface_hub
hf download sentence-transformers/all-MiniLM-L6-v2 --include model.safetensors vocab.txt
hf download Qwen/Qwen2.5-0.5B-Instruct --include model.safetensors tokenizer.json
python tools/server.py --open
```

## Hosting and storage

The static application lives in `docs/`. Vercel serves that directory using `vercel.json`. Browser inference runs in a Web Worker using Transformers.js. The hosted app keeps documents and conversations in the current tab's session storage. The optional local Python server caches embeddings in memory.

Run `npm test` for retrieval and answer validation tests.

Inter is distributed under the [SIL Open Font License](docs/Inter-LICENSE.txt).
