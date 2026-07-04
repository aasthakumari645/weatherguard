"""WeatherGuard Admin — Backend API tests"""
import os
import time
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://guard-alert-portal.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"
ADMIN_EMAIL = "aasthabitcse25@gmail.com"


@pytest.fixture(scope="session")
def s():
    return requests.Session()


# --- Health ---
class TestHealth:
    def test_root(self, s):
        r = s.get(f"{API}/")
        assert r.status_code == 200
        assert r.json().get("status") == "ok"

    def test_health(self, s):
        r = s.get(f"{API}/health")
        assert r.status_code == 200
        assert r.json().get("status") == "ok"

    def test_providers(self, s):
        r = s.get(f"{API}/auth/providers")
        assert r.status_code == 200
        data = r.json()
        assert data.get("google") is True
        assert data.get("github") is True
        assert data.get("dev") is True
        assert data.get("botUsername") == "WeatheryBot"

    def test_google_oauth_redirect(self, s):
        r = s.get(f"{API}/auth/google", allow_redirects=False)
        assert r.status_code in (301, 302, 303, 307, 308), r.status_code
        loc = r.headers.get("location", "")
        assert "accounts.google.com" in loc, loc
        assert "365508766800-r383n7pk13tetnlqopfk7bc73k7jdo9o.apps.googleusercontent.com" in loc
        assert "guard-alert-portal.preview.emergentagent.com%2Fapi%2Fauth%2Fgoogle%2Fcallback" in loc or \
               "guard-alert-portal.preview.emergentagent.com/api/auth/google/callback" in loc

    def test_github_oauth_redirect(self, s):
        r = s.get(f"{API}/auth/github", allow_redirects=False)
        assert r.status_code in (301, 302, 303, 307, 308), r.status_code
        loc = r.headers.get("location", "")
        assert "github.com/login/oauth/authorize" in loc, loc
        assert "Ov23liLGy5xhYo8MuJDd" in loc
        assert "guard-alert-portal.preview.emergentagent.com%2Fapi%2Fauth%2Fgithub%2Fcallback" in loc or \
               "guard-alert-portal.preview.emergentagent.com/api/auth/github/callback" in loc


# --- Auth: dev login ---
@pytest.fixture(scope="session")
def admin_token(s):
    r = s.post(f"{API}/auth/dev/login", json={
        "email": ADMIN_EMAIL, "name": "Aastha Admin", "provider": "google"
    })
    assert r.status_code in (200, 201), r.text
    data = r.json()
    assert data["user"]["isAdmin"] is True
    assert data["user"]["status"] == "approved"
    code = data["user"]["telegramLinkCode"]
    assert isinstance(code, str) and len(code) == 10 and code.isalnum()
    return data["token"]


@pytest.fixture(scope="session")
def user_email():
    return f"test_op_{uuid.uuid4().hex[:8]}@example.com"


@pytest.fixture(scope="session")
def user_token(s, user_email):
    r = s.post(f"{API}/auth/dev/login", json={
        "email": user_email, "name": "Test Operator", "provider": "github"
    })
    assert r.status_code in (200, 201), r.text
    data = r.json()
    assert data["user"]["isAdmin"] is False
    assert data["user"]["status"] == "pending"
    return data["token"]


class TestAuth:
    def test_me_requires_auth(self, s):
        r = s.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_me_with_token(self, s, admin_token):
        r = s.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 200
        assert r.json()["user"]["email"] == ADMIN_EMAIL

    def test_request_access(self, s, user_token):
        r = s.post(f"{API}/auth/me/request-access",
                   headers={"Authorization": f"Bearer {user_token}"},
                   json={"city": "Mumbai, IN", "reason": "test"})
        assert r.status_code in (200, 201), r.text
        u = r.json()
        assert u["user"]["city"] == "Mumbai, IN"
        assert u["user"]["reason"] == "test"
        assert u["user"]["status"] == "pending"

    def test_regenerate_link_code(self, s, user_token):
        me = s.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {user_token}"}).json()["user"]
        old = me["telegramLinkCode"]
        r = s.post(f"{API}/auth/me/regenerate-link-code",
                   headers={"Authorization": f"Bearer {user_token}"})
        assert r.status_code in (200, 201), r.text
        newu = r.json()["user"]
        assert newu["telegramLinkCode"] != old
        assert len(newu["telegramLinkCode"]) == 10
        assert not newu.get("telegramChatId")


