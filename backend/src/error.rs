use axum::extract::{FromRequestParts, Path};
use axum::http::request::Parts;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::de::DeserializeOwned;
use serde_json::json;

/// Extractor path parameter yang selalu mengembalikan error JSON `{ "error": ... }`
/// bila parameter URL tidak bisa di-parse (mis. `/api/varian/abc`).
pub struct ApiPath<T>(pub T);

impl<S, T> FromRequestParts<S> for ApiPath<T>
where
    S: Send + Sync,
    T: DeserializeOwned + Send,
{
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        match Path::<T>::from_request_parts(parts, state).await {
            Ok(Path(value)) => Ok(ApiPath(value)),
            Err(_) => Err(AppError::BadRequest(
                "Parameter URL tidak valid.".to_string(),
            )),
        }
    }
}

/// Error terpadu: setiap error dikembalikan sebagai JSON `{ "error": "pesan" }`
/// dengan status HTTP yang sesuai.
#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("{0}")]
    BadRequest(String),
    #[error("{0}")]
    Unauthorized(String),
    #[error("{0}")]
    Forbidden(String),
    #[error("{0}")]
    NotFound(String),
    #[error("{0}")]
    Conflict(String),
    #[error("{0}")]
    PayloadTooLarge(String),
    #[error("{0}")]
    ServiceUnavailable(String),
    #[error("{0}")]
    Internal(String),
}

impl AppError {
    pub fn status(&self) -> StatusCode {
        match self {
            AppError::BadRequest(_) => StatusCode::BAD_REQUEST,
            AppError::Unauthorized(_) => StatusCode::UNAUTHORIZED,
            AppError::Forbidden(_) => StatusCode::FORBIDDEN,
            AppError::NotFound(_) => StatusCode::NOT_FOUND,
            AppError::Conflict(_) => StatusCode::CONFLICT,
            AppError::PayloadTooLarge(_) => StatusCode::PAYLOAD_TOO_LARGE,
            AppError::ServiceUnavailable(_) => StatusCode::SERVICE_UNAVAILABLE,
            AppError::Internal(_) => StatusCode::INTERNAL_SERVER_ERROR,
        }
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let status = self.status();
        let message = self.to_string();
        if status == StatusCode::INTERNAL_SERVER_ERROR || status == StatusCode::SERVICE_UNAVAILABLE {
            eprintln!("[error] {} -> {}", status.as_u16(), message);
        }
        (status, Json(json!({ "error": message }))).into_response()
    }
}

/// Ambil nomor error MySQL/MariaDB (mis. 1451 = FK constraint, 1062 = duplicate).
pub fn mysql_errno(err: &sqlx::Error) -> Option<u16> {
    match err {
        sqlx::Error::Database(db_err) => db_err
            .try_downcast_ref::<sqlx::mysql::MySqlDatabaseError>()
            .map(|e| e.number()),
        _ => None,
    }
}

fn map_sqlx_error(err: sqlx::Error) -> AppError {
    match &err {
        sqlx::Error::RowNotFound => AppError::NotFound("Data tidak ditemukan.".to_string()),
        sqlx::Error::Database(db_err) => {
            let number = db_err
                .try_downcast_ref::<sqlx::mysql::MySqlDatabaseError>()
                .map(|e| e.number());
            let raw = db_err.message().to_string();
            match number {
                Some(1451) | Some(1217) => AppError::Conflict(
                    "Data tidak dapat dihapus karena masih digunakan oleh data lain.".to_string(),
                ),
                Some(1452) => {
                    AppError::BadRequest("Data referensi (foreign key) tidak ditemukan.".to_string())
                }
                Some(1062) => {
                    AppError::Conflict("Data dengan nilai unik tersebut sudah ada.".to_string())
                }
                Some(1044) | Some(1142) | Some(1143) | Some(1045) => AppError::Forbidden(
                    "Akses ditolak oleh MySQL untuk role ini.".to_string(),
                ),
                Some(1369) => AppError::Conflict(
                    "Perubahan ditolak oleh CHECK OPTION pada view database.".to_string(),
                ),
                Some(1406) | Some(1264) | Some(1265) | Some(1292) | Some(1366) => {
                    AppError::BadRequest("Data yang dikirim tidak valid atau terlalu panjang.".to_string())
                }
                _ => {
                    eprintln!("[db-error] errno={:?} msg={}", number, raw);
                    AppError::Internal("Terjadi kesalahan pada database.".to_string())
                }
            }
        }
        sqlx::Error::PoolTimedOut | sqlx::Error::PoolClosed | sqlx::Error::Io(_) => {
            eprintln!("[db-connection-error] {}", err);
            AppError::ServiceUnavailable("Tidak dapat terhubung ke server MySQL.".to_string())
        }
        other => {
            eprintln!("[sqlx-error] {}", other);
            AppError::Internal("Terjadi kesalahan pada server.".to_string())
        }
    }
}

impl From<sqlx::Error> for AppError {
    fn from(err: sqlx::Error) -> Self {
        map_sqlx_error(err)
    }
}

impl From<axum::extract::multipart::MultipartError> for AppError {
    fn from(err: axum::extract::multipart::MultipartError) -> Self {
        let status = err.status();
        let body = err.body_text();
        if status == StatusCode::PAYLOAD_TOO_LARGE {
            AppError::PayloadTooLarge("Ukuran file maksimal 5 MB.".to_string())
        } else {
            eprintln!("[multipart-error] status={} body={}", status, body);
            AppError::BadRequest("Format upload tidak valid.".to_string())
        }
    }
}

impl From<axum::extract::rejection::JsonRejection> for AppError {
    fn from(rej: axum::extract::rejection::JsonRejection) -> Self {
        let msg = match rej {
            axum::extract::rejection::JsonRejection::MissingJsonContentType(_) => {
                "Content-Type harus application/json.".to_string()
            }
            other => format!("Body JSON tidak valid: {}", other.body_text()),
        };
        AppError::BadRequest(msg)
    }
}
