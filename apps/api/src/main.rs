mod auth;
mod error;
mod importers;
mod models;
mod repository;
mod routes;
mod utils;

use std::net::SocketAddr;
use std::time::Duration;

use axum::{
    extract::State,
    handler::Handler,
    http::{header, HeaderValue, Method, StatusCode, Uri},
    middleware,
    routing::{get, post, put},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use sqlx::postgres::{PgPool, PgPoolOptions};
use tower_http::cors::CorsLayer;
use tower_http::trace::TraceLayer;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt, EnvFilter};
use ts_rs::TS;

/// Monta a camada de CORS a partir de `APP_ORIGIN` (nome principal) ou
/// `CORS_ALLOWED_ORIGINS` (nome legado), origens separadas por vírgula.
/// Sem a variável, libera qualquer origem para não travar o desenvolvimento
/// e o preview local.
fn build_cors_layer() -> CorsLayer {
    let raw = std::env::var("APP_ORIGIN")
        .or_else(|_| std::env::var("CORS_ALLOWED_ORIGINS"))
        .unwrap_or_default();
    let origins = parse_cors_origins(&raw);

    if origins.is_empty() {
        tracing::warn!(
            "APP_ORIGIN vazio: liberando qualquer origem (use apenas em desenvolvimento)"
        );
        return CorsLayer::permissive();
    }

    tracing::info!(
        "CORS restrito a {} origem(ns) configurada(s)",
        origins.len()
    );
    CorsLayer::new()
        .allow_origin(origins)
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PUT,
            Method::PATCH,
            Method::DELETE,
            Method::OPTIONS,
        ])
        .allow_headers([header::AUTHORIZATION, header::CONTENT_TYPE])
}

/// Converte a lista separada por vírgula em cabeçalhos `Origin` válidos,
/// ignorando itens vazios ou malformados. Só aceita http(s) com host e sem caminho.
fn parse_cors_origins(raw: &str) -> Vec<HeaderValue> {
    raw.split(',')
        .map(str::trim)
        .filter(|item| !item.is_empty())
        .filter_map(|item| {
            let uri: Uri = match item.parse() {
                Ok(uri) => uri,
                Err(_) => {
                    tracing::warn!("APP_ORIGIN: origem inválida ignorada ({item})");
                    return None;
                }
            };
            let esquema_ok = matches!(uri.scheme_str(), Some("http") | Some("https"));
            let sem_caminho = uri.path().is_empty() || uri.path() == "/";
            if !esquema_ok || uri.authority().is_none() || !sem_caminho || uri.query().is_some() {
                tracing::warn!("APP_ORIGIN: origem inválida ignorada ({item})");
                return None;
            }
            item.parse::<HeaderValue>().ok()
        })
        .collect()
}

/// Estado compartilhado da aplicação, injetado nos handlers via `State`.
#[derive(Clone)]
pub struct AppState {
    pub pool: PgPool,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct HealthResponse {
    pub status: String,
    pub database: String,
}

/// Verifica a API e a conectividade com o Postgres (`SELECT 1`).
/// Retorna 200 quando o banco responde e 503 caso contrário.
async fn health_check(State(state): State<AppState>) -> (StatusCode, Json<HealthResponse>) {
    match sqlx::query("SELECT 1").execute(&state.pool).await {
        Ok(_) => (
            StatusCode::OK,
            Json(HealthResponse {
                status: "ok".to_string(),
                database: "connected".to_string(),
            }),
        ),
        Err(err) => {
            tracing::warn!("Health check: falha ao consultar o Postgres ({err})");
            (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(HealthResponse {
                    status: "degraded".to_string(),
                    database: "disconnected".to_string(),
                }),
            )
        }
    }
}

/// Mascara a senha de uma `DATABASE_URL` para exibição segura nos logs.
fn redact_database_url(raw: &str) -> String {
    if let Some((scheme_and_user, host_and_db)) = raw.rsplit_once('@') {
        if let Some((scheme_and_username, _password)) = scheme_and_user.rsplit_once(':') {
            return format!("{scheme_and_username}:***@{host_and_db}");
        }
    }
    raw.to_string()
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    // 1. Carregar .env via dotenvy
    dotenvy::dotenv().ok();

    // 2. Inicializar tracing_subscriber com EnvFilter
    tracing_subscriber::registry()
        .with(
            EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "info,baixometro_api=debug".into()),
        )
        .with(tracing_subscriber::fmt::layer())
        .init();

    tracing::info!("Inicializando Baixômetro API...");

    // 3. Conectar ao Postgres (local ou gerenciado: Neon, Supabase, Railway, Render)
    let database_url = std::env::var("DATABASE_URL").unwrap_or_else(|_| {
        "postgres://baixometro:baixometro_dev@postgres:5432/baixometro".to_string()
    });

    tracing::info!(
        "Conectando ao PostgreSQL em: {}",
        redact_database_url(&database_url)
    );
    let pool_options = PgPoolOptions::new()
        .max_connections(20)
        .acquire_timeout(Duration::from_secs(10));

