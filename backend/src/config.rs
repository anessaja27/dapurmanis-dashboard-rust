use std::env;
use std::path::PathBuf;

#[derive(Clone, Debug)]
pub struct Config {
    pub bind_addr: String,
    pub db_host: String,
    pub db_port: u16,
    pub db_name: String,
    pub upload_dir: PathBuf,
    pub upload_url_prefix: String,
    pub session_ttl_hours: i64,
    pub frontend_dist: PathBuf,
    pub cookie_secure: bool,
}

impl Config {
    pub fn from_env() -> Result<Self, String> {
        let bind_addr = env::var("BIND_ADDR").unwrap_or_else(|_| "127.0.0.1:3000".to_string());
        let db_host = env::var("DB_HOST").unwrap_or_else(|_| "127.0.0.1".to_string());
        let db_port = env::var("DB_PORT")
            .unwrap_or_else(|_| "3306".to_string())
            .parse::<u16>()
            .map_err(|_| "DB_PORT harus berupa angka 1-65535".to_string())?;
        let db_name = env::var("DB_NAME").unwrap_or_else(|_| "db_dapurmanis".to_string());
        let upload_dir = PathBuf::from(
            env::var("UPLOAD_DIR").unwrap_or_else(|_| "uploads".to_string()),
        );
        let upload_url_prefix =
            env::var("UPLOAD_URL_PREFIX").unwrap_or_else(|_| "images".to_string());
        let session_ttl_hours = env::var("SESSION_TTL_HOURS")
            .unwrap_or_else(|_| "12".to_string())
            .parse::<i64>()
            .map_err(|_| "SESSION_TTL_HOURS harus berupa angka bulat".to_string())?;
        if session_ttl_hours <= 0 {
            return Err("SESSION_TTL_HOURS harus lebih dari 0".to_string());
        }
        let frontend_dist = PathBuf::from(
            env::var("FRONTEND_DIST").unwrap_or_else(|_| "../frontend/dist".to_string()),
        );
        let cookie_secure = env::var("COOKIE_SECURE")
            .map(|v| matches!(v.trim().to_ascii_lowercase().as_str(), "1" | "true" | "yes"))
            .unwrap_or(false);

        Ok(Self {
            bind_addr,
            db_host,
            db_port,
            db_name,
            upload_dir,
            upload_url_prefix: upload_url_prefix.trim_matches('/').to_string(),
            session_ttl_hours,
            frontend_dist,
            cookie_secure,
        })
    }
}
