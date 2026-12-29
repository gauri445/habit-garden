from pathlib import Path
import streamlit as st

st.set_page_config(page_title="Habit Garden", page_icon="🌿")

folder = Path(__file__).parent
read = lambda name: (folder / name).read_text(encoding="utf-8")

page = read("index.html")
page = page.replace('<link rel="stylesheet" href="style.css">',
                    f"<style>{read('style.css')}</style>")
page = page.replace('<script src="script.js"></script>',
                    f"<script>{read('script.js')}</script>")

st.iframe(page, height=900)
