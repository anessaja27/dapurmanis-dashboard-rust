use std::time::Instant;

use axum::extract::{rejection::JsonRejection, Request, State};
use axum::middleware::Next;
use axum::response::Response;
use axum::{Extension, Json};
use axum_extra::extract::cookie::{Cookie, CookieJar, SameSite};
use cookie::time::Duration as CookieDuration;
use serde_json::{json, Value};
use sqlx::MySqlPool;
use uuid::Uuid;

use crate::db;
use crate::error::{mysql_errno, AppError};
use crate::models::{LoginRequest, UserInfo};
use crate::state::AppState;

pub const SESSION_COOKIE: &str = "dm_session";
const MAX_SESSIONS: usize = 200;

/// Session server-side (in-memory). Pool MySQL milik role ikut disimpan sehingga
/// setiap query memakai hak akses/grant MySQL asli dari role yang login.
#[derive(Clone)]
pub struct Session {
    pub username: String,
    pub role_name: String,
    pub capabilities: Vec<String>,
    pub pool: MySqlPool,
    pub created_at: Instant,
}

impl Session {
    pub fn can(&self, capability: &str) -> bool {
        self.capabilities.iter().any(|c| c == capability)
    }

    pub fn require(&self, capability: &str) -> Result<(), AppError> {
        if self.can(capability) {
            Ok(())
        } else {
            Err(AppError::Forbidden(
                "Anda tidak memiliki hak akses untuk aksi ini.".to_string(),
            ))
        }
    }

    pub fn require_any(&self, capabilities: &[&str]) -> Result<(), AppError> {
        if capabilities.iter().any(|c| self.can(c)) {
            Ok(())
        } else {
            Err(AppError::Forbidden(
                "Anda tidak memiliki hak akses untuk aksi ini.".to_string(),
            ))
        }
    }

    pub fn user_info(&self) -> UserInfo {
        UserInfo {
            username: self.username.clone(),
            role_name: self.role_name.clone(),
            capabilities: self.capabilities.clone(),
        }
    }
}

struct RoleDef {
    username: &'static str,
    role_name: &'static str,
    capabilities: &'static [&'static str],
}

const ADMIN_CAPS: &[&str] = &[
    "view_all",
    "manage_produk",
    "manage_voucher",
    "update_varian",
    "update_status",
];
const KASIR_CAPS: &[&str] = &["view_all"];
const BAKER_CAPS: &[&str] = &["view_antrean", "update_stok", "update_status_antrean"];

const ROLES: &[RoleDef] = &[
    RoleDef {
        username: "admin_dapur",
        role_name: "Administrator",
        capabilities: ADMIN_CAPS,
    },
    RoleDef {
        username: "kasir_dapur",
        role_name: "Kasir Toko",
        capabilities: KASIR_CAPS,
    },
    RoleDef {
        username: "baker_dapur",
        role_name: "Baker / Staf Dapur",
        capabilities: BAKER_CAPS,
    },
];

fn role_def(username: &str) -> Option<&'static RoleDef> {
    ROLES.iter().find(|r| r.username == username)
}

fn session_cookie(token: String, ttl_hours: i64, secure: bool) -> Cookie<'static> {
    Cookie::build((SESSION_COOKIE, token))
        .http_only(true)
        .same_site(SameSite::Lax)
        .path("/")
        .secure(secure)
        .max_age(CookieDuration::hours(ttl_hours))
        .build()
}

fn removed_cookie(secure: bool) -> Cookie<'static> {
    Cookie::build((SESSION_COOKIE, ""))
        .http_only(true)
        .same_site(SameSite::Lax)
        .path("/")
        .secure(secure)
        .max_age(CookieDuration::ZERO)
        .build()
}

