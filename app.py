"""Handwriting to Word. Start it with:  streamlit run app.py"""

import time

import streamlit as st

from transcribe import PageError, get_api_key, prepare_photo, transcribe
from word_export import build_docx

MODELS = {
    "Haiku 5.5 (cheapest, good for most pages)": "claude-haiku-5-5",
    "Sonnet 5.6 (costs more, for messy handwriting)": "claude-sonnet-5-6",
}

st.set_page_config(page_title="Handwriting to Word", page_icon="📝", layout="wide")
st.title("Handwriting to Word")

# Streamlit re-runs this whole file on every click. session_state is its memory.
state = st.session_state
state.setdefault("order", [])    # photo ids, in page order
state.setdefault("results", {})  # photo id -> transcription (including your edits)
state.setdefault("errors", {})   # photo id -> what went wrong
state.setdefault("summary", "")  # tokens used by the last conversion

# Remember each prepared photo so it is not shrunk again on every click.
show_photo = st.cache_data(prepare_photo, show_spinner=False, max_entries=50)


def move(position, step):
    """Swap a page with the one above (-1) or below (+1)."""
    order = state.order
    order[position], order[position + step] = order[position + step], order[position]


def save_edit(photo_id):
    """Runs as soon as a text box changes."""
    state.results[photo_id]["text"] = state[f"text_{photo_id}"]


# --- 1. Upload -------------------------------------------------------------
uploads = st.file_uploader("Photos of handwritten pages", accept_multiple_files=True,
                           type=["jpg", "jpeg", "png", "heic", "heif"])
photos = {upload.file_id: upload for upload in uploads}

# Keep the chosen order, forget removed photos, and add new ones at the end.
state.order = [i for i in state.order if i in photos]
state.order += [i for i in photos if i not in state.order]

if not get_api_key():
    st.warning("No API key found. Copy `.env.example` to `.env`, paste your key into it, "
               "then refresh this page.")
if not photos:
    st.info("Upload one or more photos to begin.")
    st.stop()

# --- 2. Order the pages and convert -----------------------------------------
st.subheader("Page order")
for position, photo_id in enumerate(state.order):
    tick, up, down = st.columns([8, 1, 1])
    tick.checkbox(f"Page {position + 1}: {photos[photo_id].name}", value=True,
                  key=f"tick_{photo_id}", help="Untick to leave this page out of Convert.")
    up.button("↑", key=f"up_{photo_id}", help="Move up", on_click=move,
              args=(position, -1), disabled=position == 0)
    down.button("↓", key=f"down_{photo_id}", help="Move down", on_click=move,
                args=(position, 1), disabled=position == len(state.order) - 1)

model = MODELS[st.selectbox("Model", MODELS)]
st.caption("Converting a page again with the other model replaces its text, including "
           "your edits. Untick pages you are happy with.")

# This is the only place the API is used, and it only runs on a click.
if st.button("Convert", type="primary"):
    tokens_in = tokens_out = sent = reused = 0
    chosen = [i for i in state.order if state[f"tick_{i}"]]
    progress = st.progress(0.0, "Starting...")
    for count, photo_id in enumerate(chosen):
        name = photos[photo_id].name
        progress.progress(count / len(chosen), f"Reading {name}...")
        state.errors.pop(photo_id, None)
        if state.results.get(photo_id, {}).get("model") == model:
            reused += 1  # already done with this model, so keep the edits
            continue
        try:
            result = transcribe(photos[photo_id].getvalue(), model, get_api_key())
        except PageError as error:
            state.errors[photo_id] = str(error)
            if error.stop:  # bad key or no credit: the other pages would fail too
                break
            continue
        state.results[photo_id] = result | {"model": model}
        state[f"text_{photo_id}"] = result["text"]
        if result["from_cache"]:
            reused += 1
        else:
            sent += 1
            tokens_in += result["input_tokens"]
            tokens_out += result["output_tokens"]
    progress.empty()
    state.summary = (f"Tokens used: {tokens_in:,} in + {tokens_out:,} out "
                     f"({sent} page(s) sent, {reused} already done at no cost).")

if state.summary:
    st.success(state.summary)

# --- 3. Check the text -------------------------------------------------------
st.subheader("Check the text")
st.caption("`# ` is a heading, `- ` a bullet, `1. ` a numbered item and `| a | b |` a table row. "
           "Words in [[ ]] need checking; any you leave are highlighted yellow in Word.")
for position, photo_id in enumerate(state.order):
    st.markdown(f"**Page {position + 1}**")
    left, right = st.columns(2)
    try:
        left.image(show_photo(photos[photo_id].getvalue()))
    except PageError as error:
        left.error(str(error))
        continue
    if photo_id in state.errors:
        right.error(state.errors[photo_id])
    result = state.results.get(photo_id)
    if result:
        if result["cut_off"]:
            right.warning("This page was very long, so the end may be missing.")
        key = f"text_{photo_id}"
        state.setdefault(key, result["text"])
        right.text_area("Text", key=key, height=500, label_visibility="collapsed",
                        on_change=save_edit, args=(photo_id,))
    elif photo_id not in state.errors:
        right.info("Not converted yet.")

# --- 4. Download -------------------------------------------------------------
done = [state.results[i] for i in state.order if i in state.results]


def make_document(pages=done):
    """Runs when Download is clicked, so it has your latest edits."""
    time.sleep(0.5)  # gives an edit made just before the click time to be saved
    return build_docx([page["text"] for page in pages])


if done:
    if len(done) < len(photos):
        st.warning(f"{len(photos) - len(done)} page(s) have no text and will be left out.")
    st.download_button("Download Word document", make_document, "handwriting.docx",
                       type="primary")