    let pool = match pool_options.clone().connect(&database_url).await {
        Ok(pool) => {
            tracing::info!("Conectado ao PostgreSQL com sucesso");
            pool
        }
        Err(err) => {
            // Mantém a API de pé: o pool lazy reconecta quando o banco voltar,
            // e o /health reporta "disconnected" enquanto isso.
            tracing::warn!(
                "Aviso: Falha temporária ao conectar no Postgres ({err}). Continuando com pool lazy..."
            );
            pool_options.connect_lazy(&database_url)?
        }
    };

    // 4. Rodar migrations automaticamente no boot (cria as tabelas em bancos novos/gerenciados)
    match sqlx::migrate!("../../infra/migrations").run(&pool).await {
        Ok(()) => {
            tracing::info!("Migrations aplicadas com sucesso");
        }
        Err(err) => {
            tracing::error!("Falha ao executar migrations no boot: {err}");
        }
    }

    let state = AppState { pool };

    // 5. Registrar rotas públicas, rotas com autenticação opcional e rotas protegidas por JWT
    let public_routes = Router::new()
        .route("/health", get(health_check))
        .route("/auth/register", post(auth::register))
        .route("/auth/login", post(auth::login))
        .route(
            "/public/prices/search",
            get(routes::public_prices::search_public_prices),
        )
        .route(
            "/public/insights",
            get(routes::public_prices::get_public_insights),
        )
        .route(
            "/public/cities",
            get(routes::public_prices::list_public_cities),
        )
        .route(
            "/categories",
            get(routes::categories::list_categories).post(
                routes::categories::create_category
                    .layer(middleware::from_fn(auth::auth_middleware)),
            ),
        );

    // Rotas de criação e consulta de notas que aceitam doações anônimas ou vinculam a usuário logado
    let optional_auth_routes = Router::new()
        .route("/receipts", post(routes::receipts::create_receipt))
        .route("/receipts/preview", post(routes::receipts::preview_receipt))
        .route("/receipts/import", post(routes::receipts::import_receipt))
        .route(
            "/receipts/import/xml",
            post(routes::receipts::import_receipt_xml),
        )
        .route("/receipts/{id}", get(routes::receipts::get_receipt))
        .route(
            "/products/{id}/history",
            get(routes::products::get_product_history),
        )
        .layer(middleware::from_fn(auth::optional_auth_middleware));

    // Histórico aberto para visitantes: só observações públicas (is_public).
    // Quem está logado continua vendo o histórico completo.
    let protected_routes = Router::new()
        .route("/auth/settings", put(auth::update_user_settings))
        .route(
            "/categories/{id}",
            put(routes::categories::update_category).delete(routes::categories::delete_category),
        )
        .route("/receipts", get(routes::receipts::list_receipts))
        .route("/products", get(routes::products::list_products))
        .route("/products/merge", post(routes::products::merge_products))
        .route(
            "/products/{id}",
            put(routes::products::update_product).delete(routes::products::delete_product),
        )
        .route("/alerts", get(routes::alerts::list_price_alerts))
        .route(
            "/dashboard/summary",
            get(routes::dashboard::get_dashboard_summary),
        )
        .route_layer(middleware::from_fn(auth::auth_middleware));

    let app = public_routes
        .merge(optional_auth_routes)
        .merge(protected_routes)
        .with_state(state)
        .layer(TraceLayer::new_for_http())
        .layer(build_cors_layer());

    // 6. Escutar em 0.0.0.0:3000 (ou API_PORT / PORT configurado em PaaS)
    let port = std::env::var("API_PORT")
        .or_else(|_| std::env::var("PORT"))
        .unwrap_or_else(|_| "3000".to_string())
        .parse::<u16>()
        .unwrap_or(3000);

    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    tracing::info!("Baixômetro API escutando em http://{}", addr);

    let listener = tokio::net::TcpListener::bind(addr).await?;
    axum::serve(listener, app).await?;

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn export_ts_bindings() {
        HealthResponse::export().expect("Falha ao exportar HealthResponse com ts-rs");
    }

    #[test]
    fn parseia_origens_do_cors() {
        let origens = parse_cors_origins("https://abc.sslip.io, http://localhost:5173 ,,");
        assert_eq!(origens.len(), 2);
        assert_eq!(origens[0], "https://abc.sslip.io");
        assert_eq!(origens[1], "http://localhost:5173");
    }

    #[test]
    fn ignora_origem_malformada() {
        let origens = parse_cors_origins(
            "https://ok.sslip.io, origem com espaço, sem-esquema, https://host.test/caminho",
        );
        assert_eq!(origens.len(), 1);
        assert_eq!(origens[0], "https://ok.sslip.io");
    }

    #[test]
    fn lista_vazia_libera_modo_desenvolvimento() {
        assert!(parse_cors_origins("").is_empty());
        assert!(parse_cors_origins("  ,  ").is_empty());
    }
}
