//! OAuth redirect filter: only the app's private-use scheme (RFC 8252 §7.1) reaches the webview.
use url::Url;

pub const OAUTH_SCHEME: &str = "com.offlineprotocol.poc";
pub const OAUTH_PATH: &str = "/oauth2-callback";

/// True for `<scheme>:/oauth2-callback...` with no authority, as the Matrix spec requires.
pub fn is_oauth_redirect(url: &Url) -> bool {
    url.scheme() == OAUTH_SCHEME && !url.has_authority() && url.path() == OAUTH_PATH
}

pub fn oauth_redirects<I: IntoIterator<Item = Url>>(urls: I) -> Vec<Url> {
    urls.into_iter().filter(is_oauth_redirect).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn parse(raw: &str) -> Url {
        Url::parse(raw).expect("test url")
    }

    #[test]
    fn accepts_the_registered_redirect() {
        assert!(is_oauth_redirect(&parse("com.offlineprotocol.poc:/oauth2-callback?code=a&state=b")));
    }

    #[test]
    fn rejects_other_schemes_paths_and_authorities() {
        assert!(!is_oauth_redirect(&parse("https://account.matrix.org/oauth2-callback")));
        assert!(!is_oauth_redirect(&parse("com.offlineprotocol.poc:/other")));
        assert!(!is_oauth_redirect(&parse("com.offlineprotocol.poc://evil.example/oauth2-callback")));
    }

    #[test]
    fn keeps_only_redirects_from_a_batch() {
        let urls = vec![parse("com.offlineprotocol.poc:/oauth2-callback#code=x"), parse("file:///etc/passwd")];
        assert_eq!(oauth_redirects(urls).len(), 1);
    }
}
