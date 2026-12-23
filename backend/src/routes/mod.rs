pub mod analitik;
pub mod dashboard;
pub mod join;
pub mod katalog;
pub mod pesanan;
pub mod produk;
pub mod voucher;

use axum::extract::State;
use axum::http::StatusCode;
use axum::routing::{get, patch, post, put};
use axum::{middleware, Json, Router};
use serde_json::{json, Value};

use crate::auth;
use crate::db;
use crate::error::AppError;
use crate::state::AppState;

async fn health(State(state): State<AppState>) -> (StatusCode, Json<Value>) {
    let db_ok = db::ping_mysql(&state.config).await;
    let status = if db_ok {
        StatusCode::OK
    } else {
        StatusCode::SERVICE_UNAVAILABLE
    };
    (
        status,
        Json(json!({
            "status": if db_ok { "ok" } else { "degraded" },
            "service": "dapurmanis-backend",
            "database": if db_ok { "reachable" } else { "unreachable" },
        })),
    )
}

async fn api_not_found() -> AppError {
    AppError::NotFound("Endpoint API tidak ditemukan.".to_string())
}

/// Semua route di bawah `/api`.
/// Endpoint publik: health, auth/login, auth/logout.
/// Endpoint lain dilindungi middleware session (`require_auth`).
pub fn api_router(state: AppState) -> Router {
    let public = Router::new()
        .route("/health", get(health))
        .route("/auth/login", post(auth::login))
        .route("/auth/logout", post(auth::logout));

    let protected = Router::new()
        .route("/auth/me", get(auth::me))
        .route("/dashboard/summary", get(dashboard::summary))
        .route("/katalog", get(katalog::list))
        .route("/varian/{id}", patch(katalog::update_varian))
        .route(
            "/produk",
            get(produk::list_produk).post(produk::create_produk),
        )
        .route(
            "/produk/{id}",
            put(produk::update_produk).delete(produk::delete_produk),
        )
        .route("/kategori", get(produk::list_kategori))
        .route("/antrean", get(pesanan::list_antrean))
        .route("/pesanan", get(pesanan::list_pesanan))
        .route("/pesanan/{id}/status", patch(pesanan::update_status))
        .route("/voucher", get(voucher::list).post(voucher::create))
        .route(
            "/voucher/{id}",
            put(voucher::update).delete(voucher::delete),
        )
        .route("/analitik/omzet-kategori", get(analitik::omzet_kategori))
        .route("/analitik/metode-bayar", get(analitik::metode_bayar))
        .route("/join/detail-addon", get(join::detail_addon))
        .route("/join/voucher", get(join::voucher))
        .route_layer(middleware::from_fn_with_state(
            state.clone(),
            auth::require_auth,
        ))
        .fallback(api_not_found);

    Router::new()
        .merge(public)
        .merge(protected)
        .with_state(state)
}
