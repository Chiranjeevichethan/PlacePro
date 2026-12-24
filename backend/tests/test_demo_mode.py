"""Ephemeral college demo mode contracts without weakening production security."""
import pytest
from fastapi.testclient import TestClient

from backend.app.main import create_app
from backend.app.services.security_config import SecurityConfig

ORIGIN = 'https://demo-frontend.example.test'


def test_demo_mode_config_requires_production_mode_and_https_origins(monkeypatch):
    monkeypatch.setenv('PLACEPRO_SECURITY_MODE', 'production')
    monkeypatch.setenv('PLACEPRO_DEMO_MODE', 'true')
    monkeypatch.delenv('PLACEPRO_ALLOWED_ORIGINS', raising=False)
    with pytest.raises(ValueError, match='PLACEPRO_ALLOWED_ORIGINS'):
        SecurityConfig.from_environment()

    monkeypatch.setenv('PLACEPRO_ALLOWED_ORIGINS', 'http://demo-frontend.example.test')
    with pytest.raises(ValueError, match='HTTPS'):
        SecurityConfig.from_environment()

    monkeypatch.setenv('PLACEPRO_DEMO_MODE', 'invalid')
    monkeypatch.setenv('PLACEPRO_ALLOWED_ORIGINS', ORIGIN)
    with pytest.raises(ValueError, match='PLACEPRO_DEMO_MODE'):
        SecurityConfig.from_environment()


def test_demo_mode_allows_local_development_loopback_only_and_keeps_production_https(monkeypatch):
    monkeypatch.setenv('PLACEPRO_SECURITY_MODE', 'development')
    monkeypatch.setenv('PLACEPRO_DEMO_MODE', 'true')
    monkeypatch.setenv('PLACEPRO_ALLOWED_ORIGINS', 'http://127.0.0.1:5173')
    config = SecurityConfig.from_environment()
    assert config.demo_mode is True
    assert config.mode == 'development'
    assert config.origins == ('http://127.0.0.1:5173',)

    monkeypatch.setenv('PLACEPRO_ALLOWED_ORIGINS', 'https://app.example.test')
    with pytest.raises(ValueError, match='loopback'):
        SecurityConfig.from_environment()

    monkeypatch.setenv('PLACEPRO_SECURITY_MODE', 'production')
    monkeypatch.setenv('PLACEPRO_ALLOWED_ORIGINS', 'http://127.0.0.1:5173')
    with pytest.raises(ValueError, match='HTTPS'):
        SecurityConfig.from_environment()


def test_production_mode_ignores_demo_header_and_requires_session(isolated_storage):
    application = create_app(SecurityConfig(origins=(ORIGIN,)))
    with TestClient(application, base_url='https://api.example.test') as client:
        response = client.get(
            '/api/account/profiles',
            headers={'Origin': ORIGIN, 'X-PlacePro-Demo': '1'},
        )
        assert response.status_code == 401


def test_demo_mode_endpoints_origins_uploads_and_disabled_auth(isolated_storage):
    application = create_app(SecurityConfig(origins=(ORIGIN,), demo_mode=True))
    with TestClient(application, base_url='http://api.example.test') as client:
        assert client.get('/health').status_code == 200
        assert client.get('/docs').status_code == 404

        for method, path in (
            ('POST', '/api/auth/register'),
            ('POST', '/api/auth/login'),
            ('POST', '/api/auth/logout'),
            ('POST', '/api/auth/session/renew'),
            ('GET', '/api/auth/login-challenge'),
            ('GET', '/api/auth/google/start'),
            ('GET', '/api/auth/google/callback'),
        ):
            response = client.request(method, path, headers={'Origin': ORIGIN})
            assert response.status_code == 503

        assert client.get('/api/account/profiles', headers={'Origin': 'https://evil.example.test'}).status_code == 403
        assert client.post('/api/predict', json={}).status_code == 403

        session = client.get('/api/auth/session', headers={'Origin': ORIGIN})
        assert session.status_code == 200
        assert session.json()['account']['email'] == 'demo-student@example.test'

        profiles = client.get('/api/account/profiles', headers={'Origin': ORIGIN})
        assert profiles.status_code == 200
        profile_id = profiles.json()['profiles'][0]['profile_id']
        assert client.get(f'/api/profile/{profile_id}', headers={'Origin': ORIGIN}).status_code == 200

        oversized = client.post(
            '/api/profile/from-resume',
            headers={'Origin': ORIGIN},
            files={'file': ('resume.pdf', b'%PDF-1.4' + (b'0' * (5 * 1024 * 1024 + 1)), 'application/pdf')},
        )
        assert oversized.status_code == 413

        bad_type = client.post(
            '/api/profile/from-resume',
            headers={'Origin': ORIGIN},
            files={'file': ('notes.txt', b'plain text', 'text/plain')},
        )
        assert bad_type.status_code == 415
