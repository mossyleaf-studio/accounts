import os
import runpy
from urllib.parse import quote

from django.test import Client

from authentik.core.models import Token, TokenIntents, User
from authentik.flows.models import FlowToken
from authentik.providers.oauth2.models import OAuth2Provider
from authentik.stages.email.models import EmailStage

HOST = os.environ["CHECK_HOST"]
EXECUTOR = "/api/v3/flows/executor/mossyleaf-recovery/"


def claim(user):
    user = User.objects.get(pk=user.pk)
    mapping = OAuth2Provider.objects.get(client_id="mossytrunk").property_mappings.get(scopemapping__scope_name="email")
    return mapping.scopemapping.evaluate(user, None)["email_verified"]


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


def follow(user):
    token = FlowToken.objects.filter(user=user).get()
    client = Client()
    url = f"{EXECUTOR}?query={quote('flow_token=' + token.key)}"
    challenge = step(client, url)
    for _ in range(4):
        component = challenge.get("component")
        if component == "ak-stage-consent":
            challenge = step(client, url, {"component": component, "token": challenge["token"]})
        elif component == "ak-stage-prompt":
            password = "check-password-1234"
            step(client, url, {"component": component, "password": password, "password_repeat": password})
            break
    token.delete()
    assert User.objects.get(pk=user.pk).check_password("check-password-1234"), f"recovery stopped at {challenge}"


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


def invite(user):
    stage = EmailStage.objects.get(name="mossyleaf-invitation-email")
    admin_post(user, "recovery_email", {"email_stage": str(stage.pk)})


def forgot_password(user):
    client = Client()
    step(client, EXECUTOR)
    step(client, EXECUTOR, {"component": "ak-stage-identification", "uid_field": user.email})


def scenario(name, send, expected):
    email = f"check-{name}@example.com"
    User.objects.filter(username=email).delete()
    user = User.objects.create(username=email, email=email, name=name)
    try:
        assert claim(user) is False, f"{name}: verified before any link"
        send(user)
        follow(user)
        assert claim(user) is expected, f"{name}: email_verified should be {expected}"
        if expected:
            User.objects.filter(pk=user.pk).update(email=email.upper())
            assert claim(user) is True, f"{name}: a change of case lost the verification"
            User.objects.filter(pk=user.pk).update(email=f"other-{email}")
            assert claim(user) is False, f"{name}: a new address is verified"
    finally:
        user.delete()


def reinvite_after_email_change():
    emails = ["check-mistyped@example.com", "check-corrected@example.com"]
    User.objects.filter(username__in=emails).delete()
    user = User.objects.create(username=emails[0], email=emails[0], name="mistyped")
    try:
        keys = []
        for email in emails:
            User.objects.filter(pk=user.pk).update(email=email)
            os.environ["INVITE_EMAIL"] = email
            runpy.run_path("/mossyleaf/invite.py")
            keys.append(FlowToken.objects.get(user=user).key)
        assert not FlowToken.objects.filter(key=keys[0]).exists(), "the link mailed to the old address still works"
    finally:
        user.delete()


reinvite_after_email_change()
scenario("invited", invite, True)
scenario("forgot", forgot_password, True)
scenario("copied", lambda user: admin_post(user, "recovery", {}), False)
print("EMAIL_VERIFIED OK")