/// POST /api/auth/login
pub async fn login(
    State(state): State<AppState>,
    jar: CookieJar,
    body: Result<Json<LoginRequest>, JsonRejection>,
) -> Result<(CookieJar, Json<Value>), AppError> {
    let Json(body) = body?;
    let username = body.username.trim().to_string();

    let def = role_def(&username).ok_or_else(|| {
        AppError::BadRequest("Username role tidak ditemukan!".to_string())
    })?;

    if body.password.is_empty() {
        return Err(AppError::Unauthorized(
            "Password salah atau hak akses ditolak oleh MySQL!".to_string(),
        ));
    }

    // Verifikasi = coba buka pool MySQL dengan kredensial input (seperti PHP lama).
    let pool = match db::connect_pool(&state.config, def.username, &body.password, 5).await {
        Ok(pool) => pool,
        Err(err) => {
            return match mysql_errno(&err) {
                Some(1045) | Some(1044) | Some(1049) | Some(1142) | Some(1143) => Err(
                    AppError::Unauthorized(
                        "Password salah atau hak akses ditolak oleh MySQL!".to_string(),
                    ),
                ),
                _ => {
                    eprintln!("[login-db-error] user={} err={}", def.username, err);
                    Err(AppError::ServiceUnavailable(
                        "Tidak dapat terhubung ke server MySQL!".to_string(),
                    ))
                }
            };
        }
    };

    let token = format!(
        "{}{}",
        Uuid::new_v4().simple(),
        Uuid::new_v4().simple()
    );

    let session = Session {
        username: def.username.to_string(),
        role_name: def.role_name.to_string(),
        capabilities: def.capabilities.iter().map(|s| s.to_string()).collect(),
        pool,
        created_at: Instant::now(),
    };

    let ttl_secs = (state.config.session_ttl_hours as u64) * 3600;
    let mut sessions = state.sessions.write().await;
    // Bersihkan session kedaluwarsa.
    sessions.retain(|_, s| s.created_at.elapsed().as_secs() < ttl_secs);
    // Batasi ukuran map: buang session paling lama bila penuh.
    while sessions.len() >= MAX_SESSIONS {
        if let Some(oldest_key) = sessions
            .iter()
            .min_by_key(|(_, s)| s.created_at)
            .map(|(k, _)| k.clone())
        {
            sessions.remove(&oldest_key);
        } else {
            break;
        }
    }
    sessions.insert(token.clone(), session.clone());
    drop(sessions);

    let cookie = session_cookie(token, state.config.session_ttl_hours, state.config.cookie_secure);
    let jar = jar.add(cookie);

    Ok((
        jar,
        Json(json!({
            "message": "Login berhasil.",
            "user": session.user_info(),
        })),
    ))
}

/// GET /api/auth/me (butuh session)
pub async fn me(Extension(session): Extension<Session>) -> Json<Value> {
    Json(json!({ "user": session.user_info() }))
}

/// POST /api/auth/logout (publik; menghapus session bila ada + clear cookie)
pub async fn logout(
    State(state): State<AppState>,
    jar: CookieJar,
) -> (CookieJar, Json<Value>) {
    if let Some(cookie) = jar.get(SESSION_COOKIE) {
        let token = cookie.value().to_string();
        let mut sessions = state.sessions.write().await;
        sessions.remove(&token);
    }
    let jar = jar.add(removed_cookie(state.config.cookie_secure));
    (jar, Json(json!({ "message": "Logout berhasil." })))
}

/// Middleware: validasi cookie session, sisipkan `Session` ke request extensions.
pub async fn require_auth(
    State(state): State<AppState>,
    mut req: Request,
    next: Next,
) -> Result<Response, AppError> {
    let jar = CookieJar::from_headers(req.headers());
    let token = jar
        .get(SESSION_COOKIE)
        .map(|c| c.value().to_string())
        .ok_or_else(|| {
            AppError::Unauthorized("Silakan login terlebih dahulu.".to_string())
        })?;

    let ttl_secs = (state.config.session_ttl_hours as u64) * 3600;
    let session = {
        let mut sessions = state.sessions.write().await;
        let is_expired = sessions
            .get(&token)
            .map(|s| s.created_at.elapsed().as_secs() >= ttl_secs)
            .unwrap_or(false);
        if is_expired {
            sessions.remove(&token);
            None
        } else {
            sessions.get(&token).cloned()
        }
    };

    let session = session.ok_or_else(|| {
        AppError::Unauthorized(
            "Sesi tidak ditemukan atau sudah berakhir. Silakan login ulang.".to_string(),
        )
    })?;

    req.extensions_mut().insert(session);
    Ok(next.run(req).await)
}
