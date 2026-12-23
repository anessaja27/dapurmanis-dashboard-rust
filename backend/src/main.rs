mod auth;
mod config;
mod db;
mod error;
mod models;
mod routes;
mod state;

use axum::extract::DefaultBodyLimit;
use axum::http::{HeaderValue, Method};
use axum::Router;
use tower_http::cors::{AllowOrigin, CorsLayer};
use tower_http::services::{ServeDir, ServeFile};

#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();
    if let Err(err) = run().await {
        eprintln!("Gagal menjalankan server: {err}");
        std::process::exit(1);
    }
}

async fn run() -> Result<(), Box<dyn std::error::Error>> {
    let config = config::Config::from_env()
        .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidInput, e))?;

    if let Err(err) = tokio::fs::create_dir_all(&config.upload_dir).await {
        eprintln!(
            "Peringatan: gagal menyiapkan folder upload {:?}: {}",
            config.upload_dir, err
        );
    }

    let bind_addr = config.bind_addr.clone();
    let upload_dir = config.upload_dir.clone();
    let dist_dir = config.frontend_dist.clone();
    let index_file = dist_dir.join("index.html");
    let upload_url_prefix = config.upload_url_prefix.clone();
    let db_target = format!("{}:{}/{}", config.db_host, config.db_port, config.db_name);

    let state = state::AppState::new(config);

    let cors = CorsLayer::new()
        .allow_origin(AllowOrigin::list([
            "http://localhost:5173".parse::<HeaderValue>()?,
            "http://127.0.0.1:5173".parse::<HeaderValue>()?,
        ]))
        .allow_credentials(true)
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PUT,
            Method::PATCH,
            Method::DELETE,
            Method::OPTIONS,
        ])
        .allow_headers([
            axum::http::header::CONTENT_TYPE,
            axum::http::header::ACCEPT,
            axum::http::header::AUTHORIZATION,
            axum::http::HeaderName::from_static("x-requested-with"),
        ]);

    // /api         -> REST API (JSON)
    // /images      -> file upload/gambar produk (folder yang sama dengan storefront)
    // sisanya      -> frontend hasil build (dist) + fallback SPA ke index.html
    let app = Router::new()
        .nest("/api", routes::api_router(state))
        .nest_service("/images", ServeDir::new(&upload_dir))
        // `.fallback` (bukan `.not_found_service`) agar rute SPA seperti /produk tetap 200 + index.html.
        .fallback_service(ServeDir::new(&dist_dir).fallback(ServeFile::new(&index_file)))
        .layer(DefaultBodyLimit::max(16 * 1024 * 1024))
        .layer(cors);

    let listener = tokio::net::TcpListener::bind(&bind_addr).await?;
    println!("Dapur Manis backend berjalan di http://{bind_addr}");
    println!("Target database : {db_target} (kredensial per role saat login)");
    println!("Folder upload   : {:?} (URL /{upload_url_prefix})", upload_dir);
    println!("Frontend dist   : {:?}", dist_dir);

    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await?;
    Ok(())
}

async fn shutdown_signal() {
    let _ = tokio::signal::ctrl_c().await;
    println!("\nServer dihentikan.");
}
