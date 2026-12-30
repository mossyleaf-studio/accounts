import os
import runpy
from datetime import timedelta
from urllib.parse import quote

from django.core.exceptions import ValidationError
from django.test import Client
from django.utils.timezone import now

from authentik.brands.models import Brand
from authentik.core.models import AuthenticatedSession, Group, Token, TokenIntents, User
from authentik.flows.models import FlowToken
from authentik.providers.oauth2.models import OAuth2Provider
from authentik.stages.authenticator_static.models import StaticDevice, StaticToken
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


def follow(user, key, on_form=None):
    client = Client()
    url = f"{EXECUTOR}?query={quote('flow_token=' + key)}"
    password = f"check-{os.urandom(8).hex()}"
    challenge = step(client, url)
    for _ in range(4):
        component = challenge.get("component")
        if component == "ak-stage-consent":
            challenge = step(client, url, {"component": component, "token": challenge["token"]})
        elif component == "ak-stage-prompt":
            if on_form:
                on_form(user)
            challenge = step(client, url, {"component": component, "password": password, "password_repeat": password})
            break
    assert User.objects.get(pk=user.pk).check_password(password), f"recovery stopped at {challenge}"
    return challenge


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


def set_active(user, active):
    User.objects.filter(pk=user.pk).update(is_active=active)


def deactivate(user):
    set_active(user, False)


def reset(user):
    set_active(user, True)
    FlowToken.objects.including_expired().filter(user=user).delete()
    AuthenticatedSession.objects.filter(user=user).delete()


def signed_in(user):
    return AuthenticatedSession.objects.filter(user=user).exists()


def refused(user, key, case, on_form=None):
    challenge = follow(user, key, on_form)
    assert User.objects.get(pk=user.pk).is_active is False, f"{case}: the link reactivated a deactivated account"
    assert not signed_in(user), f"{case}: a session opened on a deactivated account"
    assert challenge.get("component") == "ak-stage-access-denied", f"{case}: ended on {challenge}"


def accepted(user, key, case):
    follow(user, key)
    assert User.objects.get(pk=user.pk).is_active and signed_in(user), f"{case}: not signed in"


def deactivation(context):
    def run(user):
        invite = lambda user: make_invite(user, context)
        accepted(user, invite(user), f"{context}: new invitee")
        for send in (invite, forgot_password, lambda user: admin_email(user, context), admin_copy):
            reset(user)
            key = send(user)
            deactivate(user)
            refused(user, key, f"{context}: link sent before")
        reset(user)
        deactivate(user)
        refused(user, forgot_password(user), f"{context}: forgot password asked after")
        reset(user)
        refused(user, forgot_password(user), f"{context}: deactivated on the password form", on_form=deactivate)
        reset(user)
        accepted(user, forgot_password(user), f"{context}: activated again")

    check_user(f"deactivated-{context}", run)


def refuses_invite(user):
    make_invite(user)
    deactivate(user)
    change_email(user, user.email.upper())

    def state():
        found = User.objects.get(pk=user.pk)
        tokens = sorted(FlowToken.objects.including_expired().filter(user=user).values_list("key", flat=True))
        return found.is_active, found.attributes, sorted(found.groups.values_list("name", flat=True)), tokens

    before = state()
    os.environ.update(INVITE_GROUPS=Group.objects.get(name="mossydew").name, INVITE_WORKSPACE="Elsewhere")
    os.environ.update(INVITE_TIMEZONE="Europe/Lisbon", INVITE_LOCALE="fr")
    try:
        make_invite(user)
    except SystemExit as refusal:
        message = str(refusal)
        assert user.email in message and "deactivated" in message and "admin" in message, message
    else:
        raise AssertionError("a deactivated account was invited")
    finally:
        for name in ("INVITE_GROUPS", "INVITE_WORKSPACE", "INVITE_TIMEZONE", "INVITE_LOCALE"):
            del os.environ[name]
    assert state() == before, "a refused invitation changed the account"
    set_active(user, True)
    make_invite(user)


def second_factor(user):
    old, new = (f"check-{os.urandom(8).hex()}" for _ in range(2))
    user.set_password(old)
    user.save()
    device = StaticDevice.objects.create(user=user, name="check")
    code = os.urandom(6).hex()
    StaticToken.objects.create(device=device, token=code)
    client = Client()
    url = f"{EXECUTOR}?query={quote('flow_token=' + forgot_password(user))}"
    mfa = "ak-stage-authenticator-validate"
    form = {"component": "ak-stage-prompt", "password": new, "password_repeat": new}

    challenge = step(client, url)
    assert challenge.get("component") == "ak-stage-consent", f"second factor: stopped on {challenge}"
    challenge = step(client, url, {"component": "ak-stage-consent", "token": challenge["token"]})
    classes = [device["device_class"] for device in challenge.get("device_challenges", [])]
    assert challenge.get("component") == mfa and classes == ["static"], f"the second factor was not asked: {challenge}"

    def refused(case, data):
        challenge = step(client, url, data)
        assert challenge.get("component") == mfa, f"{case}: the second factor was not asked again: {challenge}"
        found = User.objects.get(pk=user.pk)
        assert found.check_password(old) and not found.check_password(new), f"{case}: the password changed"
        assert claim(user) is False, f"{case}: verified without the second factor"
        assert not signed_in(user), f"{case}: a session opened without the second factor"

    refused("no code", {"component": mfa})
    refused("blank code", {"component": mfa, "code": ""})
    refused("wrong code", {"component": mfa, "code": f"wrong-{code}"[:16]})
    refused("password before the second factor", form)
    # A wrong code delays the next attempt, even a right one.
    StaticDevice.objects.get(pk=device.pk).throttle_reset()

    challenge = step(client, url, {"component": mfa, "code": code})
    assert challenge.get("component") == "ak-stage-prompt", f"recovery code: stopped on {challenge}"
    challenge = step(client, url, form)
    assert challenge.get("component") == "xak-flow-redirect", f"recovery code: stopped on {challenge}"
    found = User.objects.get(pk=user.pk)
    assert found.check_password(new) and not found.check_password(old), "recovery code: the new password is not stored"
    assert claim(user) is True, "recovery code: not verified"
    assert signed_in(user), "recovery code: not signed in"


mossyleaf_host = HOST
for context in CONTEXTS:
    HOST = Brand.objects.get(attributes__context=context).domain
    deactivation(context)
HOST = mossyleaf_host
check_user("refused", refuses_invite)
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
check_user("second-factor", second_factor)
print("EMAIL_VERIFIED OK")
