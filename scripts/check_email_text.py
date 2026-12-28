from datetime import timedelta

from django.template.loader import render_to_string
from django.utils import translation
from django.utils.html import escape
from django.utils.timezone import now

URL = "http://localhost/if/flow/mossyleaf-recovery/?next=%2F&flow_token=abc&lang=fr"
NAME = """O'Brien <b> & "Co\""""
failures = []

for brand in ["mossyleaf", "injust", "personal"]:
    for kind in ["invitation", "password-reset"]:
        template = f"email/{brand}-{kind}"
        for language in ["fr", "en"]:
            context = {"url": URL, "user": {"name": NAME}, "expires": now() + timedelta(days=1)}
            with translation.override(language):
                text = render_to_string(f"{template}.txt", context)
                html = render_to_string(f"{template}.html", context)
            if URL not in text:
                failures.append(f"{template}.txt ({language}): the link is escaped or missing")
            if NAME not in text:
                failures.append(f"{template}.txt ({language}): the name is not as typed")
            if escape(NAME) not in html or NAME in html or "<b> &" in html:
                failures.append(f"{template}.html ({language}): the name is not escaped")

print("\n".join(failures) or "EMAIL_TEXT OK")
