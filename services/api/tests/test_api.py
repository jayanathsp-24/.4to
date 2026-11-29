from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.db import Base, get_db
from app.main import app


engine = create_engine("sqlite:///./test.db", connect_args={"check_same_thread": False})
TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base.metadata.create_all(bind=engine)


def override_db():
    db = TestingSession()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_db
client = TestClient(app)


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_register_username_login_and_me():
    register = client.post(
        "/v1/auth/register",
        json={"email": "alice@example.com", "password": "password123", "username": "alice", "display_name": "Alice"},
    )
    assert register.status_code == 201
    assert register.json()["user"]["username"] == "alice"

    availability = client.get("/v1/users/check-username", params={"u": "alice"})
    assert availability.json()["available"] is False

    login = client.post("/v1/auth/login", json={"email": "alice@example.com", "password": "password123"})
    token = login.json()["access_token"]
    me = client.get("/v1/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["username"] == "alice"


def test_friend_request_accept():
    client.post("/v1/auth/register", json={"email": "bob@example.com", "password": "password123", "username": "bob", "display_name": "Bob"})
    login_bob = client.post("/v1/auth/login", json={"email": "bob@example.com", "password": "password123"})
    bob_token = login_bob.json()["access_token"]
    login_alice = client.post("/v1/auth/login", json={"email": "alice@example.com", "password": "password123"})
    alice_token = login_alice.json()["access_token"]
    sent = client.post("/v1/friends/requests", json={"username": "alice"}, headers={"Authorization": f"Bearer {bob_token}"})
    assert sent.status_code == 201
    request_id = sent.json()["id"]
    accepted = client.post(f"/v1/friends/requests/{request_id}/accept", headers={"Authorization": f"Bearer {alice_token}"})
    assert accepted.status_code == 200


def test_user_search_wildcard_escaping():
    login_alice = client.post("/v1/auth/login", json={"email": "alice@example.com", "password": "password123"})
    token = login_alice.json()["access_token"]
    # Searching raw wildcard '%' should not return results when no username literally contains '%'
    res = client.get("/v1/users/search?q=%25", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert len(res.json()) == 0


def test_websocket_unauthorized_subscription_rejected():
    login_bob = client.post("/v1/auth/login", json={"email": "bob@example.com", "password": "password123"})
    token = login_bob.json()["access_token"]
    import uuid
    random_space_id = str(uuid.uuid4())
    with client.websocket_connect(f"/v1/ws?token={token}") as ws:
        ws.send_json({"action": "subscribe", "space_id": random_space_id})
        msg = ws.receive_json()
        assert "error" in msg
        assert "Forbidden" in msg["error"]


def test_phone_register_otp_verify_and_login():
    reg = client.post(
        "/v1/auth/register",
        json={
            "phone": "+94771234567",
            "password": "StrongPassword123",
            "username": "jayanath_dev",
            "display_name": "Jayanath",
        },
    )
    assert reg.status_code == 201
    data = reg.json()
    assert data["user"]["username"] == "jayanath_dev"
    assert data["user"]["phone"] == "+94771234567"
    assert data["user"]["phone_verified"] is False
    dev_sms_code = data["dev_otps"]["sms"]

    # Verify phone with OTP
    verify = client.post(
        "/v1/auth/otp/verify",
        json={"target": "+94771234567", "code": dev_sms_code, "purpose": "register"},
    )
    assert verify.status_code == 200
    assert verify.json()["verified"] is True
    assert verify.json()["user"]["phone_verified"] is True

    # Login via phone + password
    login_pw = client.post(
        "/v1/auth/login",
        json={"identifier": "+94771234567", "password": "StrongPassword123"},
    )
    assert login_pw.status_code == 200
    assert "access_token" in login_pw.json()

    # Login via phone + OTP
    otp_req = client.post(
        "/v1/auth/otp/send",
        json={"target": "+94771234567", "channel": "sms", "purpose": "login"},
    )
    assert otp_req.status_code == 200
    login_code = otp_req.json()["dev_otp"]
    login_otp = client.post(
        "/v1/auth/login",
        json={"identifier": "+94771234567", "otp_code": login_code},
    )
    assert login_otp.status_code == 200
    assert "access_token" in login_otp.json()


def test_vault_upload_dedup_quota_and_stats():
    reg = client.post(
        "/v1/auth/register",
        json={"email": "vault@example.com", "password": "password123", "username": "vaultuser", "display_name": "Vault User"},
=======
def test_gdpr_account_deletion_and_export():
    reg = client.post(
        "/v1/auth/register",
        json={"email": "gdpr@example.com", "password": "password123", "username": "gdpruser", "display_name": "GDPR User"},
>>>>>>> feat/epic-9-privacy-portability
    )
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

<<<<<<< HEAD
    # Unsupported MIME rejected
    bad_mime = client.post(
        "/v1/uploads/init",
        headers=headers,
        json={"name": "script.exe", "size_bytes": 1024, "mime_type": "application/x-msdownload", "content_hash": "a" * 64},
    )
    assert bad_mime.status_code == 415

    # Quota exceeded rejected (5 GB + 1 byte)
    over_quota = client.post(
        "/v1/uploads/init",
        headers=headers,
        json={"name": "huge.jpg", "size_bytes": 5 * 1024**3 + 1, "mime_type": "image/jpeg", "content_hash": "b" * 64},
    )
    assert over_quota.status_code == 413

    # Valid upload init + complete
    init = client.post(
        "/v1/uploads/init",
        headers=headers,
        json={"name": "../../../evil/IMG_0001.JPG", "size_bytes": 4_200_000, "mime_type": "image/jpeg", "content_hash": "c" * 64},
    )
    assert init.status_code == 200
    assert init.json()["already_exists"] is False
    upload_id = init.json()["upload_id"]

    done = client.post("/v1/uploads/complete", headers=headers, json={"upload_id": upload_id})
    assert done.status_code == 201
    photo_id = done.json()["id"]

    # Deduplication by SHA-256 content_hash
    dup = client.post(
        "/v1/uploads/init",
        headers=headers,
        json={"name": "IMG_0001_copy.JPG", "size_bytes": 4_200_000, "mime_type": "image/jpeg", "content_hash": "c" * 64},
    )
    assert dup.status_code == 200
    assert dup.json()["already_exists"] is True
    assert dup.json()["photo_id"] == photo_id

    # Vault stats check
    stats = client.get("/v1/vault/stats", headers=headers)
    assert stats.status_code == 200
    assert stats.json()["photo_count"] == 1
    assert stats.json()["storage_used_bytes"] == 4_200_000

    # Delete photo reclaims quota
    deleted = client.delete(f"/v1/tree/photos/{photo_id}", headers=headers)
    assert deleted.status_code == 200
    stats_after = client.get("/v1/vault/stats", headers=headers)
    assert stats_after.json()["photo_count"] == 0
    assert stats_after.json()["storage_used_bytes"] == 0


def test_space_roles_and_invite_code():
    owner_reg = client.post(
        "/v1/auth/register",
        json={"email": "spaceowner@example.com", "password": "password123", "username": "spaceowner", "display_name": "Space Owner"},
    )
    owner_token = owner_reg.json()["access_token"]
    member_reg = client.post(
        "/v1/auth/register",
        json={"email": "spacemember@example.com", "password": "password123", "username": "spacemember", "display_name": "Space Member"},
    )
    member_token = member_reg.json()["access_token"]
    member_id = member_reg.json()["user"]["id"]

    created = client.post(
        "/v1/spaces",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={"name": "Role Test Trip", "start_date": "2026-07-01", "end_date": "2026-07-05"},
    )
    assert created.status_code == 201
    space_id = created.json()["id"]
    invite_code = created.json()["invite_code"]

    joined = client.post(
        f"/v1/spaces/join/{invite_code}",
        headers={"Authorization": f"Bearer {member_token}"},
    )
    assert joined.status_code == 200

    # Promote member to admin
    promoted = client.patch(
        f"/v1/spaces/{space_id}/members/{member_id}/role?role=admin",
        headers={"Authorization": f"Bearer {owner_token}"},
    )
    assert promoted.status_code == 200
    assert promoted.json()["role"] == "admin"

    members = client.get(f"/v1/spaces/{space_id}/members", headers={"Authorization": f"Bearer {owner_token}"})
    assert members.status_code == 200
    assert len(members.json()) == 2


def test_gdpr_account_deletion_and_export():
    reg = client.post(
        "/v1/auth/register",
        json={"email": "gdpr@example.com", "password": "password123", "username": "gdpruser", "display_name": "GDPR User"},
    )
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    export_res = client.post("/v1/me/export", headers=headers)
    assert export_res.status_code == 200
    assert export_res.json()["status"] == "ready"
    assert export_res.json()["archive_name"] == "4to-vault-export-gdpruser.zip"

    del_res = client.delete("/v1/me", headers=headers)
    assert del_res.status_code == 200
    assert del_res.json()["deleted"] is True

    # Deleted user can no longer access /v1/me
    me_after = client.get("/v1/me", headers=headers)
    assert me_after.status_code == 401


