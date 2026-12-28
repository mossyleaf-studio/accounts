import os
import runpy
from datetime import timedelta
from urllib.parse import quote

from django.core.exceptions import ValidationError
from django.test import Client
from django.utils.timezone import now

from authentik.core.models import Token, TokenIntents, User
from authentik.flows.models import FlowToken
from authentik.providers.oauth2.models import OAuth2Provider
from authentik.stages.email.models import EmailStage

HOST = os.environ["CHECK_HOST"]
EXECUTOR = "/api/v3/flows/executor/mossyleaf-recovery/"
APPS = ["mossydew", "mossytrunk", "mossyleaf-studio", "injust", "glitchtip"]
CONTEXTS = ["mossyleaf", "injust", "personal"]


def claim(user):
    user = User.objects.get(pk=user.pk)
    claims = set()
    for app in APPS:
        mapping = OAuth2Provider.objects.get(client_id=app).property_mappings.get(scopemapping__scope_name="email")
        claims.add(mapping.scopemapping.evaluate(user, None)["email_verified"])
    assert len(claims) == 1, f"{user.username}: the apps disagree on email_verified"
    return claims.pop()


def step(client, url, data=None):
    if data is None:
        response = client.get(url, HTTP_HOST=HOST)
    else:
        response = client.post(url, data, content_type="application/json", HTTP_HOST=HOST)
    for _ in range(10):
        if response.status_code != 302:
            break
        response = client.get(response.url, HTTP_HOST=HOST)
    return response.json()


def follow(user, key):
    client = Client()
    url = f"{EXECUTOR}?query={quote('flow_token=' + key)}"
    password = f"check-{os.urandom(8).hex()}"
    challenge = step(client, url)
    for _ in range(4):
        component = challenge.get("component")
        if component == "ak-stage-consent":
            challenge = step(client, url, {"component": component, "token": challenge["token"]})
        elif component == "ak-stage-prompt":
            step(client, url, {"component": component, "password": password, "password_repeat": password})
            break
    assert User.objects.get(pk=user.pk).check_password(password), f"recovery stopped at {challenge}"


def key_of(user, **identifier):
    return FlowToken.objects.get(user=user, **identifier).key


def admin_post(user, action, data):
    token = Token.objects.create(
        identifier=f"check-{user.pk}-{action}", user=User.objects.get(username="akadmin"), intent=TokenIntents.INTENT_API
    )
    try:
        url = f"/api/v3/core/users/{user.pk}/{action}/"
        response = Client().post(
            url, data, content_type="application/json", HTTP_HOST=HOST, HTTP_AUTHORIZATION=f"Bearer {token.key}"
        )
        assert response.status_code < 300, f"{action}: {response.status_code} {response.content}"
    finally:
        token.delete()


def admin_email(user, context="mossyleaf"):
    stage = EmailStage.objects.get(name=f"{context}-invitation-email")
    admin_post(user, "recovery_email", {"email_stage": str(stage.pk)})
    return key_of(user, identifier=f"{user.uid}-password-reset")


def admin_copy(user):
    admin_post(user, "recovery", {})
    return key_of(user, identifier=f"{user.uid}-password-reset")


def copied_then_emailed(user):
    key = admin_copy(user)
    assert admin_email(user) == key
    return key


def make_invite(user, context="mossyleaf", duration="days=7"):
    os.environ["INVITE_EMAIL"] = User.objects.get(pk=user.pk).email
    os.environ["INVITE_CONTEXT"] = context
    os.environ["INVITE_DURATION"] = duration
    runpy.run_path("/mossyleaf/invite.py")
    return key_of(user, identifier__in=[f"{user.uid}-invitation", f"{user.uid}-password-reset"])


def forgot_password(user):
    before = list(FlowToken.objects.filter(user=user).values_list("key", flat=True))
    client = Client()
    step(client, EXECUTOR)
    step(client, EXECUTOR, {"component": "ak-stage-identification", "uid_field": User.objects.get(pk=user.pk).email})
    return FlowToken.objects.filter(user=user).exclude(key__in=before).get().key


def alive(key):
    return FlowToken.objects.including_expired().filter(key=key).exists()


def check_user(name, run):
    email = f"check-{name}@example.com"
    User.objects.filter(username=email).delete()
    user = User.objects.create(username=email, email=email, name=name)
    try:
        assert claim(user) is False, f"{name}: verified before any link"
        run(user)
    finally:
        user.delete()


def change_email(user, email):
    User.objects.filter(pk=user.pk).update(email=email)


def stale_link(first, second):
    def run(user):
        key = first(user)
        change_email(user, f"new-{user.username}")
        second(user)
        if second is make_invite and first is not forgot_password:
            assert not alive(key), "the link sent before still works after make invite"
        if alive(key):
            follow(user, key)
        email = User.objects.get(pk=user.pk).email
        assert email == f"new-{user.username}", f"{user.name}: a link sent before the change undid it"
        assert claim(user) is False, f"{user.name}: a link sent before the change verifies the new address"

    check_user(f"{first.__name__}-{second.__name__}", run)


def proves(send, name):
    def run(user):
        follow(user, send(user))
        assert claim(user) is True, f"{name}: not verified"
        change_email(user, user.email.upper())
        assert claim(user) is True, f"{name}: a change of case lost the verification"
        change_email(user, f"new-{user.email}")
        assert claim(user) is False, f"{name}: a new address is verified"

    check_user(name, run)


def proves_nothing(send, name):
    def run(user):
        follow(user, send(user))
        assert claim(user) is False, f"{name}: verified by a link from the admin interface"
        follow(user, forgot_password(user))
        follow(user, send(user))
        assert claim(user) is True, f"{name}: a link from the admin interface lost the proof"

    check_user(name, run)


def reinvited(user):
    expired = make_invite(user)
    FlowToken.objects.filter(key=expired).update(expires=now() - timedelta(days=1))
    followed = make_invite(user)
    follow(user, followed)
    copied = admin_copy(user)
    try:
        make_invite(user, duration="nonsense")
    except (SystemExit, ValidationError):
        pass
    else:
        raise AssertionError("an invitation with a wrong duration was sent")
    latest = make_invite(user)
    assert not any(alive(key) for key in (expired, followed, copied)), "an earlier link still works"
    change_email(user, f"new-{user.username}")
    latest = make_invite(user)
    follow(user, latest)
    assert claim(user) is True, "reinvited: not verified"


senders = [make_invite, admin_email, admin_copy, forgot_password]
for first in senders:
    for second in senders:
        stale_link(first, second)
for context in CONTEXTS:
    proves(lambda user: make_invite(user, context), f"invited-{context}")
    proves_nothing(lambda user: admin_email(user, context), f"admin-{context}")
proves(forgot_password, "forgot")
proves_nothing(admin_copy, "copied")
proves_nothing(copied_then_emailed, "copied-emailed")
check_user("reinvited", reinvited)
print("EMAIL_VERIFIED OK")
