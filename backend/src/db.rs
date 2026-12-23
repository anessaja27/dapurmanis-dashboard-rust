use std::time::Duration;

use sqlx::mysql::{MySqlConnectOptions, MySqlPoolOptions};
use sqlx::MySqlPool;

use crate::config::Config;

/// Membuat pool MySQL memakai kredensial tertentu (dipakai saat login untuk
/// memverifikasi password sekaligus membuat pool khusus milik session role itu).
/// Memakai `MySqlConnectOptions` (bukan URL) agar aman terhadap karakter khusus.
pub async fn connect_pool(
    cfg: &Config,
    username: &str,
    password: &str,
    max_connections: u32,
) -> Result<MySqlPool, sqlx::Error> {
    let options = MySqlConnectOptions::new()
        .host(&cfg.db_host)
        .port(cfg.db_port)
        .username(username)
        .password(password)
        .database(&cfg.db_name);

    MySqlPoolOptions::new()
        .max_connections(max_connections)
        .min_connections(0)
        .acquire_timeout(Duration::from_secs(8))
        .idle_timeout(Duration::from_secs(300))
        .connect_with(options)
        .await
}

/// Cek ringan ketersediaan server MySQL tanpa kredensial role (TCP connect).
pub async fn ping_mysql(cfg: &Config) -> bool {
    let addr = format!("{}:{}", cfg.db_host, cfg.db_port);
    match tokio::time::timeout(
        Duration::from_secs(2),
        tokio::net::TcpStream::connect(&addr),
    )
    .await
    {
        Ok(Ok(_)) => true,
        _ => false,
    }
}
