//! Ярлыки сайтов на новой вкладке: пользователь добавляет их сам (в отличие от «часто посещаемых»).

use super::Db;
use anyhow::Result;
use serde::{Deserialize, Serialize};

pub const MAX_SITES: usize = 12;
const KEY: &str = "newtab_sites";

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Site {
    pub title: String,
    pub url: String,
}

/// «example.com» → `https://example.com/`. Допускаются только http/https с адресом хоста.
pub fn normalize_url(input: &str) -> Option<String> {
    let t = input.trim();
    if t.is_empty() || t.len() > 2048 || t.contains(char::is_whitespace) {
        return None;
    }
    let with_scheme = if t.contains("://") { t.to_string() } else { format!("https://{t}") };
    let u = url::Url::parse(&with_scheme).ok()?;
    if !matches!(u.scheme(), "http" | "https") {
        return None;
    }
    match u.host_str() {
        Some(h) if h.contains('.') || h == "localhost" => {}
        _ => return None,
    }
    Some(u.to_string())
}

impl Db {
    pub fn sites(&self) -> Vec<Site> {
        self.get_setting(KEY)
            .ok()
            .flatten()
            .and_then(|s| serde_json::from_str::<Vec<Site>>(&s).ok())
            .unwrap_or_default()
    }

    fn save_sites(&self, sites: &[Site]) -> Result<()> {
        self.set_setting(KEY, &serde_json::to_string(sites)?)
    }

    /// `Ok(false)` — адрес некорректный, такой ярлык уже есть или достигнут предел.
    pub fn add_site(&self, title: &str, url: &str) -> Result<bool> {
        let Some(url) = normalize_url(url) else { return Ok(false) };
        let mut sites = self.sites();
        if sites.len() >= MAX_SITES || sites.iter().any(|s| s.url == url) {
            return Ok(false);
        }
        let title: String = title.trim().chars().take(60).collect();
        sites.push(Site { title, url });
        self.save_sites(&sites)?;
        Ok(true)
    }

    pub fn remove_site(&self, index: usize) -> Result<()> {
        let mut sites = self.sites();
        if index < sites.len() {
            sites.remove(index);
            self.save_sites(&sites)?;
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_and_rejects_urls() {
        assert_eq!(normalize_url("example.com").as_deref(), Some("https://example.com/"));
        assert_eq!(normalize_url(" http://a.org/x?y=1 ").as_deref(), Some("http://a.org/x?y=1"));
        assert!(normalize_url("javascript:alert(1)").is_none());
        assert!(normalize_url("data:text/html,hi").is_none());
        assert!(normalize_url("file:///C:/x").is_none());
        assert!(normalize_url("ftp://a.org").is_none());
        assert!(normalize_url("two words.com").is_none());
        assert!(normalize_url("").is_none());
        assert!(normalize_url("localhost:3000").is_some());
        assert!(normalize_url("justaword").is_none());
    }

    #[test]
    fn add_remove_dedupe_and_limit() {
        let db = Db::open_in_memory().unwrap();
        assert!(db.add_site("Пример", "example.com").unwrap());
        assert!(!db.add_site("Дубль", "https://example.com/").unwrap());
        assert!(!db.add_site("Плохой", "javascript:1").unwrap());
        assert_eq!(db.sites().len(), 1);
        for i in 0..20 {
            let _ = db.add_site("x", &format!("site{i}.com"));
        }
        assert_eq!(db.sites().len(), MAX_SITES);
        db.remove_site(0).unwrap();
        assert_eq!(db.sites().len(), MAX_SITES - 1);
        db.remove_site(999).unwrap();
    }
}