# --- Admin ---
class TestAdmin:
    def test_stats_no_auth(self, s):
        r = s.get(f"{API}/admin/stats")
        assert r.status_code in (401, 403)

    def test_stats_user_forbidden(self, s, user_token):
        r = s.get(f"{API}/admin/stats", headers={"Authorization": f"Bearer {user_token}"})
        assert r.status_code == 403

    def test_stats(self, s, admin_token):
        r = s.get(f"{API}/admin/stats", headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 200
        d = r.json()
        for k in ["pending", "approved", "rejected", "linked", "alertsSent", "botUsername"]:
            assert k in d
        assert d["botUsername"] == "WeatheryBot"

    def test_users_list(self, s, admin_token):
        r = s.get(f"{API}/admin/users", headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 200
        assert isinstance(r.json().get("users"), list)

    def test_pending_list(self, s, admin_token, user_email):
        r = s.get(f"{API}/admin/users/pending", headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 200
        arr = r.json().get("users")
        assert isinstance(arr, list)
        # our user should appear because city was set
        emails = [u.get("email") for u in arr]
        assert user_email in emails
        for u in arr:
            assert u.get("status") == "pending"
            assert u.get("city")

    def test_approve_reject_flow(self, s, admin_token, user_email):
        arr = s.get(f"{API}/admin/users", headers={"Authorization": f"Bearer {admin_token}"}).json()["users"]
        target = next(u for u in arr if u["email"] == user_email)
        uid = target["id"]

        r = s.post(f"{API}/admin/users/{uid}/approve",
                   headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code in (200, 201), r.text
        assert r.json()["user"]["status"] == "approved"

        # create a second user to reject
        email2 = f"test_rej_{uuid.uuid4().hex[:6]}@example.com"
        s.post(f"{API}/auth/dev/login", json={"email": email2, "name": "Rej", "provider": "google"})
        arr2 = s.get(f"{API}/admin/users", headers={"Authorization": f"Bearer {admin_token}"}).json()["users"]
        uid2 = next(u for u in arr2 if u["email"] == email2)["id"]
        r2 = s.post(f"{API}/admin/users/{uid2}/reject",
                    headers={"Authorization": f"Bearer {admin_token}"})
        assert r2.status_code in (200, 201), r2.text
        assert r2.json()["user"]["status"] == "rejected"

    def test_weather(self, s, admin_token, user_email):
        arr = s.get(f"{API}/admin/users", headers={"Authorization": f"Bearer {admin_token}"}).json()["users"]
        target = next(u for u in arr if u["email"] == user_email)
        uid = target["id"]
        r = s.get(f"{API}/admin/users/{uid}/weather",
                  headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 200, r.text
        d = r.json()
        blob = str(d).lower()
        assert "temp" in blob or "temperature" in blob
        assert "desc" in blob or "description" in blob or "weather" in blob

    def test_alerts_logs(self, s, admin_token):
        r = s.get(f"{API}/admin/alerts/logs", headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 200
        assert "logs" in r.json()
        assert isinstance(r.json()["logs"], list)

    def test_run_now(self, s, admin_token):
        r = s.post(f"{API}/admin/alerts/run-now", headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code in (200, 201), r.text
        d = r.json()
        for k in ["sent", "failed", "total"]:
            assert k in d
            assert isinstance(d[k], int)


# --- Telegram notification best-effort on approve/reject ---
class TestApproveWithTelegram:
    def _seed_user_with_chatid(self, s, admin_token, chat_id="99999999999"):
        from pymongo import MongoClient
        email = f"test_tg_{uuid.uuid4().hex[:8]}@example.com"
        r = s.post(f"{API}/auth/dev/login", json={"email": email, "name": "TG User", "provider": "google"})
        assert r.status_code in (200, 201)
        tok = r.json()["token"]
        s.post(f"{API}/auth/me/request-access",
               headers={"Authorization": f"Bearer {tok}"},
               json={"city": "Delhi, IN", "reason": "tg test"})
        client = MongoClient(os.environ.get("MONGO_URL", "mongodb://localhost:27017"))
        db = client[os.environ.get("DB_NAME", "weatherguard")]
        db.users.update_one({"email": email}, {"$set": {"telegramChatId": chat_id}})
        arr = s.get(f"{API}/admin/users", headers={"Authorization": f"Bearer {admin_token}"}).json()["users"]
        target = next(u for u in arr if u["email"] == email)
        return target["id"], email

    def test_approve_with_fake_chatid(self, s, admin_token):
        uid, email = self._seed_user_with_chatid(s, admin_token)
        r = s.post(f"{API}/admin/users/{uid}/approve",
                   headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code in (200, 201), r.text
        assert r.json()["user"]["status"] == "approved"
        assert r.json()["user"]["email"] == email

    def test_reject_with_fake_chatid(self, s, admin_token):
        uid, email = self._seed_user_with_chatid(s, admin_token)
        r = s.post(f"{API}/admin/users/{uid}/reject",
                   headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code in (200, 201), r.text
        assert r.json()["user"]["status"] == "rejected"

    def test_approve_no_chatid_still_works(self, s, admin_token):
        email = f"test_noch_{uuid.uuid4().hex[:8]}@example.com"
        s.post(f"{API}/auth/dev/login", json={"email": email, "name": "NoCh", "provider": "google"})
        arr = s.get(f"{API}/admin/users", headers={"Authorization": f"Bearer {admin_token}"}).json()["users"]
        uid = next(u for u in arr if u["email"] == email)["id"]
        r = s.post(f"{API}/admin/users/{uid}/approve",
                   headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code in (200, 201), r.text
        assert r.json()["user"]["status"] == "approved"

    def test_set_status_with_fake_chatid(self, s, admin_token):
        uid, _ = self._seed_user_with_chatid(s, admin_token)
        r = s.post(f"{API}/admin/users/{uid}/set-status",
                   headers={"Authorization": f"Bearer {admin_token}"},
                   json={"status": "approved"})
        assert r.status_code in (200, 201), r.text
        assert r.json()["user"]["status"] == "approved"


